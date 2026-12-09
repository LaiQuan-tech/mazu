/**
 * 聯絡電話格式（2026-12-09 廟方：「用官網報名，但是無法透過 LINE 帳號或手機號碼聯絡信眾」）。
 *
 * 原本只有法會、志工兩張表檢查格式，點燈／祈福／問事／捐獻／修復／遷址／緊急祈願燈與會員中心
 * 都只擋「沒填」，打「1」「無」也送得出去，廟方就聯絡不到人。全站共用這一支，不要各寫一套。
 *
 * - 台灣：0 開頭、共 9～10 碼（手機 09xxxxxxxx、市話 02-xxxxxxxx），橫線空白括號都可以。
 * - 海外：+ 開頭、8～15 碼（國碼＋號碼），不然海外信眾會被擋在外面。
 * 只擋在前端、資料庫不加 CHECK：舊資料有不合格式的，加了會讓後台改那幾筆時存不進去。
 */
export const isValidPhone = (raw: string | null | undefined): boolean => {
  const s = (raw ?? '').trim();
  if (!s) return false;
  const digits = s.replace(/\D/g, '');
  if (s.startsWith('+')) return digits.length >= 8 && digits.length <= 15;
  // 手機一定 10 碼（少打一碼最常見）；市話含區碼 9～10 碼
  if (digits.startsWith('09')) return digits.length === 10;
  return /^0\d{8,9}$/.test(digits);
};

export const PHONE_FORMAT_HINT = '請填寫正確的電話號碼（例：0912345678 或 02-12345678；海外請以 + 國碼開頭）';
