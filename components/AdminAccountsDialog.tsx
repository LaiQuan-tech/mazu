/**
 * 會計項目：數字、項目名稱、客戶名稱（從廠商名單選，選填），可新增與編輯（廟方 2026-12-16）。
 *
 * - 客戶是「這個項目固定對應誰」，開傳票選到這個項目時自動帶入廠商。
 * - 三層（項目 → 子目 → 明細，廟方 2026-10-30）仍在：新增時可選「放在哪個項目底下」。
 *   **建好後不能搬層級**：搬動會讓舊紀錄無聲地換分類。有子目的項目不能記帳，金額要落在最末端。
 * - 用過的不能刪（外鍵 RESTRICT），只能停用。
 */
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { createAccountingAccount, deleteAccountingAccount, hasChildren, sortAccountTree, updateAccountingAccount } from '../services/vouchers';
import type { Vendor } from '../services/journal';
import { ACCOUNT_CLASSES, classOf } from '../services/journalReports';
import { AccountingAccount, AccountLevel } from '../types';
import AdminVendorsDialog from './AdminVendorsDialog';

const inputCls = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 outline-none focus:border-temple-red bg-white';
const BLANK = { code: '', name: '', vendorId: '', parentId: '' };
const NEW_VENDOR = '__new';

const AdminAccountsDialog: React.FC<{
  accounts: AccountingAccount[];
  vendors: Vendor[];
  reloadVendors: () => Promise<void>;
  onClose: () => void;
  /** 存好之後重抓清單；新增的話帶新項目的 id，讓傳票直接選到它 */
  onSaved: (createdId?: string) => Promise<void> | void;
}> = ({ accounts, vendors, reloadVendors, onClose, onSaved }) => {
  const [editing, setEditing] = useState<AccountingAccount | null>(null);
  const [f, setF] = useState(BLANK);
  const [vendorOpen, setVendorOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const tree = sortAccountTree(accounts);
  const vendorName = new Map(vendors.map(v => [v.id, v.name]));
  const reset = () => { setEditing(null); setF(BLANK); };

  const run = async (job: () => Promise<string | void>, failText = '儲存失敗，請稍後再試。') => {
    setBusy(true); setError('');
    try { const id = await job(); reset(); await onSaved(id || undefined); }
    catch (e: any) {
      setError(e?.code === '23505' ? '這個數字已經有人用了（可能是停用中的項目），請換一個。'
        : e?.code === 'PGRST204' ? '資料庫還沒有「客戶名稱」欄位，請先執行 journal_events_opening.sql。' : failText);
    } finally { setBusy(false); }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = f.code.trim(), name = f.name.trim(), vendorId = f.vendorId || null;
    if (!code || !name) { setError('請填數字與項目名稱'); return; }
    if (editing) { void run(() => updateAccountingAccount(editing.id, { ...editing, code, name, vendorId })); return; }
    const parent = accounts.find(a => a.id === f.parentId) ?? null;
    void run(() => createAccountingAccount({
      code, name, vendorId, direction: 'both', isActive: true, note: '', parentId: parent?.id ?? null,
      level: ((parent?.level ?? 0) + 1) as AccountLevel,
      sortOrder: (accounts.filter(a => a.parentId === (parent?.id ?? null)).length + 1) * 10,
    }));
  };

  const smallBtn = 'px-2.5 py-1.5 rounded-lg text-xs';
  return createPortal(
    <div className="fixed inset-0 z-[110] bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="會計項目">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-gray-800">會計項目</h3>
          <button type="button" onClick={onClose} aria-label="關閉" className="p-2 -mr-2 text-gray-400 hover:text-gray-700"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={submit} className="rounded-xl border border-gray-200 p-4 mb-4">
          <p className="text-sm font-medium text-gray-700 mb-2">{editing ? '編輯會計項目' : '新增會計項目'}</p>
          <div className="grid grid-cols-1 sm:grid-cols-[7rem_1fr] gap-2">
            <input aria-label="數字" placeholder="數字" inputMode="numeric" required value={f.code} onChange={e => setF({ ...f, code: e.target.value })} className={inputCls} />
            <input aria-label="項目名稱" placeholder="項目名稱" required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} className={inputCls} />
            <select aria-label="客戶名稱" value={f.vendorId} className={`${inputCls} sm:col-span-2`}
              onChange={e => (e.target.value === NEW_VENDOR ? setVendorOpen(true) : setF({ ...f, vendorId: e.target.value }))}>
              <option value="">選擇客戶名稱（選填）</option>
              {vendors.filter(v => v.isActive || v.id === f.vendorId).map(v => <option key={v.id} value={v.id}>{v.name}{v.isActive ? '' : '（停用）'}</option>)}
              <option value={NEW_VENDOR}>＋ 新增客戶…</option>
            </select>
            {!editing && (
              <select aria-label="放在哪個項目底下" value={f.parentId} onChange={e => setF({ ...f, parentId: e.target.value })} className={`${inputCls} sm:col-span-2`}>
                <option value="">放在哪個項目底下（選填）</option>
                {tree.filter(({ account: a }) => a.level < 3 && a.isActive).map(({ account: a, depth }) => <option key={a.id} value={a.id}>{'　'.repeat(depth)}{a.code} {a.name}</option>)}
              </select>
            )}
          </div>
          {/* 會計報表照第一碼分類，打數字的當下就要看得到會被歸到哪裡 */}
          <p className="mt-2 text-xs text-gray-500">
            數字第一碼決定報表分類：1 資產、2 負債、3 權益、4 收入、5 費用。
            {f.code.trim() && (classOf(f.code) ? <strong className="text-gray-700">這個是「{ACCOUNT_CLASSES[classOf(f.code)!].label}」。</strong> : <strong className="text-red-600">這個數字無法分類，不會列入報表。</strong>)}
          </p>
          {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
          <div className="mt-3 flex justify-end gap-2">
            {editing && <button type="button" onClick={() => { reset(); setError(''); }} className="px-3 py-2 text-sm text-gray-500 hover:text-gray-800">取消</button>}
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-temple-red text-white text-sm font-medium hover:bg-[#5C4310] disabled:opacity-50">
              {busy ? '儲存中…' : editing ? '儲存' : '新增'}</button>
          </div>
        </form>
        {!tree.length ? <p className="text-center text-sm text-gray-400 py-6">還沒有會計項目</p> : (
          <ul className="divide-y divide-gray-100">
            {tree.map(({ account: a, depth }) => {
              const parent = hasChildren(accounts, a.id);
              return (
                <li key={a.id} className="py-2.5 flex items-center gap-2" style={{ paddingLeft: depth * 20 }}>
                  <div className={`flex-1 min-w-0 ${a.isActive ? '' : 'opacity-50'}`}>
                    <p className="text-sm font-medium text-gray-800"><span className="font-mono mr-2">{a.code}</span>{a.name || '未命名'}{!a.isActive && '（停用）'}
                      <span className="ml-2 text-xs font-normal text-gray-400">{classOf(a.code) ? ACCOUNT_CLASSES[classOf(a.code)!].label : '未分類'}</span></p>
                    {(a.vendorId || parent) && <p className="text-xs text-gray-500">{[a.vendorId && `客戶 ${vendorName.get(a.vendorId) ?? ''}`, parent && '底下有子目，不能直接記帳'].filter(Boolean).join('　')}</p>}
                  </div>
                  <button type="button" disabled={busy} onClick={ev => {
                    setEditing(a); setF({ code: a.code, name: a.name, vendorId: a.vendorId ?? '', parentId: '' }); setError('');
                    ev.currentTarget.closest('[role=dialog]')?.querySelector('form')?.scrollIntoView({ block: 'center' });
                  }} className={`${smallBtn} border border-gray-200 text-gray-600 hover:bg-gray-50`}>編輯</button>
                  <button type="button" disabled={busy} onClick={() => void run(() => updateAccountingAccount(a.id, { ...a, isActive: !a.isActive }))}
                    className={`${smallBtn} text-gray-500 hover:bg-gray-100`}>{a.isActive ? '停用' : '啟用'}</button>
                  {!parent && <button type="button" disabled={busy} onClick={() => {
                    if (confirm(`確定刪除「${a.code} ${a.name}」？`)) void run(() => deleteAccountingAccount(a.id), '這個項目已經用過，不能刪除，請改用「停用」。');
                  }} className={`${smallBtn} text-gray-400 hover:text-red-600`}>刪除</button>}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {vendorOpen && <AdminVendorsDialog vendors={vendors} onClose={() => setVendorOpen(false)}
        onSaved={async id => { await reloadVendors(); if (id) { setF(p => ({ ...p, vendorId: id })); setVendorOpen(false); } }} />}
    </div>, document.body);
};

export default AdminAccountsDialog;
