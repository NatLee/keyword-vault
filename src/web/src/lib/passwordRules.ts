/**
 * 所有密碼共用一條規則：8 到 200 個字元，以字元算、不是位元組。
 * 首次建立管理員、自行註冊、改自己的密碼、管理員新增或重設帳號都用這一份（2026-12-09 擁有者決定）。
 * 後端（`auth::validate_password` 與 access-kit 的註冊）檢查的是同一個範圍。
 */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 200;

/** 欄位下方的提示 */
export const PASSWORD_HINT = `${PASSWORD_MIN} 到 ${PASSWORD_MAX} 個字元。`;

/** 長度不對時的錯誤訊息 */
export const PASSWORD_LENGTH_ERROR = `密碼需為 ${PASSWORD_MIN} 到 ${PASSWORD_MAX} 個字元`;

/** 以字元（Unicode code point）計算長度，和後端的 `chars().count()` 一致。 */
export function passwordLength(password: string): number {
  return [...password].length;
}

export function passwordLengthOk(password: string): boolean {
  const length = passwordLength(password);
  return length >= PASSWORD_MIN && length <= PASSWORD_MAX;
}
