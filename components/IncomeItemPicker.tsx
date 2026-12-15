/**
 * 「新增其他收入」的常用項目：點一下帶入項目名稱，可就地編輯（廟方 2026-12-16）。
 *
 * 存 site_settings 的 `income_items`（JSON 字串陣列），同收據設定的作法，不必跑 SQL。
 * **那張表 anon 讀得到**，所以只放項目名稱，不可放姓名或金額。
 * 改名或刪除只影響這份選單：憑證存的是當時的文字，舊紀錄不動。
 */
import React, { useEffect, useState } from 'react';
import { ArrowUp, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../services/supabase';

const KEY = 'income_items';
/** 從沒存過時的起始選單 */
const DEFAULT_ITEMS = ['香油錢', '問事', '其他收入'];

/** 讀取失敗要丟出去：當成預設值的話，接著編輯儲存就會蓋掉廟方原本的清單 */
const loadItems = async (): Promise<string[]> => {
  const { data, error } = await supabase.from('site_settings').select('value').eq('key', KEY).maybeSingle();
  if (error) throw error;
  if (!data?.value) return DEFAULT_ITEMS;
  const v = JSON.parse(String(data.value));
  if (!Array.isArray(v)) throw new Error('income_items 格式不正確');
  return v.filter((x): x is string => typeof x === 'string' && !!x.trim());
};
const saveItems = async (items: string[]): Promise<void> => {
  const { error } = await supabase.from('site_settings')
    .upsert([{ key: KEY, value: JSON.stringify(items), updated_at: new Date().toISOString() }], { onConflict: 'key' });
  if (error) throw error;
};

const IncomeItemPicker: React.FC<{ value: string; onPick: (item: string) => void }> = ({ value, onPick }) => {
  const [items, setItems] = useState<string[] | null>(null);
  /** 編輯中的清單；null＝沒在編輯 */
  const [draft, setDraft] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { loadItems().then(setItems).catch(e => { console.error(e); setError('常用項目讀取失敗，可以先自己填項目。'); }); }, []);

  const startEdit = async () => {
    setBusy(true); setError('');
    // 編輯前重讀一次，避免蓋掉另一位剛改的
    try { const fresh = await loadItems(); setItems(fresh); setDraft(fresh.length ? fresh : ['']); }
    catch { setError('常用項目讀取失敗，暫時不能編輯。'); }
    finally { setBusy(false); }
  };
  const save = async () => {
    const next = [...new Set((draft ?? []).map(x => x.trim()).filter(Boolean))];
    setBusy(true); setError('');
    try { await saveItems(next); setItems(next); setDraft(null); }
    catch (e) { console.error(e); setError('常用項目儲存失敗，請稍後再試。'); }
    finally { setBusy(false); }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-sm text-gray-600">常用項目</span>
        {items && !draft && (
          <button type="button" onClick={startEdit} disabled={busy} className="px-2 py-1 text-sm text-temple-red hover:underline disabled:opacity-50">編輯</button>
        )}
      </div>

      {draft ? (
        <div className="rounded-xl border border-gray-200 p-3 space-y-2">
          {draft.map((x, i) => (
            <div key={i} className="flex items-center gap-1">
              <input value={x} maxLength={30} aria-label={`常用項目 ${i + 1}`} autoFocus={!x}
                onChange={e => setDraft(draft.map((y, j) => (j === i ? e.target.value : y)))}
                // 這裡在登記表單裡面，Enter 不擋會把整張收入送出
                onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }}
                className="flex-1 min-w-0 px-3 py-2 border border-gray-300 rounded-lg text-sm outline-none focus:border-temple-red" />
              <button type="button" disabled={i === 0} aria-label={`把 ${x || '這一項'} 往上移`}
                onClick={() => { const n = [...draft]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setDraft(n); }}
                className="p-2 text-gray-400 hover:text-gray-700 disabled:opacity-30"><ArrowUp className="w-4 h-4" /></button>
              <button type="button" aria-label={`刪除 ${x || '這一項'}`} onClick={() => setDraft(draft.filter((_, j) => j !== i))}
                className="p-2 text-gray-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
          <div className="flex items-center gap-2 pt-1">
            <button type="button" onClick={() => setDraft([...draft, ''])}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-sm text-temple-red hover:underline"><Plus className="w-4 h-4" aria-hidden="true" />新增項目</button>
            <button type="button" onClick={() => { setDraft(null); setError(''); }} className="ml-auto px-3 py-1.5 text-sm text-gray-500 hover:text-gray-800">取消</button>
            <button type="button" onClick={save} disabled={busy}
              className="px-3 py-1.5 rounded-lg text-sm bg-temple-red text-white hover:bg-[#5C4310] disabled:opacity-50">{busy ? '儲存中…' : '儲存常用項目'}</button>
          </div>
        </div>
      ) : items && (
        <div className="flex flex-wrap gap-2">
          {items.map(x => (
            <button key={x} type="button" onClick={() => onPick(x)} aria-pressed={value === x}
              className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
                value === x ? 'bg-temple-red border-temple-red text-white' : 'border-gray-300 text-gray-700 hover:border-temple-red'}`}>{x}</button>
          ))}
          {!items.length && <span className="text-sm text-gray-400">還沒有常用項目，按「編輯」新增。</span>}
        </div>
      )}
      {error && <p role="alert" className="mt-1.5 text-sm text-red-700">{error}</p>}
    </div>
  );
};

export default IncomeItemPicker;
