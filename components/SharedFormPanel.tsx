import React, { useEffect, useState } from 'react';
import { RefreshCw, Plus, Trash2, CheckCircle2, Users, X } from 'lucide-react';
import BirthDatePicker from './BirthDatePickerLazy';
import {
  SharedSessionRecord, SharedEntryData,
  LampServiceConfig, ProfileData, ZodiacSign, ConsultationType, BlessingEventRecord,
} from '../types';
import { choiceFor, withChoiceTag, remainingFor, readChoiceTag, type LampChoices } from '../services/lampChoice';

const newId = () => Math.random().toString(36).slice(2, 10);

interface LocalEntry {
  id:          string;
  name:        string;
  phone:       string;
  birthDate:   string;
  zodiac?:     ZodiacSign;
  gender:      string;
  address:     string;
  serviceId:   string;  // lamp
  choice:      string;  // lamp：專屬神明燈的指定神明等（見 services/lampChoice.ts）
  packageId:   string;  // blessing
  bookingType: string;  // booking
  notes:       string;
  _bKey:       number;
}

const emptyEntry = (): LocalEntry => ({
  id: newId(), name: '', phone: '', birthDate: '', zodiac: undefined,
  gender: '', address: '', serviceId: '', choice: '', packageId: '', bookingType: '', notes: '', _bKey: 0,
});

interface SharedFormPanelProps {
  session:       SharedSessionRecord;
  isCreator:     boolean;
  lampConfigs:   LampServiceConfig[];
  /** 燈種要信眾多選的那一格。只有點燈的揪團會傳 */
  lampChoices?:  LampChoices;
  /** 有名額的燈種：本季已登記幾盞（App 抓的）。null／沒有＝不顯示剩幾盞 */
  lampChoiceCounts?: Record<string, Record<string, number> | null>;
  blessingEvent: BlessingEventRecord | null; // 祈福活動（包含 packages）
  memberProfile: ProfileData | null;
  onAddEntries:  (entries: Omit<SharedEntryData, 'sessionId'>[]) => Promise<void>;
  onSubmitAll:   () => Promise<void>;
  onRefresh:     () => Promise<void>;
  /** 主揪刪掉整張表（含名單）。警示在呼叫端做，這裡只放按鈕 */
  onDelete?:     () => Promise<void>;
  /**
   * 這張表對應的海報。
   * **刻意不從 blessingEvent 自己挖**：點燈與問事之後也會有海報（廟方 2026-10-12），
   * 而它們的圖不在 blessingEvent 裡。由呼叫端決定圖從哪來，這支只管怎麼顯示。
   */
  posterUrl?:    string;
  /** 點海報放大。燈箱在 App 層（posterUrl state），這裡只負責把網址丟回去 */
  onPoster?:     (url: string) => void;
  submitStatus:  'idle' | 'loading' | 'success' | 'error';
}

const SharedFormPanel: React.FC<SharedFormPanelProps> = ({
  session, isCreator, lampConfigs, lampChoices = {}, lampChoiceCounts = {}, blessingEvent, memberProfile,
  onAddEntries, onSubmitAll, onRefresh, onDelete, posterUrl, onPoster, submitStatus,
}) => {
  const [localEntries, setLocalEntries] = useState<LocalEntry[]>([emptyEntry()]);

  /**
   * 主揪自己那一列預先帶入會員資料（2026-10-13 廟方：「預設本人」）。
   *
   * 這個面板原本只拿 `memberProfile` 當電話欄的 placeholder——**主揪在自己開的
   * 揪團表裡，姓名、生日、地址全部要重打一次**，而那些資料他早就填在會員中心了。
   *
   * **只有主揪帶、而且只帶第一列**：被揪的人填的是他自己，把主揪的姓名生日塞進去
   * 等於幫別人填錯資料（而且那是別人的個資）；第二列以後是家人，也不該是主揪本人。
   *
   * **只補空欄位**，使用者改過的一律不動（同 App.tsx 那四個表單的規則）。
   * 生日要跟著遞增 `_bKey`：BirthDatePicker 的年月日是內部狀態、只在掛載時讀一次 value，
   * 光改字串畫面不會動（三個下拉會停在「吉年／吉月／吉日」）。
   * memberProfile 是非同步來的，所以要用 effect 等它到，不能只在 useState 初始值處理。
   */
  useEffect(() => {
    if (!isCreator || !memberProfile) return;
    setLocalEntries(prev => prev.map((e, i) => {
      if (i !== 0) return e;
      const next = { ...e };
      let changed = false;
      const put = (k: 'name' | 'birthDate' | 'gender' | 'address', v?: string) => {
        if (v && !next[k]) { next[k] = v; changed = true; }
      };
      put('name', memberProfile.name);
      put('birthDate', memberProfile.birthDate);
      put('gender', memberProfile.gender);
      put('address', memberProfile.address);
      if (!next.zodiac && memberProfile.zodiac) { next.zodiac = memberProfile.zodiac as ZodiacSign; changed = true; }
      if (!changed) return e;
      if (next.birthDate !== e.birthDate) next._bKey = (e._bKey ?? 0) + 1;
      return next;
    }));
  }, [isCreator, memberProfile]);
  const [addStatus, setAddStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [refreshing, setRefreshing] = useState(false);

  const serviceType = session.serviceType;

  const handleRefresh = async () => {
    setRefreshing(true);
    await onRefresh();
    setRefreshing(false);
  };

  const handleAddEntries = async () => {
    const invalid = localEntries.find(e => !e.name.trim());
    if (invalid) { alert('請填寫每位人員的姓名'); return; }
    if (serviceType === 'lamp' && localEntries.some(e => !e.serviceId)) {
      alert('請為每位人員選擇燈種'); return;
    }
    if (serviceType === 'lamp') {
      const miss = localEntries.find(e => choiceFor(lampChoices, e.serviceId) && !e.choice);
      if (miss) { alert(`請為每位人員選擇${choiceFor(lampChoices, miss.serviceId)!.label}`); return; }
    }
    if (serviceType === 'blessing' && blessingEvent && blessingEvent.packages.length > 0 && localEntries.some(e => !e.packageId)) {
      alert('請為每位人員選擇護持方案'); return;
    }
    if (serviceType === 'booking' && localEntries.some(e => !e.bookingType)) {
      alert('請為每位人員選擇諮詢類別'); return;
    }
    setAddStatus('loading');
    try {
      await onAddEntries(localEntries.map(e => ({
        name:        e.name.trim(),
        phone:       e.phone   || memberProfile?.phone || undefined,
        birthDate:   e.birthDate || undefined,
        zodiac:      e.zodiac  || undefined,
        gender:      e.gender  || undefined,
        address:     e.address || undefined,
        serviceId:   e.serviceId  || undefined,
        packageId:   e.packageId  || undefined,
        bookingType: e.bookingType || undefined,
        // 選的神明寫進備註開頭，送出時跟著 notes 進 lamp_registrations（同一般表單）
        notes:       (() => { const c = serviceType === 'lamp' ? choiceFor(lampChoices, e.serviceId) : null;
                              return (c ? withChoiceTag(e.notes, c.label, e.choice) : e.notes) || undefined; })(),
      })));
      setLocalEntries([emptyEntry()]);
      setAddStatus('success');
      setTimeout(() => setAddStatus('idle'), 5000);
    } catch {
      setAddStatus('error');
    }
  };

  // ── 服務標題 ──
  const serviceLabel =
    serviceType === 'lamp'     ? '點燈' :
    serviceType === 'blessing' ? `祈福・${session.config.eventTitle ?? ''}` :
                                 `問事・${session.config.bookingDate ?? ''} ${session.config.bookingTime === 'evening' ? '晚上' : ''}`;

  if (session.status === 'submitted') {
    return (
      <div className="mb-6 rounded-2xl border border-gray-200 bg-gray-50 p-6 text-center text-sm text-gray-400">
        <CheckCircle2 className="w-6 h-6 mx-auto mb-2 text-green-400" />
        此共享報名表已由召集人送出，不再接受新增。
      </div>
    );
  }

  return (
    <div className="mb-6 rounded-2xl border-2 border-temple-red/30 bg-white overflow-hidden shadow-sm">
      {/* 頂部 Banner */}
      {/* 頂部 Banner：標題與活動名稱**分兩行**（廟方 2026-10-12：「比較舒服」）。
          擠在同一行時活動名稱只分到不到一半的寬度，長一點的名稱會把「揪團報名」四個字
          也擠到折行，變成兩段都在折。分行之後名稱獨佔整列。
          `min-w-0` 不能省：沒有它，長名稱會把重新整理鈕擠出圓角之外。
          活動名稱用 white/80 不是 /70——它現在是獨立一行的主要資訊，
          /70 在這個底色上量到 3.92:1，小字不達 WCAG 的 4.5:1。 */}
      <div className="bg-temple-red px-5 py-3 flex items-start justify-between gap-3">
        <div className="min-w-0 text-white">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 shrink-0" />
            {/* 「共享報名表」是那張列出所有人的單，只有主揪看得到整張；
                被揪的人看到的是「加入」的入口，標題跟著換，免得以為自己在看整張單 */}
            <span className="font-semibold text-sm">{isCreator ? '共享報名表' : '揪團報名'}</span>
          </div>
          {serviceLabel.trim() && (
            <p className="text-white/80 text-xs mt-1 leading-relaxed">{serviceLabel}</p>
          )}
        </div>
        <button onClick={handleRefresh} disabled={refreshing} aria-label="重新整理名單"
          className="shrink-0 text-white/80 hover:text-white transition-colors disabled:opacity-50">
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="p-5 space-y-5">
        {/* ── 活動海報 ──
            被揪的人看到的頁面是刻意剝光的：服務介紹、方案行銷卡、主揪自己的表單全部遮掉
            （見 App.tsx 的 isSharedGuest），所以他手上只有標題那一行小字，
            根本不知道自己在報什麼（廟方 2026-10-12）。海報上本來就印著日期、費用、祈願文，
            補這一張就補齊了。
            **主揪不顯示**：他看得到完整的活動頁，同一張海報就在下面，再印一次是同一件事講兩次。
            尺寸只給上限、長寬交給圖自己——直式海報用 w-full 會被壓扁（見 CLAUDE.md）。
            不 lazy：它就在首屏，延後載入只是讓人盯著一塊空白。 */}
        {!isCreator && posterUrl && (
          <div>
            <button type="button" onClick={() => onPoster?.(posterUrl)}
              className="block w-full cursor-zoom-in" aria-label="放大活動海報">
              <img src={posterUrl} alt={blessingEvent?.title ?? serviceLabel}
                /* 哀悼灰階期間保留原色：被揪的人多半不知道發生什麼事，看到一張灰海報只會更困惑（廟方 2026-11-29） */
                className="mourning-keep block mx-auto w-auto h-auto max-w-full max-h-[24rem] rounded-xl" />
            </button>
            {onPoster && <p className="mt-2 text-center text-xs text-gray-400">點海報可放大看細節</p>}
          </div>
        )}

        {/* ── 已加入名單 ──
            **只有主揪看得到名字**（廟方 2026-09-12 定調）。被揪的人只看到人數：
            分享連結會被轉傳，任何拿到連結的人都不該看到別人的姓名、生肖、選了什麼。
            人數保留——讓親友知道這團是活的、有人在填。 */}
        {session.entries.length > 0 && (
          <div>
            <p className="text-xs font-medium text-gray-500 mb-2">已有 {session.entries.length} 人加入</p>
            {isCreator && <div className="flex flex-wrap gap-2">
              {session.entries.map(e => {
                const lampName = serviceType === 'lamp' && e.serviceId
                  ? lampConfigs.find(c => c.id === e.serviceId)?.name : undefined;
                const pkgName = serviceType === 'blessing' && e.packageId && blessingEvent
                  ? blessingEvent.packages.find(p => p.id === e.packageId)?.name : undefined;
                return (
                  <span key={e.id}
                    className="inline-flex items-center gap-1 bg-temple-red/5 border border-temple-red/20 rounded-full px-3 py-1 text-xs text-gray-700">
                    {e.name}
                    {e.zodiac && <span className="text-gray-400">· {e.zodiac}年</span>}
                    {lampName  && <span className="text-gray-400">· {lampName}</span>}
                    {pkgName   && <span className="text-gray-400">· {pkgName}</span>}
                    {serviceType === 'booking' && e.bookingType && <span className="text-gray-400">· {e.bookingType}</span>}
                  </span>
                );
              })}
            </div>}
          </div>
        )}

        {/* ── 輸入表單 ── */}
        <div>
          <p className="text-xs font-medium text-gray-500 mb-3">新增您的資料</p>
          <div className="space-y-3">
            {localEntries.map((entry, idx) => (
              <div key={entry.id} className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-600">第 {idx + 1} 位</span>
                  {localEntries.length > 1 && (
                    <button type="button"
                      onClick={() => setLocalEntries(prev => prev.filter(x => x.id !== entry.id))}
                      className="text-gray-400 hover:text-red-500 transition-colors p-0.5">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">姓名 *</label>
                    <input value={entry.name}
                      onChange={e => setLocalEntries(prev => prev.map(x => x.id === entry.id ? { ...x, name: e.target.value } : x))}
                      className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-temple-red" placeholder="姓名" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">電話（選填）</label>
                    <input value={entry.phone}
                      onChange={e => setLocalEntries(prev => prev.map(x => x.id === entry.id ? { ...x, phone: e.target.value } : x))}
                      className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-temple-red" placeholder={memberProfile?.phone || '留空同召集人'} />
                  </div>
                </div>

                {/* lamp：燈種 */}
                {serviceType === 'lamp' && (
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">燈種 *</label>
                    <select value={entry.serviceId}
                      onChange={e => setLocalEntries(prev => prev.map(x => x.id === entry.id ? { ...x, serviceId: e.target.value, choice: '' } : x))}
                      className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-temple-red">
                      <option value="">請選擇燈種</option>
                      {lampConfigs.filter(c => c.isActive).map(c => (
                        <option key={c.id} value={c.id}>{c.name}　NT${c.fee.toLocaleString()} / 年</option>
                      ))}
                    </select>
                    {(() => {
                      const c = choiceFor(lampChoices, entry.serviceId);
                      if (!c) return null;
                      return (
                        <div className="mt-2">
                          <label className="block text-xs font-medium text-gray-500 mb-1">{c.label} *</label>
                          <select value={entry.choice}
                            onChange={e => setLocalEntries(prev => prev.map(x => x.id === entry.id ? { ...x, choice: e.target.value } : x))}
                            className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-temple-red">
                            <option value="">請選擇{c.label}</option>
                            {c.options.map(o => {
                              // 扣掉這張揪團表裡已經加入的、與這次一起加的其他人（都還沒送出，資料庫數不到）
                              const base = remainingFor(c, o, lampChoiceCounts[entry.serviceId] ?? null);
                              const inSession = session.entries.filter(x => x.serviceId === entry.serviceId && readChoiceTag(x.notes)?.value === o).length;
                              const inLocal = localEntries.filter(x => x.id !== entry.id && x.serviceId === entry.serviceId && x.choice === o).length;
                              const left = base == null ? null : base - inSession - inLocal;
                              const full = left != null && left <= 0 && entry.choice !== o;
                              return <option key={o} value={o} disabled={full}>{o}{left == null ? '' : left <= 0 ? '（已額滿）' : `（剩 ${left} 盞）`}</option>;
                            })}
                          </select>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* blessing：護持方案（有方案時才顯示） */}
                {serviceType === 'blessing' && blessingEvent && blessingEvent.packages.length > 0 && (
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">護持方案 *</label>
                    <select value={entry.packageId}
                      onChange={e => setLocalEntries(prev => prev.map(x => x.id === entry.id ? { ...x, packageId: e.target.value } : x))}
                      className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-temple-red">
                      <option value="">請選擇方案</option>
                      {blessingEvent.packages.map(pkg => (
                        <option key={pkg.id} value={pkg.id}>{pkg.name}　NT${pkg.fee.toLocaleString()}{pkg.description ? `　${pkg.description}` : ''}</option>
                      ))}
                    </select>
                  </div>
                )}

                {/* blessing：性別 */}
                {serviceType === 'blessing' && (
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">性別</label>
                    <select value={entry.gender}
                      onChange={e => setLocalEntries(prev => prev.map(x => x.id === entry.id ? { ...x, gender: e.target.value } : x))}
                      className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-temple-red">
                      <option value="">不指定</option>
                      {['信士', '信女', '小兒（16歲以下）', '小女兒（16歲以下）'].map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                )}

                {/* booking：諮詢類別 */}
                {serviceType === 'booking' && (
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">諮詢類別 *</label>
                    <select value={entry.bookingType}
                      onChange={e => setLocalEntries(prev => prev.map(x => x.id === entry.id ? { ...x, bookingType: e.target.value } : x))}
                      className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-temple-red">
                      <option value="">請選擇類別</option>
                      {Object.values(ConsultationType).map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                )}

                {/* 生日 */}
                <BirthDatePicker
                  key={`shared-${entry.id}-${entry._bKey}`}
                  birthDate={entry.birthDate}
                  zodiac={entry.zodiac}
                  onChange={(birthDate, zodiac) => setLocalEntries(prev => prev.map(x => x.id === entry.id ? { ...x, birthDate, zodiac } : x))}
                />
                {/* 生肖：有生日就由生日推算，不讓人手選。
                    舊版是「自動帶入之後仍可改」的下拉，結果出現過生日與生肖對不起來的
                    資料（民國112年11月5日是兔年，卻被選成蛇）。生肖是生日的函數、
                    不是獨立的意見，開放編輯只會製造矛盾。
                    2026-08-11 全站統一時掃了報名表與會員中心，**這裡因為揪團停用被漏掉**，
                    2026-09-02 補上。沒填生日的才保留下拉。 */}
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">生肖</label>
                  {entry.birthDate ? (
                    <div className="w-full border border-gray-200 bg-gray-50 rounded-lg px-3 py-1.5 text-sm text-[#2E2A22] flex items-center justify-between">
                      <span>{entry.zodiac ? `${entry.zodiac}年` : '—'}</span>
                      <span className="text-[11px] text-gray-400">依生日自動換算</span>
                    </div>
                  ) : (
                    <select value={entry.zodiac || ''}
                      onChange={e => setLocalEntries(prev => prev.map(x => x.id === entry.id ? { ...x, zodiac: e.target.value as ZodiacSign || undefined } : x))}
                      className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-temple-red">
                      <option value="">請選擇（填生日就會自動帶入）</option>
                      {Object.values(ZodiacSign).map(z => <option key={z} value={z}>{z}年</option>)}
                    </select>
                  )}
                </div>
                {/* 地址 */}
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">居住地址</label>
                  <input value={entry.address}
                    onChange={e => setLocalEntries(prev => prev.map(x => x.id === entry.id ? { ...x, address: e.target.value } : x))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-temple-red" placeholder="居住地址（選填）" />
                </div>
              </div>
            ))}
          </div>

          {/* 新增人員按鈕 */}
          <button type="button"
            onClick={() => setLocalEntries(prev => [...prev, emptyEntry()])}
            className="w-full mt-2 py-2 border border-dashed border-gray-300 rounded-xl text-xs text-gray-400 hover:border-temple-red hover:text-temple-red transition-colors flex items-center justify-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> 新增一人
          </button>
        </div>

        {/* ── 狀態提示 ── */}
        {addStatus === 'success' && (
          <div className="flex items-center gap-2 text-green-600 text-sm bg-green-50 rounded-xl px-4 py-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            您的資料已加入，感謝！召集人確認後將統一送出。
          </div>
        )}
        {addStatus === 'error' && (
          <p className="text-red-500 text-xs">加入失敗，請稍後再試。</p>
        )}
        {submitStatus === 'success' && (
          <div className="flex items-center gap-2 text-green-600 text-sm bg-green-50 rounded-xl px-4 py-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            全部報名已送出！
          </div>
        )}
        {submitStatus === 'error' && (
          <p className="text-red-500 text-xs">送出失敗，請稍後再試。</p>
        )}

        {/* ── 操作按鈕 ── */}
        <div className="space-y-2">
          <button type="button" onClick={handleAddEntries} disabled={addStatus === 'loading'}
            className="w-full py-2.5 bg-temple-red text-white rounded-xl text-sm font-semibold hover:bg-temple-red/90 transition-colors disabled:opacity-60">
            {addStatus === 'loading' ? '加入中…' : `加入報名表（${localEntries.length} 人）`}
          </button>
          {isCreator && session.entries.length > 0 && (
            <button type="button" onClick={onSubmitAll}
              disabled={submitStatus === 'loading' || submitStatus === 'success'}
              className="w-full py-2.5 border-2 border-temple-red text-temple-red rounded-xl text-sm font-semibold hover:bg-temple-red/5 transition-colors disabled:opacity-60">
              {submitStatus === 'loading' ? '送出中…' : `確認送出全部（共 ${session.entries.length} 人）`}
            </button>
          )}
          {/* 刪除放最下面、做成文字連結而不是按鈕：它是破壞性動作，不該跟「加入」「送出」
              長得一樣、擺在一起被誤按。只有主揪看得到；被揪的人本來就刪不掉（RLS）。 */}
          {isCreator && onDelete && (
            <button type="button" onClick={onDelete}
              className="w-full pt-2 text-xs text-gray-400 hover:text-red-600 underline underline-offset-2 transition-colors">
              刪除這張揪團報名表
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default SharedFormPanel;
