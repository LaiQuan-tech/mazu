/**
 * 報名表最上方的「用 LINE 登入，免填姓名電話」（2026-12-12 廟方：「我們應該盡可能鼓勵使用者用 LINE，不太可能強制」）。
 *
 * - **不擋人**：不登入照樣往下填；同日廟方決定「報名不強制加入會員」（docs/handbook/member.md）。
 * - 只給沒登入的人看：自己查 session，不靠各表單傳 member 進來——這條要放進 App.tsx 的五張表，
 *   也要放進法會、志工、遷址、緊急祈願燈這幾個獨立元件，它們手上不一定有登入狀態。
 *   查到之前不顯示（已登入的會員不該閃一下看到這行）。
 * - 登入走 signInWithLine：回來會落在同一個網址並打開會員中心（`member=1`）。第一次用 LINE 的人
 *   本來就要先補姓名電話，補完關掉就回到這張表，資料自動帶入。
 *   LINE 同意畫面會順便問要不要加官方帳號好友（bot_prompt），這也是 LINE 好友的主要來源。
 * - ENABLE_LINE_LOGIN 關著就整行不出現。
 */
import React, { useEffect, useState } from 'react';
import { supabase } from '../services/supabase';
import { ENABLE_LINE_LOGIN, signInWithLine } from '../services/lineAuth';

const LineLoginHint: React.FC<{ className?: string }> = ({ className }) => {
  const [guest, setGuest] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!ENABLE_LINE_LOGIN) return;
    let live = true;
    supabase.auth.getSession().then(({ data }) => { if (live) setGuest(!data.session); }).catch(() => {});
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => { if (live) setGuest(!session); });
    return () => { live = false; sub.subscription.unsubscribe(); };
  }, []);

  if (!ENABLE_LINE_LOGIN || !guest) return null;

  const go = async () => {
    setBusy(true);
    setErr('');
    const e = await signInWithLine();
    // 成功時瀏覽器已經離開這一頁，不要把 busy 關掉（長輩容易連按兩次）
    if (e) { setErr(e); setBusy(false); }
  };

  return (
    <div className={`rounded-xl border border-[#06C755]/40 bg-[#06C755]/[0.06] px-4 py-3 ${className ?? ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-sm text-gray-700 leading-relaxed">
          <span className="font-bold text-gray-900">用 LINE 登入，免填姓名電話</span>
          <span className="text-gray-500">，下次自動帶入。不登入也可以直接往下填。</span>
        </p>
        <button type="button" onClick={go} disabled={busy}
          className="shrink-0 inline-flex items-center justify-center px-4 py-2 min-h-[44px] rounded-lg bg-[#06C755] text-white text-sm font-bold hover:bg-[#05B04B] disabled:opacity-60 transition-colors">
          {busy ? '前往 LINE…' : 'LINE 登入'}
        </button>
      </div>
      {err && <p className="mt-2 text-xs text-temple-red" role="alert">{err}</p>}
    </div>
  );
};

export default LineLoginHint;
