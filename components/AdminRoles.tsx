/**
 * 後台權限設定（2026-12-19 廟方：「我在後台可以設置會員的權限嗎？」）。放在「會員資訊」，只有管理組看得到。
 * - RolePanel：列表頁上方，後台現在有哪些人、各是哪一組、最近改過什麼。
 * - RolePicker：會員詳情裡，把這位會員加進某一組。
 * 自己那一列不能改（資料庫也會擋），所以永遠至少有一位管理員。
 */
import React, { useCallback, useEffect, useState } from 'react';
import { ADMIN_ROLE_HINT, ADMIN_ROLE_LABEL, AdminRole } from '../types';
import { AdminRoles, listAdminRoles, setAdminRole } from '../services/adminRoles';

const ROLES = Object.keys(ADMIN_ROLE_LABEL) as AdminRole[];
const labelOf = (r: AdminRole | null) => (r ? ADMIN_ROLE_LABEL[r] ?? r : '一般會員');
const when = (iso: string) => new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));

export interface RolesState { data: AdminRoles | null; err: string; busy: string; change: (userIds: string[], name: string, role: AdminRole | null) => Promise<void> }
export interface RoleAccount { userId: string; label: string }

export const useAdminRoles = (): RolesState => {
  const [data, setData] = useState<AdminRoles | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const load = useCallback(async () => {
    try { setData(await listAdminRoles()); setErr(''); } catch (e) { setErr((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const change = async (userIds: string[], name: string, role: AdminRole | null) => {
    const todo = userIds.filter(id => (data?.people.find(p => p.user_id === id)?.role ?? null) !== role);
    if (!todo.length) return;
    const many = todo.length > 1 ? `\n\n他的 ${todo.length} 個登入帳號會一起改。` : '';
    const ask = role === null ? `把「${name}」移出後台？\n\n移出後是一般會員，進不了後台。`
      : `把「${name}」設成${labelOf(role)}？\n\n${ADMIN_ROLE_HINT[role]}`;
    if (!window.confirm(ask + many)) return;
    setBusy(todo[0]);
    try { for (const id of todo) await setAdminRole(id, role); } catch (e) { alert(`沒有改成功：${(e as Error).message}`); }
    await load(); setBusy('');
  };
  return { data, err, busy, change };
};

/** userIds 有好幾個時，是同一個人權限相同的幾個帳號，一起改 */
const RoleSelect: React.FC<{ s: RolesState; userIds: string[]; name: string }> = ({ s, userIds, name }) => {
  const role = s.data?.people.find(p => p.user_id === userIds[0])?.role ?? null;
  return (
    <select aria-label={`${name}的後台權限`} value={role ?? ''} disabled={!!s.busy}
      onChange={e => void s.change(userIds, name, (e.target.value || null) as AdminRole | null)}
      className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white text-gray-800 outline-none focus:border-temple-red disabled:opacity-50">
      <option value="">一般會員（不能進後台）</option>
      {ROLES.map(r => <option key={r} value={r}>{ADMIN_ROLE_LABEL[r]}</option>)}
    </select>
  );
};

/**
 * 一個人一列（2026-12-21 廟方：「既然已經合併，為什麼還會有二個王順文」）。accountsOf 回傳同一個人的全部登入帳號。
 * 幾個帳號權限相同就只給一個選單、一次改完；**不同就逐個列出來**（含還沒有權限的），
 * 不自動幫另一個帳號補權限：合併是後台按的，按錯人就會把權限送出去。
 */
export const RolePanel: React.FC<{ s: RolesState; nameOf: (userId: string) => string; accountsOf: (userId: string) => RoleAccount[] }> = ({ s, nameOf, accountsOf }) => {
  if (s.err) return <p role="alert" className="mb-5 px-4 py-3 rounded-lg bg-red-50 text-red-700 text-sm">讀不到後台權限：{s.err}</p>;
  if (!s.data) return null;
  const { me, people, log } = s.data;
  const roleOf = (id: string) => people.find(p => p.user_id === id)?.role ?? null;
  const seen = new Set<string>();
  const persons = [...people].sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role)).flatMap(p => {
    if (seen.has(p.user_id)) return [];
    const accounts = accountsOf(p.user_id);
    accounts.forEach(a => seen.add(a.userId));
    return [{ id: p.user_id, role: p.role, accounts }];
  });
  return (
    <section className="mb-6 bg-white rounded-xl border border-gray-200 p-4 sm:p-5" aria-labelledby="role-title">
      <h3 id="role-title" className="font-semibold text-gray-800">後台人員 <span className="text-sm font-normal text-gray-500">{persons.length} 位</span></h3>
      <p className="mt-1 text-sm text-gray-600">要加人，在下面找到那位會員、點進去選組別。對方重新整理後台就會生效。</p>
      <ul className="mt-3 divide-y divide-gray-100">
        {persons.map(p => {
          const mine = p.accounts.some(a => a.userId === me);
          const same = p.accounts.every(a => roleOf(a.userId) === p.role);
          const together = same && !(mine && p.accounts.length > 1);
          return (
            <li key={p.id} className="py-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="flex-1 min-w-[12rem]">
                <p className="text-sm font-semibold text-gray-800 break-all">{nameOf(p.id)}{mine && <span className="ml-1 font-normal text-gray-500">（你）</span>}
                  {p.accounts.length > 1 && <span className="ml-2 text-xs font-normal text-gray-500">{p.accounts.length} 個登入帳號</span>}</p>
                <p className="text-xs text-gray-500">{same ? ADMIN_ROLE_HINT[p.role] : '幾個登入帳號的權限不一樣，用哪一個登入就看哪一個'}</p>
              </div>
              {together
                ? (mine ? <span className="px-3 py-2 text-sm text-gray-700">{labelOf(p.role)}</span>
                  : <RoleSelect s={s} userIds={p.accounts.map(a => a.userId)} name={nameOf(p.id)} />)
                : (
                  <div className="space-y-2">
                    {p.accounts.map(a => (
                      <div key={a.userId} className="flex flex-wrap items-center sm:justify-end gap-x-3 gap-y-1">
                        <span className="text-xs text-gray-600 break-all">{a.label}</span>
                        {a.userId === me ? <span className="px-3 py-2 text-sm text-gray-700">{labelOf(roleOf(a.userId))}</span>
                          : <RoleSelect s={s} userIds={[a.userId]} name={`${nameOf(p.id)}（${a.label}）`} />}
                      </div>
                    ))}
                  </div>
                )}
            </li>
          );
        })}
      </ul>
      {log.length > 0 && (
        <details className="mt-2">
          <summary className="text-sm text-temple-red cursor-pointer py-1">最近更改紀錄</summary>
          <ul className="mt-1 space-y-1 text-sm text-gray-600">
            {log.map(l => <li key={l.id}><span className="text-gray-500">{when(l.at)}</span>　{l.changed_by ? nameOf(l.changed_by) : '資料庫'}把「{nameOf(l.target)}」從{labelOf(l.old_role)}改成{labelOf(l.new_role)}</li>)}
          </ul>
        </details>
      )}
    </section>
  );
};

/** 會員詳情裡。一個人有好幾個帳號時每個分開設：登入哪一個，就看那一個的權限 */
export const RolePicker: React.FC<{ s: RolesState; name: string; accounts: RoleAccount[] }> = ({ s, name, accounts }) => {
  if (!s.data) return s.err ? <p className="mt-4 pt-4 border-t border-gray-100 text-sm text-red-700">讀不到後台權限：{s.err}</p> : null;
  return (
    <div className="mt-4 pt-4 border-t border-gray-100">
      <p className="text-sm font-semibold text-gray-700 mb-2">後台權限</p>
      {accounts.length > 1 && <p className="text-xs text-gray-500 mb-2">權限跟著登入帳號走，請設在他平常登入用的那一個。</p>}
      <div className="space-y-2">
        {accounts.map(a => {
          const role = s.data!.people.find(p => p.user_id === a.userId)?.role;
          return (
            <div key={a.userId} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {accounts.length > 1 && <span className="text-sm text-gray-600 break-all">{a.label}</span>}
              {a.userId === s.data!.me ? <span className="text-sm text-gray-700">{labelOf(role ?? null)}（自己的權限要請另一位管理組來改）</span>
                : <RoleSelect s={s} userIds={[a.userId]} name={name} />}
              {role && <span className="text-xs text-gray-500">{ADMIN_ROLE_HINT[role]}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
};
