import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, HeartHandshake } from 'lucide-react';
import BankInfoBox, { BANK_RELOCATION } from './BankInfoBox';
import LineLinkCard from './LineLinkCard';
import StoryPage, { StoryBlock, splitParagraphs, renderInline } from './StoryPage';
import BirthDatePicker from './BirthDatePickerLazy';
import SuccessPanel from './SuccessPanel';
import { getAboutSections, getRelocationPlans, getRelocationReport, getSiteImagePublicUrl, submitDonation, RelocationReport } from '../services/supabase';
import { sendDonationThanks } from '../services/notifyConfirm';
import { AboutSection, DonationType, RelocationPlan } from '../types';
import { isValidPhone, PHONE_FORMAT_HINT } from '../services/phone';
import { ANCESTOR_GENDERS, isAncestor } from '../lib/ancestor';
import LineLoginHint from './LineLoginHint';

/** 會員已填過的資料，由 App 往下傳（這一頁是懶載入的，不能反向 import App） */
export interface RelocationDonorDefaults {
  name?: string;
  gender?: string;
  address?: string;
  birthDate?: string;
  phone?: string;
}

/**
 * 遷址募款（獨立頁）
 *
 * 圖文段落與捐款方案表格都來自後台，廟方自行維護：
 *   段落 → about_sections（page = 'relocation'）
 *   方案 → relocation_plans（金額當欄、回饋項目當列的矩陣）
 * 匯款帳號 2026-09-12 起先撤下（等協會與專款帳戶成立），頁尾改放說明，見 RemittanceNotice。
 */

const toStoryBlock = (s: AboutSection): StoryBlock => ({
  heading: s.heading || undefined,
  paragraphs: splitParagraphs(s.body),
  image: s.imagePath ? getSiteImagePublicUrl(s.imagePath) : undefined,
  imageAlt: s.heading || '遷址',
  caption: s.caption || undefined,
});

/** 空字串的格子在表格裡留白，用「—」比空白更明確地表示「這一級沒有」 */
const cellText = (v: string): string => (v.trim() === '' ? '—' : v.trim());
const isYes = (v: string): boolean => /^[✓✔V v]$/.test(v.trim());

/**
 * 金額級距補上「元」。
 *
 * 後台存的是純數字字串（`600`、`1,000`），畫面上只有數字看不出單位。
 * 在渲染層補而不是改資料，後台之後新增級距也自動有單位，不會有人忘記打。
 *
 * 三種格式都要顧到：
 *   `600`          → `600 元`
 *   `100,000 以上` → `100,000 元以上`（單位插在數字後面，不是整串後面）
 *   `隨喜`         → 原樣（沒有數字就不是金額，加了會變成「隨喜元」）
 */
const withCurrency = (tier: string): string => {
  const m = tier.trim().match(/^([\d,]+)\s*(.*)$/);
  if (!m) return tier;
  return m[2] ? `${m[1]} 元${m[2]}` : `${m[1]} 元`;
};

/**
 * 一張方案表
 *
 * 桌機用真表格：金額橫向並列才看得出「多捐一級多什麼」。
 * 手機改成一張金額一張卡：六欄的矩陣在 375px 寬會擠成無法閱讀的字串，
 * 橫向捲動又會讓左邊的項目名稱捲出畫面，看了也不知道在對哪一列。
 */
const PlanTable: React.FC<{ plan: RelocationPlan; onPick: (tierIndex: number) => void; picked?: number }> = ({ plan, onPick, picked }) => {
  /** 手機：同一時間只展開一級的回饋內容（2026-11-30 改版前是一級一張卡，五級就五張，月供養＋單次供養共十張、約 2,000px） */
  const [view, setView] = useState(0);
  if (plan.tiers.length === 0 || plan.rows.length === 0) return null;
  // 表單選了哪一級，上面就跟著跳到那一級；之後仍可自己點別的金額看（顯示一律看 view）
  useEffect(() => { if (picked != null) setView(picked); }, [picked]);
  const shown = view;
  return (
    // sr/sr-up 由 StoryPage 的共用捲動處理接手；整頁都會動，表格原地不動會突兀
    <section className="mt-12 sr sr-up">
      {plan.title && (
        <h3 className="balance-text text-2xl sm:text-3xl font-bold text-temple-dark font-serif text-center">
          {plan.title}
        </h3>
      )}
      <div className="flex items-center justify-center gap-3 mt-3 mb-6">
        <span className="w-12 h-px bg-temple-gold/70" />
        <span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" />
        <span className="w-12 h-px bg-temple-gold/70" />
      </div>

      {/* 上下說明都不設 max-w：要與表格同寬，而表格是 w-full 撐滿容器 */}
      {plan.intro && (
        <p className="mb-6 text-gray-600 leading-loose">{renderInline(plan.intro)}</p>
      )}

      {/* 手機：金額是一排按鈕，下面只列這一級的回饋，按「選這一級」直接帶到登記表並選好 */}
      <div className="md:hidden">
        <div className="flex flex-wrap gap-2" role="group" aria-label={`${plan.title} 金額`}>
          {plan.tiers.map((tier, ti) => (
            <button key={ti} type="button" aria-pressed={shown === ti} onClick={() => setView(ti)}
              className={`px-4 py-2 rounded-full border text-base font-serif font-bold transition-colors ${shown === ti
                ? 'bg-temple-red border-temple-red text-white' : 'bg-white border-temple-gold/50 text-temple-red'}`}>
              {withCurrency(tier)}
            </button>
          ))}
        </div>
        {plan.tiers.map((tier, ti) => ti !== shown ? null : (
          <div key={ti} className="mt-4 bg-white rounded-lg shadow-md border-l-4 border-temple-gold p-5">
            <div className="flex items-baseline gap-2 mb-3">
              <span className="text-sm text-gray-500">{plan.amountHeader}</span>
              <span className="text-xl font-bold text-temple-red font-serif">{withCurrency(tier)}</span>
            </div>
            <ul className="space-y-1.5">
              {/*
                手機卡片只列「這一級有的」。桌機是矩陣表格，橫向能一眼比較各級差異，
                沒有的畫「—」才有意義；手機一級一張卡，沒有比較對象，
                列一堆灰色的「—」只是干擾（廟方回報前四級的「祖廟宮印黃布」就是這樣）。
              */}
              {plan.rows.map((row, ri) => {
                const v = row.cells[ti] ?? '';
                const has = isYes(v) || cellText(v) !== '—';
                if (!has) return null;
                return (
                  <li key={ri} className="flex items-start gap-2 text-sm text-gray-700">
                    <span className="w-4 shrink-0 text-center font-bold">✓</span>
                    <span>{row.label}</span>
                    {/* 格子不是打勾也不是空的（例如寫「2份」）就把內容一起顯示 */}
                    {!isYes(v) && <span className="text-gray-600">（{cellText(v)}）</span>}
                  </li>
                );
              })}
            </ul>
            <button type="button" onClick={() => onPick(ti)}
              className="mt-4 w-full py-3 rounded-lg bg-temple-red text-white font-bold hover:bg-[#5C4310]">
              選這一級，填寫護持登記
            </button>
          </div>
        ))}
      </div>

      {/* 桌機：矩陣表格。欄位多時容器自己橫捲，不讓整頁被撐寬 */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full bg-white rounded-lg shadow-md overflow-hidden text-center">
          <thead>
            <tr className="bg-temple-gold/15 text-temple-red">
              <th scope="col" className="text-left font-serif font-bold px-5 py-4 whitespace-nowrap">
                {plan.amountHeader}
              </th>
              {plan.tiers.map((t, i) => (
                <th key={i} scope="col" className="font-serif font-bold px-5 py-4 whitespace-nowrap">{withCurrency(t)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {plan.rows.map((row, ri) => (
              <tr key={ri} className={ri % 2 === 1 ? 'bg-temple-bg/50' : ''}>
                <th scope="row" className="text-left font-medium text-temple-dark px-5 py-3 whitespace-nowrap">
                  {row.label}
                </th>
                {plan.tiers.map((_, ti) => {
                  const v = row.cells[ti] ?? '';
                  return (
                    <td key={ti} className={`px-5 py-3 ${isYes(v) ? 'text-temple-red font-bold' : 'text-gray-400'}`}>
                      {isYes(v) ? '✓' : cellText(v)}
                    </td>
                  );
                })}
              </tr>
            ))}
            {/* 最後一列是每一級的「選這一級」：看完表格就能直接報，不必往下找表單再選一次 */}
            <tr className="border-t border-temple-gold/30">
              <th scope="row" className="px-5 py-3"><span className="sr-only">選擇</span></th>
              {plan.tiers.map((t, ti) => (
                <td key={ti} className="px-3 py-3">
                  <button type="button" onClick={() => onPick(ti)} aria-label={`選 ${withCurrency(t)}，填寫護持登記`}
                    className="px-3 py-1.5 rounded-lg bg-temple-red text-white text-sm font-semibold whitespace-nowrap hover:bg-[#5C4310]">
                    選這一級
                  </button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {plan.note && (
        <p className="mt-4 text-sm text-gray-500 leading-relaxed">{renderInline(plan.note)}</p>
      )}
    </section>
  );
};

/**
 * 頁尾收束：遷址募資的專屬匯款帳號（廟方 2026-10-23 提供）
 *
 * 2026-09-12 曾經整個撤下（當時要等協會成立、專款帳戶設好），頁尾只放一段
 * 「之後主動通知」的說明——**那段時間這一頁等於沒有行動點**：信眾看完方案表
 * 想護持，畫面上沒有任何一個地方告訴他下一步做什麼。
 *
 * 現在的帳號是廟方自己重新給的，不是從 git 歷史翻回來的。
 * **下次再撤下又放回來時一樣要重新確認**，專款帳戶不保證是同一個。
 *
 * 帳號與「一般捐獻」是**兩個不同的帳戶，絕對不可混用**，所以這裡用
 * BANK_RELOCATION 這個具名常數，而不是元件自己預設一個（見 BankInfoBox 檔頭）。
 *
 * 感恩那幾句是廟方的文案，逐字照放；每行各自一個 <p> 而不是用 <br> 硬斷，
 * 手機上塞不下的那行才能自然折行、不會斷在奇怪的地方。
 */
const THANKS_LINES = [
  '感恩您的耐心與護持',
  '每一份願意同行的心意',
  '都是陪伴和聖壇走向新家的重要力量',
];

/**
 * 遷址護持登記表（廟方 2026-10-23：「遷址捐款，最後面的捐款也要填寫姓名、性別、
 * 出生年月日、地址，還有要哪個捐款方案」）
 *
 * 在這之前這一頁只有一組匯款帳號：信眾匯了款，廟方只看得到一筆入帳，
 * 不知道是誰、選的是月供養還是單次供養——而方案裡寫著「誦經祈福」與
 * 「遷址功德簿」，兩樣都要姓名生辰地址才做得出來。
 *
 * **寫進既有的 donations 表，type = '遷址護持'**（同「神尊修復」那一套）。
 * 不另開一張表：後台的捐獻管理、應收、流量來源、信眾名冊與感謝信全部已經讀
 * donations，另開一張等於那五個地方各漏一塊。
 * 收款帳戶仍然是遷址專款（BANK_RELOCATION），與一般捐獻**不是同一個帳戶**。
 *
 * **金額跟著方案走，不讓人自己打**——方案表上就是那幾級，自由輸入只會出現
 * 對不上任何一級的金額，廟方得回頭一個一個問。只有「隨喜」與「以上」這兩種
 * 級距本來就沒有固定數字，那時才開一格讓他填。
 */
const GENDERS = ['信士', '信女', '小兒（16歲以下）', '小女兒（16歲以下）'];
/**
 * 以先人名義護持（2026-12-22 廟方：「有師姐想用他爸的名義募款，發現填不了」「先人只需要填姓名跟性別」
 * 「幫先人報名，必須是註冊會員，這樣就會有留一下後人自己的電話」）。
 * 選了就收起生日、地址，電話是後人自己的（會員資料自動帶入、必填）；沒登入不能送出。
 */
const inputCls = 'w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red transition-all outline-none';
const labelCls = 'block text-sm font-medium text-gray-700 mb-1';

/** 這一級是不是「沒有固定金額」——隨喜，或是「100,000 以上」這種開放級距 */
const isOpenTier = (tier: string): boolean => !/^[\d,]+$/.test(tier.trim());
/** 級距的數字部分，用來當開放級距的下限（抓不到就不設限） */
const tierFloor = (tier: string): number | undefined => {
  const m = tier.trim().match(/^([\d,]+)/);
  return m ? Number(m[1].replace(/,/g, '')) : undefined;
};

const RelocationDonationForm: React.FC<{
  plans: RelocationPlan[];
  defaults?: RelocationDonorDefaults;
  /** 選到哪一級（`方案索引:級距索引`）由頁面持有：上面的方案表按「選這一級」要能帶進來 */
  pick: string;
  setPick: (v: string) => void;
  isMember: boolean;
  onLogin: () => void;
}> = ({ plans, defaults, pick, setPick, isMember, onLogin }) => {
  const [name, setName]         = useState('');
  const [phone, setPhone]       = useState('');
  const [gender, setGender]     = useState('');
  const [birthDate, setBirth]   = useState('');
  const [address, setAddress]   = useState('');
  const [openAmount, setOpen]   = useState('');
  const [email, setEmail]       = useState('');
  const [notes, setNotes]       = useState('');
  const [status, setStatus]     = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  /** 送出成功時的金額與方案，成功畫面要照著講 */
  const [done, setDone]         = useState<{ amount: number; label: string; id: string } | null>(null);
  /**
   * BirthDatePicker 的年月日是內部 state、只在掛載時讀一次 value，
   * 所以帶入會員生日時要換 key 強迫重新掛載（同四個表單的 `_bKey`）。
   */
  const [bKey, setBKey]         = useState(0);
  const ancestor = isAncestor(gender);
  /** 先人要會員才能送出：沒登入就顯示登入按鈕、擋住送出 */
  const needLogin = ancestor && !isMember;
  const ancestorRef = useRef(false);
  ancestorRef.current = ancestor;

  /** 會員登入時姓名已帶入自己的：改選先人要清掉，不然會把自己的名字登記成先人；改回來再帶入。自己打的字不動 */
  const pickGender = (g: string) => {
    const next = isAncestor(g), own = defaults?.name || '';
    if (next && !ancestor) setName(v => (v === own ? '' : v));
    if (!next && ancestor) setName(v => v || own);
    setGender(g);
  };

  /**
   * 會員資料自動帶入：**只補空欄位**，使用者改過的一律不動（同四個表單的規則）。
   * 依賴只放 defaults 的各欄位值，不放整個物件——App 每次渲染都會給一個新物件。
   */
  useEffect(() => {
    if (!defaults) return;
    let gotBirth = false;
    if (!ancestorRef.current) setName(v => v || defaults.name || '');
    setGender(v => v || defaults.gender || '');
    setAddress(v => v || defaults.address || '');
    setPhone(v => v || defaults.phone || '');
    setBirth(v => { if (v || !defaults.birthDate) return v; gotBirth = true; return defaults.birthDate; });
    if (gotBirth) setBKey(k => k + 1);
  }, [defaults?.name, defaults?.gender, defaults?.address, defaults?.phone, defaults?.birthDate]);

  // 換級距（不論是表單下拉還是上面方案表的「選這一級」）就清掉自填金額，免得 15 萬殘留到「隨喜」
  useEffect(() => { setOpen(''); }, [pick]);

  const visible = plans.filter(p => p.tiers.length > 0);
  const [pi, ti] = pick.split(':').map(Number);
  const plan = pick ? visible[pi] : undefined;
  const tier = plan ? plan.tiers[ti] : undefined;
  const open = tier ? isOpenTier(tier) : false;
  const floor = tier && open ? tierFloor(tier) : undefined;
  const amount = tier ? (open ? Number(openAmount || 0) : Number(tier.replace(/,/g, ''))) : 0;

  if (visible.length === 0) return null;   // 方案還沒建好就不顯示表單，不要給一張選不了的表

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plan || !tier) return;
    if (amount <= 0) { alert('請填寫護持金額。'); return; }
    if (needLogin) { onLogin(); return; }
    if (!isValidPhone(phone)) { alert(PHONE_FORMAT_HINT); return; }
    if (floor && amount < floor) { alert(`這一級的金額要 ${floor.toLocaleString()} 元以上。`); return; }
    setStatus('loading');
    try {
      const label = `${plan.title}　${withCurrency(tier)}`;
      const id = await submitDonation({
        name: name.trim(), phone: phone.trim(),
        gender: gender || undefined,
        // 先人不收生日、地址：會員自動帶入的是他自己的，不可以跟著送出去
        birthDate: (!ancestor && birthDate) || undefined,
        address: (!ancestor && address.trim()) || undefined,
        amount,
        type: DonationType.RELOCATION,
        relocationPlan: plan.title,
        relocationTier: withCurrency(tier),
        notes: notes.trim() || undefined,
        email: email.trim() || undefined,
      });
      // 捐獻不等廟方確認，送出當下就寄感謝信（廟方 2026-10-13）。
      // 沒填信箱、電話也對不上會員帳號時後端會安靜跳過，這裡不必判斷。
      sendDonationThanks([id]);
      setDone({ amount, label, id });
      setStatus('success');
    } catch {
      setStatus('error');
    }
  };

  if (status === 'success' && done) {
    return (
      // 成功畫面也帶表單與帳號的 id：頁首兩顆按鈕送出後照樣捲得過來
      <section id="relocation-form" className="mt-16 sr sr-up scroll-mt-24">
        <SuccessPanel className="rounded-2xl border-2 border-temple-gold bg-temple-gold/10 px-5 py-9 sm:px-10 sm:py-11 text-center">
          <div className="w-16 h-16 rounded-full bg-temple-gold/25 flex items-center justify-center mx-auto mb-5">
            <CheckCircle2 className="w-9 h-9 text-temple-red" aria-hidden="true" />
          </div>
          <h3 className="text-2xl font-bold text-temple-dark font-serif mb-2">已收到您的護持登記</h3>
          <p className="text-gray-700 mb-1">{done.label}</p>
          <p className="text-2xl font-bold text-temple-red font-serif mb-5">NT$ {done.amount.toLocaleString()}</p>
          {/* **這裡刻意不再放一次匯款帳號。** 登記只是告訴廟方「是誰、要哪一個方案」，
              錢還沒匯——所以金額一定要講；但帳號就在下一塊（RemittanceNotice），
              兩塊緊鄰著各印一次帳號與「請填後五碼」，同一件事講了兩遍。
              要講的是「錢還沒付、往下看」，不是把帳號複製一份。 */}
          <p className="text-gray-700 mb-5">請匯款至<span className="font-semibold text-temple-red">遷址募資專屬帳號</span>，金額如上。</p>
          {/* 帳號就放在成功畫面上（2026-11-30 起頁尾不再另放一份），照著抄不必往下找 */}
          <div id="relocation-bank" className="max-w-sm mx-auto text-left scroll-mt-24"><BankInfoBox account={BANK_RELOCATION} /></div>
        </SuccessPanel>
        {/* 加 LINE 好友（廟方 2026-11-27）：之後的確認與感謝狀用 LINE 通知 */}
        <LineLinkCard table="donations" ids={[done.id]} className="mt-6" />
      </section>
    );
  }

  return (
    <section id="relocation-form" className="mt-16 sr sr-up scroll-mt-24">
      <h3 className="balance-text text-2xl sm:text-3xl font-bold text-temple-dark font-serif text-center">
        我要護持遷址
      </h3>
      <div className="flex items-center justify-center gap-3 mt-3 mb-4" aria-hidden="true">
        <span className="w-12 h-px bg-temple-gold/70" />
        <span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" />
        <span className="w-12 h-px bg-temple-gold/70" />
      </div>
      <p className="text-center text-gray-600 mb-8 max-w-2xl mx-auto">
        方案中的誦經祈福與遷址功德簿都要用到您的姓名與生辰，請一併填寫。
        也可以用先人的名義護持，登入會員後只需要填先人的姓名與性別。
      </p>

      <form onSubmit={submit} className="bg-white rounded-2xl shadow-xl border border-temple-gold/20 p-5 sm:p-10 space-y-5">
        {/* 會員資料會帶入護持人（donorDefaults） */}
        <LineLoginHint />
        {/* **方案選在最前面**（廟方 2026-10-24）。先決定「要哪一個方案」再填「我是誰」
            才是信眾腦中的順序；而且金額是跟著方案走的，填完一整頁姓名生辰才發現
            這一級不是自己要的，等於白填。同問事表單把場次移到人員卡片之前那一次
            （2026-10-12，見 CLAUDE.md）。
            **金額與小計要跟著方案一起搬**：金額只有「隨喜」「10 萬以上」那兩種級距
            才出現，小計也只由方案與級距算出來——它們與方案是同一件事，拆開就會
            變成「在畫面上方選方案、在下方某處才看得到自己選了多少錢」。
            這不牴觸祈福報名表那條「合計放到最後」：那一頁的合計由方案、隨喜、加購、
            供品四樣加總，所以得等全部選完；這裡的金額只由方案決定，底下的欄位
            一個都不會改變它。 */}
        <label className="block">
          <span className={labelCls}>護持方案 *</span>
          <select required value={pick} onChange={e => { setPick(e.target.value); setOpen(''); }}
            className={`${inputCls} bg-white`}>
            <option value="">請選擇方案與級距</option>
            {visible.map((p, i) => (
              <optgroup key={p.id} label={p.title}>
                {p.tiers.map((t, j) => (
                  <option key={`${i}:${j}`} value={`${i}:${j}`}>{withCurrency(t)}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        {/* 「隨喜」與「100,000 以上」本來就沒有固定數字，只有這兩種才開一格讓人填；
            其餘級距金額就是級距本身，不給改——自由輸入只會出現對不上任何一級的金額 */}
        {open && (
          <label className="block">
            <span className={labelCls}>護持金額（NTD）*</span>
            <input required type="number" min={floor ?? 1} value={openAmount}
              onChange={e => setOpen(e.target.value)}
              placeholder={floor ? `${floor.toLocaleString()} 元以上` : '金額隨喜'}
              className={inputCls} />
          </label>
        )}

        {tier && amount > 0 && (
          <div className="rounded-xl bg-temple-gold/15 border border-temple-gold/40 px-4 py-3 flex items-baseline justify-between gap-3">
            <span className="text-sm text-gray-700">{plan!.title}　{withCurrency(tier)}</span>
            <span className="text-lg font-bold text-temple-red font-serif whitespace-nowrap">NT$ {amount.toLocaleString()}</span>
          </div>
        )}

        {/* 匯款帳號就在表單裡（2026-11-30 改版：原本在表單之後，填完還要往下找）。
            遷址專款帳戶，與一般捐獻不是同一個，絕對不可混用 */}
        <div id="relocation-bank" className="scroll-mt-24">
          <BankInfoBox account={BANK_RELOCATION} />
        </div>

        <div className="grid sm:grid-cols-2 gap-5">
          <label className="block">
            <span className={labelCls}>{ancestor ? '先人姓名 *' : '姓名 *'}</span>
            <input required value={name} onChange={e => setName(e.target.value)} className={inputCls} />
          </label>
          <label className="block">
            <span className={labelCls}>性別 *</span>
            <select required value={gender} onChange={e => pickGender(e.target.value)} className={`${inputCls} bg-white`}>
              <option value="">請選擇</option>
              {GENDERS.map(g => <option key={g} value={g}>{g}</option>)}
              <optgroup label="以先人名義護持">
                {ANCESTOR_GENDERS.map(g => <option key={g} value={g}>{g}</option>)}
              </optgroup>
            </select>
          </label>
          <label className="block">
            {/* 電話是必填不是順便加的：全站的報名紀錄都以電話為鍵（見 my_phone()），
                會員日後要在會員中心看到這一筆、廟方要回頭聯絡，都靠它 */}
            <span className={labelCls}>{ancestor ? '您的聯絡電話 *' : '聯絡電話 *'}</span>
            <input required type="tel" value={phone} onChange={e => setPhone(e.target.value)}
              placeholder="請留下方便聯繫的電話" className={inputCls} />
          </label>
          {!ancestor && (
          <label className="block">
            <span className={labelCls}>現居地址 *</span>
            <input required value={address} onChange={e => setAddress(e.target.value)} className={inputCls} />
          </label>
          )}
        </div>

        {needLogin && (
          <div role="alert" className="rounded-xl border border-temple-gold/50 bg-temple-gold/10 px-4 py-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-gray-700 leading-relaxed">
              <span className="block font-bold text-temple-dark">以先人名義護持，請先登入會員</span>
              還不是會員可以馬上註冊，這樣我們才聯絡得到您。
            </p>
            <button type="button" onClick={onLogin}
              className="shrink-0 min-h-[44px] px-5 py-2 rounded-lg bg-temple-red text-white text-sm font-bold hover:bg-[#5C1A04]">
              登入／註冊會員
            </button>
          </div>
        )}

        {/* 生日走全站共用的那一支：預設國曆、旁邊一行「我只知道農曆」給長者。
            兩條路徑輸出同一種合併字串，資料庫裡只有一種格式（見 CLAUDE.md） */}
        {!ancestor && (
        <div>
          <span className={labelCls}>出生年月日 *</span>
          <BirthDatePicker key={bKey} birthDate={birthDate} onChange={setBirth} hideLabel />
        </div>
        )}

        {/* 電子信箱：**不加 required、不加格式以外的任何阻擋**——這是送出路徑，
            擋下來的那一刻就是一筆護持沒了，一個打錯的信箱遠比那輕微 */}
        <label className="block">
          <span className={labelCls}>電子信箱（選填）</span>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)}
            placeholder="example@gmail.com" className={inputCls} />
          <span className="block text-xs text-gray-400 mt-1">填了就會收到本壇的感謝信；不填也可以護持。</span>
        </label>

        <label className="block">
          <span className={labelCls}>備註 / 匯款帳號後五碼（選填）</span>
          <input value={notes} onChange={e => setNotes(e.target.value)}
            placeholder="匯款後填寫，方便核對" className={inputCls} />
        </label>

        {status === 'error' && (
          <div role="alert" className="bg-red-50 text-red-700 p-4 rounded-lg flex items-center gap-2">
            <AlertCircle className="w-5 h-5" aria-hidden="true" />
            <span>送出失敗，請檢查網路或稍後再試。</span>
          </div>
        )}

        <button type="submit" disabled={status === 'loading' || needLogin}
          className="w-full py-4 text-lg font-bold rounded-lg shadow-lg flex items-center justify-center gap-2 transition-all bg-temple-red text-white hover:bg-[#5C1A04] hover:shadow-xl transform hover:-translate-y-1 disabled:opacity-60 disabled:cursor-not-allowed disabled:transform-none">
          <HeartHandshake className="w-5 h-5" aria-hidden="true" />
          {status === 'loading' ? '送出中...' : '送出護持登記'}
        </button>
      </form>
    </section>
  );
};

/** 頁尾的感恩語。匯款帳號 2026-11-30 起移到登記表裡與成功畫面，這裡只留廟方的感謝文案 */
const RemittanceNotice: React.FC = () => (
  <section className="mt-16 sr sr-up">
    <div className="rounded-2xl border-2 border-temple-gold bg-temple-gold/10 px-5 py-9 sm:px-10 sm:py-11 text-center">
      <div className="space-y-1">
        {THANKS_LINES.map(line => (
          <p key={line} className="font-serif text-base sm:text-lg text-gray-700 leading-relaxed [text-wrap:balance]">{line}</p>
        ))}
      </div>
    </div>
  </section>
);

/** 數字欄：容許廟方打「12,000」「12000 元」，只取數字；空白或打不出數字的回 null（不顯示，而不是顯示 0） */
const num = (s: string): number | null => {
  const d = s.replace(/[^\d.]/g, '');
  const n = Number(d);
  // 「1.2.3」這種打錯的值會變 NaN，畫面不可以出現 NT$ NaN
  return d && Number.isFinite(n) ? n : null;
};
const fmtNT = (n: number | null) => (n == null ? '—' : `NT$ ${n.toLocaleString()}`);
const fmtN = (n: number | null, unit: string) => (n == null ? '—' : `${n.toLocaleString()} ${unit}`);

/**
 * 遷址募款明細公告（2026-11-29 廟方）：後台「遷址募款」手填的八個數字。
 * 本月合計一律用單次＋月供養加總。八格全空就整塊不畫（還沒公告的月份不要出現一張全是「—」的卡）。
 */
const RelocationReportCard: React.FC<{ r: RelocationReport }> = ({ r }) => {
  const sc = num(r.singleCount), sa = num(r.singleAmount), mc = num(r.monthlyCount), ma = num(r.monthlyAmount);
  const sum = (a: number | null, b: number | null) => (a == null && b == null ? null : (a ?? 0) + (b ?? 0));
  // 本月合計一律自動加總，不讀存的值（2026-11-29 廟方：這兩格不用設定）
  const tc = sum(sc, mc), ta = sum(sa, ma);
  const cd = num(r.cumulativeDonors), ca = num(r.cumulativeAmount);
  if ([sc, sa, mc, ma, tc, ta, cd, ca].every(v => v == null)) return null;
  const [y, m] = r.month.split('-').map(Number);
  const monthLabel = y && m ? `${y - 1911 > 0 ? `民國${y - 1911}年` : `${y}年`}${m}月` : '本月';
  const rows: Array<{ label: string; count: string; amount: string; strong?: boolean }> = [
    { label: '單次募款', count: fmtN(sc, '筆'), amount: fmtNT(sa) },
    { label: '月供養募款', count: fmtN(mc, '筆'), amount: fmtNT(ma) },
    { label: '本月合計', count: fmtN(tc, '筆'), amount: fmtNT(ta), strong: true },
  ];
  return (
    <section className="mt-12 sr sr-up">
      <h3 className="balance-text text-2xl sm:text-3xl font-bold text-temple-dark font-serif text-center">遷址募款明細公告</h3>
      <div className="flex items-center justify-center gap-3 mt-3 mb-6" aria-hidden="true">
        <span className="w-12 h-px bg-temple-gold/70" />
        <span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" />
        <span className="w-12 h-px bg-temple-gold/70" />
      </div>
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-md border border-temple-gold/30 overflow-hidden">
        {/* 累計放最上面最大：信眾最想知道的是「一共募到多少、多少人一起護持」 */}
        <div className="grid grid-cols-2 divide-x divide-temple-gold/20 bg-temple-gold/10">
          <div className="px-4 py-5 sm:py-6 text-center">
            <p className="text-xs sm:text-sm text-gray-600">累計護持人數</p>
            <p className="mt-1 text-xl sm:text-3xl whitespace-nowrap font-bold text-temple-dark font-serif">{fmtN(cd, '人')}</p>
          </div>
          <div className="px-4 py-5 sm:py-6 text-center">
            <p className="text-xs sm:text-sm text-gray-600">累計募款金額</p>
            <p className="mt-1 text-xl sm:text-3xl whitespace-nowrap font-bold text-temple-red font-serif">{fmtNT(ca)}</p>
          </div>
        </div>
        <div className="px-4 sm:px-6 pt-4 pb-2">
          <p className="text-sm font-semibold text-temple-dark">{monthLabel}</p>
        </div>
        <table className="w-full text-sm sm:text-base">
          <thead className="sr-only"><tr><th>項目</th><th>筆數</th><th>金額</th></tr></thead>
          <tbody>
            {rows.map(x => (
              <tr key={x.label} className={x.strong ? 'border-t-2 border-temple-gold/40 bg-temple-gold/5' : 'border-t border-gray-100'}>
                <th scope="row" className={`text-left px-4 sm:px-6 py-3 ${x.strong ? 'font-bold text-temple-dark' : 'font-medium text-gray-700'}`}>{x.label}</th>
                <td className={`px-2 py-3 text-right whitespace-nowrap ${x.strong ? 'font-bold text-temple-dark' : 'text-gray-600'}`}>{x.count}</td>
                <td className={`px-4 sm:px-6 py-3 text-right whitespace-nowrap ${x.strong ? 'font-bold text-temple-red' : 'text-gray-800'}`}>{x.amount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

/**
 * 遷址募款目標（廟方 2026-11-30：「目標金額 3000 萬」）。改目標只改這裡。
 * 已募金額讀後台「遷址募款明細公告」的累計金額，不從報名資料加總——那是廟方核對過的公告數字。
 */
const RELOCATION_GOAL = 30_000_000;

/**
 * 頁首的募款重點（2026-11-30 改版）：原本「已募多少、怎麼護持」在三篇長文之後，
 * 手機要滑過約 3,000px 才看得到第一個數字、6,700px 才看得到匯款帳號。
 * **進度條照實畫**：目前不到 1%，條只會是細細一段——寧可這樣也不誇大，
 * 數字本身（已募、人數、目標）才是重點。最少留一點寬度，否則看起來像沒載入。
 */
const RelocationProgress: React.FC<{ r: RelocationReport | null; onDonate?: () => void; onBank?: () => void }> = ({ r, onDonate, onBank }) => {
  const raised = r ? num(r.cumulativeAmount) : null;
  const donors = r ? num(r.cumulativeDonors) : null;
  const pct = raised != null ? Math.min(100, (raised / RELOCATION_GOAL) * 100) : 0;
  return (
    <div className="sr sr-up -mt-4 mb-16 max-w-3xl mx-auto bg-white rounded-2xl shadow-lg border border-temple-gold/30 p-5 sm:p-8">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-center">
        <div className="col-span-2 sm:col-span-1">
          <p className="text-xs sm:text-sm text-gray-500">已募金額</p>
          <p className="mt-1 text-2xl sm:text-3xl font-bold text-temple-red font-serif whitespace-nowrap">{fmtNT(raised)}</p>
        </div>
        <div>
          <p className="text-xs sm:text-sm text-gray-500">護持人數</p>
          <p className="mt-1 text-xl sm:text-3xl font-bold text-temple-dark font-serif whitespace-nowrap">{fmtN(donors, '人')}</p>
        </div>
        <div>
          <p className="text-xs sm:text-sm text-gray-500">募款目標</p>
          <p className="mt-1 text-xl sm:text-3xl font-bold text-temple-dark font-serif whitespace-nowrap">NT$ {RELOCATION_GOAL.toLocaleString()}</p>
        </div>
      </div>
      {raised != null && (
        <div className="mt-5 h-2.5 rounded-full bg-temple-gold/15 overflow-hidden" role="progressbar"
          aria-label="募款進度" aria-valuemin={0} aria-valuemax={RELOCATION_GOAL} aria-valuenow={raised}>
          <div className="h-full rounded-full bg-temple-red" style={{ width: `max(${pct}%, 0.5rem)` }} />
        </div>
      )}
      {/* 方案還沒建好時沒有登記表，兩顆按鈕捲不到任何地方，就不畫 */}
      {onDonate && onBank && <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
        <button type="button" onClick={onDonate}
          className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-lg bg-temple-red text-white text-lg font-bold shadow-md hover:bg-[#5C4310]">
          <HeartHandshake className="w-5 h-5" aria-hidden="true" />我要護持遷址
        </button>
        <button type="button" onClick={onBank}
          className="px-6 py-3 rounded-lg border border-temple-gold/60 text-temple-red font-semibold hover:bg-temple-gold/10">
          查看匯款帳號
        </button>
      </div>}
    </div>
  );
};

const RelocationPage: React.FC<{
  onBack: () => void;
  /** 已登入會員填過的資料，用來自動帶入登記表（只補空欄位） */
  donorDefaults?: RelocationDonorDefaults;
  /** 已登入、會員資料也填好了 */
  isMember?: boolean;
  onLogin?: () => void;
}> = ({ onBack, donorDefaults, isMember = false, onLogin = () => {} }) => {
  const [blocks, setBlocks] = useState<StoryBlock[]>([]);
  const [plans, setPlans] = useState<RelocationPlan[]>([]);
  const [report, setReport] = useState<RelocationReport | null>(null);
  const [pick, setPick] = useState('');
  const visiblePlans = plans.filter(p => p.tiers.length > 0);
  const scrollTo = (id: string) => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' }));
  };

  useEffect(() => {
    let alive = true;
    getAboutSections(false, 'relocation')
      .then(rows => { if (alive) setBlocks(rows.map(toStoryBlock)); })
      .catch(e => console.warn('讀取遷址段落失敗:', e));
    getRelocationPlans()
      .then(p => { if (alive) setPlans(p); })
      .catch(e => console.warn('讀取捐款方案失敗:', e));
    getRelocationReport().then(r => { if (alive) setReport(r); });
    return () => { alive = false; };
  }, []);

  return (
    <StoryPage eyebrow="護持遷址" title="遷址募款" blocks={blocks} onBack={onBack} medallion="dragon" keepPhotoColor
      top={visiblePlans.length > 0
        ? <RelocationProgress r={report} onDonate={() => scrollTo('relocation-form')} onBank={() => scrollTo('relocation-bank')} />
        : <RelocationProgress r={report} />}>
      {/* 明細公告排在方案前面：先讓信眾看到「已經有多少人一起護持」，再看要怎麼加入 */}
      {report && <RelocationReportCard r={report} />}
      {visiblePlans.map((p, i) => {
        const [pi, ti] = pick.split(':').map(Number);
        return <PlanTable key={p.id} plan={p} picked={pick && pi === i ? ti : undefined}
          onPick={t => { setPick(`${i}:${t}`); scrollTo('relocation-form'); }} />;
      })}
      {/* 順序是：看方案 → 填登記 → 匯款。
          登記表排在匯款資訊之前，因為要先知道選哪一級才知道要匯多少；
          成功畫面會把帳號與金額再講一次，不必往回捲。 */}
      <RelocationDonationForm plans={plans} defaults={donorDefaults} pick={pick} setPick={setPick} isMember={isMember} onLogin={onLogin} />
      <RemittanceNotice />
    </StoryPage>
  );
};

export default RelocationPage;
