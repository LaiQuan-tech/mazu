/**
 * 部署切換的幾秒內，頁面的程式檔可能回 404；/assets/ 又設成快取一年，瀏覽器連 404 都存起來，那個人之後每次開都是空白頁
 * （2026-12-21 上線環島分享按鈕時實際遇到）。載入失敗就跳過快取重抓、再重新整理一次；一分鐘內不重複，避免無限重整。
 */
const KEY = 'asset-recovery-at';

const recover = async (message: string) => {
  const urls = new Set<string>();
  document.querySelectorAll<HTMLLinkElement>('link[rel="modulepreload"], link[rel="stylesheet"]').forEach(l => urls.add(l.href));
  performance.getEntriesByType('resource').forEach(r => urls.add(r.name));
  (message.match(/https?:\/\/\S+/g) ?? []).forEach(u => urls.add(u));
  const mine = [...urls].filter(u => u.startsWith(`${window.location.origin}/assets/`));
  // 斷線時這裡會失敗：不重新整理，免得變成瀏覽器的錯誤頁
  await Promise.all(mine.map(u => fetch(u, { cache: 'reload' })));
  window.location.reload();
};

export const installAssetRecovery = () => {
  window.addEventListener('vite:preloadError', e => {
    try {
      if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < 60_000) return;
      sessionStorage.setItem(KEY, String(Date.now()));
    } catch {
      return; // 記不住就不重整，寧可維持原狀也不要無限重整
    }
    recover(String((e as Event & { payload?: Error }).payload?.message ?? '')).catch(() => {});
  });
};
