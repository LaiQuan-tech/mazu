import { useEffect } from 'react';

/**
 * 說明文字的手寫字：**苦累蛙圓體 TC**（Kurewa Gothic CJK TC，2026-12-07 廟方在四種裡選的；
 * 要求是「手寫體、文青、繁體、不要有漏字」）。OFL 授權、沒有保留字名，可以裁切後放在網站上；授權檔在 public/fonts/。
 *
 * 原檔 31MB 不能直接用，裁成兩個檔：
 * - `kurewa-tc-captions.woff2`（約 86KB）：目前說明用到的字＋英數標點＋環島各站站名（2026-12-30 加，首頁打卡照的站名也用這個字型）。下面的 unicode-range 就是這些字，
 *   瀏覽器只有遇到範圍內的字才會用它。
 * - `kurewa-tc-common.woff2`（約 1.5MB）：Big5 常用字 5,401 字。**只有說明出現小檔沒有的字時瀏覽器才會下載**
 *   （例如後台新寫的說明），平常不會載。常用字以外的冷僻字退回全站的 Noto Serif TC，不會變成空白方框。
 * 說明換了很多字之後，可以照 docs/handbook/media.md 的指令重裁小檔，讓多數人不必載大檔。
 */
export const CAPTION_FONT = "'Kurewa Captions', 'Kurewa Common', 'Noto Serif TC', serif";
const CAPTION_RANGE = 'U+20-7e,U+2014,U+2026,U+3000-3002,U+300c-300f,U+30fb,U+4e00,U+4e09-4e0b,U+4e0d,U+4e16,U+4e26,U+4e2d,U+4e3b,U+4e4b,U+4e58,U+4e5d,U+4e86,U+4e8c,U+4e94,U+4e9e,U+4eab-4eac,U+4eba,U+4eca,U+4ed4,U+4ee3,U+4ef0,U+4efd,U+4f4d,U+4f51,U+4f5c,U+4f7f,U+4fdd,U+4fe1,U+500b,U+5011,U+505a,U+50b3,U+5100,U+5169,U+516b-516d,U+5171,U+51dd,U+51fa,U+5206,U+521d,U+5230,U+524d,U+526f,U+5275,U+529b,U+52c7,U+52d5,U+52dd,U+5316-5317,U+5340,U+5357,U+537b,U+539d,U+53bb,U+53c3,U+53d7,U+53e3,U+53ea,U+53f0,U+5409,U+540c,U+540e,U+548c,U+5584,U+559c,U+5609,U+56db,U+570b,U+5712,U+571f,U+5728,U+5730,U+57ce,U+57fa,U+5802,U+5834,U+5858,U+5875,U+58c7,U+5927,U+5929-592a,U+5973,U+5abd,U+5b50,U+5b58,U+5b69,U+5b88-5b89,U+5b9c,U+5bae,U+5bb6,U+5bb9,U+5be6,U+5bee,U+5bf6,U+5bfa,U+5c07,U+5c0d,U+5c0f,U+5c6f,U+5c71,U+5cf0,U+5cf6,U+5d19,U+5dba,U+5e2b,U+5e73-5e74,U+5e79,U+5e97,U+5eab,U+5edf,U+5ee3,U+5ef6,U+5f35,U+5f70,U+5f7c,U+5f9e,U+5faa,U+5fb7,U+5fc3,U+5ff5,U+606f,U+60b2,U+60dc,U+60e0,U+60f1,U+610f,U+611b,U+611f,U+6148,U+6162,U+61ff,U+6211,U+6247,U+624b,U+625b,U+627f,U+62b1,U+62c2,U+62f1,U+63a5,U+63f9,U+6559,U+6563,U+656c,U+6587,U+65b0,U+65b9,U+65e5,U+662f,U+666e,U+667a,U+6696,U+66f4,U+66f8,U+6700,U+6703,U+6708,U+671d,U+6734,U+6771,U+6797,U+67d4,U+6843,U+689d,U+68a7,U+68f2,U+6953,U+6975,U+69ae,U+6b21,U+6b61,U+6b64-6b66,U+6b72,U+6bcd,U+6bcf,U+6bdb,U+6c11,U+6c23,U+6c38,U+6c5f,U+6c99,U+6cd5,U+6d3b,U+6d6a,U+6d77,U+6de8,U+6e05,U+6e21,U+6e2f,U+6e56,U+6eab,U+6f6d,U+6fdf,U+7058,U+706b,U+70cf,U+7121,U+7167,U+7169,U+71b1,U+71df,U+7236,U+7247,U+7269,U+7279,U+727d,U+7389,U+7464,U+74b0,U+751f,U+7528,U+7559,U+767c-767d,U+7684,U+7686-7687,U+76c3,U+76ca,U+76f8,U+7709,U+770b,U+771f,U+7834,U+7919,U+793e,U+7940,U+7956,U+795e,U+798f,U+79c1,U+79d1,U+7a69,U+7acb,U+7af9,U+7b11,U+7b28,U+7bc4,U+7d05,U+7d2b,U+7d66,U+7de3,U+7e3d,U+7e8c,U+7f8e,U+7fa9,U+8001,U+8005,U+800c,U+8033,U+8056,U+805a,U+80a9,U+81ea,U+81fa,U+8207-8208,U+822a,U+82b1,U+83dc,U+83ef,U+8457,U+84ee,U+8543,U+85af,U+862d,U+8654,U+865f,U+87ba,U+8840,U+884c,U+88e1,U+897f,U+8a8d,U+8aa0,U+8ab2,U+8b1d,U+8b58,U+8b77,U+8b8a,U+8b93,U+8ca1,U+8cc7,U+8d77,U+8e10,U+8eab,U+8eca,U+8fce,U+8fd1,U+9001,U+9019,U+904a-904b,U+9053,U+905e,U+908a,U+90e8,U+90fd,U+914d,U+91cc-91cd,U+91cf,U+9577,U+9580,U+958b,U+95a3,U+9662,U+968d,U+969b-969c,U+96a8,U+96c4,U+96d9,U+9748,U+9760,U+9806,U+984c,U+9858,U+98a8,U+9999,U+99a8,U+9ad8,U+9cf3,U+9d28,U+9e7f,U+9ea5,U+9f4a,U+9f8d,U+ff01,U+ff05,U+ff08-ff09,U+ff0b-ff0d,U+ff0f,U+ff1a-ff1b,U+ff1d,U+ff1f,U+ff5e';
export const useCaptionFont = () => useEffect(() => {
  if (document.getElementById('kurewa-caption-font')) return;
  const st = document.createElement('style'); st.id = 'kurewa-caption-font';
  st.textContent =
    `@font-face{font-family:'Kurewa Captions';src:url(/fonts/kurewa-tc-captions.woff2) format('woff2');font-display:swap;unicode-range:${CAPTION_RANGE}}` +
    `@font-face{font-family:'Kurewa Common';src:url(/fonts/kurewa-tc-common.woff2) format('woff2');font-display:swap}`;
  document.head.appendChild(st);
}, []);
