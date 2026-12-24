use std::sync::{Arc, OnceLock};

use access_kit::LoginGuard;
use sqlx::SqlitePool;

use crate::config::Config;

pub type AppState = Arc<Inner>;

pub struct Inner {
    pub db: SqlitePool,
    pub config: Config,
    /// 所有要核對密碼的地方共用這一個
    pub login_guard: LoginGuard,
    pub access: OnceLock<access_kit::AccessKit>,
    pub analyzer: Arc<crate::analysis::Analyzer>,
    pub analysis_slots: Arc<tokio::sync::Semaphore>,
}

impl Inner {
    pub fn new(db: SqlitePool, config: Config, analyzer: Arc<crate::analysis::Analyzer>) -> Self {
        Self {
            db,
            config,
            login_guard: LoginGuard::default(),
            access: OnceLock::new(),
            analyzer,
            analysis_slots: Arc::new(tokio::sync::Semaphore::new(2)),
        }
    }
}
