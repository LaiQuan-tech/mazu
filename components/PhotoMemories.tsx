/**
 * 和聖壇的足跡：照片回顧（2026-12-06 廟方試作，放在 /about 的段落之後）。
 *
 * 廟方給的是一個 Google 雲端資料夾，依「過去／公益／環島」分三個子資料夾。
 * 照片已縮到最長邊 1200px、去掉 EXIF（手機照片帶 GPS 定位）後放在 public/memories/。
 *
 * **說明文字是暫代的**：廟方說每張都有說明，但存在雲端硬碟的檔案說明欄，未登入讀不到。
 * 目前這些是看照片寫的（照片上看得到的布條、日期戳記才寫進去，認不出的人一律不寫名字），
 * 廟方給正式文字後直接換掉 caption 即可。年份多半不確定，沒有就不寫，不要猜。
 *
 * 版面是「用木夾子夾起來的照片」（同日廟方改：活潑、歪斜、大小不一，再改成木夾子）：照片不裁切，直橫都整張看得到。點了放大看原圖與說明。
 */
import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface Memory { src: string; caption: string }
interface Theme { key: string; label: string; intro: string; items: Memory[] }

const THEMES: Theme[] = [
  {
    key: 'past', label: '過去', intro: '早年的壇務與信眾，一起走過的歲月。',
    items: [
      { src: '/memories/past-1.jpg', caption: '早年身著黃衣的信眾，手持令旗隨香爐出巡' },
      { src: '/memories/past-2.jpg', caption: '民國 90 年 2 月，和聖壇的前身「聖鳳壇」' },
      { src: '/memories/past-3.jpg', caption: '壇內長輩，一桌家常菜的溫暖' },
      { src: '/memories/past-4.jpg', caption: '長輩與孩子，信仰在家人之間傳承' },
    ],
  },
  {
    key: 'charity', label: '公益', intro: '行善積德，廣結善緣，把媽祖的慈悲帶到需要的地方。',
    items: [
      { src: '/memories/charity-1.jpg', caption: '萬華區糖廍里愛心物資捐贈活動' },
      { src: '/memories/charity-2.jpg', caption: '愛心物資捐贈，送到山邊的人家' },
      { src: '/memories/charity-3.jpg', caption: '第 35 屆亞特盃運動會志工服務' },
      { src: '/memories/charity-4.jpg', caption: '在壇內舉辦的分享課程' },
    ],
  },
  {
    key: 'island', label: '環島', intro: '隨媽祖走遍台灣，一步一腳印。',
    items: [
      { src: '/memories/island-1.jpg', caption: '揹著神轎徒步前行，一步一腳印' },
      { src: '/memories/island-2.jpg', caption: '捧著媽祖搭船出海' },
      { src: '/memories/island-3.jpg', caption: '環島途中，與媽祖在山頂合影' },
    ],
  },
];

/** 照片的節奏：角度、寬度、上下錯位依序號輪替（固定，不隨機） */
const TILTS = [-3.5, 2.5, -1.5, 4, -2.5, 1.5];
// 手機兩欄大小交錯，桌機三欄上下錯落
const SIZES = ['w-[46%] sm:w-[30%]', 'w-[40%] sm:w-[24%]', 'w-[42%] sm:w-[27%]', 'w-[48%] sm:w-[32%]', 'w-[44%] sm:w-[25%]'];
const OFFSETS = [0, 18, 6, 28, 10, 0];
/** 夾子：相對照片的角度與左右位置（手夾的不會正中、不會筆直），同樣固定輪替 */
const CLIP_TILTS = [-14, 9, -6, 16, -10, 5, 12];
const CLIP_X = ['42%', '58%', '36%', '52%', '63%', '45%', '55%'];

/**
 * 木夾子（曬衣夾）。兩片木條＋中間的金屬彈簧，木紋用漸層帶過。
 * 寬:高約 1:3，上半截露在相紙外、下半截夾住相紙。
 */
const Clothespin: React.FC<{ className?: string; style?: React.CSSProperties }> = ({ className, style }) => (
  <svg viewBox="0 0 20 62" className={className} style={{ filter: 'drop-shadow(1px 3px 2px rgba(60,35,10,.35))', ...style }} aria-hidden="true">
    <defs>
      <linearGradient id="cp-wood" x1="0" x2="1">
        <stop offset="0" stopColor="#B98552" />
        <stop offset=".45" stopColor="#D9AE78" />
        <stop offset="1" stopColor="#A8743F" />
      </linearGradient>
    </defs>
    {/* 兩片木條：上端稍微張開、下端夾緊 */}
    <path d="M2 2 Q1 1 3 1 L9 1 Q10 1 10 3 L9.6 60 Q9.5 61 8.5 61 L4 61 Q3 61 3 60 Z" fill="url(#cp-wood)" />
    <path d="M18 2 Q19 1 17 1 L11 1 Q10 1 10 3 L10.4 60 Q10.5 61 11.5 61 L16 61 Q17 61 17 60 Z" fill="url(#cp-wood)" />
    <line x1="10" y1="4" x2="10" y2="60" stroke="#7A4E25" strokeWidth=".6" opacity=".6" />
    {/* 彈簧 */}
    <rect x="1.5" y="21" width="17" height="4" rx="2" fill="#8D9298" />
    <rect x="1.5" y="21" width="17" height="1.4" rx=".7" fill="#C9CDD2" />
  </svg>
);

const PhotoMemories: React.FC = () => {
  const [tab, setTab] = useState(THEMES[0].key);
  const [zoom, setZoom] = useState<Memory | null>(null);
  const theme = THEMES.find(t => t.key === tab) ?? THEMES[0];

  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setZoom(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoom]);

  return (
    <section className="mt-20 sm:mt-24" aria-labelledby="memories-h">
      <div className="text-center">
        <h3 id="memories-h" className="text-2xl sm:text-3xl font-bold text-temple-dark font-serif">和聖壇的足跡</h3>
        <div className="flex items-center justify-center gap-3 mt-3 mb-6" aria-hidden="true">
          <span className="w-12 h-px bg-temple-gold/70" />
          <span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" />
          <span className="w-12 h-px bg-temple-gold/70" />
        </div>
        <div role="tablist" aria-label="照片主題" className="inline-flex gap-2 p-1 rounded-full bg-temple-gold/10 border border-temple-gold/30">
          {THEMES.map(t => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
              className={`px-5 sm:px-6 py-2 rounded-full text-base font-medium tracking-wider transition-colors ${
                tab === t.key ? 'bg-temple-red text-white shadow' : 'text-temple-dark hover:bg-temple-gold/15'}`}>
              {t.label}
            </button>
          ))}
        </div>
        <p className="mt-4 text-gray-600">{theme.intro}</p>
      </div>

      {/* 夾起來的照片（2026-12-06 廟方：「活潑一點，像手動圖釘照片，歪歪斜斜，大大小小，輕鬆隨意」，再改成木夾子）。
          每張有白邊（拍立得）＋頂端一個木夾子，角度、大小、上下位置依序號輪替——**固定不隨機**，
          不然每次重畫照片都會跳。滑過或點按時轉正、浮起來。 */}
      <div role="tabpanel" className="mt-12 flex flex-wrap justify-center items-start gap-x-4 gap-y-10 sm:gap-x-8 sm:gap-y-14 px-1">
        {theme.items.map((m, i) => {
          const tilt = TILTS[i % TILTS.length];
          const size = SIZES[i % SIZES.length];
          return (
            <figure key={m.src} className={`pin-photo relative ${size}`}
              style={{ transform: `rotate(${tilt}deg)`, marginTop: OFFSETS[i % OFFSETS.length] }}>
              {/* 木夾子（同日廟方：「如果改用 wooden clamp 木夾子呢」「夾子也會歪歪斜斜，人沒辦法做出都是筆直的」）：
                  每個夾子自己的角度與左右位置，不跟照片同步 */}
              <Clothespin className="absolute -top-7 sm:-top-9 z-10 w-5 sm:w-6 h-auto mourning-keep"
                style={{ left: CLIP_X[i % CLIP_X.length], transform: `translateX(-50%) rotate(${CLIP_TILTS[i % CLIP_TILTS.length]}deg)` }} />
              <button type="button" onClick={() => setZoom(m)} aria-label={`放大看：${m.caption}`}
                className="block w-full text-left bg-white p-2 pb-1 sm:p-3 sm:pb-2 rounded-sm shadow-[0_6px_18px_rgba(60,35,10,.18)]">
                <img src={m.src} alt={m.caption} loading="lazy" className="w-full block" />
                <span className="block mt-2 mb-1 text-[13px] sm:text-sm text-gray-700 leading-snug font-serif">{m.caption}</span>
              </button>
            </figure>
          );
        })}
      </div>

      {zoom && (
        <div role="dialog" aria-modal="true" aria-label={zoom.caption}
          className="fixed inset-0 z-[80] bg-black/85 flex flex-col items-center justify-center p-4" onClick={() => setZoom(null)}>
          <button type="button" aria-label="關閉" onClick={() => setZoom(null)}
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25">
            <X className="w-6 h-6" />
          </button>
          <img src={zoom.src} alt={zoom.caption} className="max-w-full max-h-[80vh] rounded-lg shadow-2xl" onClick={e => e.stopPropagation()} />
          <p className="mt-4 text-white/90 text-center max-w-xl">{zoom.caption}</p>
        </div>
      )}
    </section>
  );
};

export default PhotoMemories;
