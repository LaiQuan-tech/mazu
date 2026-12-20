/**
 * 管理員登入頁（/admin，2026-12-21 廟方：「管理員登入按鈕在每個頁頁底，請移除，另外做一個管理員登入頁」）。
 * 網站上沒有任何連結到這裡，網址由廟方自己發給工作人員；舊的 `?admin=1` 進站時由 App 換成 /admin。
 *
 * 開頁先問 Supabase「現在是不是已經登入的後台人員」，是就直接進後台（重新整理不會被踢出去、
 * 用 LINE 登入回來也走這條）。權限每次都回 admin_profiles 查，不記在瀏覽器裡。
 */
import React, { useEffect, useState } from 'react';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { supabase } from '../services/supabase';
import { ENABLE_LINE_LOGIN, signInWithLine, takeAuthErrorFromUrl } from '../services/lineAuth';
import { ADMIN_ROLE_LABEL, AdminRole } from '../types';
import { LineIcon } from './SocialLinks';

const NO_ROLE = '這個帳號沒有後台權限，請找管理組設定，或改用別的帳號登入。';
const inputClass = 'mt-1 w-full border border-gray-300 rounded-lg px-4 py-3 text-base text-gray-800 bg-white outline-none focus:ring-2 focus:ring-temple-red focus:border-transparent';

/** 沒有權限回 null；讀不到（連線問題）丟例外，兩種要講不一樣的話 */
const roleOf = async (userId: string): Promise<AdminRole | null> => {
  const { data, error } = await supabase.from('admin_profiles').select('role').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return data && data.role in ADMIN_ROLE_LABEL ? data.role as AdminRole : null;
};

const AdminLogin: React.FC<{ onEnter: (role: AdminRole) => void }> = ({ onEnter }) => {
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const lineError = takeAuthErrorFromUrl();
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const role = session?.user ? await roleOf(session.user.id) : null;
        if (!alive) return;
        if (role) { onEnter(role); return; }
        setError(lineError || (session?.user ? NO_ROLE : ''));
      } catch {
        if (alive) setError(lineError || '讀不到後台權限，請重新整理再試一次。');
      }
      if (alive) setChecking(false);
    })();
    return () => { alive = false; };
  }, []);

  const withLine = async () => {
    setBusy(true); setError('');
    // 成功的話瀏覽器會離開這一頁，回來由上面那段查權限
    const err = await signInWithLine('admin');
    if (err) { setError(err); setBusy(false); }
  };

  const withEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const { data, error: bad } = await supabase.auth.signInWithPassword({ email, password });
      if (bad || !data.user) { setError('帳號或密碼錯誤，請再試一次。'); return; }
      const role = await roleOf(data.user.id);
      if (role) { onEnter(role); return; }
      await supabase.auth.signOut();
      setError(NO_ROLE);
    } catch { setError('登入失敗，請稍後再試。'); }
    finally { setBusy(false); }
  };

  return (
    <main className="min-h-screen bg-temple-bg flex flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm">
        <img src="/logo.png" alt="和聖壇" width={96} height={96} className="mx-auto mb-3 w-24 h-24 object-contain" />
        <h1 className="mb-7 text-center font-serif font-bold text-3xl text-temple-dark">管理員登入</h1>
        {checking ? <p role="status" className="text-center text-gray-600">確認登入狀態…</p> : (
          <>
            {error && (
              <p role="alert" className="text-red-700 bg-red-50 rounded-lg px-3 py-2.5 text-sm mb-4 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" /> {error}
              </p>
            )}
            {ENABLE_LINE_LOGIN && (
              <>
                <button type="button" onClick={withLine} disabled={busy}
                  className="w-full py-3.5 rounded-lg bg-[#06C755] text-white text-lg font-bold hover:bg-[#05B34C] transition-colors flex items-center justify-center gap-2 disabled:opacity-60">
                  <LineIcon className="w-6 h-6" aria-hidden="true" /> 用 LINE 登入
                </button>
                <div className="my-6 flex items-center gap-3 text-sm text-gray-600">
                  <span className="flex-1 border-t border-gray-300" />或用信箱登入<span className="flex-1 border-t border-gray-300" />
                </div>
              </>
            )}
            <form onSubmit={withEmail} className="space-y-4">
              <label className="block text-sm text-gray-700">信箱
                <input type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} className={inputClass} />
              </label>
              <div>
                <label htmlFor="admin-password" className="block text-sm text-gray-700">密碼</label>
                <div className="relative">
                  <input id="admin-password" type={show ? 'text' : 'password'} required autoComplete="current-password"
                    value={password} onChange={e => setPassword(e.target.value)} className={`${inputClass} pr-12`} />
                  <button type="button" onClick={() => setShow(v => !v)} aria-label={show ? '隱藏密碼' : '顯示密碼'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 mt-0.5 p-2.5 text-gray-500 hover:text-gray-700">
                    {show ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>
              <button type="submit" disabled={busy}
                className="w-full py-3.5 rounded-lg bg-temple-red text-white font-medium hover:bg-[#5C1A04] transition-colors disabled:opacity-60">
                {busy ? '登入中…' : '登入後台'}
              </button>
            </form>
          </>
        )}
        <p className="mt-8 text-center"><a href="/" className="inline-block py-2 text-sm text-gray-600 underline underline-offset-4 hover:text-temple-red">回和聖壇首頁</a></p>
      </div>
    </main>
  );
};

export default AdminLogin;
