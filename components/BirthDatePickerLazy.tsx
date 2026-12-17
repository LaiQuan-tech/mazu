import React, { lazy, Suspense } from 'react';
import type { ComponentProps } from 'react';
import type BirthDatePicker from './BirthDatePicker';

/**
 * 生日欄位的延後載入版（2026-12-17 變快）。
 *
 * 農曆換算的函式庫只有生日欄位用得到，原本卻跟著首頁一起下載。
 * 主程式裡的表單（App.tsx、SharedFormPanel、RelocationPage）用這一支；
 * 本來就是延後載入的頁面直接用 BirthDatePicker 即可。
 *
 * - 開站後瀏覽器一閒下來就先抓好，信眾走到表單時通常已經在了。
 * - 抓失敗會再試一次；還是不行就在欄位位置請人重新整理，**不可以讓整張表單變白**。
 */
type Props = ComponentProps<typeof BirthDatePicker>;

const load = () => import('./BirthDatePicker');

const LoadFailed: React.FC<Props> = () => (
  <p role="alert" className="text-sm text-red-700">生日欄位載入失敗，請檢查網路後重新整理頁面。</p>
);

const Picker = lazy<React.ComponentType<Props>>(() =>
  load()
    .catch(() => new Promise(r => setTimeout(r, 1500)).then(load))
    .catch(() => ({ default: LoadFailed })),
);

if (typeof window !== 'undefined') {
  const warm = () => { load().catch(() => {}); };
  window.addEventListener('load', () => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(warm, { timeout: 5000 });
    else setTimeout(warm, 2500);
  }, { once: true });
}

/** 占位高度＝標題列＋兩排下拉，載入後下面的欄位才不會往下跳 */
const BirthDatePickerLazy: React.FC<Props> = (props) => (
  <Suspense fallback={<div className={props.hideLabel ? 'h-[92px]' : 'h-[118px]'} aria-busy="true" />}>
    <Picker {...props} />
  </Suspense>
);

export default BirthDatePickerLazy;
