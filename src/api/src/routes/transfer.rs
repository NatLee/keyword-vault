//! CSV 匯入和匯出。

use std::collections::BTreeMap;

use axum::{
    body::Bytes,
    extract::{rejection::BytesRejection, Query, State},
    http::{header, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use serde::Deserialize;
use serde_json::{json, Value};

use super::keywords::{
    self, hydrate, push_filters, push_order, select, KeywordRow, ListParams, NewKeyword,
};
use crate::{
    auth::CurrentUser,
    db,
    error::{AppError, AppResult},
    state::AppState,
    syntax,
};

const MAX_IMPORT_ROWS: usize = 2_000;
const MAX_EXPORT_ROWS: i64 = 10_000;
/// 預覽最多列出幾個標籤（`tag_total` 是全部的數量）
const MAX_PREVIEW_TAGS: usize = 20;

fn column(name: &str) -> Option<&'static str> {
    match name
        .trim()
        .trim_start_matches('\u{feff}')
        .to_lowercase()
        .as_str()
    {
        "theme" | "主題" => Some("theme"),
        "expression" | "keywords" | "關鍵字" => Some("expression"),
        "visibility" | "分享範圍" | "是否分享（是/否）" | "是否分享" => {
            Some("visibility")
        }
        "tags" | "標籤" => Some("tags"),
        _ => None,
    }
}

/// 分享範圍的寫法。舊版平台的「是否分享」只有是／否：它的「是」只給同群組的人看，
/// 所以對應到「群組」；「否」和空白是「私人」。
fn visibility(text: &str) -> Result<&'static str, String> {
    match text.trim().to_lowercase().as_str() {
        "" | "private" | "私人" | "否" => Ok("private"),
        "group" | "群組" | "是" => Ok("group"),
        "public" | "公開" => Ok("public"),
        other => Err(format!(
            "看不懂分享範圍「{other}」，請用 私人、群組 或 公開"
        )),
    }
}

/// CSV 裡的一列：第幾列（含欄位名稱那一列），以及要新增的關鍵字或這一列的問題。
struct Row {
    line: usize,
    theme: String,
    keyword: Result<NewKeyword, String>,
}

/// 讀 CSV。欄位名稱、列數和讀不懂的內容是整份的錯，直接回錯；分享範圍寫錯算那一列的問題。
fn read_rows(body: &str) -> AppResult<Vec<Row>> {
    let mut reader = csv::ReaderBuilder::new()
        .flexible(true)
        .trim(csv::Trim::All)
        .from_reader(body.as_bytes());
    let headers: Vec<Option<&str>> = reader
        .headers()
        .map_err(|e| AppError::bad(format!("讀不懂這個 CSV：{e}")))?
        .iter()
        .map(column)
        .collect();
    let index = |name: &str| headers.iter().position(|h| *h == Some(name));
    let (Some(theme_at), Some(expression_at)) = (index("theme"), index("expression")) else {
        return Err(AppError::bad(
            "CSV 的第一列要有「主題」和「關鍵字」兩個欄位",
        ));
    };
    let (visibility_at, tags_at) = (index("visibility"), index("tags"));

    let mut rows = Vec::new();
    for (i, record) in reader.records().enumerate() {
        // 第一列是欄位名稱，所以資料從第 2 列開始
        let line = i + 2;
        if i >= MAX_IMPORT_ROWS {
            return Err(AppError::bad(format!("一次最多匯入 {MAX_IMPORT_ROWS} 列")));
        }
        let record = record.map_err(|e| AppError::bad(format!("第 {line} 列讀不懂：{e}")))?;
        if record.iter().all(str::is_empty) {
            continue;
        }
        let field = |at: Option<usize>| at.and_then(|at| record.get(at)).unwrap_or_default();
        let theme = field(Some(theme_at)).to_owned();
        let keyword = visibility(field(visibility_at)).map(|visibility| NewKeyword {
            theme: theme.clone(),
            expression: Some(field(Some(expression_at)).to_owned()),
            logic: None,
            visibility: visibility.to_owned(),
            tags: field(tags_at)
                .split([';', '；'])
                .map(str::to_owned)
                .collect(),
        });
        rows.push(Row {
            line,
            theme,
            keyword,
        });
    }
    Ok(rows)
}

/// 有問題的列：回 400，一筆都不寫入。
fn rejected(problems: Vec<Value>) -> Response {
    let body = json!({
        "error": format!("有 {} 列有問題，這次沒有匯入任何關鍵字", problems.len()),
        "rows": problems,
    });
    (StatusCode::BAD_REQUEST, Json(body)).into_response()
}

#[derive(Deserialize, Default)]
pub struct ImportParams {
    /// `true`：只檢查、回預覽，不寫入任何東西
    #[serde(default)]
    pub dry_run: bool,
}

/// 匯入預覽：每一列都照真的匯入那樣檢查，但不寫入。
/// 回傳列數、各分享範圍的數量、標籤，以及要注意的地方。
async fn preview(state: &AppState, user: &CurrentUser, rows: Vec<Row>) -> AppResult<Response> {
    let mut problems = Vec::new();
    let mut counts: BTreeMap<&str, i64> = [("private", 0), ("group", 0), ("public", 0)]
        .into_iter()
        .collect();
    let mut tags: BTreeMap<String, i64> = BTreeMap::new();
    let mut total = 0;
    for row in rows {
        let checked = row.keyword.map_err(AppError::bad).and_then(|new| {
            keywords::check_fields(&new, state.config.default_slop).map(|c| (new.visibility, c))
        });
        match checked {
            Ok((visibility, checked)) => {
                total += 1;
                if let Some(count) = counts.get_mut(visibility.as_str()) {
                    *count += 1;
                }
                for tag in checked.tags {
                    *tags.entry(tag).or_default() += 1;
                }
            }
            Err(AppError::BadRequest(message)) => {
                problems.push(json!({ "line": row.line, "theme": row.theme, "message": message }));
            }
            Err(other) => return Err(other),
        }
    }
    if !problems.is_empty() {
        return Ok(rejected(problems));
    }

    // 「群組」只給和擁有者同一個群組的人看；匯入的人不在任何群組時要先說清楚
    let groups: Vec<String> = sqlx::query_scalar(
        "SELECT g.name FROM user_groups g JOIN group_members m ON m.group_id = g.id
         WHERE m.user_id = ? ORDER BY g.name",
    )
    .bind(user.id)
    .fetch_all(&state.db)
    .await?;
    let group_rows = counts["group"];
    let mut warnings = Vec::new();
    if group_rows > 0 && groups.is_empty() {
        warnings.push(json!({
            "code": "no_group",
            "message": format!(
                "你還不在任何群組裡：這 {group_rows} 筆「群組」語法在管理員把你加進群組之前，只有你看得到。"
            ),
        }));
    }
    let mut tags: Vec<(String, i64)> = tags.into_iter().collect();
    tags.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
    let tag_total = tags.len();
    Ok(Json(json!({
        "dry_run": true,
        "rows": total,
        "visibility": counts,
        "tags": tags
            .into_iter()
            .take(MAX_PREVIEW_TAGS)
            .map(|(name, count)| json!({ "name": name, "count": count }))
            .collect::<Vec<_>>(),
        "tag_total": tag_total,
        "groups": groups,
        "warnings": warnings,
    }))
    .into_response())
}

/// 匯入 CSV（請求的內容就是 CSV 文字）。只要有一列不對，整份都不匯入。
/// 加上 `?dry_run=true` 只回預覽，不寫入。
///
/// 欄位：`主題`、`關鍵字`，以及選填的 `分享範圍`（私人／群組／公開）和 `標籤`（用 `;` 分隔）。
pub async fn import(
    State(state): State<AppState>,
    user: CurrentUser,
    Query(params): Query<ImportParams>,
    body: Result<Bytes, BytesRejection>,
) -> AppResult<Response> {
    let body = body.map_err(|e| match e.status() {
        StatusCode::PAYLOAD_TOO_LARGE => AppError::bad("CSV 檔案太大了，請分成幾份匯入"),
        _ => AppError::bad("讀不到上傳的檔案，請再試一次"),
    })?;
    let text = std::str::from_utf8(&body).map_err(|_| {
        AppError::bad(
            "這個檔案不是 UTF-8 編碼。用 Excel 的話，另存新檔時請選「CSV UTF-8（逗號分隔）」",
        )
    })?;
    let rows = read_rows(text)?;
    if params.dry_run {
        return preview(&state, &user, rows).await;
    }

    let now = db::now();
    let mut tx = db::begin_write(&state.db).await?;
    let mut created = 0;
    let mut problems = Vec::new();
    for row in rows {
        let result = match row.keyword {
            Ok(new) => keywords::insert(&mut tx, user.id, state.config.default_slop, new, &now)
                .await
                .map(|_| ()),
            Err(message) => Err(AppError::bad(message)),
        };
        match result {
            Ok(()) => created += 1,
            Err(AppError::BadRequest(message)) => {
                problems.push(json!({ "line": row.line, "theme": row.theme, "message": message }));
            }
            Err(other) => return Err(other),
        }
    }
    if !problems.is_empty() {
        // tx 在這裡被丟掉，等於 rollback
        return Ok(rejected(problems));
    }
    tx.commit().await?;
    Ok(Json(json!({ "created": created })).into_response())
}

/// 匯出成 CSV。篩選條件和列表一樣；多一欄編譯好的 query_string。
pub async fn export(
    State(state): State<AppState>,
    user: CurrentUser,
    Query(params): Query<ListParams>,
) -> AppResult<Response> {
    let mut qb = select(user.id);
    push_filters(&mut qb, &user, &params)?;
    push_order(&mut qb, params.sort.as_deref())?;
    qb.push(" LIMIT ").push_bind(MAX_EXPORT_ROWS);
    let rows = qb
        .build_query_as::<KeywordRow>()
        .fetch_all(&state.db)
        .await?;
    let items = hydrate(&state.db, &user, rows).await?;

    let mut writer = csv::Writer::from_writer(Vec::new());
    writer.write_record([
        "主題",
        "關鍵字",
        "分享範圍",
        "標籤",
        "擁有者",
        "query_string",
    ])?;
    for item in items {
        let query_string = syntax::compile(&item.expression, state.config.default_slop, true)
            .map(|c| c.query_string)
            .unwrap_or_default();
        let visibility = match item.visibility.as_str() {
            "public" => "公開",
            "group" => "群組",
            _ => "私人",
        };
        writer.write_record([
            item.theme.as_str(),
            item.expression.as_str(),
            visibility,
            item.tags.join(";").as_str(),
            item.owner.display_name.as_str(),
            query_string.as_str(),
        ])?;
    }
    // 開頭加 BOM，Excel 才會用 UTF-8 開
    let mut body = b"\xEF\xBB\xBF".to_vec();
    body.extend(writer.into_inner().map_err(|e| anyhow::anyhow!("{e}"))?);
    Ok((
        [
            (header::CONTENT_TYPE, "text/csv; charset=utf-8"),
            (
                header::CONTENT_DISPOSITION,
                "attachment; filename=\"keywords.csv\"",
            ),
        ],
        body,
    )
        .into_response())
}
