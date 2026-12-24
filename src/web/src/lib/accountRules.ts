/**
 * 帳號和顯示名稱的規則。首次建立管理員、自行註冊、管理員新增帳號和改自己的名字都用這一份；
 * 後端（`auth::validate_username`、`auth::clean_display_name` 與 access-kit 的註冊）檢查的是同一個範圍。
 * 密碼的規則在 passwordRules.ts。
 */
export const USERNAME_MAX = 64;
export const USERNAME_HINT = `3 到 ${USERNAME_MAX} 個字元：英文字母、數字、. _ -`;
export const USERNAME_ERROR = `帳號要 3 到 ${USERNAME_MAX} 個字元，只能用英文字母、數字和 . _ -`;

export function usernameOk(username: string): boolean {
  return /^[A-Za-z0-9._-]{3,64}$/.test(username);
}

export const DISPLAY_NAME_MAX = 100;
export const DISPLAY_NAME_ERROR = `顯示名稱最多 ${DISPLAY_NAME_MAX} 個字元`;

export function displayNameOk(name: string): boolean {
  return [...name].length <= DISPLAY_NAME_MAX;
}
