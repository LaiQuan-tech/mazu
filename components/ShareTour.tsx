/**
 * 環島頁的「分享給親友」（2026-12-21 廟方：「加一個分享連結，讓信眾協助好分享」）。
 * 手機叫出系統的分享選單；沒有的（桌機、LINE 內建瀏覽器）就在原地展開 LINE／臉書／複製連結。
 * 網址寫死乾淨的正式網址：目前網址可能帶 ?preview=1、?day=，不能跟著轉出去。
 */
import React, { useState } from 'react';
import { Check, Copy, Facebook, Share2 } from 'lucide-react';
import { LineIcon } from './SocialLinks';

const URL_ = 'https://heshengtan.tw/island-tour';
const TEXT = '和聖壇媽祖 2027 承心環島，1/3 從台北出發，單車環島、彎腰淨灘。一起看媽祖走到哪裡：';
const item = 'inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-full text-sm font-bold border';

const ShareTour: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (typeof nav.share !== 'function') { setOpen(o => !o); return; }
    try { await nav.share({ title: '2027 承心環島｜和聖壇', text: TEXT, url: URL_ }); }
    catch (e) { if ((e as Error)?.name !== 'AbortError') setOpen(true); }   // 自己按取消不算失敗
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(URL_); setCopied(true); window.setTimeout(() => setCopied(false), 2500); }
    catch { window.prompt('請複製這個網址', URL_); }
  };

  return (
    // 手機的面板上緣可以拖拉，按這裡不要被當成拖拉
    <div className="mt-2" onPointerDown={e => e.stopPropagation()}>
      <button type="button" onClick={share} aria-expanded={open}
        className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full bg-temple-red text-white text-sm font-bold active:scale-95 transition-transform">
        <Share2 className="w-4 h-4" aria-hidden="true" />分享給親友
      </button>
      {open && (
        <div className="mt-2 flex flex-wrap gap-2">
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
    </div>
  );
};

export default ShareTour;
