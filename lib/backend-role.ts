// 後台 API 的角色檢查（2026-12-19 後台權限六組）。
//
// 從前只看「在不在 admin_profiles」，有了會計／活動／小編三組之後那樣不夠：
// 寄信、群發、看提醒名單都會碰到信眾的聯絡方式，這三組不能用。
// 前端把按鈕藏起來不算數，一定要在這裡擋。新增會碰個資的 API 一律用 canContact()。

type Rows = unknown;
const roleOf = (rows: Rows): string => (Array.isArray(rows) ? String((rows[0] as { role?: string } | undefined)?.role ?? '') : '');

/** 管理、行政、財務：可以聯絡信眾（同資料庫的 is_admin()） */
export const canContact = (rows: Rows): boolean => ['admin', 'staff', 'finance'].includes(roleOf(rows));
/** 上面三組加小編：改完常見問題要能按「重新發布」 */
export const canRepublish = (rows: Rows): boolean => canContact(rows) || roleOf(rows) === 'editor';
