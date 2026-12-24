//! 整合測試：每個測試用一個全新的暫存資料庫，直接對 router 送請求。

use axum::{
    body::Body,
    http::{header, Method, Request, StatusCode},
    Router,
};
use http_body_util::BodyExt;
use keyword_vault::{app, build_state, demo, AppState, Config};
use serde_json::{json, Value};
use tempfile::TempDir;
use tower::ServiceExt;

const PASSWORD: &str = "test-password-123";

struct TestApp {
    router: Router,
    state: AppState,
    _dir: TempDir,
}

/// 某個人登入之後的 cookie。
#[derive(Clone)]
struct Session(String);

impl TestApp {
    async fn new() -> Self {
        Self::behind(0).await
    }

    /// 前面有幾層可信任的反向代理。
    async fn behind(proxies: usize) -> Self {
        let dir = TempDir::new().unwrap();
        let config = Config {
            bind: "127.0.0.1:0".into(),
            database_path: dir.path().join("test.db"),
            static_dir: dir.path().join("web"),
            public_origin: None,
            cookie_secure: false,
            clients: access_kit::ClientResolver::new(proxies).unwrap(),
            default_slop: 20,
            segmentation_dict: None,
            setup_token: None,
        };
        let state = build_state(config).await.unwrap();
        Self {
            router: app(state.clone()),
            state,
            _dir: dir,
        }
    }

    async fn send(&self, mut req: Request<Body>) -> (StatusCode, axum::http::HeaderMap, Vec<u8>) {
        req.extensions_mut().insert(axum::extract::ConnectInfo(
            "127.0.0.1:1234".parse::<std::net::SocketAddr>().unwrap(),
        ));
        let resp = self.router.clone().oneshot(req).await.unwrap();
        let status = resp.status();
        let headers = resp.headers().clone();
        let bytes = resp
            .into_body()
            .collect()
            .await
            .unwrap()
            .to_bytes()
            .to_vec();
        (status, headers, bytes)
    }

    async fn call(
        &self,
        session: Option<&Session>,
        method: Method,
        path: &str,
        body: Option<Value>,
    ) -> (StatusCode, Value) {
        let mut req = Request::builder().method(method).uri(path);
        if let Some(Session(cookie)) = session {
            req = req.header(header::COOKIE, cookie);
        }
        let req = match body {
            Some(b) => req
                .header(header::CONTENT_TYPE, "application/json")
                .body(Body::from(b.to_string()))
                .unwrap(),
            None => req.body(Body::empty()).unwrap(),
        };
        let (status, _, bytes) = self.send(req).await;
        let value = serde_json::from_slice(&bytes)
            .unwrap_or_else(|_| Value::String(String::from_utf8_lossy(&bytes).into_owned()));
        (status, value)
    }

    /// 送出登入或設定請求，回傳 cookie。
    async fn sign_in(&self, path: &str, body: Value) -> Session {
        let req = Request::builder()
            .method(Method::POST)
            .uri(path)
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(body.to_string()))
            .unwrap();
        let (status, headers, bytes) = self.send(req).await;
        assert_eq!(
            status,
            StatusCode::OK,
            "{}",
            String::from_utf8_lossy(&bytes)
        );
        let cookie = headers[header::SET_COOKIE].to_str().unwrap();
        assert!(cookie.contains("HttpOnly"));
        Session(cookie.split(';').next().unwrap().to_owned())
    }

    /// 建立管理員 `admin` 並登入。
    async fn admin(&self) -> Session {
        self.sign_in(
            "/api/auth/setup",
            json!({ "username": "admin", "display_name": "管理員", "password": PASSWORD }),
        )
        .await
    }

    /// 由管理員建立一個成員並登入，回傳（編號、session）。
    async fn member(&self, admin: &Session, username: &str) -> (i64, Session) {
        let (status, user) = self
            .call(
                Some(admin),
                Method::POST,
                "/api/users",
                Some(json!({ "username": username, "password": PASSWORD })),
            )
            .await;
        assert_eq!(status, StatusCode::OK, "{user}");
        let session = self
            .sign_in(
                "/api/auth/login",
                json!({ "username": username, "password": PASSWORD }),
            )
            .await;
        (user["id"].as_i64().unwrap(), session)
    }

    async fn create(&self, session: &Session, body: Value) -> Value {
        let (status, keyword) = self
            .call(Some(session), Method::POST, "/api/keywords", Some(body))
            .await;
        assert_eq!(status, StatusCode::OK, "{keyword}");
        keyword
    }

    async fn get(&self, session: &Session, path: &str) -> Value {
        let (status, value) = self.call(Some(session), Method::GET, path, None).await;
        assert_eq!(status, StatusCode::OK, "{path}: {value}");
        value
    }
}

fn ids(list: &Value) -> Vec<i64> {
    let mut ids: Vec<i64> = list["items"]
        .as_array()
        .unwrap()
        .iter()
        .map(|k| k["id"].as_i64().unwrap())
        .collect();
    ids.sort_unstable();
    ids
}

/// 內建的 nginx 只會把自己看到的位址接在最後面；前面的都是對方自己填的。
async fn login_through_nginx(t: &TestApp, spoofed: &str, client: &str, password: &str) -> u16 {
    let forwarded = if spoofed.is_empty() {
        client.to_owned()
    } else {
        format!("{spoofed}, {client}")
    };
    let req = Request::builder()
        .method(Method::POST)
        .uri("/api/auth/login")
        .header(header::CONTENT_TYPE, "application/json")
        .header("x-forwarded-for", forwarded)
        .body(Body::from(
            json!({ "username": "admin", "password": password }).to_string(),
        ))
        .unwrap();
    t.send(req).await.0.as_u16()
}

#[tokio::test]
async fn a_forged_forwarding_header_neither_evades_nor_spreads_the_lockout() {
    let t = TestApp::behind(1).await;
    t.admin().await;
    for n in 0..5 {
        let spoofed = format!("198.51.100.{n}");
        assert_eq!(
            login_through_nginx(&t, &spoofed, "203.0.113.9", "wrong").await,
            401
        );
    }
    // 換一個假的位址沒有用
    assert_eq!(
        login_through_nginx(&t, "198.51.100.99", "203.0.113.9", PASSWORD).await,
        429
    );
    // 帳號本人從自己的位址照樣登得進來
    assert_eq!(
        login_through_nginx(&t, "", "203.0.113.10", PASSWORD).await,
        200
    );
}

#[tokio::test]
async fn forwarding_headers_are_ignored_without_a_trusted_proxy() {
    let t = TestApp::new().await;
    t.admin().await;
    for n in 0..5 {
        let client = format!("203.0.113.{n}");
        assert_eq!(login_through_nginx(&t, "", &client, "wrong").await, 401);
    }
    assert_eq!(
        login_through_nginx(&t, "", "203.0.113.77", PASSWORD).await,
        429
    );
}

#[tokio::test]
async fn parallel_login_guesses_share_one_budget() {
    let t = TestApp::behind(1).await;
    t.admin().await;
    let guess = || login_through_nginx(&t, "", "203.0.113.9", "wrong");
    let (a, b, c, d, e, f, g, h) = tokio::join!(
        guess(),
        guess(),
        guess(),
        guess(),
        guess(),
        guess(),
        guess(),
        guess()
    );
    let statuses = [a, b, c, d, e, f, g, h];
    assert_eq!(statuses.iter().filter(|s| **s == 401).count(), 5);
    assert_eq!(statuses.iter().filter(|s| **s == 429).count(), 3);
}

#[tokio::test]
async fn guessing_the_current_password_is_limited_too() {
    let t = TestApp::new().await;
    let admin = t.admin().await;
    let mut replies = Vec::new();
    for current in ["wrong"; 5].into_iter().chain([PASSWORD]) {
        let body = json!({ "current_password": current, "new_password": "another-pass-456" });
        replies.push(
            t.call(Some(&admin), Method::POST, "/api/auth/password", Some(body))
                .await,
        );
    }
    assert!(replies[..5]
        .iter()
        .all(|(status, _)| *status == StatusCode::BAD_REQUEST));
    assert_eq!(replies[5].0, StatusCode::TOO_MANY_REQUESTS);
    assert_eq!(replies[5].1["error"], "密碼錯誤太多次，請 5 分鐘後再試");
}

#[tokio::test]
async fn first_visitor_creates_the_admin_and_there_is_no_default_account() {
    let t = TestApp::new().await;
    let (status, state) = t.call(None, Method::GET, "/api/auth/state", None).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(
        state,
        json!({ "setup_required": true, "setup_token_required": false, "setup_token_configured": false, "user": null })
    );

    // 還沒登入：什麼都讀不到
    let (status, _) = t.call(None, Method::GET, "/api/keywords", None).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    let (status, _) = t
        .call(
            None,
            Method::POST,
            "/api/auth/login",
            Some(json!({ "username": "admin", "password": "admin" })),
        )
        .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);

    let (status, body) = t
        .call(
            None,
            Method::POST,
            "/api/auth/setup",
            Some(json!({ "username": "admin", "password": "short" })),
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "{body}");

    let admin = t.admin().await;
    let state = t.get(&admin, "/api/auth/state").await;
    assert_eq!(state["setup_required"], false);
    assert_eq!(state["user"]["role"], "admin");
    assert_eq!(state["user"]["display_name"], "管理員");

    // 設定只能做一次
    let (status, _) = t
        .call(
            None,
            Method::POST,
            "/api/auth/setup",
            Some(json!({ "username": "other", "password": PASSWORD })),
        )
        .await;
    assert_eq!(status, StatusCode::CONFLICT);

    // 登出之後 cookie 失效
    let (status, _) = t
        .call(Some(&admin), Method::POST, "/api/auth/logout", None)
        .await;
    assert_eq!(status, StatusCode::OK);
    let (status, _) = t
        .call(Some(&admin), Method::GET, "/api/keywords", None)
        .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);

    // 密碼沒有被存成明文
    let hash: String = sqlx::query_scalar("SELECT password_hash FROM users")
        .fetch_one(&t.state.db)
        .await
        .unwrap();
    assert!(hash.starts_with("$argon2") && !hash.contains(PASSWORD));
}

#[tokio::test]
async fn writes_from_another_site_are_rejected() {
    let t = TestApp::new().await;
    let admin = t.admin().await;
    let request = |origin: &'static str| {
        Request::builder()
            .method(Method::POST)
            .uri("/api/keywords")
            .header(header::HOST, "localhost:8686")
            .header(header::ORIGIN, origin)
            .header(header::COOKIE, &admin.0)
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(
                json!({ "theme": "t", "expression": "a|b" }).to_string(),
            ))
            .unwrap()
    };
    let (status, _, _) = t.send(request("https://evil.example")).await;
    assert_eq!(status, StatusCode::FORBIDDEN);
    let (status, _, _) = t.send(request("http://localhost:8686")).await;
    assert_eq!(status, StatusCode::OK);
}

#[tokio::test]
async fn keyword_lifecycle_with_history_and_tools() {
    let t = TestApp::new().await;
    let admin = t.admin().await;

    let (status, body) = t
        .call(
            Some(&admin),
            Method::POST,
            "/api/keywords",
            Some(json!({ "theme": "壞掉的", "expression": "咖啡&&拿鐵" })),
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(
        body["error"],
        "關鍵字語法錯誤：不可有連續的邏輯運算子（第 4 個字元）"
    );

    let kw = t
        .create(
            &admin,
            json!({ "theme": " 咖啡 ", "expression": " 咖啡|拿鐵 ", "tags": ["#飲料", "飲料", " 熱門 "] }),
        )
        .await;
    let id = kw["id"].as_i64().unwrap();
    assert_eq!(kw["theme"], "咖啡");
    assert_eq!(kw["expression"], "咖啡|拿鐵");
    assert_eq!(kw["visibility"], "private");
    assert_eq!(kw["tags"], json!(["熱門", "飲料"]));
    assert_eq!(kw["is_combination"], false);
    assert_eq!(kw["can_edit"], true);

    let detail = t.get(&admin, &format!("/api/keywords/{id}")).await;
    assert_eq!(detail["query_string"], r#""咖啡" OR "拿鐵""#);
    assert_eq!(detail["terms"], json!(["咖啡", "拿鐵"]));

    // 改語法會留下修改前的內容；只改主題不會
    let path = format!("/api/keywords/{id}");
    let (status, body) = t
        .call(
            Some(&admin),
            Method::PATCH,
            &path,
            Some(json!({ "expression": "咖啡|拿鐵|(精品 咖啡 ~5)" })),
        )
        .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["keyword"]["expression"], "咖啡|拿鐵|(精品 咖啡 ~5)");
    let (status, _) = t
        .call(
            Some(&admin),
            Method::PATCH,
            &path,
            Some(json!({ "theme": "咖啡類", "tags": [] })),
        )
        .await;
    assert_eq!(status, StatusCode::OK);
    let history = t.get(&admin, &format!("{path}/history")).await;
    assert_eq!(history.as_array().unwrap().len(), 1);
    assert_eq!(history[0]["expression"], "咖啡|拿鐵");
    assert_eq!(history[0]["user_name"], "管理員");
    assert_eq!(
        t.get(&admin, "/api/tags").await,
        json!([]),
        "沒人用的標籤會清掉"
    );

    // 搜尋和篩選
    t.create(
        &admin,
        json!({ "theme": "茶", "expression": "紅茶|綠茶", "tags": ["飲料"] }),
    )
    .await;
    let list = t.get(&admin, "/api/keywords?q=%E7%B2%BE%E5%93%81").await;
    assert_eq!(ids(&list), [id]);
    assert_eq!(list["total"], 1);
    let list = t.get(&admin, "/api/keywords?tag=%E9%A3%B2%E6%96%99").await;
    assert_eq!(list["total"], 1);
    assert_eq!(list["items"][0]["theme"], "茶");
    let list = t.get(&admin, "/api/keywords?page_size=1&sort=theme").await;
    assert_eq!(
        (
            list["total"].as_i64(),
            list["items"].as_array().unwrap().len()
        ),
        (Some(2), 1)
    );
    let (status, _) = t
        .call(Some(&admin), Method::GET, "/api/keywords?scope=x", None)
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    // 檢查工具
    let (_, ok) = t
        .call(
            Some(&admin),
            Method::POST,
            "/api/tools/check",
            Some(json!({ "expression": "(a|b)!c" })),
        )
        .await;
    assert_eq!(ok["valid"], true);
    assert_eq!(ok["query_string"], r#"("a" OR "b") NOT "c""#);
    let (_, raw) = t
        .call(
            Some(&admin),
            Method::POST,
            "/api/tools/check",
            Some(json!({ "expression": "iphone*|b", "precise": false })),
        )
        .await;
    assert_eq!(raw["query_string"], "iphone* OR b");
    let (status, bad) = t
        .call(
            Some(&admin),
            Method::POST,
            "/api/tools/check",
            Some(json!({ "expression": "(a|b" })),
        )
        .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(bad["valid"], false);
    assert_eq!(bad["error"]["message"], "不對稱的括號");

    let (_, diff) = t
        .call(
            Some(&admin),
            Method::POST,
            "/api/tools/diff",
            Some(json!({ "a": "a&b", "b": "a|b" })),
        )
        .await;
    assert_eq!(diff["same"], false);
    assert_eq!(
        diff["segments"],
        json!([
            { "op": "equal", "text": "a" },
            { "op": "delete", "text": "&" },
            { "op": "insert", "text": "|" },
            { "op": "equal", "text": "b" },
        ])
    );

    let (status, _) = t.call(Some(&admin), Method::DELETE, &path, None).await;
    assert_eq!(status, StatusCode::OK);
    let (status, _) = t.call(Some(&admin), Method::GET, &path, None).await;
    assert_eq!(status, StatusCode::NOT_FOUND);
}

#[tokio::test]
async fn combination_keywords_expand_and_follow_their_parts() {
    let t = TestApp::new().await;
    let admin = t.admin().await;
    let a = t
        .create(&admin, json!({ "theme": "A", "expression": "a1|a2" }))
        .await["id"]
        .as_i64()
        .unwrap();
    let b = t
        .create(&admin, json!({ "theme": "B", "expression": "b1" }))
        .await["id"]
        .as_i64()
        .unwrap();
    let c = t
        .create(&admin, json!({ "theme": "C", "expression": "c1|c2" }))
        .await["id"]
        .as_i64()
        .unwrap();

    // 每個被引用的關鍵字都包在自己的括號裡
    let ab = t
        .create(
            &admin,
            json!({ "theme": "A 和 B", "logic": format!("{a} ＆ #{b}") }),
        )
        .await;
    let ab_id = ab["id"].as_i64().unwrap();
    assert_eq!(ab["logic"], format!("#{a}&#{b}"));
    assert_eq!(ab["expression"], "(a1|a2)&(b1)");
    assert_eq!(ab["is_combination"], true);
    // 組合也可以再被組合
    let nested = t
        .create(
            &admin,
            json!({ "theme": "(A 和 B) 排除 C", "logic": format!("#{ab_id}!#{c}") }),
        )
        .await;
    let nested_id = nested["id"].as_i64().unwrap();
    assert_eq!(nested["expression"], "((a1|a2)&(b1))!(c1|c2)");

    let detail = t.get(&admin, &format!("/api/keywords/{ab_id}")).await;
    assert_eq!(detail["query_string"], r#"("a1" OR "a2") AND ("b1")"#);
    assert_eq!(
        detail["refs"],
        json!([{ "id": a, "theme": "A" }, { "id": b, "theme": "B" }])
    );
    assert_eq!(
        detail["dependents"],
        json!([{ "id": nested_id, "theme": "(A 和 B) 排除 C" }])
    );

    for (body, why) in [
        (
            json!({ "theme": "x", "logic": format!("#{a}") }),
            "只有一個",
        ),
        (
            json!({ "theme": "x", "logic": format!("#{a}&#999") }),
            "不存在",
        ),
        (
            json!({ "theme": "x", "logic": format!("#{a}&&#{b}") }),
            "語法",
        ),
        (
            json!({ "theme": "x", "logic": format!("#{a}&#{b}"), "expression": "a" }),
            "兩個都給",
        ),
        (json!({ "theme": "x" }), "都沒給"),
    ] {
        let (status, _) = t
            .call(Some(&admin), Method::POST, "/api/keywords", Some(body))
            .await;
        assert_eq!(status, StatusCode::BAD_REQUEST, "{why}");
    }

    // 改 A：兩層組合都跟著更新，並留下紀錄
    let (status, body) = t
        .call(
            Some(&admin),
            Method::PATCH,
            &format!("/api/keywords/{a}"),
            Some(json!({ "expression": "a3" })),
        )
        .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["cascaded"], 2);
    let ab = t.get(&admin, &format!("/api/keywords/{ab_id}")).await;
    assert_eq!(ab["expression"], "(a3)&(b1)");
    let nested = t.get(&admin, &format!("/api/keywords/{nested_id}")).await;
    assert_eq!(nested["expression"], "((a3)&(b1))!(c1|c2)");
    let history = t
        .get(&admin, &format!("/api/keywords/{nested_id}/history"))
        .await;
    assert_eq!(history[0]["expression"], "((a1|a2)&(b1))!(c1|c2)");

    // 不能直接改組合關鍵字的語法；不能繞一圈引用自己
    let (status, _) = t
        .call(
            Some(&admin),
            Method::PATCH,
            &format!("/api/keywords/{ab_id}"),
            Some(json!({ "expression": "x" })),
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    for target in [ab_id, nested_id] {
        let (status, body) = t
            .call(
                Some(&admin),
                Method::PATCH,
                &format!("/api/keywords/{ab_id}"),
                Some(json!({ "logic": format!("#{a}|#{target}") })),
            )
            .await;
        assert_eq!(status, StatusCode::BAD_REQUEST, "{body}");
    }
    let (status, _) = t
        .call(
            Some(&admin),
            Method::PATCH,
            &format!("/api/keywords/{a}"),
            Some(json!({ "logic": format!("#{b}|#{c}") })),
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "一般關鍵字不能變成組合");

    // 改組合方式
    let (status, body) = t
        .call(
            Some(&admin),
            Method::PATCH,
            &format!("/api/keywords/{ab_id}"),
            Some(json!({ "logic": format!("#{a}|#{c}") })),
        )
        .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["keyword"]["expression"], "(a3)|(c1|c2)");
    assert_eq!(body["cascaded"], 1);
    let b_detail = t.get(&admin, &format!("/api/keywords/{b}")).await;
    assert_eq!(b_detail["dependents"], json!([]));

    // 有人在用的關鍵字要明確說要一起刪
    let (status, body) = t
        .call(
            Some(&admin),
            Method::DELETE,
            &format!("/api/keywords/{a}"),
            None,
        )
        .await;
    assert_eq!(status, StatusCode::CONFLICT, "{body}");
    let (status, body) = t
        .call(
            Some(&admin),
            Method::DELETE,
            &format!("/api/keywords/{a}?cascade=true"),
            None,
        )
        .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["deleted"], 3);
    assert_eq!(ids(&t.get(&admin, "/api/keywords").await), [b, c]);
}

#[tokio::test]
async fn sharing_follows_visibility_and_groups() {
    let t = TestApp::new().await;
    let admin = t.admin().await;
    let (amy_id, amy) = t.member(&admin, "amy").await;
    let (ben_id, ben) = t.member(&admin, "ben").await;
    let (_, cat) = t.member(&admin, "cat").await;

    // 成員不能管理帳號和群組
    let (status, _) = t.call(Some(&amy), Method::GET, "/api/users", None).await;
    assert_eq!(status, StatusCode::FORBIDDEN);
    let (status, _) = t
        .call(
            Some(&amy),
            Method::POST,
            "/api/groups",
            Some(json!({ "name": "x" })),
        )
        .await;
    assert_eq!(status, StatusCode::FORBIDDEN);

    let (status, group) = t
        .call(
            Some(&admin),
            Method::POST,
            "/api/groups",
            Some(json!({ "name": "行銷", "member_ids": [amy_id, ben_id] })),
        )
        .await;
    assert_eq!(status, StatusCode::OK, "{group}");
    assert_eq!(
        t.get(&amy, "/api/groups").await[0]["members"]
            .as_array()
            .unwrap()
            .len(),
        2
    );
    assert_eq!(t.get(&cat, "/api/groups").await, json!([]));

    let private = t
        .create(&amy, json!({ "theme": "私人", "expression": "p" }))
        .await["id"]
        .as_i64()
        .unwrap();
    let grouped = t
        .create(
            &amy,
            json!({ "theme": "群組", "expression": "g", "visibility": "group" }),
        )
        .await["id"]
        .as_i64()
        .unwrap();
    let public = t
        .create(
            &amy,
            json!({ "theme": "公開", "expression": "u", "visibility": "public" }),
        )
        .await["id"]
        .as_i64()
        .unwrap();

    assert_eq!(
        ids(&t.get(&amy, "/api/keywords").await),
        [private, grouped, public]
    );
    assert_eq!(ids(&t.get(&ben, "/api/keywords").await), [grouped, public]);
    assert_eq!(ids(&t.get(&cat, "/api/keywords").await), [public]);
    assert_eq!(
        ids(&t.get(&admin, "/api/keywords").await),
        [public],
        "管理員也看不到別人的私人關鍵字"
    );
    assert_eq!(
        ids(&t.get(&ben, "/api/keywords?scope=mine").await),
        Vec::<i64>::new()
    );
    assert_eq!(
        ids(&t.get(&ben, "/api/keywords?scope=shared").await),
        [grouped, public]
    );

    let (status, _) = t
        .call(
            Some(&cat),
            Method::GET,
            &format!("/api/keywords/{grouped}"),
            None,
        )
        .await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    let kw = t.get(&ben, &format!("/api/keywords/{grouped}")).await;
    assert_eq!(
        (kw["can_edit"].as_bool(), kw["can_delete"].as_bool()),
        (Some(false), Some(false))
    );
    let (status, _) = t
        .call(
            Some(&ben),
            Method::PATCH,
            &format!("/api/keywords/{grouped}"),
            Some(json!({ "theme": "改掉" })),
        )
        .await;
    assert_eq!(status, StatusCode::FORBIDDEN);
    let (status, _) = t
        .call(
            Some(&ben),
            Method::DELETE,
            &format!("/api/keywords/{grouped}"),
            None,
        )
        .await;
    assert_eq!(status, StatusCode::FORBIDDEN);

    // 別人可以拿看得到的關鍵字來組合，但組不了看不到的
    let own = t
        .create(&ben, json!({ "theme": "ben 的", "expression": "x" }))
        .await["id"]
        .as_i64()
        .unwrap();
    let combined = t
        .create(
            &ben,
            json!({ "theme": "組合", "logic": format!("#{own}|#{grouped}") }),
        )
        .await;
    assert_eq!(combined["expression"], "(x)|(g)");
    let (status, _) = t
        .call(
            Some(&ben),
            Method::POST,
            "/api/keywords",
            Some(json!({ "theme": "組合", "logic": format!("#{own}|#{private}") })),
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    // 被別人用到的關鍵字，擁有者不能連帶刪掉別人的東西；看不到的組合也不會露出主題
    let (status, _) = t
        .call(
            Some(&amy),
            Method::DELETE,
            &format!("/api/keywords/{grouped}?cascade=true"),
            None,
        )
        .await;
    assert_eq!(status, StatusCode::CONFLICT);
    let detail = t.get(&amy, &format!("/api/keywords/{grouped}")).await;
    assert_eq!(detail["dependents"][0]["theme"], Value::Null);

    // 收藏和留言
    let (status, _) = t
        .call(
            Some(&ben),
            Method::PUT,
            &format!("/api/keywords/{public}/favorite"),
            None,
        )
        .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(
        ids(&t.get(&ben, "/api/keywords?scope=favorites").await),
        [public]
    );
    assert_eq!(
        ids(&t.get(&amy, "/api/keywords?scope=favorites").await),
        Vec::<i64>::new()
    );
    let (status, _) = t
        .call(
            Some(&cat),
            Method::PUT,
            &format!("/api/keywords/{grouped}/favorite"),
            None,
        )
        .await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    let (status, comment) = t
        .call(
            Some(&ben),
            Method::POST,
            &format!("/api/keywords/{grouped}/comments"),
            Some(json!({ "body": " 這個不錯 " })),
        )
        .await;
    assert_eq!(status, StatusCode::OK, "{comment}");
    assert_eq!(comment["body"], "這個不錯");
    let comment_path = format!("/api/comments/{}", comment["id"]);
    let comments = t
        .get(&amy, &format!("/api/keywords/{grouped}/comments"))
        .await;
    assert_eq!(comments[0]["can_edit"], false);
    assert_eq!(
        t.get(&amy, &format!("/api/keywords/{grouped}")).await["comment_count"],
        1
    );
    let (status, _) = t
        .call(
            Some(&amy),
            Method::PATCH,
            &comment_path,
            Some(json!({ "body": "x" })),
        )
        .await;
    assert_eq!(status, StatusCode::FORBIDDEN);
    let (status, _) = t
        .call(Some(&cat), Method::DELETE, &comment_path, None)
        .await;
    assert_eq!(status, StatusCode::NOT_FOUND, "看不到關鍵字就看不到留言");
    let (status, _) = t
        .call(
            Some(&ben),
            Method::PATCH,
            &comment_path,
            Some(json!({ "body": "改過了" })),
        )
        .await;
    assert_eq!(status, StatusCode::OK);

    // 停用帳號後，原本的登入馬上失效
    let (status, _) = t
        .call(
            Some(&admin),
            Method::PATCH,
            &format!("/api/users/{ben_id}"),
            Some(json!({ "disabled": true })),
        )
        .await;
    assert_eq!(status, StatusCode::OK);
    let (status, _) = t.call(Some(&ben), Method::GET, "/api/keywords", None).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    let (status, _) = t
        .call(
            Some(&admin),
            Method::PATCH,
            "/api/users/1",
            Some(json!({ "role": "member" })),
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "管理員不能把自己降級");
}

/// 別人的組合關鍵字用到我的語法之後，我把語法改回私人、或管理員把對方移出群組：
/// 之後的修改不能再流進對方的組合關鍵字和它的歷史紀錄。
#[tokio::test]
async fn edits_stop_reaching_combinations_whose_owner_lost_access() {
    let t = TestApp::new().await;
    let admin = t.admin().await;
    let (amy_id, amy) = t.member(&admin, "amy").await;
    let (ben_id, ben) = t.member(&admin, "ben").await;
    let (status, group) = t
        .call(
            Some(&admin),
            Method::POST,
            "/api/groups",
            Some(json!({ "name": "行銷", "member_ids": [amy_id, ben_id] })),
        )
        .await;
    assert_eq!(status, StatusCode::OK, "{group}");
    let shared = t
        .create(
            &amy,
            json!({ "theme": "來源", "expression": "old", "visibility": "group" }),
        )
        .await["id"]
        .as_i64()
        .unwrap();
    let own = t
        .create(&ben, json!({ "theme": "自己的", "expression": "mine" }))
        .await["id"]
        .as_i64()
        .unwrap();
    let combo = t
        .create(
            &ben,
            json!({ "theme": "Ben 的私人組合", "logic": format!("#{shared}|#{own}") }),
        )
        .await["id"]
        .as_i64()
        .unwrap();
    let source = format!("/api/keywords/{shared}");
    let target = format!("/api/keywords/{combo}");
    let edit = |body: Value| t.call(Some(&amy), Method::PATCH, &source, Some(body));

    // 看得到的時候照常連動
    let (status, body) = edit(json!({ "expression": "v2" })).await;
    assert_eq!((status, &body["cascaded"]), (StatusCode::OK, &json!(1)));

    // 改回私人和改語法在同一次送出，也不能流過去
    let (status, body) = edit(json!({ "expression": "secret1", "visibility": "private" })).await;
    assert_eq!((status, &body["cascaded"]), (StatusCode::OK, &json!(0)));
    assert_eq!(t.get(&ben, &target).await["expression"], "(v2)|(mine)");
    let history = t.get(&ben, &format!("{target}/history")).await;
    assert!(!history.to_string().contains("secret1"), "{history}");

    // 重新分享之後補上最新內容
    let (status, body) = edit(json!({ "visibility": "group" })).await;
    assert_eq!((status, &body["cascaded"]), (StatusCode::OK, &json!(1)));
    assert_eq!(t.get(&ben, &target).await["expression"], "(secret1)|(mine)");

    // 移出群組也一樣
    let (status, body) = t
        .call(
            Some(&admin),
            Method::PATCH,
            &format!("/api/groups/{}", group["id"]),
            Some(json!({ "member_ids": [amy_id] })),
        )
        .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let (status, body) = edit(json!({ "expression": "secret2" })).await;
    assert_eq!((status, &body["cascaded"]), (StatusCode::OK, &json!(0)));
    assert_eq!(t.get(&ben, &target).await["expression"], "(secret1)|(mine)");
}

/// 刪除會連同間接用到它的組合一起刪，詳情頁要先列出全部，也先說刪不刪得了。
#[tokio::test]
async fn detail_lists_everything_a_delete_would_take_along() {
    let t = TestApp::new().await;
    let admin = t.admin().await;
    let (_, amy) = t.member(&admin, "amy").await;
    let (_, ben) = t.member(&admin, "ben").await;
    let id = |v: Value| v["id"].as_i64().unwrap();
    let public =
        |theme: &str| json!({ "theme": theme, "expression": theme, "visibility": "public" });
    let a = id(t.create(&amy, public("a")).await);
    let b = id(t.create(&amy, public("b")).await);
    let direct = id(t
        .create(
            &amy,
            json!({ "theme": "直接", "logic": format!("#{a}|#{b}"), "visibility": "public" }),
        )
        .await);
    let indirect = id(t
        .create(
            &amy,
            json!({ "theme": "間接", "logic": format!("#{direct}!#{b}") }),
        )
        .await);
    let path = format!("/api/keywords/{a}");

    let detail = t.get(&amy, &path).await;
    assert_eq!(
        detail["dependents"],
        json!([{ "id": direct, "theme": "直接" }])
    );
    assert_eq!(
        detail["descendants"],
        json!([{ "id": direct, "theme": "直接" }, { "id": indirect, "theme": "間接" }])
    );
    assert_eq!(detail["cascade_blocked"], 0);

    // 別人的私人組合：只給編號，不給主題；而且會擋住刪除
    let hidden = id(t
        .create(
            &ben,
            json!({ "theme": "機密專案", "logic": format!("#{direct}|#{b}") }),
        )
        .await);
    let detail = t.get(&amy, &path).await;
    assert_eq!(
        detail["descendants"][2],
        json!({ "id": hidden, "theme": null })
    );
    assert_eq!(detail["cascade_blocked"], 1);
    let remove = format!("{path}?cascade=true");
    let (status, _) = t.call(Some(&amy), Method::DELETE, &remove, None).await;
    assert_eq!(status, StatusCode::CONFLICT);

    // 管理員刪得了，刪掉的數量和列出來的一致
    let detail = t.get(&admin, &path).await;
    assert_eq!(detail["cascade_blocked"], 0);
    let listed = detail["descendants"].as_array().unwrap().len();
    let (status, body) = t.call(Some(&admin), Method::DELETE, &remove, None).await;
    assert_eq!(
        (status, &body["deleted"]),
        (StatusCode::OK, &json!(listed + 1))
    );
}

/// 停住的組合：詳情說得出來，而且擁有者還是可以改主題、標籤和分享範圍。
#[tokio::test]
async fn owners_can_still_edit_a_frozen_combination() {
    let t = TestApp::new().await;
    let admin = t.admin().await;
    let (_, amy) = t.member(&admin, "amy").await;
    let (_, ben) = t.member(&admin, "ben").await;
    let id = |v: Value| v["id"].as_i64().unwrap();
    let public =
        |theme: &str| json!({ "theme": theme, "expression": theme, "visibility": "public" });
    let a = id(t.create(&amy, public("a")).await);
    let b = id(t.create(&ben, public("b")).await);
    let logic = format!("#{a}|#{b}");
    let combo = id(t
        .create(
            &ben,
            json!({ "theme": "組合", "logic": logic, "visibility": "public" }),
        )
        .await);
    let path = format!("/api/keywords/{combo}");
    assert_eq!(t.get(&ben, &path).await["frozen"], false);

    let source = format!("/api/keywords/{a}");
    let hide = Some(json!({ "visibility": "private" }));
    let (status, _) = t.call(Some(&amy), Method::PATCH, &source, hide).await;
    assert_eq!(status, StatusCode::OK);
    // 看的是擁有者看不看得到：amy 自己看得到 #a，這個組合一樣是停住的
    assert_eq!(t.get(&amy, &path).await["frozen"], true);
    let detail = t.get(&ben, &path).await;
    assert_eq!(detail["frozen"], true);
    assert_eq!(detail["refs"][0], json!({ "id": a, "theme": null }));

    let edit = json!({ "theme": "新名字", "tags": ["新標籤"], "visibility": "private" });
    let (status, body) = t.call(Some(&ben), Method::PATCH, &path, Some(edit)).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["keyword"]["theme"], "新名字");
    assert_eq!(body["keyword"]["expression"], "(a)|(b)");
    assert_eq!(body["keyword"]["logic"], logic);
}

/// 組合方式的預覽和存檔的判斷一致。
#[tokio::test]
async fn logic_preview_agrees_with_saving() {
    let t = TestApp::new().await;
    let admin = t.admin().await;
    let (_, amy) = t.member(&admin, "amy").await;
    let id = |v: Value| v["id"].as_i64().unwrap();
    let plain = |e: &str| json!({ "theme": format!("主題 {e}"), "expression": e });
    let a = id(t.create(&amy, plain("a|b")).await);
    let b = id(t.create(&amy, plain("c")).await);
    let secret = id(t.create(&admin, plain("secret")).await);
    let combo = id(t
        .create(
            &amy,
            json!({ "theme": "組合", "logic": format!("#{a}|#{b}") }),
        )
        .await);
    let above = id(t
        .create(
            &amy,
            json!({ "theme": "上層", "logic": format!("#{combo}!#{b}") }),
        )
        .await);
    let preview = |body: Value| t.call(Some(&amy), Method::POST, "/api/tools/logic", Some(body));

    let (status, body) = preview(json!({ "logic": format!("＃{a} ＆ {b}") })).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["valid"], true);
    assert_eq!(body["expression"], "(a|b)&(c)");
    assert_eq!(body["query_string"], r#"("a" OR "b") AND ("c")"#);
    assert_eq!(
        body["refs"],
        json!([{ "id": a, "theme": "主題 a|b" }, { "id": b, "theme": "主題 c" }])
    );
    assert!(!body["clauses"].as_array().unwrap().is_empty());

    for (logic, keyword_id) in [
        (format!("#{a}&#{a}"), None),
        (format!("#{a}&abc"), None),
        (format!("#{a} #{b}"), None),
        (format!("#{a}|"), None),
        (format!("#{a}|#{secret}"), None),
        (format!("#{a}|#{combo}"), Some(combo)),
        (format!("#{a}|#{above}"), Some(combo)),
    ] {
        let (status, body) = preview(json!({ "logic": logic, "keyword_id": keyword_id })).await;
        assert_eq!((status, &body["valid"]), (StatusCode::OK, &json!(false)));
        assert!(!body.to_string().contains("secret"), "{body}");
        let (method, path) = match keyword_id {
            Some(id) => (Method::PATCH, format!("/api/keywords/{id}")),
            None => (Method::POST, "/api/keywords".to_owned()),
        };
        let save = json!({ "theme": "x", "logic": logic });
        let (status, saved) = t.call(Some(&amy), method, &path, Some(save)).await;
        assert_eq!(status, StatusCode::BAD_REQUEST, "{logic}");
        assert_eq!(saved["error"], body["error"]["message"], "{logic}");
    }

    // 只能替自己的關鍵字預覽
    let other = json!({ "logic": format!("#{a}|#{b}"), "keyword_id": secret });
    assert_eq!(preview(other).await.0, StatusCode::NOT_FOUND);
    let anonymous = t
        .call(
            None,
            Method::POST,
            "/api/tools/logic",
            Some(json!({ "logic": "#1|#2" })),
        )
        .await;
    assert_eq!(anonymous.0, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn usernames_may_be_up_to_64_characters() {
    let t = TestApp::new().await;
    let admin = t.admin().await;
    let (_, _) = t.member(&admin, &"u".repeat(64)).await;
    let (status, body) = t
        .call(
            Some(&admin),
            Method::POST,
            "/api/users",
            Some(json!({ "username": "u".repeat(65), "password": PASSWORD })),
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "{body}");
}

/// 連動更新失敗的訊息不能說出改的人看不到的主題。
#[tokio::test]
async fn cascade_errors_do_not_name_combinations_the_editor_cannot_see() {
    let t = TestApp::new().await;
    let admin = t.admin().await;
    let (_, ben) = t.member(&admin, "ben").await;
    let public = |theme: &str| json!({ "theme": theme, "expression": "a", "visibility": "public" });
    let a = t.create(&admin, public("A")).await["id"].as_i64().unwrap();
    let b = t.create(&admin, public("B")).await["id"].as_i64().unwrap();
    let logic = format!("#{b}{}", format!("|#{a}").repeat(20));
    t.create(&ben, json!({ "theme": "機密專案", "logic": logic }))
        .await;
    let (status, body) = t
        .call(
            Some(&admin),
            Method::PATCH,
            &format!("/api/keywords/{a}"),
            Some(json!({ "expression": "x".repeat(4_000) })),
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "{body}");
    assert_eq!(body["error"], "這樣改的話，別人的一個組合關鍵字會太長");
}

#[tokio::test]
async fn csv_import_explains_a_file_that_is_not_utf8() {
    let t = TestApp::new().await;
    let admin = t.admin().await;
    let Session(cookie) = &admin;
    // 「主題」的 Big5 編碼：繁體中文版 Excel 預設存成的 CSV
    let big5 = b"\xA5\x44\xC3\x44,expression\r\na,b\r\n".to_vec();
    let req = Request::builder()
        .method(Method::POST)
        .uri("/api/keywords/import?dry_run=true")
        .header(header::COOKIE, cookie)
        .header(header::CONTENT_TYPE, "text/csv")
        .body(Body::from(big5))
        .unwrap();
    let (status, _, bytes) = t.send(req).await;
    let body: Value = serde_json::from_slice(&bytes).unwrap();
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert!(body["error"].as_str().unwrap().contains("UTF-8"), "{body}");
}

#[tokio::test]
async fn csv_import_is_all_or_nothing_and_export_round_trips() {
    let t = TestApp::new().await;
    let admin = t.admin().await;
    let import = |csv: &'static str| {
        Request::builder()
            .method(Method::POST)
            .uri("/api/keywords/import")
            .header(header::COOKIE, &admin.0)
            .header(header::CONTENT_TYPE, "text/csv")
            .body(Body::from(csv))
            .unwrap()
    };

    let (status, _, body) = t
        .send(import(
            "主題,關鍵字,分享範圍,標籤\n咖啡,咖啡|拿鐵,公開,飲料;熱門\n壞的,咖啡&&拿鐵,私人,\n也壞,a|b,隨便,\n",
        ))
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    let body: Value = serde_json::from_slice(&body).unwrap();
    assert_eq!(body["rows"].as_array().unwrap().len(), 2, "{body}");
    assert_eq!(body["rows"][0]["line"], 3);
    assert_eq!(body["rows"][1]["theme"], "也壞");
    assert_eq!(t.get(&admin, "/api/keywords").await["total"], 0);

    // 舊版平台的欄位名稱也認得；開頭有 BOM 也可以
    let (status, _, body) = t
        .send(import(
            "\u{feff}主題,關鍵字,是否分享（是/否）\n咖啡,咖啡|拿鐵,是\n\"茶, 各種\",\"紅茶|(無糖 綠茶 ~)\",否\n",
        ))
        .await;
    assert_eq!(status, StatusCode::OK, "{}", String::from_utf8_lossy(&body));
    assert_eq!(
        serde_json::from_slice::<Value>(&body).unwrap()["created"],
        2
    );
    let list = t.get(&admin, "/api/keywords?sort=theme").await;
    // 舊版的「是」只給同群組的人看，所以匯入成「群組」（2026-12-09 擁有者決定）
    assert_eq!(list["items"][0]["visibility"], "group");
    assert_eq!(list["items"][1]["theme"], "茶, 各種");
    assert_eq!(list["items"][1]["visibility"], "private");

    let (status, _, _) = t.send(import("名稱,內容\na,b\n")).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    let req = Request::builder()
        .uri("/api/keywords/export?sort=theme")
        .header(header::COOKIE, &admin.0)
        .body(Body::empty())
        .unwrap();
    let (status, headers, body) = t.send(req).await;
    assert_eq!(status, StatusCode::OK);
    assert!(headers[header::CONTENT_DISPOSITION]
        .to_str()
        .unwrap()
        .contains("keywords.csv"));
    let text = String::from_utf8(body).unwrap();
    let lines: Vec<&str> = text.trim_start_matches('\u{feff}').lines().collect();
    assert_eq!(lines[0], "主題,關鍵字,分享範圍,標籤,擁有者,query_string");
    assert_eq!(
        lines[1],
        r#"咖啡,咖啡|拿鐵,群組,,管理員,"""咖啡"" OR ""拿鐵""""#
    );
    assert_eq!(lines.len(), 3);
}

#[tokio::test]
async fn demo_data_builds_and_the_overview_counts_it() {
    let t = TestApp::new().await;
    let summary = demo::seed(&t.state, PASSWORD).await.unwrap();
    assert_eq!(summary.users, 4);
    assert!(
        demo::seed(&t.state, PASSWORD).await.is_err(),
        "只能建在空的資料庫"
    );

    let demo = t
        .sign_in(
            "/api/auth/login",
            json!({ "username": "demo", "password": PASSWORD }),
        )
        .await;
    let stats = t.get(&demo, "/api/stats").await;
    let total = stats["total"].as_i64().unwrap();
    assert!(total > 30 && total < summary.keywords as i64, "{stats}");
    assert_eq!(stats["monthly"].as_array().unwrap().len(), 12);
    let in_last_year: i64 = stats["monthly"]
        .as_array()
        .unwrap()
        .iter()
        .map(|m| m["count"].as_i64().unwrap())
        .sum();
    assert_eq!(in_last_year, total, "範例資料都落在最近 12 個月");
    assert_eq!(
        stats["mine"].as_i64().unwrap(),
        stats["mine_private"].as_i64().unwrap() + stats["mine_shared"].as_i64().unwrap()
    );
    assert!(stats["today"]["id"].is_i64());
    assert_eq!(stats["recent"].as_array().unwrap().len(), 6);
    assert_eq!(stats["favorites"], 5);

    let tags = t.get(&demo, "/api/tags").await;
    assert_eq!(tags[0]["name"], "飲料");

    let random = t.get(&demo, "/api/keywords/random").await;
    assert_ne!(random["visibility"], "private");

    // 兩層的組合有正確展開
    let list = t
        .get(&demo, "/api/keywords?kind=combination&page_size=100")
        .await;
    let nested = list["items"]
        .as_array()
        .unwrap()
        .iter()
        .find(|k| k["theme"] == "飲料全品類（去雜訊）")
        .unwrap();
    assert!(nested["expression"]
        .as_str()
        .unwrap()
        .starts_with("((珍珠奶茶|"));

    // 成員看不到別人的私人關鍵字
    let kevin = t
        .sign_in(
            "/api/auth/login",
            json!({ "username": "kevin", "password": PASSWORD }),
        )
        .await;
    let list = t.get(&kevin, "/api/keywords?q=%E5%9C%B0%E9%9C%87").await;
    assert_eq!(list["total"], 0);
}

#[tokio::test]
async fn overflowing_page_offset_returns_bad_request() {
    let t = TestApp::new().await;
    let admin = t.admin().await;
    let (status, _) = t
        .call(
            Some(&admin),
            Method::GET,
            "/api/keywords?page=9223372036854775807&page_size=100",
            None,
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    let list = t
        .get(&admin, "/api/keywords?page=9223372036854775807&page_size=1")
        .await;
    assert_eq!(list["items"], json!([]));
}

#[tokio::test]
async fn anatomy_uses_the_parser_and_requires_authentication() {
    let t = TestApp::new().await;
    let expression = "(tea|coffee)&shop!(paid ad ~5)";
    let body = Some(json!({"expression": expression}));
    let (status, _) = t
        .call(None, Method::POST, "/api/tools/check", body.clone())
        .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    let admin = t.admin().await;
    let (status, result) = t
        .call(Some(&admin), Method::POST, "/api/tools/check", body)
        .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(result["clauses"][2]["parent"], 0);
    assert_eq!(result["clauses"][2]["joiner"], "OR");
    assert_eq!(result["clauses"][4]["negated"], true);
    assert_eq!(result["clauses"][5]["slop"], 5);
    let (_, invalid) = t
        .call(
            Some(&admin),
            Method::POST,
            "/api/tools/check",
            Some(json!({"expression":"a&&b"})),
        )
        .await;
    assert_eq!(invalid["valid"], false);
    assert!(invalid.get("clauses").is_none());
}

#[tokio::test]
async fn simultaneous_setup_creates_exactly_one_admin() {
    let t = TestApp::new().await;
    let first = t.call(
        None,
        Method::POST,
        "/api/auth/setup",
        Some(json!({"username":"first", "password":PASSWORD})),
    );
    let second = t.call(
        None,
        Method::POST,
        "/api/auth/setup",
        Some(json!({"username":"second", "password":PASSWORD})),
    );
    let (a, b) = tokio::join!(first, second);
    let mut statuses = [a.0.as_u16(), b.0.as_u16()];
    statuses.sort();
    assert_eq!(statuses, [200, 409]);
    let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM users")
        .fetch_one(&t.state.db)
        .await
        .unwrap();
    assert_eq!(count, 1);
}

#[tokio::test]
async fn nested_combinations_are_validated_before_save_and_cascade() {
    let t = TestApp::new().await;
    let admin = t.admin().await;
    let nested = |depth| format!("{}tea{}", "(".repeat(depth), ")".repeat(depth));
    let left = t
        .create(&admin, json!({"theme":"nested", "expression":nested(127)}))
        .await;
    let right = t
        .create(&admin, json!({"theme":"other", "expression":"coffee"}))
        .await;
    let logic = format!("#{}|#{}", left["id"], right["id"]);
    let combination = t
        .create(&admin, json!({"theme":"combined", "logic":logic}))
        .await;
    let (status, _) = t
        .call(
            Some(&admin),
            Method::POST,
            "/api/keywords",
            Some(json!({"theme":"too deep", "logic":format!("({logic})")})),
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    let (status, _) = t
        .call(
            Some(&admin),
            Method::PATCH,
            &format!("/api/keywords/{}", left["id"]),
            Some(json!({"expression":nested(128)})),
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    let current = t
        .get(&admin, &format!("/api/keywords/{}", combination["id"]))
        .await;
    assert_eq!(current["expression"], combination["expression"]);
    let base = t
        .get(&admin, &format!("/api/keywords/{}", left["id"]))
        .await;
    assert_eq!(base["expression"], nested(127));
    let (status, body) = t
        .call(
            Some(&admin),
            Method::POST,
            "/api/tools/check",
            Some(json!({"expression":nested(10_000)})),
        )
        .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["valid"], false);
}

/// 送一份 CSV 到匯入；`dry_run` 時只要預覽。
async fn import_csv(
    t: &TestApp,
    session: &Session,
    csv: &str,
    dry_run: bool,
) -> (StatusCode, Value) {
    let uri = if dry_run {
        "/api/keywords/import?dry_run=true"
    } else {
        "/api/keywords/import"
    };
    let req = Request::builder()
        .method(Method::POST)
        .uri(uri)
        .header(header::COOKIE, &session.0)
        .header(header::CONTENT_TYPE, "text/csv")
        .body(Body::from(csv.to_owned()))
        .unwrap();
    let (status, _, body) = t.send(req).await;
    (status, serde_json::from_slice(&body).unwrap())
}

async fn export_csv(t: &TestApp, session: &Session, query: &str) -> String {
    let req = Request::builder()
        .uri(format!("/api/keywords/export{query}"))
        .header(header::COOKIE, &session.0)
        .body(Body::empty())
        .unwrap();
    let (status, _, body) = t.send(req).await;
    assert_eq!(status, StatusCode::OK);
    String::from_utf8(body).unwrap()
}

#[tokio::test]
async fn csv_preview_counts_sharing_and_warns_when_the_importer_has_no_group() {
    let t = TestApp::new().await;
    let admin = t.admin().await;
    let (amy_id, amy) = t.member(&admin, "amy").await;
    let csv = "主題,關鍵字,是否分享（是/否）,標籤\n\
               咖啡,咖啡|拿鐵,是,飲料;熱門\n\
               紅茶,紅茶|奶茶,否,飲料\n\
               空白,空白|留白,,\n";
    let mixed = "主題,關鍵字,分享範圍,標籤\n公開,a|b,公開,熱門\n群組,c|d,群組,\n";

    // 預覽：數量、標籤和沒有群組的提醒都在，但什麼都沒寫入
    let (status, preview) = import_csv(&t, &amy, csv, true).await;
    assert_eq!(status, StatusCode::OK, "{preview}");
    assert_eq!(preview["dry_run"], true);
    assert_eq!(preview["rows"], 3);
    assert_eq!(
        preview["visibility"],
        json!({ "private": 2, "group": 1, "public": 0 })
    );
    assert_eq!(
        preview["tags"],
        json!([{ "name": "飲料", "count": 2 }, { "name": "熱門", "count": 1 }])
    );
    assert_eq!(preview["tag_total"], 2);
    assert_eq!(preview["groups"], json!([]));
    assert_eq!(preview["warnings"][0]["code"], "no_group");
    assert!(preview["warnings"][0]["message"]
        .as_str()
        .unwrap()
        .contains("1 筆「群組」"));
    assert_eq!(t.get(&amy, "/api/keywords").await["total"], 0);

    // 只有私人和公開時不需要提醒
    let (_, preview) = import_csv(
        &t,
        &amy,
        "主題,關鍵字,分享範圍\n公開,a|b,公開\n私人,c,私人\n",
        true,
    )
    .await;
    assert_eq!(preview["warnings"], json!([]));

    // 預覽一樣是全部或全不：有一列錯就回 400 和每一列的問題
    let (status, body) = import_csv(
        &t,
        &amy,
        "主題,關鍵字,分享範圍,標籤\n好的,a|b,公開,\n壞的,a&&b,私人,\n怪的,c,隨便,\n",
        true,
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "{body}");
    assert_eq!(body["rows"].as_array().unwrap().len(), 2);
    assert_eq!(body["rows"][0]["line"], 3);
    assert_eq!(t.get(&amy, "/api/keywords").await["total"], 0);

    // 加進群組之後，預覽列出會看到的群組，不再提醒
    let (status, _) = t
        .call(
            Some(&admin),
            Method::POST,
            "/api/groups",
            Some(json!({ "name": "研究", "member_ids": [amy_id] })),
        )
        .await;
    assert_eq!(status, StatusCode::OK);
    let (_, preview) = import_csv(&t, &amy, mixed, true).await;
    assert_eq!(preview["groups"], json!(["研究"]));
    assert_eq!(preview["warnings"], json!([]));
    assert_eq!(
        preview["visibility"],
        json!({ "private": 0, "group": 1, "public": 1 })
    );

    // 真的匯入：舊版的「是」是群組，「否」和空白是私人；新的寫法照舊
    let (status, body) = import_csv(&t, &amy, csv, false).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["created"], 3);
    let (status, body) = import_csv(&t, &amy, mixed, false).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let list = t.get(&amy, "/api/keywords?sort=theme&page_size=100").await;
    let sharing: Vec<(String, String)> = list["items"]
        .as_array()
        .unwrap()
        .iter()
        .map(|k| {
            (
                k["theme"].as_str().unwrap().to_owned(),
                k["visibility"].as_str().unwrap().to_owned(),
            )
        })
        .collect();
    let expected = [
        ("公開", "public"),
        ("咖啡", "group"),
        ("空白", "private"),
        ("紅茶", "private"),
        ("群組", "group"),
    ];
    for (theme, visibility) in expected {
        assert!(
            sharing.contains(&(theme.to_owned(), visibility.to_owned())),
            "{theme} → {visibility}: {sharing:?}"
        );
    }
}

#[tokio::test]
async fn csv_export_and_import_round_trip_sharing_and_tags() {
    let t = TestApp::new().await;
    let admin = t.admin().await;
    let (_, ben) = t.member(&admin, "ben").await;
    let originals = [
        ("私人筆記", "咖啡|拿鐵", "private", vec!["飲料"]),
        (
            "團隊共用",
            "(手搖 飲料 ~5)|手搖杯",
            "group",
            vec!["飲料", "通路"],
        ),
        ("大家都看", "\"引號\"|逗號,也行", "public", vec![]),
    ];
    for (theme, expression, visibility, tags) in &originals {
        t.create(
            &admin,
            json!({ "theme": theme, "expression": expression, "visibility": visibility, "tags": tags }),
        )
        .await;
    }

    let text = export_csv(&t, &admin, "?sort=theme").await;
    assert!(text.starts_with('\u{feff}'));
    for label in ["私人", "群組", "公開"] {
        assert!(
            text.contains(&format!(",{label},")),
            "{label} missing: {text}"
        );
    }

    // 另一個人把匯出的檔案原封不動匯入：主題、語法、分享範圍和標籤都一樣
    let (status, body) = import_csv(&t, &ben, &text, false).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["created"], 3);
    let mine = t
        .get(&ben, "/api/keywords?scope=mine&sort=theme&page_size=100")
        .await;
    let items = mine["items"].as_array().unwrap();
    assert_eq!(items.len(), 3);
    for (theme, expression, visibility, tags) in &originals {
        let item = items
            .iter()
            .find(|k| k["theme"] == *theme)
            .unwrap_or_else(|| panic!("{theme} missing"));
        assert_eq!(item["expression"], *expression);
        assert_eq!(item["visibility"], *visibility);
        let mut got: Vec<&str> = item["tags"]
            .as_array()
            .unwrap()
            .iter()
            .map(|t| t.as_str().unwrap())
            .collect();
        got.sort_unstable();
        let mut want = tags.clone();
        want.sort_unstable();
        assert_eq!(got, want, "{theme}");
    }

    // 標籤不能有分號，否則匯出再匯入會被拆成兩個
    let (status, body) = t
        .call(
            Some(&admin),
            Method::POST,
            "/api/keywords",
            Some(json!({ "theme": "x", "expression": "x", "tags": ["a;b"] })),
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "{body}");
}

#[tokio::test]
async fn list_and_export_filter_by_visibility() {
    let t = TestApp::new().await;
    let admin = t.admin().await;
    for (theme, visibility) in [("甲", "private"), ("乙", "group"), ("丙", "public")] {
        t.create(
            &admin,
            json!({ "theme": theme, "expression": theme, "visibility": visibility }),
        )
        .await;
    }
    for (visibility, theme) in [("private", "甲"), ("group", "乙"), ("public", "丙")] {
        let list = t
            .get(&admin, &format!("/api/keywords?visibility={visibility}"))
            .await;
        assert_eq!(list["total"], 1, "{visibility}");
        assert_eq!(list["items"][0]["theme"], theme);
    }
    assert_eq!(t.get(&admin, "/api/keywords").await["total"], 3);
    let text = export_csv(&t, &admin, "?visibility=group").await;
    assert_eq!(
        text.trim_start_matches('\u{feff}').lines().count(),
        2,
        "{text}"
    );
    assert!(text.contains("乙,乙,群組"));
    let (status, _) = t
        .call(
            Some(&admin),
            Method::GET,
            "/api/keywords?visibility=team",
            None,
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
}

#[tokio::test]
async fn group_changes_are_atomic_and_members_show_who_can_sign_in() {
    let t = TestApp::new().await;
    let admin = t.admin().await;
    let (amy_id, _) = t.member(&admin, "amy").await;
    let (ben_id, _) = t.member(&admin, "ben").await;

    // 名單裡有不存在的帳號：群組不會只建一半
    let (status, _) = t
        .call(
            Some(&admin),
            Method::POST,
            "/api/groups",
            Some(json!({ "name": "半成品", "member_ids": [amy_id, 9999] })),
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(t.get(&admin, "/api/groups").await, json!([]));

    let (status, group) = t
        .call(
            Some(&admin),
            Method::POST,
            "/api/groups",
            Some(json!({ "name": "研究", "member_ids": [amy_id, ben_id] })),
        )
        .await;
    assert_eq!(status, StatusCode::OK, "{group}");
    let id = group["id"].as_i64().unwrap();

    // 改名加上錯的名單：名字和名單都維持原樣
    let (status, _) = t
        .call(
            Some(&admin),
            Method::PATCH,
            &format!("/api/groups/{id}"),
            Some(json!({ "name": "新名字", "member_ids": [amy_id, 9999] })),
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    let groups = t.get(&admin, "/api/groups").await;
    assert_eq!(groups[0]["name"], "研究");
    assert_eq!(groups[0]["members"].as_array().unwrap().len(), 2);

    // 停用的人還在名單上，但標成不能登入
    let (status, _) = t
        .call(
            Some(&admin),
            Method::PATCH,
            &format!("/api/users/{ben_id}"),
            Some(json!({ "disabled": true })),
        )
        .await;
    assert_eq!(status, StatusCode::OK);
    let groups = t.get(&admin, "/api/groups").await;
    let active: Vec<(String, bool)> = groups[0]["members"]
        .as_array()
        .unwrap()
        .iter()
        .map(|m| {
            (
                m["username"].as_str().unwrap().to_owned(),
                m["active"].as_bool().unwrap(),
            )
        })
        .collect();
    assert!(active.contains(&("amy".to_owned(), true)), "{active:?}");
    assert!(active.contains(&("ben".to_owned(), false)), "{active:?}");
}
