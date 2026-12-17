import React, { useEffect, useRef } from 'react';

/**
 * 送出成功的畫面外框：一出現就捲到眼前。
 *
 * 2026-12-17 實測點燈：表單換成成功畫面後頁面短了一大截，瀏覽器停在頁尾的地圖，
 * 「登記成功！」在上方看不到，信眾會以為沒送出而再送一次。
 * 問事、點燈、祈福、捐獻、神尊修復、遷址共用；志工、法會、緊急祈願是整頁換掉，自己會捲到最上面。
 *
 * - 用 instant 不用 smooth：頁面正在變短，平滑捲動會捲到一半被打斷。
 * - 焦點一起移過來，螢幕閱讀器才會念到成功訊息（原本的送出鈕已經不在了）。
 * - scroll-mt 讓開固定在上方的導覽列。在彈窗裡會捲彈窗自己。
 */
const SuccessPanel: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className = '', children, ...rest }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      ref.current?.focus({ preventScroll: true });
      ref.current?.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior });
    });
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div {...rest} ref={ref} tabIndex={-1} className={`scroll-mt-24 outline-none focus:outline-none focus-visible:outline-none ${className}`}>
      {children}
    </div>
  );
};

export default SuccessPanel;
