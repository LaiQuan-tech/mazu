import React, { useEffect, useRef, useState } from 'react';
import { ChevronUp, ChevronDown, Eye, EyeOff, Trash2, Upload, RefreshCw } from 'lucide-react';
import {
  getPhotoMemories, updatePhotoMemory, reorderPhotoMemories, addPhotoMemory, deletePhotoMemory, memoryImageUrl,
  type PhotoMemory,
} from '../services/supabase';
import { stripCaptionPunct } from './PhotoMemories';

/**
 * 後台「和聖壇的足跡」：首頁曬衣繩的照片與說明（2026-12-06 廟方：「後台幫我建上這些照片與文字的功能」）。
 *
 * 一張卡＝繩上一張照片，順序就是繩上由左到右（也是廟方口述「第幾張」的編號）。
 * - 說明：離開欄位才存（同常見問題）。**換行照打的顯示，不會自動折行**；標點可以打，前台會自動拿掉。
 * - 上傳：照片會縮到最長邊 1600px、重新編碼（拿掉手機照片的 GPS 定位）。新上傳的**先隱藏**，寫好說明再打開。
 * - 刪除：上傳的連圖檔一起刪；網站內建的 15 張只刪這筆紀錄。
 * 表還沒建（photo_memories.sql 沒跑）時顯示提示，不讓人以為壞了。
 */
const AdminMemoriesTab: React.FC = () => {
  const [items, setItems] = useState<PhotoMemory[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    try {
      const rows = await getPhotoMemories(true);
      if (rows === null) { setMissing(true); setItems([]); } else { setMissing(false); setItems(rows); }
    } catch { alert('讀取照片失敗，請重新整理'); setItems([]); }
  };
  useEffect(() => { load(); }, []);

  const patch = async (id: string, p: Partial<PhotoMemory>) => {
    setItems(prev => prev?.map(x => (x.id === id ? { ...x, ...p } : x)) ?? prev);
    try { await updatePhotoMemory(id, p); } catch { alert('儲存失敗，請再試一次'); load(); }
  };

  const move = async (i: number, dir: -1 | 1) => {
    if (!items) return;
    const j = i + dir; if (j < 0 || j >= items.length) return;
    const next = [...items]; [next[i], next[j]] = [next[j], next[i]];
    setItems(next);
    try { await reorderPhotoMemories(next.map(x => x.id)); } catch { alert('排序儲存失敗'); load(); }
  };

  const upload = async (files: FileList | null) => {
    if (!files || files.length === 0 || !items) return;
    setBusy(true);
    try {
      let order = items.length;
      for (const f of Array.from(files)) {
        const m = await addPhotoMemory(f, order++);
        setItems(prev => [...(prev ?? []), m]);
      }
    } catch (e) { alert(`上傳失敗：${(e as { message?: string })?.message ?? ''}`); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  };

  const remove = async (m: PhotoMemory, n: number) => {
    if (!confirm(`確定要刪除第 ${n} 張照片？\n\n${stripCaptionPunct(m.caption) || '（還沒有說明）'}\n\n刪了就從首頁拿掉，無法復原。只是暫時不想顯示的話，用「隱藏」就好。`)) return;
    try { await deletePhotoMemory(m); setItems(prev => prev?.filter(x => x.id !== m.id) ?? prev); }
    catch { alert('刪除失敗，請再試一次'); }
  };

  if (items === null) return <p className="text-gray-400 text-sm">載入中…</p>;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <h2 className="text-xl font-bold text-gray-800">和聖壇的足跡</h2>
          <p className="text-sm text-gray-500 mt-1 max-w-2xl leading-relaxed">
            首頁「關於我們」下面那條曬衣繩的照片。順序就是繩上由左到右。說明<strong>照你打的換行顯示</strong>，標點可以打，首頁會自動拿掉。
            新上傳的照片<strong>先隱藏</strong>，寫好說明再按眼睛打開。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={load} className="p-2 rounded-lg text-gray-500 hover:bg-gray-100" title="重新整理" aria-label="重新整理">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} disabled={busy || missing}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-temple-red text-white text-sm font-medium hover:bg-[#5C4310] disabled:opacity-50">
            <Upload className="w-4 h-4" /> {busy ? '上傳中…' : '上傳照片'}
          </button>
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={e => upload(e.target.files)} />
        </div>
      </div>

      {missing && (
        <div className="mb-5 px-4 py-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800">
          資料表還沒建立（supabase/migrations/photo_memories.sql 尚未執行）。首頁目前顯示的是網站內建的 15 張照片。
        </div>
      )}

      <div className="space-y-3">
        {items.map((m, i) => (
          <MemoryCard key={m.id} m={m} n={i + 1} first={i === 0} last={i === items.length - 1}
            onCaption={c => patch(m.id, { caption: c })} onToggle={() => patch(m.id, { isVisible: !m.isVisible })}
            onMove={d => move(i, d)} onDelete={() => remove(m, i + 1)} />
        ))}
        {items.length === 0 && !missing && (
          <p className="text-gray-400 text-sm py-8 text-center border border-dashed border-gray-300 rounded-lg">還沒有照片，按右上角「上傳照片」。</p>
        )}
      </div>
    </div>
  );
};

const MemoryCard: React.FC<{
  m: PhotoMemory; n: number; first: boolean; last: boolean;
  onCaption: (c: string) => void; onToggle: () => void; onMove: (d: -1 | 1) => void; onDelete: () => void;
}> = ({ m, n, first, last, onCaption, onToggle, onMove, onDelete }) => {
  const [text, setText] = useState(m.caption);
  useEffect(() => { setText(m.caption); }, [m.caption]);
  const iconBtn = 'p-2 rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-30';
  return (
    <div className={`flex flex-col sm:flex-row gap-4 p-3 sm:p-4 rounded-xl border ${m.isVisible ? 'bg-white border-gray-200' : 'bg-gray-50 border-dashed border-gray-300'}`}>
      <div className="flex sm:flex-col items-center sm:items-start gap-3 sm:w-40 shrink-0">
        <span className="text-xs font-semibold text-gray-500 w-12 sm:w-auto">第 {n} 張</span>
        <img src={memoryImageUrl(m.imagePath)} alt={`第 ${n} 張照片`} className={`w-28 sm:w-40 h-24 sm:h-32 object-cover rounded-md border border-gray-200 ${m.isVisible ? '' : 'opacity-50'}`} />
      </div>
      <div className="flex-1 min-w-0">
        <label className="block text-xs text-gray-500 mb-1">說明（換行照打的顯示）</label>
        <textarea value={text} rows={Math.max(2, text.split('\n').length)} onChange={e => setText(e.target.value)}
          onBlur={() => { if (text !== m.caption) onCaption(text); }}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 leading-relaxed font-serif outline-none focus:border-temple-red resize-y" />
        {!m.isVisible && <p className="mt-1 text-xs text-amber-700">隱藏中：首頁看不到這張</p>}
      </div>
      <div className="flex sm:flex-col items-center justify-end gap-1 shrink-0">
        <button type="button" onClick={() => onMove(-1)} disabled={first} className={iconBtn} title="往左（往前）" aria-label="往前移"><ChevronUp className="w-4 h-4" /></button>
        <button type="button" onClick={() => onMove(1)} disabled={last} className={iconBtn} title="往右（往後）" aria-label="往後移"><ChevronDown className="w-4 h-4" /></button>
        <button type="button" onClick={onToggle} className={iconBtn} title={m.isVisible ? '隱藏' : '顯示'} aria-label={m.isVisible ? '隱藏' : '顯示'}>
          {m.isVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4 text-amber-600" />}
        </button>
        <button type="button" onClick={onDelete} className={`${iconBtn} hover:text-red-600`} title="刪除" aria-label="刪除"><Trash2 className="w-4 h-4" /></button>
      </div>
    </div>
  );
};

export default AdminMemoriesTab;
