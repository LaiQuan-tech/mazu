import React, { useEffect, useRef } from 'react';
import { CAPTION_FONT, useCaptionFont } from '../lib/captionFont';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { TourPhoto, tourPhotoUrl } from '../services/tourLive';

/** 合照大圖：站名、日期，左右可以翻到前後站。掛在 body 上，才不會被地圖的拖曳手勢吃掉 */
const PhotoBox: React.FC<{ photos: TourPhoto[]; at: number; onGo: (i: number) => void; onClose: () => void }> = ({ photos, at, onGo, onClose }) => {
  const p = photos[at];
  const [y, m, d] = p.day.split('-').map(Number);
  const closeRef = useRef<HTMLButtonElement>(null);
  useCaptionFont(); // 環島頁直接開大圖時，首頁的字型可能還沒掛上
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => back?.focus?.();
  }, []);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      if (e.key === 'ArrowLeft' && at > 0) onGo(at - 1);
      if (e.key === 'ArrowRight' && at < photos.length - 1) onGo(at + 1);
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, [at, photos.length, onGo, onClose]);
  const nav = 'shrink-0 w-11 h-11 rounded-full text-temple-dark hover:bg-temple-gold/10 flex items-center justify-center disabled:invisible';
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`${p.stop}合照`} onClick={onClose}
      className="fixed inset-0 z-[200] bg-black/75 flex items-center justify-center p-4">
      <figure onClick={e => e.stopPropagation()} className="relative m-0 max-w-full bg-white p-2 sm:p-3 rounded shadow-2xl">
        <img key={p.path} src={tourPhotoUrl(p.path)} alt={`和聖壇與${p.stop}的合照`} className="mourning-keep block max-w-full max-h-[72svh] w-auto h-auto" />
        {/* 箭頭放在站名兩側，不壓在照片上（會擋到人） */}
        <figcaption className="pt-2 flex items-center justify-between gap-2">
          <button type="button" aria-label="上一張" disabled={at === 0} onClick={() => onGo(at - 1)} className={nav}><ChevronLeft className="w-6 h-6" /></button>
          {/* 站名與日期用「媽祖身邊的日子」說明的手寫字（2026-12-30 廟方：首頁與放大畫面都要呼應） */}
          <span className="text-center min-w-0 tracking-wide" style={{ fontFamily: CAPTION_FONT }}>
            <span className="block text-lg text-[#4A3F33]">{p.stop}</span>
            <span className="block text-sm text-[#6B5D4A]">{y}/{m}/{d}（{'日一二三四五六'[new Date(y, m - 1, d).getDay()]}）</span>
          </span>
          <button type="button" aria-label="下一張" disabled={at === photos.length - 1} onClick={() => onGo(at + 1)} className={nav}><ChevronRight className="w-6 h-6" /></button>
        </figcaption>
      </figure>
      <button ref={closeRef} type="button" aria-label="關閉" onClick={onClose} className="mourning-keep absolute top-4 right-4 w-11 h-11 rounded-full bg-white text-temple-dark shadow-lg flex items-center justify-center"><X className="w-6 h-6" /></button>
    </div>, document.body);
};

export default PhotoBox;
