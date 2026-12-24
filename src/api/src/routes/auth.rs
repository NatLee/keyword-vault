use access_kit::ClientAddr;
use axum::{
    extract::{FromRequestParts, State},
    http::{header, request::Parts, HeaderMap},
    response::{IntoResponse, Response},
    Json,
};
use serde::Deserialize;
use serde_json::{json, Value};

use crate::{
    auth::{self, CurrentUser},
    error::{AppError, AppResult},
    state::AppState,
};

/// 對方是誰：登入次數限制，和第一次設定能不能免權杖。
pub struct Client {
    addr: ClientAddr,
    /// 從這台機器直接連進來，沒有經過任何代理
    direct_loopback: bool,
}

impl FromRequestParts<AppState> for Client {
    type Rejection = std::convert::Infallible;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let peer = access_kit::socket_peer(&parts.extensions);
        Ok(Self {
            addr: state.config.clients.resolve(&parts.headers, peer),
            direct_loopback: access_kit::is_direct_loopback(&parts.headers, peer),
        })
    }
}

#[derive(sqlx::FromRow)]
struct LoginRow {
    id: i64,
    username: String,
    display_name: String,
    role: String,
    password_hash: String,
    disabled: i64,
    account_status: String,
    password_login_enabled: bool,
}

async fn user_count(state: &AppState) -> AppResult<i64> {
    Ok(sqlx::query_scalar("SELECT COUNT(*) FROM users")
        .fetch_one(&state.db)
        .await?)
}

/// 前端一開始問的：要不要先建立管理員、現在是誰登入。
pub async fn state(
    State(state): State<AppState>,
    client: Client,
    headers: HeaderMap,
) -> AppResult<Json<Value>> {
    let user = auth::optional_user(&state.db, &headers).await?;
    let required = user_count(&state).await? == 0;
    Ok(Json(json!({
        "setup_required": required,
        "setup_token_required": required && !client.direct_loopback,
        "setup_token_configured": required && state.config.setup_token.is_some(),
        "user": user,
    })))
}

async fn signed_in(state: &AppState, user: CurrentUser) -> AppResult<Response> {
    let token = auth::create_session(&state.db, user.id).await?;
    let cookie = auth::session_cookie(&token, state.config.cookie_secure);
    Ok(([(header::SET_COOKIE, cookie)], Json(user)).into_response())
}

#[derive(Deserialize)]
pub struct SetupBody {
    setup_token: Option<String>,
    username: String,
    display_name: Option<String>,
    password: String,
}

/// 第一次使用：建立管理員。已經有帳號之後這個 API 就關掉。
pub async fn setup(
    State(state): State<AppState>,
    client: Client,
    Json(body): Json<SetupBody>,
) -> AppResult<Response> {
    if user_count(&state).await? > 0 {
        return Err(AppError::conflict("已經設定過了，請直接登入"));
    }
    if !client.direct_loopback
        && !state.config.setup_token.as_ref().is_some_and(|expected| {
            body.setup_token
                .as_deref()
                .is_some_and(|candidate| expected.matches(candidate))
        })
    {
        return Err(AppError::forbidden(
            "首次管理員設定需要本機 loopback 連線，或有效的部署設定代碼",
        ));
    }
    let user =
        crate::setup::create_admin(&state.db, &body.username, body.display_name, body.password)
            .await?;
    signed_in(&state, user).await
}

#[derive(Deserialize)]
pub struct LoginBody {
    username: String,
    password: String,
}

fn login_error(error: access_kit::AccessError) -> AppError {
    auth::password_error(error, "登入失敗太多次，請 5 分鐘後再試")
}

pub async fn login(
    State(state): State<AppState>,
    client: Client,
    Json(body): Json<LoginBody>,
) -> AppResult<Response> {
    let username = body.username.trim().to_lowercase();
    // 先記一次再去查帳號、算雜湊；密碼對了才會退回
    let attempt = state
        .login_guard
        .attempt(client.addr, &username)
        .map_err(login_error)?;
    let row = sqlx::query_as::<_, LoginRow>(
        "SELECT id, username, display_name, role, password_hash, disabled, account_status, password_login_enabled FROM users WHERE username = ?",
    )
    .bind(&username)
    .fetch_optional(&state.db)
    .await?;
    // 帳號不存在或沒有密碼登入時一樣會花時間算一次，回應時間才不會洩漏帳號存不存在
    let stored = row
        .as_ref()
        .filter(|row| row.password_login_enabled)
        .map(|row| row.password_hash.clone());
    let ok = attempt
        .verify(body.password, stored)
        .await
        .map_err(login_error)?;
    let Some(row) = row.filter(|_| ok) else {
        return Err(AppError::Unauthorized("帳號或密碼不對".into()));
    };
    if row.account_status != "active" {
        return Err(AppError::forbidden(if row.account_status == "pending" {
            "帳號正等待管理員審核"
        } else {
            "帳號申請已被拒絕"
        }));
    }
    if row.disabled != 0 {
        return Err(AppError::forbidden("這個帳號已經停用"));
    }
    let user = CurrentUser {
        id: row.id,
        username: row.username,
        display_name: row.display_name,
        role: row.role,
    };
    signed_in(&state, user).await
}

pub async fn logout(State(state): State<AppState>, headers: HeaderMap) -> AppResult<Response> {
    auth::delete_session(&state.db, &headers).await?;
    let cookie = auth::clear_cookie(state.config.cookie_secure);
    Ok(([(header::SET_COOKIE, cookie)], Json(json!({ "ok": true }))).into_response())
}

#[derive(Deserialize)]
pub struct MeBody {
    display_name: String,
}

pub async fn update_me(
    State(state): State<AppState>,
    mut user: CurrentUser,
    Json(body): Json<MeBody>,
) -> AppResult<Json<CurrentUser>> {
    user.display_name = auth::clean_display_name(&body.display_name)?;
    sqlx::query("UPDATE users SET display_name = ? WHERE id = ?")
        .bind(&user.display_name)
        .bind(user.id)
        .execute(&state.db)
        .await?;
    Ok(Json(user))
}

#[derive(Deserialize)]
pub struct PasswordBody {
    current_password: String,
    new_password: String,
}

pub async fn change_password(
    State(state): State<AppState>,
    user: CurrentUser,
    client: Client,
    headers: HeaderMap,
    Json(body): Json<PasswordBody>,
) -> AppResult<Json<Value>> {
    // 拿到別人的 session 也不能在這裡一直猜密碼
    let limited = |error| auth::password_error(error, "密碼錯誤太多次，請 5 分鐘後再試");
    let attempt = state
        .login_guard
        .attempt(client.addr, &user.username)
        .map_err(limited)?;
    let hash: String = sqlx::query_scalar("SELECT password_hash FROM users WHERE id = ?")
        .bind(user.id)
        .fetch_one(&state.db)
        .await?;
    if !attempt
        .verify(body.current_password, Some(hash))
        .await
        .map_err(limited)?
    {
        return Err(AppError::bad("目前的密碼不對"));
    }
    auth::set_password(&state.db, user.id, &body.new_password).await?;
    // 其他裝置上的登入全部失效，這個瀏覽器留著
    let current = auth::read_cookie(&headers, auth::COOKIE_NAME);
    auth::delete_sessions_of(&state.db, user.id, current.as_deref()).await?;
    Ok(Json(json!({ "ok": true })))
}
