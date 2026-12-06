/**
 * IndexNow：正式站建置完成後，把 sitemap 裡的網址通知 Bing（以及 Yandex、Naver 等參與 IndexNow 的引擎）。
 * 2026-12-07 強化媽祖 AI SEO：ChatGPT 的搜尋大量靠 Bing 的索引，以前只等 Bing 自己來爬。
 *
 * - 只在 Vercel 正式環境（VERCEL_ENV=production）跑；本機與預覽部署不送。
 * - 金鑰檔是 public/6976622dc5e3e5c651b368bf7d27b0ac.txt（內容就是金鑰本身，IndexNow 規定放在網站根目錄）。金鑰不是祕密，公開沒關係。
 * - 建置時新版本還沒上線，所以 Bing 收到通知後若馬上來爬，可能先看到舊版；它之後還會再來，不影響。
 * - **絕不讓建置失敗**：任何錯誤只印一行，exit 0。
 */
import { readFileSync, existsSync } from 'node:fs';

const KEY = '6976622dc5e3e5c651b368bf7d27b0ac';
const HOST = 'heshengtan.tw';

const main = async () => {
  if (process.env.VERCEL_ENV !== 'production') { console.log('indexnow  略過（非正式環境）'); return; }
  const urls = new Set();
  for (const f of ['dist/sitemap.xml', 'dist/sitemap-bath.xml']) {
    if (!existsSync(f)) continue;
    for (const m of readFileSync(f, 'utf8').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
      if (m[1].startsWith('https://' + HOST)) urls.add(m[1]);
    }
  }
  if (urls.size === 0) { console.log('indexnow  sitemap 沒有網址，略過'); return; }
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: [...urls].slice(0, 10000) }),
    signal: AbortSignal.timeout(10000),
  });
  console.log(`indexnow  送出 ${urls.size} 個網址 → HTTP ${res.status}`);
};

main().catch(e => console.log('indexnow  失敗（不影響部署）：' + (e?.message || e)));
