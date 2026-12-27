/**
 * 環島頁與首頁環島區的分享圖示（2026-12-21 廟方：「加一個分享連結，讓信眾協助好分享」「改成一個 icon 即可」）。
 * 手機叫出系統的分享選單；沒有的（桌機、LINE 內建瀏覽器）就在原地展開 LINE／臉書／複製連結。
 * 網址寫死乾淨的正式網址：目前網址可能帶 ?preview=1、?day=，不能跟著轉出去。
 */
import React, { useState } from 'react';
import { Check, Copy, Facebook, Share2 } from 'lucide-react';
import { LineIcon } from './SocialLinks';

const BASE = 'https://heshengtan.tw/island-tour';
/**
 * 環島期間網址帶當天日期 ?d=20270105（2026-12-28）：LINE／臉書的連結預覽是照網址存的，同一個網址會一直顯示第一次抓到的圖。
 * 每天換一個網址，轉出去的預覽才會是當天的進度與合照（/island-tour 的分享圖由 api/keepalive.ts 的 tour-page 依最新合照產生）。
 * 頁面不看 d，只是讓網址不同；平常（活動前後）維持乾淨網址。
 */
const shareUrl = () => {
  const ymd = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
  return ymd >= '2027-01-03' && ymd <= '2027-01-25' ? `${BASE}?d=${ymd.replace(/-/g, '')}` : BASE;
};
const TEXT = '和聖壇媽祖 2027 承心環島，1/3 從台北出發，單車環島、彎腰淨灘。一起看媽祖走到哪裡：';
const item = 'inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-full text-sm font-bold border';

/** 只有一個圖示；外層要是 flex flex-wrap，展開的選項才會換到下一行 */
const ShareTour: React.FC<{ className: string }> = ({ className }) => {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const URL_ = shareUrl();
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (typeof nav.share !== 'function') { setOpen(o => !o); return; }
    try { await nav.share({ title: '2027 承心環島｜和聖壇', text: TEXT, url: URL_ }); }
    catch (e) { if ((e as Error)?.name !== 'AbortError') setOpen(true); }   // 自己按取消不算失敗
  };
  const copy = async () => {
    const URL_ = shareUrl();
    try { await navigator.clipboard.writeText(URL_); setCopied(true); window.setTimeout(() => setCopied(false), 2500); }
    catch { window.prompt('請複製這個網址', URL_); }
  };

  const URL_ = shareUrl();
  // 按下去按鈕旁沒位置放三個選項：外層用 flex-wrap，選項自己佔一整行
  const stop = (e: React.PointerEvent) => e.stopPropagation();   // 環島頁手機的面板上緣可以拖拉，按這裡不要被當成拖拉
  return (
    <>
      <button type="button" onClick={share} onPointerDown={stop} aria-expanded={open} aria-label="分享環島給親友" title="分享給親友"
        className={`shrink-0 inline-flex items-center justify-center rounded-full active:scale-95 transition ${className}`}>
        <Share2 className="w-5 h-5" aria-hidden="true" />
      </button>
      {open && (
        <div className="basis-full mt-2 flex flex-wrap gap-2" onPointerDown={stop}>
          <a className={`${item} bg-[#06C755] border-[#06C755] text-white`} target="_blank" rel="noopener noreferrer"
            href={`https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(URL_)}&text=${encodeURIComponent(TEXT)}`}>
            <LineIcon className="w-5 h-5" />LINE
          </a>
          <a className={`${item} bg-[#1877F2] border-[#1877F2] text-white`} target="_blank" rel="noopener noreferrer"
            href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(URL_)}`}>
            <Facebook className="w-4 h-4" aria-hidden="true" />臉書
          </a>
          <button type="button" onClick={copy} className={`${item} bg-white border-temple-gold/50 text-temple-dark`}>
            {copied ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
            <span role="status">{copied ? '已複製' : '複製連結'}</span>
          </button>
        </div>
      )}
    </>
  );
};

export default ShareTour;
