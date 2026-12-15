/** 廠商名單：新增、編輯、停用（廟方 2026-12-16）。用過的廠商不能刪，停用後新傳票選不到、舊傳票照常顯示 */
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { saveVendor, type Vendor } from '../services/journal';

const inputCls = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 outline-none focus:border-temple-red';
const BLANK = { name: '', contact: '', taxId: '', phone: '', note: '', isActive: true };

const AdminVendorsDialog: React.FC<{
  vendors: Vendor[];
  onClose: () => void;
  /** 存好之後重抓名單；新增的話帶新廠商的 id，讓傳票直接選到它 */
  onSaved: (createdId?: string) => Promise<void> | void;
}> = ({ vendors, onClose, onSaved }) => {
  const [editId, setEditId] = useState<string | null>(null);
  const [f, setF] = useState<Omit<Vendor, 'id'>>(BLANK);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (id: string | null, v: Omit<Vendor, 'id'>) => {
    setBusy(true); setError('');
    try {
      const saved = await saveVendor(id, v);
      setEditId(null); setF(BLANK);
      await onSaved(id ? undefined : saved);
    } catch (e: any) {
      console.error(e);
      setError(e?.code === '23505' ? '已經有同名的廠商（可能是停用中的）。'
        : e?.code === 'PGRST204' ? '資料庫還沒有「聯絡人」欄位，請先執行 journal_events_opening.sql。' : '儲存失敗，請稍後再試。');
    } finally { setBusy(false); }
  };

  return createPortal(
    <div className="fixed inset-0 z-[110] bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="廠商名單">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-gray-800">廠商名單</h3>
          <button type="button" onClick={onClose} aria-label="關閉" className="p-2 -mr-2 text-gray-400 hover:text-gray-700"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={e => { e.preventDefault(); if (!f.name.trim()) { setError('請填廠商名稱'); return; } void run(editId, f); }}
          className="rounded-xl border border-gray-200 p-4 mb-4">
          <p className="text-sm font-medium text-gray-700 mb-2">{editId ? '編輯廠商' : '新增廠商'}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input aria-label="廠商名稱" placeholder="廠商名稱" required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} className={inputCls} />
            <input aria-label="聯絡人" placeholder="聯絡人（選填）" value={f.contact} onChange={e => setF({ ...f, contact: e.target.value })} className={inputCls} />
            <input aria-label="統一編號" placeholder="統一編號（選填）" value={f.taxId} onChange={e => setF({ ...f, taxId: e.target.value })} className={inputCls} />
            <input aria-label="電話" placeholder="電話（選填）" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} className={inputCls} />
            <input aria-label="備註" placeholder="備註（選填）" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} className={`${inputCls} sm:col-span-2`} />
          </div>
          {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
          <div className="mt-3 flex justify-end gap-2">
            {editId && <button type="button" onClick={() => { setEditId(null); setF(BLANK); setError(''); }} className="px-3 py-2 text-sm text-gray-500 hover:text-gray-800">取消</button>}
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-temple-red text-white text-sm font-medium hover:bg-[#5C4310] disabled:opacity-50">
              {busy ? '儲存中…' : editId ? '儲存' : '新增'}</button>
          </div>
        </form>
        {vendors.length === 0 ? <p className="text-center text-sm text-gray-400 py-6">還沒有廠商</p> : (
          <ul className="divide-y divide-gray-100">
            {vendors.map(v => (
              <li key={v.id} className="py-2.5 flex items-center gap-3">
                <div className={`flex-1 min-w-0 ${v.isActive ? '' : 'opacity-50'}`}>
                  <p className="text-sm font-medium text-gray-800">{v.name}{!v.isActive && '（停用）'}</p>
                  <p className="text-xs text-gray-500">{[v.contact && `聯絡人 ${v.contact}`, v.taxId && `統編 ${v.taxId}`, v.phone, v.note].filter(Boolean).join('　')}</p>
                </div>
                <button type="button" disabled={busy} onClick={() => { const { id, ...rest } = v; setEditId(id); setF(rest); setError(''); }}
                  className="px-2.5 py-1.5 rounded-lg text-xs border border-gray-200 text-gray-600 hover:bg-gray-50">編輯</button>
                <button type="button" disabled={busy} onClick={() => { const { id, ...rest } = v; void run(id, { ...rest, isActive: !v.isActive }); }}
                  className="px-2.5 py-1.5 rounded-lg text-xs text-gray-500 hover:bg-gray-100">{v.isActive ? '停用' : '啟用'}</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>, document.body);
};

export default AdminVendorsDialog;
