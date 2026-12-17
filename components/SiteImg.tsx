import React from 'react';
import { getSiteImagePublicUrl } from '../services/supabase';

/**
 * 後台上傳的圖片，依顯示寬度載較小的版本（2026-12-17 變快）。
 *
 * 廟方上傳的圖長邊約 1500px、每張 240～460KB，手機上只顯示 300 多 px 寬。
 * 縮圖由 Vercel 內建的圖片服務做（vercel.json 的 `images`），第一次要才縮、之後走快取。
 *
 * - **`src` 一律是原圖**：Google 收錄的是它，縮圖失敗時也退回它。
 * - **失敗要退得回來**：免費額度用完時 `/_vercel/image` 回 402，所以 onError 拿掉 srcset。
 * - 只有 `/si/`（後台上傳的）與 `/shared-poster-` 會縮；其他網址原樣輸出。
 * - 本機沒有 `/_vercel/image`，開發時直接用原圖。
 * - `WIDTHS` 要與 vercel.json 的 `images.sizes` 一致，不在清單裡的寬度會被拒絕。
 * - 點開看的大圖請繼續用原圖，海報上的小字縮過會糊。
 */
const WIDTHS = [480, 828, 1200];

const srcSetFor = (url: string): string | undefined =>
  import.meta.env.PROD && /^\/(si\/|shared-poster-)/.test(url)
    ? WIDTHS.map(w => `/_vercel/image?url=${encodeURIComponent(url)}&w=${w}&q=75 ${w}w`).join(', ')
    : undefined;

interface Props extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  /** 圖在畫面上的寬度，例如 `(max-width: 639px) 100vw, 624px` */
  sizes: string;
}

const SiteImg: React.FC<Props> = ({ src, sizes, onError, ...rest }) => {
  // 資料庫裡存成完整 Supabase 網址的也轉進 /si/：那邊是 no-cache，每次都重抓
  const url = src.includes('/storage/v1/object/public/site-images/') ? getSiteImagePublicUrl(src) : src;
  const srcSet = srcSetFor(url);
  return (
    <img
      {...rest}
      // sizes／srcSet 要排在 src 前面：React 依序設屬性，先設 src 的話舊 Safari 會先抓一次原圖
      sizes={srcSet ? sizes : undefined}
      srcSet={srcSet}
      src={url}
      onError={(e) => {
        const el = e.currentTarget;
        if (el.hasAttribute('srcset')) { el.removeAttribute('srcset'); return; }
        onError?.(e);
      }}
    />
  );
};

export default SiteImg;
