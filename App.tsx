import React, { lazy, Suspense, useState, useEffect, useRef, useMemo} from 'react';
import SiteImg from './components/SiteImg';
import SuccessPanel from './components/SuccessPanel';
import { homeTourDay, TOUR_SEA_RGB } from './services/tourSeason';
import { cleanupOver, cleanupRecruiting } from './services/volunteer';
import LineLinkCard, { type LineLinkTable } from './components/LineLinkCard';
import type { User } from '@supabase/supabase-js';
import {
  Calendar, ClipboardList, Trash2,
  Clock,
  MapPin,
  Phone,
  Menu,
  X,
  ScrollText,
  Flame,
  HeartHandshake,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Settings,
  Lock,
  Eye,
  EyeOff,
  Megaphone,
  Pin,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  UserPlus,
  User as UserIcon,
  BookUser,
  Plus,
  Sparkles,
  Share2,
  Copy,
  CheckCircle,
  ShoppingBag,
  Wrench,
  BookOpen,
  LoaderCircle,
  ArrowRight,
} from 'lucide-react';

const LineIcon = ({ className }: { className?: string }) => (
  <img src="https://upload.wikimedia.org/wikipedia/commons/thumb/4/41/LINE_logo.svg/330px-LINE_logo.svg.png" alt="LINE" className={className} style={{ objectFit: 'contain' }} />
);

import { AboutSection, AboutFacts, HomeVideo, RelocationHome, AdminRole, ADMIN_ROLE_LABEL, SocialSettings, BlessingAddon, BlessingEventRecord, BlessingRegistrationData, BlessingRegistrationRecord, BookingData, BookingSessionRecord, BulletinCategory, BulletinRecord, ConsultationType, DeityRecord, DonationData, DonationType, isRelocationType, HallRecord, HeroSlideRecord, LampRegistrationData, LampServiceConfig, MemberContact, ProfileData, RELATION_OPTIONS, RepairProject, SharedEntryData, SharedServiceType, SharedSessionConfig, SharedSessionRecord, SiteInfo, ZodiacSign, RegularSession} from './types';
import { rememberMyShared, forgetMyShared, listMyShared, isMyShared, MySharedSession, SERVICE_PATH, SHARED_LABEL, confirmAndDeleteSharedSession } from './services/sharedSessionStore';
import { heroSrc } from './services/assetUrl';
import PatternMedallion from './components/PatternMedallion';
import VideoFacade from './components/VideoFacade';
import InstagramStrip from './components/InstagramStrip';
import TaijiIcon from './components/TaijiIcon';
import { INK_PAPER_CSS, INK_PAPER_BG, SCROLL } from './components/inkTheme';
import BankInfoBox, { BANK_GENERAL } from './components/BankInfoBox';
import PrivacyContent from './components/PrivacyContent';
import { notifyRegistration } from './services/notifyRegistration';
import { sendDonationThanks, sendPaymentInfo } from './services/notifyConfirm';
import { submitBooking, submitDonation, getBulletins, getSiteImages, getSiteImagePublicUrl, getDeities, getDeityHalls, getHeroSlides, getLampServiceConfigs, getLampChoices, getLampChoiceCounts, submitLampRegistration, getMemberContacts, getProfile, touchMemberLastSeen, getBlessingEvents, getBlessingEventStats, createBlessingRegistration, createSharedSession, getSharedSession, getMySharedSessions, addSharedEntry, markSharedSessionSubmitted, autoSaveContactsForMember, getRepairProjects, getRepairProjectTotals, trackLineClick, getSocialSettings, DEFAULT_SOCIAL, getAboutSections, getAboutFacts, DEFAULT_ABOUT_FACTS, getHomeVideo, DEFAULT_HOME_VIDEO, homeVideoCover, getRelocationHome, getBookingSessions, getBookingCountsBySession, getRegularSessions, getFaqItems, getDonationTypes, getSiteInfo, DEFAULT_SITE_INFO, supabase } from './services/supabase';
import SharedFormPanel from './components/SharedFormPanel';
import ChatWidget from './components/ChatWidget';
import Analytics from './components/Analytics';
import BirthDatePicker from './components/BirthDatePickerLazy';
import SilkSheen from './components/SilkSheen';
import IncenseSmoke from './components/IncenseSmoke';
import AboutPage from './components/AboutPage';
import { renderInline, plainInline, splitParagraphs } from './components/StoryPage';
import { isValidPhone, PHONE_FORMAT_HINT } from './services/phone';
import RelocationPage from './components/RelocationPage';
import { visibleSocials } from './components/SocialLinks';
import { openLine, setLineUrl, getLineUrl, trackLine } from './services/lineLink';
import { deriveBulletins } from './services/derivedBulletins';
import { BulletinCard, BulletinBody, SERVICE_CTA, scrollCardToTop } from './components/BulletinBody';
import BulletinBanners from './components/BulletinBanners';
import PosterImage, { POSTER_LIST_MAX_H } from './components/PosterImage';
import LampCard from './components/LampCard';
import { lampYearGanZhi, choiceFor, withChoiceTag, lampSeasonStart, remainingFor, quotaShortfall, readChoiceTag, type LampChoices } from './services/lampChoice';
import Pagination, { pageSlice, pageCountOf } from './components/Pagination';
import { currentLunarMonth } from './services/lunarMonth';
import { TAG_BROWN, TAG_SOLID, TAG_STATE_OVER } from './components/tagStyles';
import { withKeptParams } from './services/attribution';
import faqContent from './content/faq.json';
import { useScrollMotion } from './hooks/useScrollMotion';
import LineLoginHint from './components/LineLoginHint';

// 大型功能按需要才下載：後台含 Excel 套件，若跟首頁一起打包會讓每位訪客先載入用不到的程式。
const AdminDashboard = lazy(() => import('./components/AdminDashboard'));
const ScripturePage = lazy(() => import('./components/ScripturePage'));
const ScriptureFullText = lazy(() => import('./components/ScriptureFullText'));
const MemberPortal = lazy(() => import('./components/MemberPortal'));
const FahuiRegistration = lazy(() => import('./components/FahuiRegistration'));
const VolunteerRegistration = lazy(() => import('./components/VolunteerRegistration'));
const CalendarPage = lazy(() => import('./components/CalendarPage'));
// 認識媽祖（/mazu）。帶著農曆換算套件，拆成自己的 chunk
const BeachCleanupPage = lazy(() => import('./components/BeachCleanupPage'));
const MazuPage = lazy(() => import('./components/MazuPage'));
// 2027 承心環島路線（/island-tour，2026-12-12）
const IslandTourPage = lazy(() => import('./components/IslandTourPage'));
const HomeTour = lazy(() => import('./components/HomeTour'));
const BulletinsPage = lazy(() => import('./components/BulletinsPage'));
// 首頁的照片曬衣繩：在首屏之下，拆成自己的 chunk
const PhotoClothesline = lazy(() => import('./components/PhotoMemories'));
// 進香洗澡車。一年只用九天，拆成自己的 chunk，平常的訪客不必下載
// 緊急祈願燈。整頁就是一張表單，拆成自己的 chunk
const UrgentPrayerPage = lazy(() => import('./components/UrgentPrayerPage'));
const ShowerPage = lazy(() => import('./components/ShowerPage'));
const ShowerCheckinPage = lazy(() => import('./components/ShowerCheckinPage'));
// 墨流（?hero=sumi）。整支只有那一個變體會用到，懶載入才不會讓每個人都背著它的 shader
const HeroSuminagashi = lazy(() => import('./components/HeroSuminagashi'));

const PageLoading = () => (
  <div className="min-h-[100svh] bg-[#F5F0E8] flex items-center justify-center" role="status" aria-live="polite">
    <div className="flex flex-col items-center gap-3 text-[#7C5C1E]">
      <LoaderCircle className="w-7 h-7 animate-spin" aria-hidden="true" />
      <span className="text-sm font-medium">頁面載入中</span>
    </div>
  </div>
);

// ── 工具函式 ────────────────────────────────────────────────────────────────────

// LINE 網址與導流統計改放 services/lineLink.ts，讓報名表那些獨立元件也共用同一份
// （它們原本各自寫死網址，既不計入統計、後台改網址也不會跟著換）

/** 共用匯款資訊區塊 */
/**
 * 回到頁首的浮動鈕。
 *
 * **與 LINE 浮動鈕同一邊、同樣大小**（廟方 2026-10-16）。原本放在 LINE 的對角，
 * 理由是「兩顆不可能疊在一起」——但那讓兩顆浮動鈕分據畫面兩側，比疊在一起更吵。
 *
 * **這顆固定在下面那一格，LINE 疊在它上面**（廟方 2026-10-16 指定的順序）。
 * 固定而不是跟著挪：它出現的時機比 LINE 晚（要捲滿一屏），會動的那顆是 LINE。
 * 沒有 LINE 鈕的頁面（聖母經）它一樣在這個位置，不必另外判斷。
 *
 * **深底實心＋淺色描邊**：這顆會飄過米色頁面與深色頁尾兩種底，單一顏色顧不了兩邊
 * ——只給 temple-red 的話在頁尾量到 2.32:1，等於看不見。米色描邊在深底上拉開界線，
 * 在米色頁面上則由深色的填滿負責，兩種底至少有一個邊界過得了 3:1。
 *
 * 用 opacity＋pointer-events 隱藏而不是不渲染，才有淡入淡出；同時關掉 aria 與 Tab 焦點。
 */
const BackToTop: React.FC<{ show: boolean; onClick: () => void }> = ({ show, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label="回到頁首"
    title="回到頁首"
    aria-hidden={!show}
    tabIndex={show ? 0 : -1}
    className={`fixed z-[60] w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-temple-red text-white shadow-2xl
      ring-2 ring-[#F0E9CE]/70 flex items-center justify-center hover:bg-[#5C4310] hover:scale-110
      transition-all duration-500
      bottom-24 right-4 sm:bottom-8 sm:right-8
      ${show ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6 pointer-events-none'}`}
  >
    <ChevronUp className="w-7 h-7 sm:w-8 sm:h-8" aria-hidden="true" />
  </button>
);

// ── 多人報名用本地型別 ──────────────────────────────────────────────────────────
const newId = () => Math.random().toString(36).slice(2, 10);

/**
 * 依序送出多筆，**回傳成功那幾筆的 id**；中途失敗即停止
 * （避免 Promise.all 部分成功後重送造成重複報名）。
 *
 * 回傳 id 而不是筆數，是為了讓呼叫端能「整批寄一封信」——一次報好幾個人是同一筆訂單，
 * 一人一封會把重點洗掉（廟方 2026-10-12）。筆數用 `.length` 取。
 */
async function submitSequentially<T>(items: T[], send: (item: T) => Promise<string>): Promise<string[]> {
  const ids: string[] = [];
  for (const item of items) {
    try { ids.push(await send(item)); }
    catch (err) { console.error(err); break; }
  }
  return ids;
}
// 揪團（共享報名場次）：建立場次 → 拿 ?share=<id> 連結 → 親友各自填 → 一起送出。
// 支援點燈／祈福／問事，連結 7 天到期。2026-09-09 普渡報名結束後開啟。
//
// **要再停用時，記得這個旗標是「會被部署」的**：main 上的值就是正式站的值，
// 廟方按後台「重新發布」會觸發 Deploy Hook 從 git 重建。所以未驗過的改動要留在
// 分支上，不要先在 main 翻成 true（CLAUDE.md 部署紀律第 0 條，這類事故發生過兩次）。
const ENABLE_GROUP_BOOKING = true;

// ── 頁面路由 ─────────────────────────────────────────────────────────────────
// 四項服務各自獨立成頁（有自己的網址、可單獨分享、瀏覽器上一頁可返回），
// 其餘內容仍是首頁上的區塊，靠捲動抵達。
type SitePage = 'home' | 'booking' | 'lamps' | 'blessing' | 'urgent' | 'repair' | 'about' | 'relocation' | 'deitiesAll' | 'calendar' | 'bulletins' | 'privacy' | 'donation' | 'mazu' | 'islandTour' | 'cleanup';

const PAGE_PATHS: Record<Exclude<SitePage, 'home'>, string> = {
  booking: '/booking',
  lamps: '/lamps',
  blessing: '/blessing',
  // 緊急祈願燈。常設，不收費；三種急難情況共用一張表（2026-10-17）
  urgent: '/urgent',
  repair: '/repair',
  // about 是首頁「關於我們」區塊的完整版，入口在該區塊的「更多」按鈕，
  // 導覽列的「關於我們」仍然捲到首頁區塊，不換頁
  about: '/about',
  relocation: '/relocation',
  /**
   * 隨喜捐獻。2026-10-23 從首頁區塊搬成獨立分頁——那張表單在手機上 1,084px、
   * 桌機 1,239px，是整個首頁最長的一塊，而**真正要捐的人會自己找入口**。
   * 首頁留一張 CTA 卡（同 id，導覽高亮與捲動定位照舊），按下去換到這裡。
   * 遷址有自己的專款帳戶與自己的頁（/relocation），兩者不要混。
   */
  donation: '/donation',
  // 祀奉神尊的完整版。首頁區塊只放前幾尊，按「看全部神尊」換到這一頁——
  // 舊版是在首頁一次展開四尊、再四尊，尊數一多整個首頁被神尊灌爆，
  // 而且捲很久也回不到別的區塊。導覽列的「祀奉神尊」仍然捲到首頁區塊，不換頁。
  deitiesAll: '/deities',
  // 歲時節慶：神明聖誕（deity_feasts，每年重複的農曆日）＋壇務活動（blessing_events）
  calendar: '/calendar',
  // 認識媽祖（2026-12-03）：衝「媽祖＋具體問題」的知識頁，內容在 content/mazu.json
  mazu: '/mazu',
  islandTour: '/island-tour',
  // 承心淨灘（2026-12-19）：環島期間兩場淨灘的說明與報名。入口在環島頁、首頁環島專區與「更多」，辦完自動從選單消失
  cleanup: '/beach-cleanup',
  /**
   * 公佈欄完整清單。首頁 #bulletin 只放置頂＋最新 5 則，其餘在這裡。
   * **刻意不進導覽列**：它是首頁那個區塊的「更多」，不是一個獨立的服務；
   * 導覽列已經有「最新活動」捲到首頁區塊，再放一個會變成兩個長得很像的入口。
   * 單則公告的網址是 /bulletins/<id>，廟方可以直接把某一則分享到 LINE。
   */
  bulletins: '/bulletins',
  /**
   * 隱私權政策的獨立網址。
   *
   * 內文本來只有頁尾點開的彈出視窗，**沒有網址可以給別人填**。
   * LINE Developers 要把 Login channel 從 Developing 切成 Published 時
   * 必須填一個隱私權政策的網址（廟方 2026-10-13），所以補這一頁。
   * 內文與彈出視窗共用 `components/PrivacyContent.tsx`，不會變成兩份。
   * **刻意不進導覽列**：頁尾那個入口就夠了，導覽列那一列早就沒有空間。
   */
  privacy: '/privacy',
};

/**
 * 神尊修復暫時對外隱藏（廟方要求）。改回 true 就整個恢復，不必再動別的地方。
 *
 * 為什麼連路由一起關掉、而不是只拿掉導覽列的連結：
 * `/repair` 上面有捐獻表單，只藏連結的話，舊連結或搜尋結果進來的人照樣能送出捐獻。
 * 這裡讓 `/repair` 直接當成首頁處理，等於前端完全沒有這一頁。
 * 後台的「神尊修復」分頁不受影響，資料與既有捐獻紀錄都還在。
 */
const ENABLE_REPAIR = false;

/**
 * 公佈欄（首頁「最新活動」區塊）。
 *
 * 這個旗標同時控制四個地方，開關一次到位：導覽列項目、首頁區塊本身、
 * 捲動高亮的 pairs、以及祈福活動頁那顆「查看最新公告」。
 *
 * 上一輪隱藏時 pairs 那一項是被「直接刪掉」而不是跟著旗標走，所以旗標翻回 true
 * 導覽列雖然出現「最新活動」，捲過去卻不會高亮。現在四處都由這個旗標控制，
 * 改 false 會一起收掉，改 true 會一起回來。
 *
 * 後台的「公佈欄管理」不受影響——不論開關，內容都照樣可以維護。
 */
const ENABLE_BULLETIN = true;

/**
 * Hero 的香煙（`components/IncenseSmoke.tsx`）。廟方 2026-10-16 要求拿掉。
 *
 * **用旗標而不是刪檔案**（照 ENABLE_REPAIR／ENABLE_BULLETIN 的模式）：那支元件是
 * 累積了好幾輪廟方回饋才調出來的——一炷香改成一爐多縷、再改成香粉、縷數與擴散
 * 參數都是實測畫布像素定出來的（經過見 CLAUDE.md 的「Hero 香煙」那幾條）。
 * 砍掉等於把那些結論一併丟了，而要回來只是把這一行改成 true。
 *
 * **關掉之後整支元件不會進 bundle**：這是模組層級的常值，Rollup 會把
 * `false && <IncenseSmoke />` 消掉，`IncenseSmoke` 就沒有人引用、被 tree-shake 掉
 * （實測線上 bundle 已經找不到它的字樣）。所以留著檔案不會讓信眾多載一份程式碼。
 *
 * `.incense-stage` 的 CSS（index.html）刻意留著：它只被這支元件套用，
 * 旗標翻回 true 才有東西可套；先刪掉反而是「開回來卻沒有樣式」。
 */
const ENABLE_INCENSE_SMOKE = false;

/**
 * 公告的兩種標籤。**全站只有這兩個常數，不要在渲染處另寫顏色。**
 *
 * 原本分類是「一類一個 Tailwind 預設色」（gray/blue/orange/purple/yellow-100），
 * 其中預設的 gray-100 是 #F3F4F6，疊在卡片的 temple-bg #F5F0E8 上幾乎同色——
 * 廟方回報「分類顯示是白色，很不明顯」。而且那五個色跟本站的金／褐／米完全無關，
 * 正是 CLAUDE.md 說的「不要各寫各的顏色」。
 *
 * 改成單一霧金：分類名稱本身已經寫在標籤上，上方又有篩選鈕，
 * 顏色再去編碼一次沒有增加資訊，只是讓版面變花。
 * 層級靠「實心 vs 霧面」拉開，不靠色相：
 *   置頂 = 實心褐（與篩選鈕選中態同一種處理），置頂本來就是要被看見
 *   分類 = 霧金描邊，安靜地待著
 * 對比都量過（見 CLAUDE.md），不要把霧金的透明度往下調。
 */
/**
 * 青花紙＋泥金的全站換裝（覆蓋層的作法見 `components/inkTheme.ts`）。
 *
 * **2026-10-24 廟方要求換回黃色與金色，所以現在預設關閉**，`?ink=1` 才看得到。
 * 這支旗標翻過兩次面：10-17 做成 `?ink=1` 試裝 → 10-20 廟方拍板上線改成預設開
 * （留 `?ink=0` 退路）→ 10-24 換回米色金箔。
 * **不要憑註解判斷現在是開是關，看下面那個判斷式**——它比註解可靠。
 *
 * **關掉會連 Hero 一起回到金箔牆**：`DEFAULT_HERO` 是 `gold`，而開啟時 hero 會被
 * 指到純 CSS 的青花紙版（見下面挑 hero 的那一段）。金箔牆配靛藍紙會變成上半頁
 * 米黃、下半頁靛藍的兩截，所以這兩件事一定要一起翻，不能只翻一邊。
 *
 * 青花紙那一層**沒有刪**：`?ink=1` 完整可用，配色、對比量測與彈窗不透明那些
 * 結論都留著（見 inkTheme.ts 與 CLAUDE.md）。廟方哪天要再看一次不必重做。
 *
 * **天上聖母經不受這支旗標影響**：它走獨立的 return 分支、本來就沒有套 InkShell，
 * 自己是靛藍紙、自己設 body 底色（廟方 2026-10-24 指名那一頁維持原樣）。
 */
const INK_MODE = typeof window !== 'undefined'
  && new URLSearchParams(window.location.search).get('ink') === '1';

/**
 * Hero 底部收邊要淡進的顏色 ＝ **Hero 下一個區塊的底色**。
 * 兩者不一致，交界就是兩塊平色相接、看起來像被切了一刀（廟方回報過：
 * 當時收邊淡進米色 #F5F0E8，而下面的公佈欄是 bg-white，中間就多一條白邊）。
 * 曲線做得再順都救不了這個，因為問題不在漸層在配色。
 * 公佈欄關掉時，接在 Hero 後面的是「關於我們」（bg-temple-bg）。
 * 動到區塊順序或它們的底色時，這裡要一起改。
 */
/**
 * ?ink=1 時，走獨立 return 分支的頁面也要套青花紙，不然從首頁（深底）點進
 * 法會報名（淺底）會整個斷掉。這兩頁是和聖壇自己的（普渡禮懺法會、法會志工），
 * 用的也是同一套 #C49820／#F0E9CE。
 * **不套的三頁**：聖母經（廟方交代那頁不要動）、沐浴車與現場報到
 * （不是和聖壇的服務，有自己的粉色品牌）。
 */
const InkShell: React.FC<{ children: React.ReactNode }> = ({ children }) =>
  INK_MODE
    ? <div className="ink-paper min-h-screen"><style>{INK_PAPER_CSS}</style>{children}</div>
    : <>{children}</>;

const HERO_FADE_RGB = INK_MODE
  // 青花版：下一區是 bg-white 疊 4.5% 在靛藍紙上，實際是 rgb(33,45,72)。
  // **淡進白色就是那道突兀的亮帶**——規則就是上面那一句，顏色要等於下一區的底色。
  ? '33 45 72'
  // 米色版：Hero 下面現在是 #story-video（`bg-temple-bg`），不是公佈欄。
  // 2026-10-24 把影片區插進 Hero 與公佈欄之間時漏了這一行，於是 Hero 收邊淡進
  // 純白、底下卻是 #F5F0E8，交界多出一條白帶（廟方 2026-10-25 回報「切到很突兀」）。
  // **這個相依靠註解提醒已經失敗兩次**，所以底下多了一支開發模式的檢查會出聲。
  : '245 240 232';  // #story-video 的 bg-temple-bg

/** 點燈／祈福／問事各自獨立成頁，捐獻仍是首頁上的區塊 */
/**
 * 公佈欄卡片的 `linkedService` → 要換到哪一頁。
 *
 * **型別刻意寫死成「每一種 linkedService 都要有一頁」**（不是 `Record<string, …>`）：
 * 以前 donation 不在這裡，呼叫端得另外傳一個 `onNonPage` 退路去捲首頁區塊；
 * 日後再多一種服務而忘了補，編譯就會擋下來，不會變成「按了沒反應」。
 */
const SERVICE_PAGE: Record<NonNullable<BulletinRecord['linkedService']>, SitePage> = {
  lamp: 'lamps', blessing: 'blessing', booking: 'booking', donation: 'donation', relocation: 'relocation',
};

/**
 * 這一場祈福活動還收不收報名。
 *
 * **全站只能有這一份。** 2026-10-23 公佈欄那顆按鈕改成直接開報名彈窗時，
 * 判斷「已截止」的那行只寫在祈福頁的清單裡（那裡會把按鈕變灰、字樣改成
 * 「已截止」），新的捷徑繞過了整段清單，於是**已截止的場次從公佈欄點進去
 * 照樣開得了報名表**——廟方當天就看到了：「過期的祈福卡也照舊換頁」。
 *
 * 所以判斷抽到這裡，兩個入口共用；要加新的關閉條件（例如名額滿）也只有這一處。
 *
 * 後台 `AdminDashboard.tsx` 有自己的 `isDeadlinePassed`：那支是給廟方看的狀態
 * 徽章，不是報名的門，刻意不共用——後台要能看到並編輯已截止的場次。
 */
const isBlessingClosed = (ev: BlessingEventRecord, now: Date = new Date()) =>
  !!ev.registrationDeadline && new Date(ev.registrationDeadline) < now;

/**
 * 首頁公佈欄最多列幾則（**置頂的不算在內，一律全列**）。
 * 廟方 2026-10-11 先定 5 則，2026-10-12 看到實際畫面後改為 4 則——
 * 當時線上有 1 則置頂＋5 則，首頁一口氣 6 張公告，比預期長。
 * 加上置頂那一則實際會是 5 張；手機每張卡 106px，約 530px，
 * 一個螢幕內看得完，信眾不必滑過整面公告才走得到「關於我們」。
 */
/**
 * 首頁「最新活動」最多顯示幾則——**這個數字是總數，置頂的也算在裡面**
 * （廟方 2026-10-17：「含遷址，一共顯示三則就好，目前五則太多」）。
 *
 * **這與先前的規則相反，改之前請先讀完。** 原本是「置頂的全列＋最新 4 則」，
 * 置頂不佔名額——理由是廟方把一則置頂就是要它一直在最上面，被上限擠掉等於
 * 那個功能失效。結果線上是 1 則置頂＋4 則＝5 張卡，廟方看了實際畫面之後決定
 * 砍到 3 張，而且**置頂的要算進去**。
 *
 * 置頂仍然排最前面，所以只要置頂不超過 3 則，置頂的功能還是成立的；
 * 真的同時置頂 3 則以上才會把最新的全部擠掉，那時廟方自己會看到。
 *
 * 手機上每張卡約 106px，三張約 320px——信眾不必滑過整面公告才走得到下一區。
 *
 * **2026-10-30 改成 4**（廟方：「直立平板時，應該要顯示四個活動」）。
 * 公告改成海報 banner 之後，`sm` 以上是格狀排版——**平板直立是兩欄，3 則就一定
 * 會在第二列空一格**，而那一格就長在畫面正中間。4 則剛好排滿 2×2。
 * 桌機那邊改成四欄（見 BulletinBanners），所以一樣是整齊的一列、而且比 3 欄更短。
 * 手機不受影響（橫向輪播，幾則都一樣高）。
 */
const HOME_BULLETIN_TOTAL = 4;

/**
 * 揪團面板給**被揪的人**看的服務海報（廟方 2026-10-12 提供）。
 *
 * 被揪的人那一頁是刻意剝光的（見 isSharedGuest），手上只剩頂部一行小字，
 * 不知道自己在報什麼。祈福揪團用的是該場活動自己的 `blessing_events.image_url`；
 * 點燈與問事沒有「那一場」可對應——點燈是每個人各自選燈種、問事是場次只有日期，
 * 所以各給一張代表整個服務的海報。
 *
 * 放 `public/` 而不是資料庫：這是固定的服務形象圖，不像活動海報每場都換。
 * 檔名列在 `vite.config.ts` 的 HERO_FILES 裡，換圖時內容雜湊會變＝網址會變，
 * 信眾不會被舊快取卡住（見 CLAUDE.md）。
 */
const SHARED_POSTERS: Partial<Record<SharedServiceType, string>> = {
  lamp:    'shared-poster-lamp.jpg',
  booking: 'shared-poster-booking.jpg',
};

/**
 * 歲時節慶（/calendar）。2026-09-09 上線，廟方確認完 28 筆聖誕日期後開啟。
 *
 * 這個旗標要與另外兩個地方一起開關，少一個就會不一致：
 *   1. `scripts/prerender.js` 的 ROUTES 裡 /calendar 那筆的 enabled  ← sitemap 也由它產生
 *   2. `vercel.json` 的 `/calendar → /calendar.html` rewrite，必須排在萬用規則之前
 *   （NAV_MORE 的項目會自動跟著這個旗標出現，不必另外改）
 *
 * **關掉時刻意不擋網址**：只從導覽列與搜尋引擎移除，直接輸入 /calendar 仍然打得開。
 * 廟方要一邊在後台建資料、一邊開前台確認換算對不對，照 ENABLE_REPAIR 那樣讓網址
 * 跳回首頁就沒辦法預覽了。沒有連結指過去、也不在 sitemap 裡，信眾不會走到。
 *
 * **開啟前先確認資料庫有 is_visible = true 的資料**，否則信眾會看到
 * 「歲時節慶尚未建立」。這與預渲染無關：prerender 只產生 meta 與 noscript 說明的
 * 靜態殼（見 dist/calendar.html），列表是執行期才向 Supabase 抓的，所以資料開啟
 * 後前台立刻就有，不必重新建置。
 */
const ENABLE_CALENDAR = true;

const stripSlash = (p: string): string => p.replace(/\/+$/, '') || '/';

/** /bulletins/<id> 的 id。不是那條路徑就回空字串 */
const bulletinIdFromPath = (): string => {
  if (typeof window === 'undefined') return '';
  const m = /^\/bulletins\/([^/]+)\/?$/.exec(window.location.pathname);
  return m ? decodeURIComponent(m[1]) : '';
};

const pageFromPath = (): SitePage => {
  if (typeof window === 'undefined') return 'home';
  // 單則公告的網址也算在公佈欄那一頁上——/bulletins/<id> 不是未知路徑
  if (bulletinIdFromPath()) return 'bulletins';
  const path = stripSlash(window.location.pathname);
  if (!ENABLE_REPAIR && path === stripSlash(PAGE_PATHS.repair)) return 'home';
  const hit = (Object.keys(PAGE_PATHS) as Array<Exclude<SitePage, 'home'>>)
    .find(key => stripSlash(PAGE_PATHS[key]) === path);
  return hit ?? 'home';
};

// ── 導覽列 ───────────────────────────────────────────────────────────────────
// 主要項目直接列出，其餘收進「更多」下拉，避免導覽列過長。
// kind='section' 的 id 對應首頁上的 <section id="…">，kind='page' 的 id 是獨立分頁。
interface NavItem {
  id: string;
  label: string;
  kind: 'section' | 'page';
  /** 選單項目後面的小紅標（例如環島「1月出發」「進行中」）；沒有就不顯示 */
  tag?: string | null;
}

/**
 * 環島在選單上的小紅標（2026-12-13 廟方：選單名稱不要「2027」，但要凸顯）。
 * 依台灣日期自動換：出發前「1月出發」、期間「進行中」、結束後不顯示。
 */
const islandTourTag = (): string | null => {
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  if (ymd < '2027-01-03') return '1月出發';
  if (ymd <= '2027-01-24') return '進行中';
  return null;
};

/**
 * 常見問題的**保底內容**。正式來源是資料庫 `faq_items`（後台「常見問題」分頁可編輯）；
 * 資料表還沒建、或 Supabase 讀取失敗時才會用到這一份，前台不會開天窗。
 *
 * 這份 JSON 同時是 `scripts/prerender.js` 的保底：建置時它會先去資料庫抓，
 * 抓不到才用這裡的內容產生 `<noscript>` 純文字。
 */
const FAQ_FALLBACK: { q: string; a: string }[] = faqContent.items;

/**
 * 把會員資料補進表單卡片。**只補空欄位**——使用者已經填過或改過的一律不動。
 *
 * 沒有任何欄位被補時回傳「原本那個物件」而不是複本：
 * setState 拿到同一個參考就不會觸發重新渲染，避免打字打到一半被無謂地重繪。
 *
 * 泛型寫成 function 宣告而不是箭頭函式：本專案的 TSX 對泛型箭頭函式推導失敗（參數會變 unknown）。
 *
 * **限制是 `object` 不是 `Record<string, unknown>`**：interface 沒有隱含的索引簽章，
 * 所以 `DonationPersonEntry` 這種 interface 永遠不滿足後者（2026-10-30 補上
 * @types/react 之後才看得見這個錯）。`Object.keys` 與展開對任何物件都成立，
 * 收緊到 Record 沒有換到任何安全性，只是把呼叫端擋掉。
 */
function fillEmptyFields<T extends object>(entry: T, defaults: Record<string, unknown>): T {
  let changed = false;
  // 斷言而不是型別標註：`T extends object` 展開之後 TS 不認為它有字串索引
  const next = { ...entry } as Record<string, unknown>;
  for (const key of Object.keys(defaults)) {
    const value = defaults[key];
    if (value && !next[key]) { next[key] = value; changed = true; }
  }
  return changed ? (next as T) : entry;
}

/**
 * 新春點燈（/lamps）在導覽列上的位置——**依農曆月份自動切換**（廟方 2026-10-01 要求）。
 *
 * 點燈是年度服務，信眾集中在農曆年底與年初來點（安太歲、光明燈都是為新的一年點的）；
 * 年中擺在導覽列前段只是佔著位置。所以**農曆十月到正月這四個月**它排上頂層，
 * 緊接在預約問事後面、祈福活動前面；其餘月份退到「更多」。
 *
 * **旺季時是「多一項」不是「互換」**（廟方 2026-11-09：「新春點燈移動到預約問事跟
 * 祈福活動中間」）。2026-10-01 的版本是點燈與祈福互換，旺季時祈福活動被擠進「更多」；
 * 這次廟方要兩個都在。頂層原本零餘裕，多一項的寬度由「關於我們」讓出來——
 * 旺季時它進「更多」（見 NAV_MORE），淡季回來。寬度量過見 CLAUDE.md。
 * 旺季起點也從農曆十一月提前到**十月**（同日廟方：「到了年度新春點燈的季節」，當天是十月初一）。
 *
 * **每次載入頁面時算一次就好**，不做即時更新：月份一天只會變一次，而為了跨月的那一刻
 * 去掛計時器，等於替一個沒有人會遇到的情況多一條會忘記清掉的訂閱。
 */
const LAMP_NAV: NavItem = { id: 'lamps', label: '新春點燈', kind: 'page' };
const ABOUT_NAV: NavItem = { id: 'about', label: '關於我們', kind: 'section' };
const BLESSING_NAV: NavItem = { id: 'blessing', label: '祈福活動', kind: 'page' };
/** 農曆十月、十一月（冬月）、十二月（臘月）、正月 */
const LAMP_SEASON_MONTHS = [10, 11, 12, 1];
const isLampSeason = (): boolean => LAMP_SEASON_MONTHS.includes(currentLunarMonth());

/**
 * 導覽列的順序＝**服務在前、介紹在後**（廟方 2026-10-17 重排）。
 *
 * 之前是「最新活動／關於我們／祀奉神尊／遷址募款」全排在服務前面——等於還沒讓人
 * 看到本壇在做什麼，就先要他讀沿革、再開口募款。會進到這個網站的人絕大多數是來
 * 辦事的，辦事的入口該排在最前面。
 *
 * **緊急祈願緊接在首頁後面**（廟方 2026-10-17 再調）：它是整列裡唯一「晚一分鐘
 * 就有差」的，所以不只是排在服務前段，而是排在**第一個位置**。
 * **遷址募款留在服務之後、介紹之前**（廟方指定）：募資是現在進行中的重點，
 * 不要沉到最後一個。
 *
 * 第四格是點燈／祈福互換的那一格（見 isLampSeason）。順序改了寬度沒變——
 * 整列仍是 849px／可用 849px。
 */
/**
 * 桌機頂層那一列。**順序是廟方定的優先序，不是版面考量**（2026-10-23）：
 *   緊急祈願 → 遷址募款 → 最新活動 → 其餘
 * 廟方的原話：「緊急祈願是服務緊急的信眾，永遠最重要，次重要就是遷址，
 * 然後最新的活動公布」。改動前三項之前要先問過他們。
 *
 * 其餘的順序（由我建議）：預約問事排在祈福／點燈之前——問事是全年常設、
 * 也是最多人用的那張表，祈福活動是一場一場的；祀奉神尊與關於我們是認識性的
 * 內容，急迫性最低，擺最後。
 *
 * **首頁仍然排第一**：那是回首頁的錨點不是一項服務，各家慣例都在最左邊；
 * 廟方講的「最前面」指的是服務項目之間的先後。
 *
 * **這一列沒有空間再加東西**（1024px 時用掉 949px、可用 945px）。
 * 要加一項就得先拿掉一項，詳見 NAV_MORE 與緊急祈願那兩段註解。
 * 重排不影響寬度——同一組項目換位置而已。
 */
/**
 * 隨喜的常見金額。取自本壇自己的價目（方案與供品落在 200~1200 之間），
 * 不是憑空訂的；改這裡就會改前台那排快選鈕。
 * **一定要留「自填」那一格**——隨喜的意義就是不拘金額，只給選項等於變成定價。
 */
const VOLUNTARY_PRESETS = [300, 600, 1200] as const;

const NAV_PRIMARY: NavItem[] = [
  { id: 'home', label: '首頁', kind: 'section' },
  /**
   * 緊急祈願燈（2026-10-17 廟方指定為常設項目）。
   *
   * **桌機那一列本來是滿的**（1024px 時用掉 870px、可用 870px，零餘裕），
   * 所以這一項是拿掉導覽列上的 FB／IG／抖音換來的——那三顆在頁尾已經有一組
   * 一模一樣的，拿掉只是不再重複。量過：拿掉省 105px，這一項吃 84px，剩 21px。
   *
   * **刻意放在頂層而不是收進「更多」**：急難的人要的是一下就按到。
   * 收一層就變成兩個動作，而這一頁存在的理由就是「馬上」。
   */
  { id: 'urgent', label: '緊急祈願', kind: 'page' },
  { id: 'relocation', label: '遷址募款', kind: 'page' },
  // 最新活動由 ENABLE_BULLETIN 控制；關閉時不出現在導覽列（桌機與手機選單共用這份資料）
  ...(ENABLE_BULLETIN ? [{ id: 'bulletin', label: '最新活動', kind: 'section' } as NavItem] : []),
  { id: 'booking', label: '預約問事', kind: 'page' },
  // 點燈旺季多一項，「關於我們」讓位到「更多」（見 isLampSeason）
  ...(isLampSeason() ? [LAMP_NAV] : []),
  BLESSING_NAV,
  { id: 'deities', label: '祀奉神尊', kind: 'section' },
  ...(isLampSeason() ? [] : [ABOUT_NAV]),
];

// 祀奉神尊一次展開的數量。設 4 是為了對齊 lg:grid-cols-4，每按一次剛好補滿一列
/**
 * 神尊卡片。首頁區塊與 /deities 完整頁共用同一份，改樣式只要改這裡。
 *
 * 只做進場（逐張錯開），**不要加視差**。曾經給單數欄 30px 的視差做高低錯落，
 * 結果捲動時四張卡上緣會差到 18px，廟方看到的是「牌卡沒有排整齊」——
 * 整齊的網格比錯落的動態重要。
 * 卡片高度靠 grid 的 stretch ＋ 內層 h-full 撐成等高，不要拿掉 h-full。
 */
/**
 * `compact` 是首頁兩欄用的：卡片只剩約 155px 寬，`p-6` 的左右內距就吃掉 40%，
 * 六行介紹在那個寬度是每行八個字的碎塊。首頁本來就只放四尊、底下接「看全部神尊」，
 * 讀完整介紹是 /deities 的事——所以窄的時候收一點，桌機（sm 以上）與 /deities 完全照舊。
 */
const DeityCard: React.FC<{ deity: DeityRecord; index: number; compact?: boolean }> = ({ deity, index, compact }) => (
  <div className={`sr sr-up ${['', 'sr-d1', 'sr-d2', 'sr-d3'][index % 4]}`}>
    <div className="mourning-bg h-full bg-temple-bg rounded-2xl overflow-hidden shadow-md hover:shadow-xl transition-shadow border border-temple-gold/20 group">
      {/* 直式 3:4：神尊立像是直的，原本固定高 192px 的橫幅會把頭冠與衣袍下擺切掉。
          與神尊修復卡片、後台縮圖同一個比例，後台看到的裁切結果就是這裡的樣子。 */}
      <div className="mourning-bg aspect-[3/4] bg-gradient-to-br from-temple-red/10 to-temple-gold/10 flex items-center justify-center overflow-hidden">
        {deity.imagePath ? (
          <SiteImg src={getSiteImagePublicUrl(deity.imagePath)} alt={deity.name} loading="lazy" sizes="(max-width: 639px) 50vw, 300px"
            className="mourning-keep w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
        ) : (
          <div className="text-center">
            <Flame className="w-16 h-16 text-temple-gold/60 mx-auto mb-2" />
          </div>
        )}
      </div>
      {/* 名號置中、介紹靠左：介紹是多行敘述，置中的多行文字每行起點都不同，讀起來很吃力 */}
      <div className={compact ? 'p-4 sm:p-6' : 'p-6'}>
        <h4 className={`font-bold text-temple-dark font-serif mb-1 text-center ${compact ? 'text-lg sm:text-xl' : 'text-xl'}`}>{deity.name}</h4>
        {deity.title && <p className="text-temple-red text-sm font-medium mb-3 text-center">{deity.title}</p>}
        {/* line-clamp-6：卡片一行約 16 字，六行約 96 字，確保 60 字的介紹一定完整顯示。
            這是上限不是固定高度，短介紹仍然只佔它需要的行數。 */}
        <p className={`text-gray-600 text-sm leading-relaxed ${compact ? 'line-clamp-3 sm:line-clamp-6' : 'line-clamp-6'}`}>{deity.description}</p>
      </div>
    </div>
  </div>
);

const DEITY_PAGE = 4;


/**
 * 「您有未送出的揪團報名表」提示卡
 *
 * ── 為什麼需要 ──
 * 共享場次沒有擁有者欄位（capability 模式），主揪的身分只記在自己的瀏覽器；
 * 而場次 id 原本只存在網址列的 ?share= 裡。主揪一關分頁或點一下導覽列，
 * 整張還沒送出的表就再也找不回來（廟方 2026-09-10 回報「整張訂單都不見」）。
 * 清單改存 localStorage 後（見 services/sharedSessionStore.ts），這張卡負責把它撈回來。
 *
 * ── 為什麼做得這麼顯眼 ──
 * 廟方明講「需要很明顯，不然會找不到」。所以放在表單正上方、用實心底色與
 * 醒目的邊框，而不是一行淡淡的文字連結。人數也寫出來——「已有 3 人加入」
 * 比「有一張未完成的表」更能讓人想起這件事還沒做完。
 */
/**
 * 親友點到已失效的揪團連結時的提示。
 * 沒有這個的話，?share= 指到不存在的表只會靜靜顯示一般頁面，親友會以為網站壞了
 * 或自己按錯，然後打電話問主揪。講清楚「這張表已經不在了」比什麼都不說好。
 */
const SharedMissingNotice: React.FC = () => (
  <div role="alert" className="mb-6 rounded-2xl border-2 border-amber-300 bg-amber-50 px-5 py-4">
    <p className="font-serif text-lg font-bold text-temple-dark mb-1">找不到這張揪團報名表</p>
    <p className="text-sm text-gray-700 leading-relaxed">
      可能是發起人已經刪除，或是連結超過七天已失效。請向邀請您的親友確認，或直接在下方自行登記。
    </p>
  </div>
);

const PendingSharedCard: React.FC<{
  rows: { meta: MySharedSession; session: SharedSessionRecord }[];
  onOpen: (meta: MySharedSession) => void;
  onDelete: (session: SharedSessionRecord) => void;
}> = ({ rows, onOpen, onDelete }) => (
  <div className="mb-6 rounded-2xl border-2 border-temple-gold bg-temple-gold/10 p-5">
    <p className="font-serif text-lg font-bold text-temple-dark mb-1">
      您有 {rows.length} 張還沒送出的揪團報名表
    </p>
    <p className="text-sm text-gray-600 mb-4">
      親友填好之後要由您按下「送出」才會成立，廟方在那之前不會收到。
    </p>
    <div className="space-y-2">
      {rows.map(({ meta, session }) => (
        // 整列原本是一顆按鈕；要放第二個動作（刪除）就得拆成 div，否則 button 不能包 button
        <div
          key={meta.id}
          className="w-full rounded-xl bg-white border border-temple-gold/40 px-4 py-3 flex items-center justify-between gap-3"
        >
          <button type="button" onClick={() => onOpen(meta)} className="min-w-0 flex-1 text-left group">
            <span className="block font-medium text-temple-dark group-hover:text-temple-red transition-colors">
              {SHARED_LABEL[session.serviceType]}
              {session.config.eventTitle ? `・${session.config.eventTitle}` : ''}
            </span>
            <span className="block text-xs text-gray-500 mt-0.5">
              {session.entries.length > 0 ? `已有 ${session.entries.length} 人加入` : '還沒有人填寫'}
              　建立於 {session.createdAt.slice(0, 10)}
            </span>
          </button>
          <button type="button" onClick={() => onOpen(meta)} className="shrink-0 text-sm font-medium text-temple-red">繼續 →</button>
          {/* 刪除做小、做淡，跟「繼續」拉開距離——長輩的手指按不準，破壞性動作不能挨著主要動作 */}
          <button type="button" onClick={() => onDelete(session)} aria-label="刪除這張揪團報名表"
            className="shrink-0 ml-2 p-2 text-gray-300 hover:text-red-600 transition-colors">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  </div>
);

// 法會收件期間：根路徑以報名表取代官網首頁。主官網上線時改成 false 即可。
const FAHUI_LANDING = true;

/**
 * 法會是否還在收件。控制**站上邀請報名的入口**——首頁 Hero 的行動按鈕、
 * 祈福活動頁的橫幅按鈕。與 FAHUI_LANDING 是兩回事：那個管的是「根路徑要不要
 * 顯示報名表」，這個管的是「要不要主動邀人來報名」。
 *
 * 2026-09-10 關閉：普渡報名 9/06 截止、法會 9/13 舉行。截止後仍留著按鈕，
 * 信眾點下去只會看到「本次法會報名已截止」——邀請一個必然落空的點擊，
 * 比沒有按鈕更糟。橫幅本身保留，法會還沒辦，日期資訊對信眾仍然有用。
 */
const FAHUI_SIGNUP_OPEN = false;

/**
 * 正式官網的網域。**在這些網域上，根路徑一律顯示官網首頁，不會被報名表蓋掉。**
 *
 * 為什麼要分兩邊：早期的法會宣傳連結發的是 machu-five.vercel.app（Vercel 預設網域），
 * 那個網址必須維持「一點進來就是報名表」，舊連結才不會壞；而 heshengtan.tw 是正式官網，
 * 根路徑點進來要看到首頁。同一份程式、兩種行為，差別只在網域。
 *
 * **對外一律用 heshengtan.tw**（廟方 2026-09-02 明確要求）：machu-five 是測試網域，
 * 不要再出現在 og:url、結構化資料或任何新發出去的連結。官網的報名網址是
 * `/fahui`（見 FAHUI_PATH），那是現在唯一該對外宣傳的位置。
 *
 * 用「官網網域清單」而不是「報名網域清單」的理由：漏列的情況要往安全的一邊倒。
 * 新的預覽部署（machu-xxxx.vercel.app）沒列到就維持報名表，跟宣傳連結一致；
 * 反過來寫的話，漏列會讓宣傳連結變成官網首頁，報名入口就消失了。
 * 收件結束後把 FAHUI_LANDING 改 false，這份清單就自動失效，不必再回來清。
 */
const OFFICIAL_HOSTS = ['heshengtan.tw', 'www.heshengtan.tw'];
const isOfficialHost = (): boolean =>
  typeof window !== 'undefined' && OFFICIAL_HOSTS.includes(window.location.hostname);

// Hero 輪播照片：已撤下把空間讓給特效。後台多媒體管理與資料照常運作，
// 要恢復輪播時改成 true，並把 Hero 的背景區塊改回輪播 <img>。
const HERO_SLIDESHOW = false;

/**
 * Hero 的三尊神尊。
 *
 * ── 身分（**這裡弄錯過三次，改之前先讀完**）──
 *   左前＝濟公活佛、中後＝天上聖母三媽（主神）、右前＝天上聖母二媽。
 *   **三媽是本壇主神，橘袍黑面；二媽是黃袍金冠。**
 *   檔名 hero-jigong／hero-sanma／hero-erma 與 alt 都照這個對應，
 *   index.html 的 preload 指向 hero-sanma（主神）。
 *
 *   判定依據是**廟方自己的檔名**：`~/Downloads/神明正照/三媽.jpg` 就是橘袍黑面那尊，
 *   2026-09-02 廟方給的正面照 `神明正照 (1)/天上二聖母.png` 是黃袍、
 *   `五師父.png` 是濟公。
 *
 *   已知的資料衝突（**要動身分之前先跟廟方確認，不要自己推**）：
 *   舊那批 `神明正照/二媽.jpg` 是「紅袍藍龍紋」那尊，不是黃袍；新舊兩批對「二媽」
 *   的指認不一致。現行採用新那批＋廟方 2026-09-02 的口頭指認。
 *
 *   想快速確認誰是誰：取袍身下半部的色相中位數，
 *   **三媽約 21°（橘）、二媽約 45°（黃）**。濟公約 27°，跟三媽接近，
 *   所以這招只用來分辨兩尊媽祖，不要拿來跟濟公比。
 *
 *   為什麼要寫這麼白：2026-09-01 的「正名」把兩尊媽祖對調過一次，
 *   2026-09-02 我又照著錯的方向對調第二次（誤讀了廟方的敘述），同一天才修回來。
 *   **只看檔名不看圖，就會再錯一次；只看圖不問廟方，一樣會錯。**
 *
 * ── 構圖：主神在後、二媽與濟公在她面前（廟方 2026-09-02 給了合成圖）──
 *   三媽最高最大，但**疊在最底層（z-1）**——她的身體被前面兩尊擋住，只露出頭與冠帽。
 *   前面兩尊的臉大致齊高（濟公 z-2、二媽 z-3，兩者不互相重疊，先後無所謂）。
 *   高度比 57 : 98 : 76（濟公 : 三媽 : 二媽）是從廟方那張合成圖量出來的。
 *
 *   drop 是每尊往畫面下方沉多少，決定臉的高度：
 *     臉在畫面上的高度 = 圖高 ×（1 − 臉在圖中的相對位置）− drop
 *   **換照片就要重量「臉在圖中的相對位置」再解一次 drop**，沿用舊值必定跑掉。
 *   實測值（臉中心佔圖高的比例）：濟公 0.24、三媽 0.28、二媽 0.35。
 *   量法：把圖畫成每 5% 一條的網格再目視讀刻度。用顏色規則自動找會失敗，
 *   三媽是黑面，她的手與軀幹跟臉同色，程式會抓到胸口去。
 *
 * ── 驗收依據是「彼此不蓋到頭」，而且要用實際像素判定 ──
 *   注意這一版**身體本來就會被蓋住**（那正是要的效果），只有頭不行。
 *   每尊的頭部（含冠帽）由 alpha 輪廓剖面算出：由上往下找寬度首次超過
 *   最大寬 55% 的那一列當肩線，肩線以上就是頭。實測占圖高：
 *     濟公 30.3%、三媽 34.4%、二媽 26.9%。
 *   判定要取「上層那尊的不透明像素 ∩ 下層那尊頭部的不透明像素」。
 *   只用頭部矩形會誤判——矩形四角本來就是透明的。
 *   2026-09-02 實測：1280×800 是 0.00／0.00／0.36%，375×812 是 0.00／0.00／0.22%
 *   （那個零點幾是二媽的冠帽尖端擦到三媽頭部範圍的邊緣，肉眼看不出來）。
 *
 * ── 單位規則 ──
 *   **同一個斷點內所有尺寸必須用同一種單位**，混用畫面比例一變就散掉。
 *   手機（未加 sm: 的那組）用 vw、桌機（sm:）用 vh。
 *   手機用 vw 是因為痛點是「三尊要貼齊左右兩邊」：用 vh 算出來的總寬
 *   只有在某個螢幕比例下剛好等於螢幕寬，換一支比較寬的手機兩邊就空一塊。
 *
 *   **但手機那組也要包一層 `min(A vw, A×0.529 vh)`（八個值一起改）。**
 *   stage 是 `h-[121vw] max-h-[64vh]`：畫面偏矮偏寬時（高寬比 < 1.89，例如
 *   瀏覽器網址列吃掉高度之後）`max-h` 會把 stage 壓短，但神尊是純 vw、不跟著縮，
 *   最高的那尊就被切頭——**被切的正好是主神**（廟方回報，實測 479×816 時
 *   三媽的冠帽被切掉 19px）。
 *   係數 0.529 = 64/121，也就是 stage 的上限與基準高的比值；用它換算之後，
 *   `max-h` 一生效整組等比縮小，神尊與 stage 的比例維持不變。
 *   實測 479×816／393×660／360×640／430×932／375×812 五種比例，主神頂被裁都是 0。
 *
 *   桌機那組每個 vh 都包一層 `min(A vh, A×1.10 vw)`（**1.10 這個比例八個值要一起改**）。
 *   為什麼需要：平板直立（iPad 第十代 820×1180）時螢幕又高又窄，純 vh 會讓整組寬過畫面，
 *   最左邊的濟公被切掉。加上 vw 上限之後，高瘦畫面自動改由寬度決定尺寸，三個高度與
 *   兩個重疊量同步縮放，構圖不變。
 *   判定門檻是長寬比 1/1.10 ≈ 0.909：比這寬（一般桌機、筆電、平板橫放）走 vh，
 *   **桌機完全不受影響**；比這窄（平板直立）走 vw。
 *   係數之前是 0.79，那是配「三尊並排、總寬 121vh」算的；改成前後疊之後整組只剩
 *   約 80vh 寬，係數可以放寬回 1.10。實測 820×1180 組寬 717px、1024×1366 組寬 895px，
 *   兩個都塞得下。
 *
 * ── 其他 ──
 *   `sm:max-w-none`：原本的 `sm:max-w-[44/52/60vw]` 是防呆上限，但三個加起來是 156vw，
 *   在窄螢幕上三個同時觸頂，反而變成「寬度被撐開」的元凶。高度改用 min() 之後
 *   寬度自然受限於畫面寬，這層上限沒有必要，留著只會壞事。
 *   負邊距寫成 `mb-[calc(...*-1)]` 而不是 `-mb-[...]`：Tailwind 對後者會產出
 *   `margin-bottom: -calc(...)`，那是無效的 CSS。
 *   陣列留空則整區不渲染，版面不會出現空洞。
 *
 *   已知未修：平板直立（820×1180）時 Hero 左欄的「報名普渡法會」按鈕會被擠出畫面左緣。
 *   那是既有問題，成因是 stage 掛 shrink-0、左欄是 flex-1，按鈕又是 whitespace-nowrap。
 *   要修得把 Hero 的兩欄斷點從 sm 提到 lg，讓平板直立沿用手機的上下堆疊版型。
 */
/**
 * 神尊圖網址加上內容版本戳記（雜湊由 vite.config.ts 在建置時算好注入）。
 * public/ 的檔案 Vite 不會加指紋，檔名永遠一樣——換照片時若沿用同一個網址，
 * 沒老實照 must-revalidate 做的那一層就會餵舊圖給信眾。2026-09-02 踩過：
 * 畫面上同時出現舊的二媽與新的三媽，而那兩版剛好是同一尊，看起來像兩尊並排。
 * index.html 的 preload 由 vite.config.ts 的 plugin 補上同一個版號，兩邊要一致。
 */

/**
 * Hero 底圖版本（內部比稿用）。
 *
 * 正式站一律金箔牆；網址加 `?hero=blue` 才換成藍金流體畫。廟方 2026-09-09 要求
 * 兩版並存以便比較，但**不是把新版上線**——所以預設值就是現況，沒有任何連結指過去、
 * 不在 sitemap、也不影響 SEO（query string 不會產生新的可索引網址）。
 * 比的是真正的首頁：三尊、導覽列、香煙、按鈕全都在，不是靜態截圖。
 *
 * 決定要換的時候，把 DEFAULT_HERO 改成 'blue' 即可；連帶要處理的是
 * index.html 的 preload、還有 og-hero.jpg（那張是用金箔底算出來的，見 build-og-hero.js）。
 */
const HERO_VARIANTS = {
  // tone 見 SilkSheen：gold＝金屬反光、flat＝完全不反光（流體畫沒有緞面光澤）
  gold: { file: 'hero-gold.jpg', tone: 'gold' as const },
  blue: { file: 'hero-blue.jpg', tone: 'flat' as const, dark: true as const },
  // 青花瓷（2026-09-12 廟方給的參考圖，?hero=porcelain）。
  // 原圖是直式 907×1803 的截圖，桌機上 cover 只會露出中段那截河道，手機才看得到整張。
  // 白底：上緣那道黑色遮罩壓上去會變灰，導覽列與宮壇名的白字也只是勉強能讀——
  // 這一版若要採用，遮罩與字色都得另外做，現在只是拿來看構圖。
  porcelain: { file: 'hero-porcelain.jpg', tone: 'flat' as const },
  /**
   * 青花棚拍（`?hero=studio`，2026-10-17 廟方給的青花瓷高訂照）。
   *
   * **沒有檔案，整片是 CSS 漸層畫的。** 參考照的重點不是圖案是那個棚：
   * 左上一道光、四周收深、底下一片會反光的地板。那三件事用漸層做得出來，
   * 而且比圖檔好——零位元組、任何螢幕比例都不會裁到、縮放不會糊。
   * 三尊本來就是去背 PNG，站上去剛好。
   *
   * **沒有做倒影。** 參考照地板上有完整的鏡像，但那會變成一尊上下顛倒的神尊，
   * 那是廟方該決定的事不是我該替他決定的。現在是地板的光暈，要加倒影再說。
   */
  studio: { studio: true as const, tone: 'flat' as const, dark: true as const },
  /**
   * 首屏改版的兩個方向（2026-10-20 廟方：「hero 太普通，也就是漸層」）。
   *
   * **量到的問題不是漸層，是空。** 1280×800 時三尊從 x=547 起算，
   * 左邊 547px（43%）是空的金色；手機 375×812 時神尊從 y=342 起算，上面空 342px。
   * 而且首屏**一顆按鈕都沒有**——`FAHUI_SIGNUP_OPEN=false` 讓整個左欄不渲染
   * （那一欄是 `land:flex-1`，等於首屏的一半），`ENABLE_INCENSE_SMOKE=false`
   * 又讓左邊那塊徹底空掉。換個更花的底圖，空的 hero 還是空的。
   *
   *   `?hero=lockup`   把左邊填上內容：字標組＋兩顆主要按鈕（不動底圖）
   *   `?hero=caisson`  讓金箔長出結構：藻井＋光束＋海水江崖（不加內容）
   *   `?hero=full`     兩個一起
   *
   * 三個都還是金箔牆，所以往下捲一屏回到米色＋金不會斷掉——那正是藍金與青花瓷
   * 不建議直接採用的理由（見上面 blue／porcelain 的註解）。
   * 決定要用哪一個就改 `DEFAULT_HERO`，**並重跑 `scripts/build-og-hero.js`**：
   * lockup 把字標從左上角搬到左欄、字也放大了，分享卡上的字標帶對不上。
   */
  /**
   * 青花與泥金（見 HeroQinghua）。`dark: true` 讓宮壇名改用泥金——
   * 深底上的白字會發虛，而這一版的主色本來就是泥金。
   * 沒有 `file`：整片是畫出來的，所以也不必進 HERO_FILES、不必 preload。
   */
  qinghua: { qinghua: true as const, tone: 'flat' as const, dark: true as const },
  /** 青花紙＋泥金渲染（見 HeroInkGold）。神尊沿用現有的那三張，不動。 */
  inkgold: { inkgold: true as const, tone: 'flat' as const, dark: true as const },
  /**
   * 青花墨流（見 components/HeroSuminagashi.tsx）。廟方指定的參考是 suminagashi：
   * 墨**浮在水面上被推著跑**，不是滲進紙裡——所以是真的跑一個流體模擬，
   * 不是 inkgold 那種疊圖。接不住的裝置會自己退回 inkgold。
   */
  sumi: { sumi: true as const, tone: 'flat' as const, dark: true as const },
  'qinghua-full': { qinghua: true as const, tone: 'flat' as const, dark: true as const, lockup: true as const },
  lockup: { file: 'hero-gold.jpg', tone: 'gold' as const, lockup: true as const },
  caisson: { file: 'hero-gold.jpg', tone: 'gold' as const, caisson: true as const },
  full: { file: 'hero-gold.jpg', tone: 'gold' as const, lockup: true as const, caisson: true as const },
};
const DEFAULT_HERO: keyof typeof HERO_VARIANTS = 'gold';

const HERO = (() => {
  if (typeof window === 'undefined') return HERO_VARIANTS[DEFAULT_HERO];
  const v = new URLSearchParams(window.location.search).get('hero');
  if (v && v in HERO_VARIANTS) return HERO_VARIANTS[v as keyof typeof HERO_VARIANTS];
  /**
   * 沒有另外指定 hero 時用青花紙（版面是深的，hero 也得是深的）。
   *
   * 這一行換過兩次，兩次都是廟方的回饋：
   *   blue → sumi：那張底圖「太 AI」。
   *   sumi → qinghua（2026-10-22）：墨流在手機上卡。降過檔、也加了「捲出畫面就停」，
   *     但廟方說反應還是不好，討論後決定 hero 乾脆不要動畫。
   *     中間試過祥雲撥開（雲紋描成向量當前景），廟方看了覺得不好看，已撤除。
   *
   * qinghua 是**純 CSS 畫的**：沒有 canvas、沒有 rAF、沒有模擬，
   * 所以手機上不可能卡——這正是換過來的理由，不要再往這一支加動畫。
   * 墨流沒有刪，`?hero=sumi` 還看得到；它是懶載入的，不當預設就不會進一般訪客的路徑。
   */
  if (INK_MODE) return HERO_VARIANTS.qinghua;
  return HERO_VARIANTS[DEFAULT_HERO];
})();

/**
 * 青花棚拍背景（`?hero=studio`）。三層，由下而上：
 *   1. 底色——四周收深，往下收到紙色，接得上 ?ink=1 的版面
 *   2. 光錐——左上一道，橢圓形、邊緣要夠軟，硬邊會變成一顆球
 *   3. 地板——底下兩成四，上緣一道亮線當地平線，往下越亮（參考照那片反光地板）
 *
 * 全部是漸層，所以**零請求、零位元組**，而且任何螢幕比例都不會裁到重點
 * （圖檔的 cover 在高窄的手機上只會露出中段）。
 */
const HeroStudio: React.FC = () => (
  <div className="absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
    <div className="absolute inset-0" style={{
      background: 'linear-gradient(170deg, #2C4480 0%, #203768 38%, #1A2B54 68%, #16233F 100%)',
    }} />
    {/* 主光，左上。參考照那道光很亮、邊緣很軟——邊緣一硬就變成一顆球貼在牆上 */}
    <div className="absolute inset-0" style={{
      background: 'radial-gradient(ellipse 75% 65% at 26% 2%, rgba(190,208,255,.70) 0%, rgba(150,175,240,.30) 40%, rgba(150,175,240,0) 72%)',
    }} />
    {/* 三尊背後的光暈。少了它三尊會像貼在牆上的貼紙——棚拍一定有一盞把主體
        與背景拉開的光，這一層就是它 */}
    <div className="absolute inset-0" style={{
      background: 'radial-gradient(ellipse 48% 52% at 52% 72%, rgba(205,220,255,.26) 0%, rgba(205,220,255,0) 70%)',
    }} />
    {/* 地板。**刻意壓得很低（14%）而且不畫地平線**：三尊在版面上是被下緣裁掉的
        （見 HERO_DEITIES 的負邊距），地平線拉高會變成一條橫線切過神尊的衣袍。
        只留一片往下漸亮的反光，腳下有地就夠了。 */}
    {/*
      地板的光。**最後一段一定要收回紙色**：第一版讓它一路亮到最下緣，結果 hero
      與下一區之間多出一道橫向的亮帶，整頁看起來像被裁斷（廟方 2026-10-17 說
      「間隔有點突兀」就是這個）。

      規則很簡單——**hero 的最後一個像素要等於下一區的第一個像素**。所以亮度在
      七成處到頂，之後收回 0；光讀起來是「地上一攤光」，不是「畫面底部一條線」。
    */}
    <div className="absolute inset-x-0 bottom-0" style={{
      height: '22%',
      background: 'linear-gradient(to bottom, rgba(150,175,240,0) 0%, rgba(178,198,248,.20) 42%, rgba(196,214,252,.26) 68%, rgba(150,175,240,.07) 90%, rgba(22,35,63,0) 100%)',
    }} />
  </div>
);

/**
 * 藻井的幾何。金箔版（`?hero=caisson`）與青花版（`?hero=qinghua`）共用同一份——
 * 兩邊各畫一次的話，日後調層次只會改到其中一邊。顏色由 CSS 的 `color` 決定。
 *
 * **不要畫成「同心圓＋從中心放射到外圈的長線」**（2026-10-20 第一版就是那樣，
 * 廟方一眼認出來：「有一點像蜘蛛網，這樣很像蜘蛛人」）。那個組合在視覺上
 * 就是蛛網的定義，跟藻井一點關係也沒有。
 *
 * 真的藻井是**一層一層往上收**的：外面一圈寬帶、收進八角、再收進圓，
 * 最中間是明鏡。層次靠「帶子的寬窄與深淺」做，不是靠線。
 * 所以這一版：寬帶 ＋ 交界的細線 ＋ 八角那一層 ＋ 中央的蓮花明鏡，
 * **一條貫穿半徑的線都沒有**；唯一的放射元素是最外圈帶子「裡面」的短撐
 * （斗拱），短到不會連成蛛網的輻條。
 *
 * 兩組 `<g>` 分開的理由：`vectorEffect="non-scaling-stroke"` 會讓線寬變成
 * **螢幕像素**，細線要的正是這個（縮放都保持銳利），但寬帶要跟著元素一起縮放，
 * 套上去的話 13 單位的帶子會變成 13px 的細線。
 */
const CaissonSvg: React.FC<{ className: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet">
    {/* 寬帶：由外往內三層，越裡面越窄，看起來就是往上收的斗八 */}
    <g fill="none" stroke="currentColor">
      <circle cx="100" cy="100" r="80" strokeWidth="13" opacity="0.34" />
      <circle cx="100" cy="100" r="58" strokeWidth="9" opacity="0.26" />
      <circle cx="100" cy="100" r="39" strokeWidth="6" opacity="0.2" />
    </g>
    <g fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke">
      {/* 每一層的上下緣，層與層之間才有交界 */}
      <circle cx="100" cy="100" r="86.5" strokeWidth="1" />
      <circle cx="100" cy="100" r="73.5" strokeWidth="0.7" opacity="0.72" />
      <circle cx="100" cy="100" r="62.5" strokeWidth="1" />
      {/* 八角：藻井之所以叫斗八，少了這一層就只剩同心圓、變成箭靶 */}
      <polygon points={octagon(47)} strokeWidth="1" />
      <polygon points={octagon(31)} strokeWidth="0.7" opacity="0.72" />
      {/* 斗拱：只在最外那一圈帶子「之內」的短撐，長度剛好一個帶寬 */}
      {Array.from({ length: 24 }, (_, k) => {
        const a = ((-90 + k * 15) * Math.PI) / 180;
        return (
          <line
            key={k} strokeWidth="1.3" opacity="0.5"
            x1={(100 + 74 * Math.cos(a)).toFixed(2)} y1={(100 + 74 * Math.sin(a)).toFixed(2)}
            x2={(100 + 86 * Math.cos(a)).toFixed(2)} y2={(100 + 86 * Math.sin(a)).toFixed(2)}
          />
        );
      })}
      {/* 明鏡：中央那面圓鏡，廟裡多半雕蓮花或蟠龍。八瓣蓮花 */}
      <g opacity="0.85">
        {Array.from({ length: 8 }, (_, k) => (
          <ellipse key={k} cx="100" cy="84" rx="5.5" ry="12" strokeWidth="0.9"
            transform={`rotate(${k * 45} 100 100)`} />
        ))}
        <circle cx="100" cy="100" r="6" strokeWidth="1.2" />
      </g>
    </g>
  </svg>
);

/** 藻井用的正八邊形：頂點朝上，半徑 r，中心固定在 viewBox 的 (100,100) */
const octagon = (r: number): string =>
  Array.from({ length: 8 }, (_, k) => {
    const a = ((-90 + k * 45) * Math.PI) / 180;
    return `${(100 + r * Math.cos(a)).toFixed(2)},${(100 + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');

/**
 * 金箔牆上的紋樣層（`?hero=caisson`）。
 *
 * 金箔牆看起來像漸層，是因為**它沒有結構**——整片只有一道由中心往外變暗的明暗，
 * 放大到 1280px 寬就只剩「黃色」。這一層補的是幾何，不是更多顏色。
 *
 * 三層，由下而上：
 *   1. 光束——左上斜射一道，補上香煙關掉之後空出來的那塊（ENABLE_INCENSE_SMOKE）。
 *      **刻意是靜態的**：會動的煙被廟方否決過，而這一層要的是質感不是動態。
 *   2. 藻井——放射狀的斗拱線條，對齊三尊的中心（桌機 71%、手機 50%）。
 *      藻井在廟裡就在神龕正上方，擺在神尊後面是對的位置，不是隨便找個地方放圖案。
 *   3. 海水江崖——底部一道低對比的傳統紋樣，當地平線用；
 *      沒有它三尊像浮在空中（原本靠香煙與陰影暗示地面，煙拿掉之後就沒了）。
 *
 * **全部是 CSS 與 inline SVG：零請求、零位元組**，而且任何螢幕比例都不會被裁
 * （圖檔的 cover 在高窄的手機上只露出中段，那是 porcelain 那版的毛病）。
 * 整層 `aria-hidden`，而且排在上緣那道深色遮罩**之前**——排在之後的話，
 * 藻井會壓在被壓暗的頂部比周圍亮，導覽列的字就讀不出來了（同 SilkSheen 反光層那條）。
 */
/**
 * 青花與泥金（`?hero=qinghua`，2026-10-20）。
 *
 * 廟方喜歡 `?hero=blue` 的方向，但回饋是「底圖太 AI」。那是真的：`hero-blue.jpg`
 * 是一張生成的流體畫，而生成圖的特徵就是**糊掉的漸層與講不出名字的細節**——
 * 看久了每個人都認得出來。
 *
 * **所以這一版一張圖都不用**，整片是 CSS 漸層。零請求、零位元組，
 * 任何螢幕比例都不會裁到重點（圖檔的 cover 在高窄的手機上只露出中段）。
 *
 * **紋樣全部拿掉了**（廟方 2026-10-20：「回紋、纏枝蓮、藻井都不要」）。
 * 原本照青花瓷器的分層做了三條帶子——口沿的回紋、肩上的纏枝蓮、
 * 神尊背後的藻井，廟方看過之後決定只留底。
 * 那三個的畫法沒有刪掉：回紋與纏枝蓮在 git（本次提交的前一版），
 * 藻井還活著、在 `CaissonSvg`（`?hero=caisson` 還在用）。要加回來不必重畫。
 */
/**
 * 青花紙夜空的星光（樣式見 index.html 的 .qh-star / .qh-rise）。
 *
 * **只在中間一柱，不是撒滿整頁**（廟方 2026-10-22）。同聖母經那頁的香煙粒子
 * （那邊是 l 41~58% 的一道窄柱，像從香爐升起來）。這裡放寬到 l 36~63%：
 * hero 比那一頁寬得多，照抄 17% 的柱寬在 1280px 上會變成細細一條。
 *
 * **會往上跑，所以要避開的是整段行程不是起點。** 星星升 7~11vh，
 * 起點 t 28% 的那顆最高會到 t 19% ——導覽列佔 t 0~10%，這樣才不會穿進去。
 * 左上角的宮壇名（桌機 l 3~11%、手機 l 5~27%）則是中柱天然就避開了。
 *
 * 落在神尊身上的會被擋掉——這一層在 z-0、神尊在 z-10。那是對的，
 * 而且剛好像香火從神尊身後升起來。
 *
 * 座標寫死不用亂數：亂數每次重繪都會重排，而且調不動。
 * l/t 百分比、s 直徑（px）、hi 最亮、rise 升多高（vh）、d 延遲、dur 一輪秒數。
 * 週期全部錯開，同步了就看得出是迴圈而不是火星。
 *
 * **速度要能看出在動，不是越慢越好**（廟方 2026-10-22 連講兩次「星光要上升」）。
 * 一輪 6~8 秒升 7~11vh，860px 高的螢幕上約每秒 10~14px。
 * 校準的依據是聖母經那頁的香煙粒子：90px / 3.2~5.5 秒 ＝ **每秒 16~28px**，
 * 那是廟方自己指的參照。這裡取它的三分之一，慢得明顯但還看得出在上升。
 * **低估過三次**：16~24 秒（每秒 3px）、reduce 的 30 秒升 6vh（每秒 1.25px）、
 * 9~13 秒（實測平均每秒 3px），廟方每次都回「星光要上升」。
 * 教訓是**別用形容詞調參數**——「緩緩慢慢」聽起來該往慢調，但真正的基準是
 * 廟方自己指的那個參照物，量出來是每秒 16~28px；低於它一個數量級就是沒動。
 * 要改速度先去量 .sp-particle，不要憑感覺。
 */
const HERO_STARS = [
  { l: 38, t: 34, s: 2.5, hi: 0.78, rise: 9,  d: 0,   dur: 6 },
  { l: 43, t: 52, s: 2,   hi: 0.52, rise: 11, d: 2.1, dur: 8 },
  { l: 47, t: 28, s: 2,   hi: 0.49, rise: 8,  d: 4.4, dur: 6 },
  { l: 52, t: 44, s: 3,   hi: 0.95, rise: 10, d: 1.3, dur: 6 },
  { l: 56, t: 33, s: 2,   hi: 0.45, rise: 7,  d: 5.6, dur: 8 },
  { l: 60, t: 50, s: 2.5, hi: 0.72, rise: 10, d: 3.0, dur: 6 },
  { l: 63, t: 38, s: 2,   hi: 0.48, rise: 8,  d: 6.2, dur: 7 },
  { l: 40, t: 60, s: 2,   hi: 0.42, rise: 11, d: 1.7, dur: 8 },
  { l: 45, t: 40, s: 2.5, hi: 0.70, rise: 9,  d: 4.9, dur: 6 },
  { l: 49, t: 56, s: 2,   hi: 0.52, rise: 10, d: 0.6, dur: 7 },
  { l: 54, t: 62, s: 2,   hi: 0.45, rise: 11, d: 3.8, dur: 8 },
  { l: 58, t: 42, s: 2.5, hi: 0.67, rise: 8,  d: 2.6, dur: 6 },
  { l: 62, t: 56, s: 2,   hi: 0.48, rise: 10, d: 5.1, dur: 7 },
  { l: 36, t: 46, s: 2,   hi: 0.55, rise: 9,  d: 6.8, dur: 8 },
];

const HeroQinghua: React.FC = () => (
  <div className="hero-qinghua absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
    <div className="qh-ground" />
    <div className="qh-glaze" />
    {HERO_STARS.map((st, i) => (
      <div key={i} className="qh-star" style={{
        left: `${st.l}%`,
        top: `${st.t}%`,
        width: st.s,
        height: st.s,
        boxShadow: `0 0 ${st.s * 3.6}px ${st.s * 0.7}px rgba(240,217,164,.45)`,
        animationDelay: `${st.d}s`,
        animationDuration: `${st.dur}s`,
        ['--hi' as string]: String(st.hi),
        ['--lo' as string]: String(+(st.hi * 0.38).toFixed(3)),
        ['--rise' as string]: `${st.rise}vh`,
      }} />
    ))}
  </div>
);

/**
 * 青花紙上的泥金渲染（`?hero=inkgold`，2026-10-20）。
 *
 * 廟方拿出一段 2026-07-30 的錄影：舊的 `mazu-beta` 專案上，墨會跟著手指在宣紙上
 * 化開。那一版的程式碼已經不存在了——7/17 到 7/31 之間的部署被 Vercel 清光，
 * 活下來的 7/31 那版墨層已經拆掉（只留下 `touchAction: "pan-y"` 與一個空的 z-1）。
 * 所以這是照著錄影重做的，不是還原。
 *
 * 這一版照廟方的指定改了兩件事：**底是青花紙的靛藍**（不是宣紙的米白），
 * **墨是泥金**（不是靛藍）。神尊完全不動，沿用現有的 `HERO_DEITIES`。
 *
 * ── 幾個做法上的決定 ──
 *
 * **不清畫布，用「疊加＝擴散」。** 每一幀替每一團墨畫一次更大一點、很淡的暈，
 * 畫過的不擦掉。墨在紙上本來就是越疊越濃，所以累積出來的濃淡剛好對。
 * 另一種做法是「成長中的畫在暫存層、長完才蓋進主層」，要兩塊畫布與合成；
 * 不清畫布這招一塊就夠，而且同心圓的堆疊痕跡會被低 alpha 自己抹平。
 *
 * **邊緣要毛的，所以一團墨不是一個圓。** 繞一圈畫七個互相重疊的小團，
 * 位置與半徑各自用這一團的亂數種子錯開——單一個 radial-gradient 畫出來是
 * 噴槍不是墨。
 *
 * **畫布只用一半解析度。** 墨本來就是糊的，放大回來反而更像暈開，而且省四倍
 * 的填充率——這一頁的信眾以長者居多、舊手機比例不低。
 *
 * **監聽掛在 window 不是畫布上。** 畫布是 `pointer-events-none`（否則會把導覽列
 * 與按鈕的點擊吃掉），所以自己拿 host 的 rect 換算座標，落在框外就不畫。
 * 捲離首屏之後 rect 跑掉，座標自然落在框外，不必另外做可見性判斷。
 *
 * **rAF 只在有墨在長的時候跑**，長完就停——不是一直掛著一個空轉的迴圈。
 * 開了「減少動態效果」的話不跑動畫，直接畫到最終大小：
 * 效果是使用者自己的操作帶出來的，不該整個拿掉，但不必讓它自己動。
 */
const HeroInkGold: React.FC = () => {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const cv = canvasRef.current;
    if (!host || !cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const SCALE = 0.5;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 1;
    let h = 1;

    const resize = () => {
      const r = host.getBoundingClientRect();
      const nw = Math.max(1, Math.round(r.width * SCALE));
      const nh = Math.max(1, Math.round(r.height * SCALE));
      if (nw === w && nh === h) return;
      w = nw; h = nh;
      // 改 width/height 會清空畫布。首屏換方向時本來就該重來，不必保留。
      cv.width = w; cv.height = h;
    };
    resize();

    type Blot = { x: number; y: number; r: number; max: number; seed: number };
    const blots: Blot[] = [];
    let frame = 0;
    let last = 0;

    /** 一次的暈：中心一團 ＋ 繞一圈七個小團 */
    const disc = (cx: number, cy: number, rr: number, a0: number) => {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
      // 泥金。單次很淡，靠一幀一幀疊上去變濃
      g.addColorStop(0, `rgba(216,186,124,${a0})`);
      g.addColorStop(0.55, `rgba(201,168,106,${a0 * 0.55})`);
      g.addColorStop(1, 'rgba(190,154,88,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1, rr), 0, Math.PI * 2);
      ctx.fill();
    };

    const stamp = (b: Blot) => {
      /**
       * **中心那一團是必要的，不是多畫的。**
       * 只畫繞一圈的小團時，半徑一長那幾團就跟著往外跑，中心反而只吃到最早
       * 那幾幀——實測整片最濃只有 alpha 42/255，看起來像沾到髒東西不像墨。
       * 中心固定補一團，濃度才會由內往外遞減。
       *
       * **alpha 要很低。** 一團在 60 幀裡會被疊 60 次，`source-over` 的累積是
       * `1-(1-a)^60`——a 給 0.03 就直接飽和成一片金漆（實測中心 246/255、
       * 覆蓋 25%，看起來是油漆不是墨）。0.011 疊完大約落在 0.48，
       * 才留得住「透得過去」的感覺。
       */
      disc(b.x, b.y, b.r * 0.6, 0.011);

      /**
       * 外圍的瓣。**半徑要長得比位移慢**（`r^0.78` 對上 `r`）：
       * 兩個同速的話整團永遠是同一個形狀放大，累積出來是一顆均勻的圓球；
       * 讓瓣往外跑得比自己長大快，半徑一大它們就彼此分開，邊緣才有一條條
       * 散開的絲，那才是墨在纖維上爬的樣子。
       */
      const LOBES = 9;
      const rr = Math.pow(b.r, 0.78);
      for (let k = 0; k < LOBES; k++) {
        const a = (k / LOBES) * Math.PI * 2 + b.seed;
        const j = 0.5 + 0.5 * Math.sin(b.seed * 7.3 + k * 2.1);
        disc(
          b.x + Math.cos(a) * b.r * 0.5 * j,
          b.y + Math.sin(a) * b.r * 0.5 * j,
          rr * (1.1 + 0.5 * Math.sin(b.seed * 3.1 + k)),
          0.0075,
        );
      }

      /** 更遠的幾點飛白：墨邊緣甩出去的那幾滴，很淡但少了它邊界會太乾淨 */
      for (let k = 0; k < 3; k++) {
        const a = b.seed * 2.3 + k * 2.4;
        disc(
          b.x + Math.cos(a) * b.r * (0.82 + 0.3 * Math.sin(b.seed + k)),
          b.y + Math.sin(a) * b.r * (0.82 + 0.3 * Math.cos(b.seed * 1.7 + k)),
          rr * 0.75,
          0.005,
        );
      }
    };

    /** 讓一團長大一步並畫上去。回傳 true 表示長完了 */
    const grow = (b: Blot): boolean => {
      // 逼近最大半徑：越接近越慢，那就是擴散該有的速率
      b.r += (b.max - b.r) * 0.07;
      stamp(b);
      return b.max - b.r < 0.7;
    };

    const tick = () => {
      frame = 0;
      for (let i = blots.length - 1; i >= 0; i--) if (grow(blots[i])) blots.splice(i, 1);
      if (blots.length > 0) frame = requestAnimationFrame(tick);
    };

    const prev = { x: 0, y: 0, ok: false };

    const drop = (x: number, y: number) => {
      const b: Blot = { x, y, r: 3, max: 30 + Math.random() * 26, seed: Math.random() * 6.283 };
      if (calm) {
        /**
         * 開了「減少動態效果」：**畫出一模一樣的結果，只是不讓人看到它長出來**。
         * 原本是「直接畫到最終大小一次就好」，那是錯的——墨的濃淡是一層一層疊
         * 出來的，只畫一次中心 alpha 只有 42/255，疊完是 246/255，看起來像沾到
         * 髒東西不像墨。把同一個成長序列一次跑完，結果與動畫版完全相同。
         * 守門的 200 是防呆，正常 60 步左右就結束。
         */
        for (let guard = 0; guard < 200 && !grow(b); guard++);
        return;
      }
      blots.push(b);
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - last < (calm ? 64 : 42)) return;   // 太密的取樣只是把同一個地方畫到死
      const r = host.getBoundingClientRect();
      const x = (e.clientX - r.left) * SCALE;
      const y = (e.clientY - r.top) * SCALE;
      if (x < 0 || y < 0 || x > w || y > h) { prev.ok = false; return; }
      last = now;
      /**
       * **沿著上一點到這一點補畫，不要只在落點放一團。**
       * 指標事件是離散的，手移快一點兩次取樣就差好幾十個像素，只在落點蓋章
       * 會變成一串分開的珠子不是一筆（實測看得很清楚）。
       * 中間補幾顆才連得成一道。距離太遠（剛從框外回來、或視窗切換回來）
       * 就不補，否則會憑空拉出一條橫越整個畫面的線。
       */
      const d = prev.ok ? Math.hypot(x - prev.x, y - prev.y) : 0;
      /**
       * **減少動態效果時補畫的上限要低很多。** 那條路徑上每一顆都是同步跑完
       * 整個成長序列的（見下面 drop 裡的說明），一顆約 4.4ms；補到 5 顆就是
       * 一次 22ms，而事件每 42ms 來一次——實測 rAF 被餓到只剩 4fps。
       * 動畫版的每顆只畫一幀，補 5 顆才不到一毫秒，不受這個限制。
       */
      const cap = calm ? 2 : 5;
      const steps = d > 0 && d < w * 0.5 ? Math.min(cap, Math.max(1, Math.round(d / 13))) : 1;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        drop(prev.ok ? prev.x + (x - prev.x) * t : x, prev.ok ? prev.y + (y - prev.y) * t : y);
      }
      prev.x = x; prev.y = y; prev.ok = true;
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    return () => {
      window.removeEventListener('pointermove', onMove);
      ro.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={hostRef} className="hero-inkgold absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
      <div className="qh-ground" />
      <div className="qh-glaze" />
      <canvas ref={canvasRef} className="hero-ink-canvas" />
    </div>
  );
};

const HeroCaisson: React.FC = () => (
  <div className="hero-pattern absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
    <div className="hero-shaft" />
    <CaissonSvg className="hero-caisson" />
    {/* preserveAspectRatio="none" 會把線條橫向拉扁，所以每一條都要 non-scaling-stroke */}
    <svg className="hero-waves" viewBox="0 0 120 22" preserveAspectRatio="none">
      <g fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke">
        <path strokeWidth="1" d="M-10 19 q10 -11 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0" />
        <path strokeWidth="0.8" opacity="0.66" d="M0 12 q10 -11 20 0 t20 0 t20 0 t20 0 t20 0 t20 0" />
      </g>
    </svg>
  </div>
);

/** 後台沒設定「關於我們」照片時的保底圖 */
const ABOUT_IMAGE_FALLBACK = '/picture/Introduction 1.jpg';

const HERO_DEITIES: Array<{ src: string; fallback: string; name: string; size: string; drop: string; gap?: string; layer: string; priority?: boolean }> = [
  // 左前：濟公活佛。臉最低，疊在三媽之前
  { src: heroSrc('hero-jigong.webp'), fallback: heroSrc('hero-jigong.png'), name: '濟公活佛',
    size: 'h-[min(74vw,39.14vh)] max-w-[72vw] land:h-[min(57vh,62.7vw)] land:max-w-none',
    drop: 'mb-[calc(min(8vw,4.23vh)*-1)] land:mb-[calc(min(6vh,6.6vw)*-1)]', layer: 'z-[2]' },
  // 中後：天上聖母三媽，本壇主神。最高最大，但**疊在最底層**——廟方要的構圖是
  // 「二媽與濟公在三媽面前」，她的身體被前面兩尊擋住，只露出頭與冠帽。
  // 優先權與 index.html 的 preload 都給她（兩邊不一致等於預載了不是主角的那張）
  //
  // 手機的 gap 從 24vw 加到 36vw（2026-09-12 換濟公照片）：新照片是坐姿帶椅背，
  // 寬高比 1045:1600，比舊的 789:1600 寬 32%。高度不變的話手機上多出 11.8vw，
  // 三尊那一排本來剛好貼齊兩邊（總寬只比螢幕寬 12px），多出來的寬度會讓
  // 濟公的底座與二媽的袖子各被切掉 28px。把多出來的寬度全數吃進濟公與三媽的
  // 重疊，兩尊的頭仍不相碰（濟公帽頂在三媽肩線以下），只是他更靠她身前。
  // 桌機（land:）那排置中、螢幕夠寬，不用跟著改。
  { src: heroSrc('hero-sanma.webp'), fallback: heroSrc('hero-sanma.png'), name: '天上聖母三媽',
    size: 'h-[min(128vw,67.70vh)] max-w-[88vw] land:h-[min(98vh,107.8vw)] land:max-w-none',
    drop: 'mb-[calc(min(15vw,7.93vh)*-1)] land:mb-[calc(min(12vh,13.2vw)*-1)]',
    gap: 'ml-[calc(min(36vw,19.04vh)*-1)] land:ml-[calc(min(18vh,19.8vw)*-1)]', layer: 'z-[1]', priority: true },
  // 右前：天上聖母二媽（黃袍金冠）。臉與濟公大致齊高，兩尊一起框住後面的主神
  { src: heroSrc('hero-erma.webp'), fallback: heroSrc('hero-erma.png'), name: '天上聖母二媽',
    size: 'h-[min(99vw,52.36vh)] max-w-[76vw] land:h-[min(76vh,83.6vw)] land:max-w-none',
    drop: 'mb-[calc(min(15vw,7.93vh)*-1)] land:mb-[calc(min(12vh,13.2vw)*-1)]',
    gap: 'ml-[calc(min(31vw,16.40vh)*-1)] land:ml-[calc(min(24vh,26.4vw)*-1)]', layer: 'z-[3]' },
];

// 志工報名有自己的網址 /volunteer：可單獨分享，瀏覽器上一頁也能正確返回。
// 放模組層級是因為 useState 的初始值會在元件內的 const 宣告之前就呼叫到它。
/**
 * 法會報名表在**官網**上的網址。
 *
 * 為什麼需要：報名表本來只在非官方網域（machu-five.vercel.app）的根路徑顯示，
 * 所以宣傳連結、og:url 都只能發那個測試網址。廟方要求對外一律用 heshengtan.tw，
 * 於是給報名表一個自己的路徑——這樣官網就自給自足，不必再對外露出測試網域。
 * 不動原本「非官方網域根路徑也顯示報名表」的行為，舊的分享連結才不會壞。
 */
const FAHUI_PATH = '/fahui';
const isFahuiUrl = (): boolean =>
  typeof window !== 'undefined' && stripSlash(window.location.pathname) === FAHUI_PATH;

/**
 * 天上聖母經的網址。經文與註解是要分享出去讓人讀的內容，
 * 沒有網址就只能靠「進站→開選單→點一下」，貼不到 LINE 上。
 */
const SCRIPTURE_PATH = '/scripture';
/**
 * 不含註解的全文版（2026-11-09）。**`isScriptureUrl()` 兩個網址都認**：
 * 它同時負責讓 `shouldShowFahui()` 排除經文頁（見 CLAUDE.md 那條），只認一個的話
 * `/scripture/full` 在非官方網域上會被法會報名表蓋掉。
 */
const SCRIPTURE_FULL_PATH = '/scripture/full';
const isScriptureFullUrl = (): boolean =>
  typeof window !== 'undefined' && stripSlash(window.location.pathname) === SCRIPTURE_FULL_PATH;
const isScriptureUrl = (): boolean =>
  typeof window !== 'undefined'
  && (stripSlash(window.location.pathname) === SCRIPTURE_PATH || isScriptureFullUrl());

/**
 * 進香洗澡車（媽祖進香，2026-10-08）。兩個網址：
 *   /shower          香客查位置
 *   /shower/checkin  現場志工打卡。**不帶參數、沒有密碼**——志工進去選一次車就好
 *                    （廟方 2026-10-08：鑰匙版「太複雜了」，見 ShowerCheckinPage 檔頭）
 * 與 /scripture、/volunteer 同一套模式：初始值看網址、popstate 同步。
 * **刻意不進導覽列**：進香一年才九天，平時掛著只是佔位置（桌機那一列早就滿了）。
 * 入口是 LINE 與現場海報的 QR code。
 */
const SHOWER_PATH = '/shower';
const SHOWER_CHECKIN_PATH = '/shower/checkin';

/**
 * 沐浴車自己的網域（17bath.org，2026-10-19 廟方買下）。
 *
 * 這個網域上**根路徑就是沐浴車查詢頁**，不是和聖壇首頁——所以 `/` 與 `/checkin`
 * 兩條短網址都要認得。原本的 `/shower` 與 `/shower/checkin` 在兩個網域上都照舊
 * 有效：現場海報與 LINE 上已經發出去的 QR code 指的是舊網址，**不能讓它們失效**。
 *
 * **`isShowerUrl()` 回 true 這件事同時擋掉了法會報名頁。** `shouldShowFahui()` 的
 * 規則是「非官方網域的根路徑顯示法會報名」，而 17bath.org 正好是非官方網域——
 * 少了這一段，新網域打開會是普渡法會的報名表。那正是 CLAUDE.md 記過兩次的坑。
 *
 * 測試方法（CLAUDE.md 的 TEMP-HOSTTEST）：把 'localhost' 暫時加進這一串就能在本機
 * 驗這一半，**測完務必撤掉**，部署前 grep 確認為 0。
 */
const SHOWER_HOSTS = ['17bath.org', 'www.17bath.org'];
const isShowerHost = (): boolean =>
  typeof window !== 'undefined' && SHOWER_HOSTS.includes(window.location.hostname);

const isShowerUrl = (): boolean => {
  if (typeof window === 'undefined') return false;
  const path = stripSlash(window.location.pathname);
  return path === SHOWER_PATH || (isShowerHost() && path === '/');
};
const isShowerCheckinUrl = (): boolean => {
  if (typeof window === 'undefined') return false;
  const path = stripSlash(window.location.pathname);
  return path === SHOWER_CHECKIN_PATH || (isShowerHost() && path === '/checkin');
};

/**
 * 沐浴車的頁面要掛沐浴車自己的網站圖示，不要掛和聖壇的
 * （廟方 2026-10-20：「17bath.org 的 Favicon，不要用和聖壇的」）。
 *
 * `/shower` 的靜態殼已經由 `scripts/prerender.js` 換好了（那一頁的 `icons` 欄位），
 * 這支負責靜態殼顧不到的兩件事：
 *   1. **`17bath.org/checkin` 的靜態殼**：2026-11-10 起有自己的 `dist/checkin.html`
 *      （prerender 產生、圖示已換好），但 `heshengtan.tw/shower/checkin` 那條舊路徑
 *      在轉址之前若被 SPA 接到，拿到的仍是 index.html 的和聖壇圖示，這裡兜底。
 *   2. **換頁要換回來**：SPA 不會重新載入文件，從沐浴車按上一頁回到和聖壇時，
 *      分頁上會一直留著沐浴車的圖示。
 *
 * **四個標籤要一起換**：瀏覽器是從全部的 `<link rel="icon">` 裡自己挑一個用，
 * 挑的規則各家不同，少換一個就可能挑到剩下的那個舊圖示——症狀是「換了但有時候
 * 還是舊的」，極難查。
 *
 * **改 href 不夠，要把節點換掉**：部分瀏覽器只在 `<link>` 插入時才重新抓圖示，
 * 原地改 href 不一定會觸發。
 */
const FAVICONS: { sel: string; temple: string; bath: string }[] = [
  { sel: 'link[rel="icon"][sizes="any"]',   temple: '/favicon.ico',          bath: '/bath-favicon.ico' },
  { sel: 'link[rel="icon"][sizes="96x96"]', temple: '/icon-96.png',          bath: '/bath-icon-96.png' },
  { sel: 'link[rel="icon"][sizes="32x32"]', temple: '/favicon-32.png',       bath: '/bath-favicon-32.png' },
  { sel: 'link[rel="apple-touch-icon"]',    temple: '/apple-touch-icon.png', bath: '/bath-apple-touch-icon.png' },
];

const applyFavicons = (bath: boolean): void => {
  if (typeof document === 'undefined') return;
  for (const icon of FAVICONS) {
    const el = document.querySelector<HTMLLinkElement>(icon.sel);
    if (!el) continue;
    const href = bath ? icon.bath : icon.temple;
    if (el.getAttribute('href') === href) continue;   // 已經是對的就不動，免得每次換頁都重抓
    const next = el.cloneNode(true) as HTMLLinkElement;
    next.setAttribute('href', href);
    el.replaceWith(next);
  }
};

/**
 * 志工報名是否還收件。普渡法會（9/13）的志工已募足，廟方 2026-09-02 決定停止收件。
 *
 * 關掉時會同時處理兩個地方，缺一不可：
 *   1. 法會報名成功頁的「我要報名志工」入口 —— 不傳 onVolunteer 進去，按鈕整個不出現。
 *      留著按鈕卻進到截止畫面，等於讓信眾白填一輪期待（CLAUDE.md 記過「按了沒反應」那類問題）。
 *   2. /volunteer 這個網址 —— 已經分享出去的連結還是會有人點，所以不是擋掉而是
 *      改顯示截止說明，讓人知道發生什麼事、還能怎麼聯絡。
 *
 * 工作人員要預覽表單：網址加 ?preview=1（與法會報名表同一個慣例）。
 * 下一場法會要重新收件時改回 true 即可，表單與後台名單都原封不動。
 */
const VOLUNTEER_OPEN = false;

const VOLUNTEER_PATH = '/volunteer';
const isVolunteerUrl = (): boolean =>
  typeof window !== 'undefined'
  && (stripSlash(window.location.pathname) === VOLUNTEER_PATH
    || new URLSearchParams(window.location.search).has('volunteer'));

const NAV_MORE: NavItem[] = [
  // 行事曆放最上面：它是「常看的參考資料」，性質與其他幾項不同。
  // 桌機頂層那一列已經沒有空間（1024px 時用掉 949px、可用 945px），只能放下拉。
  // 由 ENABLE_CALENDAR 控制；關閉時整個項目不出現（桌機下拉與手機選單共用這份資料）
  ...(ENABLE_CALENDAR ? [{ id: 'calendar', label: '歲時節慶', kind: 'page' } as NavItem] : []),
  { id: 'mazu', label: '認識媽祖', kind: 'page' },
  { id: 'islandTour', label: '承心環島', kind: 'page', tag: islandTourTag() },
  ...(cleanupOver() ? [] : [{ id: 'cleanup', label: '承心淨灘', kind: 'page', tag: cleanupRecruiting() ? '招募中' : null } as NavItem]),
  // 上面那一列放不下的那一個落在這裡：旺季是關於我們、淡季是新春點燈（見 isLampSeason）
  isLampSeason() ? ABOUT_NAV : LAMP_NAV,
  // 神尊修復由 ENABLE_REPAIR 控制；關閉時整個項目不出現在導覽列（桌機下拉與手機選單共用這份資料）
  ...(ENABLE_REPAIR ? [{ id: 'repair', label: '神尊修復', kind: 'page' } as NavItem] : []),
  { id: 'donation', label: '隨喜捐獻', kind: 'page' },
  { id: 'faq', label: '常見問題', kind: 'section' },
];

interface LampPersonEntry {
  id: string;
  serviceId: string;
  /** 燈種要信眾多選的那一格（專屬神明燈的指定神明），見 services/lampChoice.ts */
  choice?: string;
  name: string;
  gender?: string;
  birthDate: string;
  zodiac?: ZodiacSign;
  address: string;
  contactLabel?: string;
  _bKey?: number; // 通訊錄選取後遞增，強制 BirthDatePicker 重新初始化
}
interface BookingPersonEntry {
  id: string;
  name: string;
  gender?: string;
  birthDate: string;
  zodiac?: ZodiacSign;
  address: string;
  contactLabel?: string;
  type: ConsultationType;
  notes?: string;
  _bKey?: number;
}
interface DonationPersonEntry {
  id: string;
  name: string;
  gender?: string;
  address: string;
  contactLabel?: string;
  amount: number;
  type: DonationType;
  repairProjectId?: string;   // 指定修復神尊的 id（選填）
}
interface BlessingPersonEntry {
  id: string;
  name: string;
  birthDate: string;
  zodiac?: ZodiacSign;
  gender: string;
  address: string;
  contactLabel?: string;
  _bKey?: number;
  packageId?: string;              // 所選方案 ID（有多方案時）
  selectedAddonIds?: string[];     // 固定品項勾選的 addon.id 清單
  voluntaryFees?: Record<string, number>; // voluntary addon.id → 自填金額
  claimedOfferingIds?: string[];   // 認領的供品 offering.id 清單
}

const App: React.FC = () => {
  // ?admin=1 → 顯示正常首頁並自動跳出管理員登入（上線前報名表蓋住首頁時的後台入口）
  const adminEntry = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('admin');
  // /volunteer 或 ?volunteer=1 → 直接開志工報名（可單獨分享的網址）
  const volunteerEntry = typeof window !== 'undefined'
    && (window.location.pathname.replace(/\/+$/, '') === '/volunteer'
      || new URLSearchParams(window.location.search).has('volunteer'));
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [showScripture, setShowScripture] = useState(isScriptureUrl);
  const [scriptureFull, setScriptureFull] = useState(isScriptureFullUrl);
  const [showShower, setShowShower] = useState(isShowerUrl);
  const [showShowerCheckin, setShowShowerCheckin] = useState(isShowerCheckinUrl);
  const [page, setPage] = useState<SitePage>(pageFromPath);
  // 全站的進場與視差引擎（掛一次，掃全document）。元素只要掛 .sr / .sr-figure / .sr-counter
  useScrollMotion();
  // 從分頁點首頁區塊時，要先切回首頁、等區塊掛上 DOM 才捲得到；用這個暫存待捲目標
  const pendingScrollRef = useRef<string | null>(null);
  // 點導覽後的平滑捲動期間，暫時停掉捲動高亮（值是解鎖時間戳）。
  // 不鎖的話：捲動途中會依序掃過中間每個區塊，高亮一路亂跳；
  // 更糟的是平滑捲動被觸控板碰一下就會停在半路，最後一次捲動事件就把高亮定在上一個區塊。
  const navLockRef = useRef(0);
  // 直接輸入 /blessing 這類網址進來時，導覽要亮在該分頁上，不能固定從 'home' 起算
  const [activeSection, setActiveSection] = useState<string>(pageFromPath);
  const [isScrolled, setIsScrolled] = useState(false);
  // 捲過 Hero 沒有？LINE 浮動鈕在 Hero 停留期間先收起來，不擋住三尊神明與宮壇名。
  const [pastHero, setPastHero] = useState(false);
  // 捲超過一個螢幕沒有？「回到頁首」鈕的顯示條件。
  // 刻意不沿用 pastHero：那個是「離開 Hero 了沒」、門檻 0.7 屏，日後調它不該連帶改這顆。
  const [showToTop, setShowToTop] = useState(false);
  const [bookingStatus, setBookingStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [donationStatus, setDonationStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [showAdmin, setShowAdmin] = useState(false);
  // 哀悼灰階不套到後台：狀態色（待匯款黃、已收款綠）是工作用的資訊。開關在 index.html
  useEffect(() => {
    const d = document.documentElement;
    if (d.getAttribute('data-mourning') === '1') d.classList.toggle('mourning', !showAdmin);
  }, [showAdmin]);
  /**
   * 後台按重新整理不再被踢回首頁（2026-11-17 廟方：「後台網頁按重新整理後，就會直接導去前端首頁，這其實蠻困擾的」）。
   *
   * 原因：後台只是記憶體裡的一個開關（showAdmin），重新整理就歸零——**但 Supabase 的登入其實還在**。
   * 現在兩件事：(1) 進後台時把網址補成 `?admin=1`、離開時拿掉；(2) 帶著 `?admin=1` 進站時，
   * 先問 Supabase「現在是不是已經登入的管理員」，是就直接進後台、不跳登入框。
   * 檢查的那一瞬間顯示載入中（adminBooting），不然會先閃一下前台首頁或登入框。
   * 權限仍然每次都回 admin_profiles 查，**不是記在瀏覽器裡**——登出或被拿掉權限，重新整理就進不來。
   */
  const [adminBooting, setAdminBooting] = useState(adminEntry);
  // 法會收件期間顯示報名表的兩個入口：
  //   (1) /fahui —— 官網自己的報名網址，對外宣傳一律用這個（見 FAHUI_PATH）
  //   (2) 非官方網域的根路徑 —— 舊的分享連結還在流傳，維持原樣不要動
  // 服務分頁（/booking 等）有自己的網址，不受此影響——否則上一頁／下一頁會被報名表吃掉。
  // 正式官網網域（heshengtan.tw）的**根路徑**一律顯示官網首頁，見 OFFICIAL_HOSTS。
  // 初始值與 popstate 共用這一個函式；分開寫過會導致按上一頁被報名表吃掉。
  const shouldShowFahui = (): boolean =>
    // 新增這類「有自己的網址但不在 PAGE_PATHS 裡」的頁面時都要加進這串排除，
    // 否則非官方網域上會被判成根路徑、被報名表蓋掉（見 CLAUDE.md）
    FAHUI_LANDING && !adminEntry && !isVolunteerUrl() && !isScriptureUrl()
    && !isShowerUrl() && !isShowerCheckinUrl()
    && (isFahuiUrl() || (!isOfficialHost() && pageFromPath() === 'home'));
  const [showFahui, setShowFahui] = useState(shouldShowFahui);
  const [showVolunteer, setShowVolunteer] = useState(volunteerEntry);

  // 分頁標題跟著畫面換。兩個理由：
  // (1) 一份 index.html 服務兩個網域，靜態 <title> 只能有一個（現在是法會版，
  //     因為宣傳連結分享到 LINE 時要看到報名的標題），但官網進來看到的是首頁；
  // (2) 各分頁有自己的預渲染 HTML 與標題（scripts/prerender.js），
  //     React 接手後若不跟著換，使用者的分頁標題會被蓋成同一個。
  // **這裡的文案要與 scripts/prerender.js 的 ROUTES 一致**，否則爬蟲看到的和人看到的會不一樣。
  // 注意：這只影響瀏覽器分頁。分享預覽是爬蟲讀靜態 HTML、不跑 JS，由 og:title 決定。
  useEffect(() => {
    const titles: Record<SitePage, string> = {
      home:       '台北和聖壇｜像家就是家的媽祖廟｜問事、點燈與法會',
      about:      '關於和聖壇｜台北古亭媽祖廟的沿革與壇務',
      booking:    '台北問事・向媽祖預約問事｜一對一專人解籤｜和聖壇',
      lamps:      '新春點燈｜安太歲・太歲祈安燈・光明前程祈福燈・財利燈・本命神明燈',
      blessing:   '祈福法會報名｜和聖壇',
      urgent:     '緊急祈願燈｜急難代為稟告祈福，不收費｜和聖壇',
      relocation: '遷址募款｜護持和聖壇道場遷址',
      donation:   '隨喜捐獻｜護持和聖壇壇務',
      repair:     '神尊修復｜和聖壇',
      deitiesAll: '祀奉神尊｜和聖壇的神尊介紹',
      calendar:   '歲時節慶｜神明聖誕、辦事日與誦經祈福｜和聖壇',
      bulletins:  '最新活動與壇務公告｜和聖壇',
      privacy:    '隱私權政策｜和聖壇',
      // 與 scripts/prerender.js 的 ROUTES 一致
      mazu:       '認識媽祖｜媽祖是誰、媽祖生日與大媽二媽三媽｜和聖壇',
      islandTour: '承心環島 2027｜1/3–1/24 單車環島路線與每日行程｜和聖壇',
      cleanup:    '承心淨灘志工報名｜1/10 台南台江、1/23 基隆和平島｜和聖壇',
    };
    // 聖母經與志工報名各有網址但不是 PAGE_PATHS 的一員，要各自給標題——
    // 不給的話分享 /scripture 出去，分頁上顯示的會是法會報名的標題。
    document.title = showShowerCheckin
      ? '17 沐浴車打卡｜志工專用'
      : showShower
      ? '17 沐浴車｜媽祖進香免費沐浴服務位置查詢'
      : showScripture
      // 解說頁標題由廟方 2026-11-09 定為「全文、解說與故事」——我建議過把「全文」留給全文頁，
      // 免得兩頁搶同一個搜尋字，廟方選了這個說法。全文頁的標題「全文」在最前面，仍分得出主次。
      // （2026-11-09 廟方把「註解」全面改成「解說」，理由見 prerender.js 的 /scripture）
      // 與 scripts/prerender.js 的 ROUTES 一致
      ? (scriptureFull
        ? '天上聖母經全文（台北版）｜經文誦讀版・媽祖經｜和聖壇'
        : '天上聖母經（台北版）｜全文、解說與故事（媽祖經）｜和聖壇')
      : showVolunteer
      ? '志工報名｜和聖壇'
      : showFahui
      ? '和聖壇法會線上報名｜太上慈悲普渡禮懺法會'
      : titles[page];
  }, [showScripture, scriptureFull, showVolunteer, showFahui, showShower, showShowerCheckin, page]);

  // 沐浴車那兩頁換成沐浴車自己的網站圖示，其餘一律是和聖壇的（理由見 FAVICONS）
  useEffect(() => {
    applyFavicons(showShower || showShowerCheckin);
  }, [showShower, showShowerCheckin]);

  /**
   * 青花紙要蓋掉靜態外殼的兩個淺色設定。兩個都在 index.html 寫死，而那份外殼
   * 沐浴車與聖母經也在用，所以不能直接改那兩行，只能在這裡依頁面覆蓋：
   *   1. body 的 #F8F5F0——不換的話 iOS 橡皮筋回彈會從上下緣露出一條米色。
   *   2. theme-color 的 #7C5C1E（褐）——手機網址列接在靛藍紙上會是一條突兀的橫槓。
   * **不套青花紙的三頁要維持原樣**：沐浴車有自己的粉色品牌，聖母經廟方交代不要動。
   * 這個判斷跟 INK_PAPER_CSS 掛載的時機一致，**兩邊要一起改**。
   * 用 JS 不用 CSS `:has()`：舊 iOS 不支援時整條規則會被丟掉，而那正是
   * 最會看到橡皮筋回彈的機種。
   */
  useEffect(() => {
    // 真正是淺色的只有沐浴車那兩頁。聖母經本來就是靛藍紙（它自己在 effect 裡
    // 設 body，理由跟這裡一模一樣），所以**它算深色、但 body 不要跟它搶**——
    // 兩邊都寫會變成誰後掛載誰贏，那是會隨 lazy chunk 載入順序飄的 bug。
    const dark = INK_MODE && !(showShower || showShowerCheckin);
    if (!showScripture) document.body.style.backgroundColor = dark ? INK_PAPER_BG : '';
    const el = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    // 聖母經 2026-11-20 改成古代畫紙（淺色），網址列跟著紙色，不再是靛藍
    // 哀悼期間網址列也是灰的（開關在 index.html）
    const mourning = document.documentElement.classList.contains('mourning');
    if (el) el.setAttribute('content', mourning ? '#555555' : showScripture ? SCROLL.paper : dark ? INK_PAPER_BG : '#7C5C1E');
  }, [showShower, showShowerCheckin, showScripture]);
  /**
   * 開發模式的防呆：**Hero 收邊淡進的顏色必須等於它下一個區塊的底色**
   * （規則與理由見 `HERO_FADE_RGB`）。
   *
   * 這條規則本來只寫在註解裡，而它已經被漏掉兩次——一次是公佈欄改成白底，
   * 一次是 2026-10-24 把影片區插進 Hero 與公佈欄之間。兩次的症狀都一樣：
   * 交界多出一條色帶，程式不會報錯、型別也查不出來，只能靠人眼發現。
   * 所以改成會出聲的：**在開發時比對實際算出來的兩個顏色**，不一致就印一行。
   * 正式站不跑（`import.meta.env.DEV`），而且只讀樣式、不動畫面。
   */
  useEffect(() => {
    if (!import.meta.env.DEV || page !== 'home') return;
    const t = window.setTimeout(() => {
      const fade = document.querySelector('.hero-bottom-fade');
      const next = fade?.closest('section')?.nextElementSibling;
      if (!fade || !(next instanceof HTMLElement)) return;
      const got  = getComputedStyle(fade).getPropertyValue('--hero-fade-rgb').trim();
      const want = getComputedStyle(next).backgroundColor.match(/\d+/g)?.slice(0, 3).join(' ');
      // 下一區是透明（沒有自己的底色）時比不出東西來，不要亂報
      if (!want || want === got || getComputedStyle(next).backgroundColor === 'rgba(0, 0, 0, 0)') return;
      console.warn(
        `[hero] 收邊色「${got}」與下一區「${next.id || next.tagName}」的底色「${want}」不一致，`
        + '交界會出現一條色帶。請改 App.tsx 的 HERO_FADE_RGB。',
      );
    }, 400);   // 等版面穩定（字型、懶載入的圖都會改變底下那一區）
    return () => window.clearTimeout(t);
  }, [page]);

  const [volunteerPrefill, setVolunteerPrefill] = useState<{ name: string; phone: string; address: string; birthDate: string; zodiac: string; lineId: string } | undefined>(undefined);
  const [adminRole, setAdminRole] = useState<AdminRole>('admin');
  const [showLoginModal, setShowLoginModal] = useState(false);
  useEffect(() => {
    if (!adminEntry) return;
    let alive = true;
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          const { data: profile } = await supabase
            .from('admin_profiles').select('role').eq('user_id', session.user.id).maybeSingle();
          if (alive && profile && profile.role in ADMIN_ROLE_LABEL) {
            setAdminRole(profile.role as AdminRole);
            setShowAdmin(true);
            return;
          }
        }
        if (alive) setShowLoginModal(true);
      } catch {
        if (alive) setShowLoginModal(true);
      } finally {
        if (alive) setAdminBooting(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  // 網址跟著後台走：在後台＝有 ?admin=1（重新整理才回得來），離開後台就拿掉（否則按「回前台」再重新整理又被拉回後台）
  useEffect(() => {
    if (adminBooting) return;
    const u = new URL(window.location.href);
    const has = u.searchParams.has('admin');
    if (showAdmin && !has) u.searchParams.set('admin', '1');
    else if (!showAdmin && has && !showLoginModal) u.searchParams.delete('admin');
    else return;
    // hash 要原樣帶回去（LINE 登入的 token 在 hash 裡，見 CLAUDE.md）
    window.history.replaceState(window.history.state, '', u.pathname + u.search + u.hash);
  }, [showAdmin, showLoginModal, adminBooting]);

  const openVolunteer =(prefill?: { name: string; phone: string; address: string; birthDate: string; zodiac: string; lineId: string }) => {
    setVolunteerPrefill(prefill);
    setShowVolunteer(true);
    window.scrollTo({ top: 0 });
    if (!isVolunteerUrl()) window.history.pushState({ volunteer: true }, '', withKeptParams(VOLUNTEER_PATH));
  };

  const closeVolunteer = () => {
    setShowVolunteer(false);
    // 這裡要連 volunteer 一起拿掉：isVolunteerUrl() 認得 `?volunteer`，
    // 只換路徑而留著這個參數，等於根本沒關掉。
    if (isVolunteerUrl()) window.history.pushState({}, '', withKeptParams('/', ['volunteer']));
  };

  /**
   * 從法會報名表回到官網首頁。
   *
   * 報名表沒有自己的網址（`showFahui` 是 state 不是路由），所以除了關掉它，
   * 還要用 goToPage 把網址推回 `/`——否則在 `/blessing` 點橫幅進來的人按下返回後，
   * 網址還停在 `/blessing`，重新整理又會回到那一頁。
   *
   * 按瀏覽器上一頁會回到報名表（popstate 會重新跑 `shouldShowFahui()`），
   * 這是刻意的：上一頁本來就該回到剛才看的東西。
   */
  /**
   * 開啟聖母經，並把網址推成 /scripture。
   * 不推網址就沒得分享，而且重新整理會掉回首頁。
   */
  const openScripture = (full = false) => {
    const path = full ? SCRIPTURE_FULL_PATH : SCRIPTURE_PATH;
    if (typeof window !== 'undefined' && stripSlash(window.location.pathname) !== path) {
      window.history.pushState({}, '', withKeptParams(path));
    }
    setScriptureFull(full);
    setShowScripture(true);
    // 兩個版本之間互跳時，新的那一頁要從頭開始，不是停在上一頁捲到的位置
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  /** 從聖母經返回。與 closeFahui 同樣要把網址推回 `/`，否則重新整理又回到經文。 */
  const closeScripture = () => {
    setShowScripture(false);
    goToPage('home');
  };

  /**
   * 開啟報名表，並把網址推成 /fahui。
   * 不推網址的話報名表就沒有可分享的位置，重新整理也會掉回首頁。
   */
  const openFahui = () => {
    if (typeof window !== 'undefined' && stripSlash(window.location.pathname) !== FAHUI_PATH) {
      window.history.pushState({}, '', withKeptParams(FAHUI_PATH));
    }
    setShowFahui(true);
  };

  const closeFahui = () => {
    setShowFahui(false);
    goToPage('home');
  };

  useEffect(() => {
    const onPop = () => {
      const vol = isVolunteerUrl();
      setShowVolunteer(vol);
      setShowScripture(isScriptureUrl());
      setScriptureFull(isScriptureFullUrl());
      setShowShower(isShowerUrl());
      setShowShowerCheckin(isShowerCheckinUrl());
      setShowFahui(shouldShowFahui());
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [adminEntry]);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [bulletins, setBulletins] = useState<BulletinRecord[]>([]);
  const [bulletinFilter, setBulletinFilter] = useState<string>('all');
  const [expandedBulletin, setExpandedBulletin] = useState<string | null>(null);
  /**
   * 首頁最新活動點開海報後，把畫面捲到那則內文的開頭（廟方 2026-11-29：「說明文字並不會定位在
   * 文章最前面，跑掉了」）。內文接在四張海報下面，點開時標題常落在畫面下半，換一則時也停在原處。
   * 只在「點了海報」時捲，展開狀態因別的原因改變時不動。
   */
  const bulletinDetailRef = useRef<HTMLDivElement>(null);
  const [bulletinScrollTick, setBulletinScrollTick] = useState(0);
  useEffect(() => {
    if (!bulletinScrollTick) return;
    const el = bulletinDetailRef.current;
    if (!el) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(() => el.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' }));
  }, [bulletinScrollTick]);
  /**
   * 祈福活動卡片上，哪一筆的活動說明展開了（null＝都收著）。
   *
   * 廟方寫的說明是整篇 LINE 貼文（實測天赦日那筆 269 字、35 行刻意斷行），
   * 原本整篇直接印在卡片上，一張卡就佔掉一個半螢幕，活動列表變成一面字牆
   * （廟方 2026-10-01：「活動都是字，太多」）。
   * 收起來只留兩行當引子，要看的人再展開——內容一個字都沒少，只是不強迫每個人讀完。
   */
  const [expandedEvent, setExpandedEvent] = useState<string | null>(null);
  /** 祈福活動的分頁（2026-10-30 廟方：「如活動多時，要有分頁」）。0 起算 */
  const [blessingPage, setBlessingPage] = useState(0);
  /** 翻頁後把清單頂端捲回畫面上方，不然會落在上一頁的位置、看起來像沒反應 */
  const blessingListRef = useRef<HTMLDivElement>(null);
  const HERO_FALLBACK = 'https://images.unsplash.com/photo-1542045938-4e8c18731c39?q=80&w=2070&auto=format&fit=crop';
  const [heroSlides, setHeroSlides] = useState<HeroSlideRecord[]>([]);
  const [heroSlideIndex, setHeroSlideIndex] = useState(0);
  const heroIntervalRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
  /**
   * 「關於我們」照片。**初始值刻意留空**：填 '/picture/Introduction 1.jpg' 的話，
   * React 第一次就把它畫出來、瀏覽器立刻下載 419KB，接著資料庫的值回來又換掉 src——
   * 那張圖從來不會出現在畫面上，卻每次進首頁都下載一次（實測 2026-09-10）。
   * 空字串時改畫同尺寸的佔位塊，版面不會跳動。
   */
  const [aboutImageUrl, setAboutImageUrl] = useState('');
  // 首頁摘要取後台第一個顯示中的段落；還沒載入或沒資料時用下面寫死的保底文案
  const [aboutLead, setAboutLead] = useState<AboutSection | null>(null);
  // 首頁遷址募款區塊＝後台「遷址募款」第一個顯示中的段落
  const [relocationLead, setRelocationLead] = useState<AboutSection | null>(null);
  // 首頁摘要可在後台單獨寫；留空則退回 /relocation 的第一段
  const [relocationHome, setRelocationHome] = useState<RelocationHome>({ heading: '', body: '' });
  /**
   * 首頁那兩張數字卡。
   *
   * **初始值是 null，不是 DEFAULT_ABOUT_FACTS**（2026-10-13 廟方回報「80+ 閃一下又變成 10 萬」）：
   * 先畫保底值、資料庫回來再換掉，只要兩邊不一樣，信眾就會看到數字當著他的面跳一次。
   * 一個會自己改變的統計數字看起來像壞掉的，比晚半秒出現糟得多。
   * 保底值仍然有用——`getAboutFacts()` 讀失敗時會回傳它（Supabase 閒置暫停時首頁不開天窗），
   * 差別只在「失敗之後才用」而不是「先用再說」。
   */
  const [aboutFacts, setAboutFacts] = useState<AboutFacts | null>(null);
  /**
   * 首頁影片。初始值是 null 不是保底那一支，理由同 aboutFacts：先畫保底、資料庫回來再換，
   * 廟方換過影片的話信眾會看到封面當面跳成另一張。還沒回來時只畫一個同尺寸的空框，版面不會跳。
   */
  const [homeVideo, setHomeVideo] = useState<HomeVideo | null>(null);
  const [deities, setDeities] = useState<DeityRecord[]>([]);
  const [deityHalls, setDeityHalls] = useState<HallRecord[]>([]);
  const [selectedHall, setSelectedHall] = useState<string | null>(null);
  // 祀奉神尊：先顯示一批，按「更多」再展開一批
  const [deityShown, setDeityShown] = useState(DEITY_PAGE);
  const [lampConfigs, setLampConfigs] = useState<LampServiceConfig[]>([]);
  const [lampChoices, setLampChoices] = useState<LampChoices>({});
  /** 有名額的燈種：這一季每個選項已登記幾盞。燈種 id → 計數；null＝讀不到（不擋人） */
  const [lampChoiceCounts, setLampChoiceCounts] = useState<Record<string, Record<string, number> | null>>({});
  /** 把有設名額的燈種的計數重抓一次。開頁面抓一次、送出前再抓一次（中間可能有人先報走） */
  const refreshLampChoiceCounts = async (choices: LampChoices = lampChoices) => {
    const ids = Object.keys(choices).filter(id => choices[id].quotas && Object.keys(choices[id].quotas!).length);
    const since = lampSeasonStart();
    const pairs = await Promise.all(ids.map(async id => [id, await getLampChoiceCounts(id, since)] as const));
    const next = Object.fromEntries(pairs);
    setLampChoiceCounts(next);
    return next;
  };
  // ── 點燈多人 ──
  const [lampPersons, setLampPersons] = useState<LampPersonEntry[]>([{ id: newId(), serviceId: '', name: '', birthDate: '', zodiac: undefined, address: '', contactLabel: '本人' }]);
  /**
   * 燈種卡片的「選這盞燈登記」（LampCard）。把第一位**還沒選燈**的燈主預先選好；
   * 每一位都選過了就不動任何人的選擇（那是他自己挑的，蓋掉會變成選錯燈），只捲過去。
   * 捲動用 instant（減少動態效果的裝置上 smooth 會整個取消，見 CLAUDE.md）。
   */
  const pickLamp = (serviceId: string) => {
    setLampPersons(prev => {
      const i = prev.findIndex(p => !p.serviceId);
      return i < 0 ? prev : prev.map((p, k) => (k === i ? { ...p, serviceId } : p));
    });
    const el = document.getElementById('lamp-form');
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 96, behavior: 'instant' as ScrollBehavior });
  };
  const [lampNotes, setLampNotes] = useState('');
  const [lampStatus, setLampStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  /** 剛送出的那幾筆：完成頁拿它換 LINE 確認碼（components/LineLinkCard.tsx） */
  const [lineLink, setLineLink] = useState<{ table: LineLinkTable; ids: string[] } | null>(null);
  const [member, setMember] = useState<User | null>(null);
  const [memberProfile, setMemberProfile] = useState<ProfileData | null>(null);
  /** 常見問題。先用保底內容渲染，資料庫回來再換掉——避免首屏空一塊 */
  const [faqItems, setFaqItems] = useState<{ q: string; a: string }[]>(FAQ_FALLBACK);
  /** 首頁常見問題先列 FAQ_HOME_FIRST 題，其餘按鈕展開（2026-12-07 廟方：首頁過長） */
  const [faqAll, setFaqAll] = useState(false);
  /**
   * 捐款類別。後台可增刪改（donation_types），這裡先用 `DonationType` 列舉當保底，
   * 資料表沒建或讀取失敗時前台仍有選項可選，不會變成空的下拉。
   * **「神尊修復」與「遷址護持」永遠排除**：兩項都走自己的專頁、金額綁在那一頁的
   * 方案上，而且遷址收的是另一個銀行帳戶——出現在這個下拉就是讓人把遷址的錢
   * 匯進一般捐獻的帳戶（同 BankInfoBox 檔頭那條）。
   * **「護持遷址」是例外的入口**（2026-11-24）：會出現在下拉，但選了只導到 /relocation、不能在這裡送出
   * （`isRelocationType`）。資料庫的 donation_types 本來就沒有這兩筆，這裡擋的是「讀取失敗退回列舉」那一條路。
   */
  const EXCLUDED_TYPES: string[] = [DonationType.REPAIR, DonationType.RELOCATION];
  const [donationTypes, setDonationTypes] = useState<string[]>(
    Object.values(DonationType).filter(t => !EXCLUDED_TYPES.includes(t))
  );
  /** 新卡片的預設類別。**不可以落在遷址**（那一項不能在這一頁送出），「不指定」被隱藏或改名時退到第一個一般類別 */
  const defaultDonationType = (donationTypes.includes(DonationType.GENERAL)
    ? DonationType.GENERAL
    : donationTypes.find(t => !isRelocationType(t)) ?? donationTypes[0]) as DonationType;

  /**
   * 網站基本資料（地址／電話／開放時間）。後台「基本資料」分頁可改。
   * 先用保底值渲染，資料庫回來再換——首屏不會出現空白的地址與電話。
   */
  const [siteInfo, setSiteInfo] = useState<SiteInfo>(DEFAULT_SITE_INFO);
  /** 電話的 tel: 連結要純數字，顯示用的字串可能帶連字號 */
  const telHref = `tel:${siteInfo.phone.replace(/[^\d+]/g, '')}`;
  const [showMemberPortal, setShowMemberPortal] = useState(false);
  const [memberPortalPendingPhone, setMemberPortalPendingPhone] = useState('');
  const [memberContacts, setMemberContacts] = useState<MemberContact[]>([]);
  const [showContactPicker, setShowContactPicker] = useState<{ form: 'lamp' | 'booking' | 'donation' | 'blessing' | 'repair'; personId: string } | null>(null);
  // ── 祈福活動 ──
  const [blessingEvents, setBlessingEvents] = useState<BlessingEventRecord[]>([]);
  const [blessingModal, setBlessingModal] = useState<BlessingEventRecord | null>(null);
  /**
   * 正在看大圖的海報網址（null＝沒開）。
   *
   * 活動海報是直式、上面印著日期費用這些小字，縮圖一定讀不到，所以要能點開看原圖。
   * 燈箱**不把整張縮進一個螢幕**：那樣在手機上等於把海報縮得更小。改成滿版寬度、
   * 高度自然，超出的部分用捲的——讀海報本來就是由上往下讀。
   */
  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  /** 哀悼灰階期間放大圖要不要也灰：已截止的祈福活動海報維持灰色，點燈與報名中的活動保留原色 */
  const openPoster = (url: string) => { setPosterUrl(url); };

  // Esc 關掉海報大圖。只在開著時掛監聽，不要整頁常駐一個鍵盤監聽
  useEffect(() => {
    if (!posterUrl) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPosterUrl(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [posterUrl]);

  /**
   * LINE 登入繞一圈回來時帶著 `?member=1`（見 services/lineAuth.ts）。
   * 不自己把會員中心打開的話，信眾會覺得「按了登入卻什麼都沒發生」——
   * 他其實已經登入了，只是看不到。
   * **參數用完要從網址上拿掉**：留著的話重新整理又會彈一次，而且會被連同網址分享出去。
   * 其餘 query 保留（`?share=` 這類功能性參數掉了，繞一趟登入回來那張揪團表就不見了）。
   *
   * **`window.location.hash` 一定要原樣帶回去**（2026-10-13 踩過，而且症狀很難查）：
   * supabase-js 預設是 implicit flow，登入成功的 token 是放在 `#access_token=…` 裡的，
   * 而這支 effect 跟 supabase-js 讀網址是在賽跑。第一版重組網址時只接了 pathname 與 query，
   * **等於在 supabase-js 讀到之前就把整個 hash 砍掉**——結果是：沒有 session、
   * 沒有任何錯誤訊息、網址乾乾淨淨停在首頁，看起來就像「按了 LINE 登入繞一圈回來什麼都沒發生」。
   */
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (!params.has('member')) return;
    setShowMemberPortal(true);
    params.delete('member');
    const q = params.toString();
    window.history.replaceState({}, '', window.location.pathname + (q ? `?${q}` : '') + window.location.hash);
  }, []);
  const [blessingPersons, setBlessingPersons] = useState<BlessingPersonEntry[]>([{ id: newId(), name: '', birthDate: '', zodiac: undefined, gender: '', address: '', contactLabel: '本人' }]);
  const [blessingNotes, setBlessingNotes] = useState('');
  const [blessingStatus, setBlessingStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

  // ── 共享報名表 ──
  const [sharedSession,      setSharedSession]      = useState<SharedSessionRecord | null>(null);
  /** 網址帶 ?share= 但那張表已不存在（主揪刪了或已到期），要提示親友而不是靜靜顯示一般頁面 */
  const [sharedMissing,      setSharedMissing]      = useState(false);
  const [isCreator,          setIsCreator]           = useState(false);
  /**
   * 這台瀏覽器開過、但**還沒送出**的共享報名表。
   * 主揪關掉分頁就找不回來是廟方回報的問題，所以進站時主動撈出來提醒。
   * 只留 status === 'open' 且未過期的；讀不到（被刪掉、過期）就從清單移除。
   */
  const [myPending, setMyPending] = useState<{ meta: MySharedSession; session: SharedSessionRecord }[]>([]);
  const [showShareModal,     setShowShareModal]      = useState(false);
  const [creatingShare,      setCreatingShare]       = useState(false);
  const [sharedSubmitStatus, setSharedSubmitStatus]  = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [urlCopied,          setUrlCopied]           = useState(false);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError('');
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password: loginPassword,
      });
      if (error) {
        setLoginError('帳號或密碼錯誤，請再試一次。');
      } else {
        // 僅 admin_profiles 內有設定的帳號才能進後台；查無權限即登出拒絕
        const { data: { user } } = await supabase.auth.getUser();
        const { data: profile } = await supabase
          .from('admin_profiles')
          .select('role')
          .eq('user_id', user?.id)
          .maybeSingle();
        if (!profile || !(profile.role in ADMIN_ROLE_LABEL)) {
          await supabase.auth.signOut();
          setLoginError('此帳號無後台管理權限。');
        } else {
          setAdminRole(profile.role as AdminRole);
          setShowAdmin(true);
          setShowLoginModal(false);
          setLoginEmail('');
          setLoginPassword('');
        }
      }
    } catch {
      setLoginError('登入失敗，請稍後再試。');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleCloseLoginModal = () => {
    setShowLoginModal(false);
    setLoginEmail('');
    setLoginPassword('');
    setLoginError('');
    setShowPassword(false);
  };

  // ── 問事多人 ──
  const [bookingPersons, setBookingPersons] = useState<BookingPersonEntry[]>([{ id: newId(), name: '', birthDate: '', zodiac: undefined, address: '', type: ConsultationType.CAREER, contactLabel: '本人' }]);
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [bookingSessions, setBookingSessions] = useState<BookingSessionRecord[]>([]);
  /** 誦經祈福場次。只用來衍生公佈欄那則（歲時節慶自己會再抓一次） */
  const [regularSessions, setRegularSessions] = useState<RegularSession[]>([]);
  const [sessionCounts, setSessionCounts] = useState<Record<string, number>>({});

  // ── 捐獻多人 ──
  const [donationPersons, setDonationPersons] = useState<DonationPersonEntry[]>([{ id: newId(), name: '', gender: '', address: '', amount: 0, type: DonationType.GENERAL, contactLabel: '本人' }]);
  const [donationNotes, setDonationNotes] = useState('');
  const [repairProjects, setRepairProjects] = useState<RepairProject[]>([]);
  const [social, setSocial] = useState<SocialSettings>(DEFAULT_SOCIAL);
  const [repairProjectTotals, setRepairProjectTotals] = useState<Record<string, number>>({});
  // 神尊超過十尊：改為「先顯示一批＋顯示更多」，不用數字分頁。
  // 數字分頁在募款情境是負面的——第二頁以後的神尊幾乎不會被看到。
  const [repairShown, setRepairShown] = useState(6);
  const REPAIR_PAGE_SIZE = 6;
  const [repairSelectedProj, setRepairSelectedProj] = useState<RepairProject | null>(null);
  const [repairName, setRepairName] = useState('');
  const [repairAmount, setRepairAmount] = useState(0);
  const [repairNotes, setRepairNotes] = useState('');
  const [repairFormStatus, setRepairFormStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  /** 剛送出的修復護持那一筆：完成頁拿它換 LINE 確認碼（2026-12-12 補） */
  const [repairDoneId, setRepairDoneId] = useState('');
  // ── 訪客（未登入）電話 ──
  const [guestPhone, setGuestPhone] = useState('');
  /**
   * 報名用的電子信箱（選填）。四個表單共用一個，填過一次之後換個服務再報名不必重打。
   *
   * **對所有人顯示，不是只給訪客**（電話那一欄是未登入才顯示的，因為會員的電話
   * 來自個人資料）：`member_profiles` 根本沒有信箱欄位，而 LINE 登入的會員連帳號
   * 都沒有信箱——只給訪客看的話，最可能需要通知的那群人反而填不到。
   *
   * 用途：廟方在後台把報名改成「已確認」時，寄一封確認信給信眾（廟方 2026-10-13）。
   * 沒填也沒關係，寄信時會拿電話回頭對會員帳號（見 api/notify-confirm.ts）。
   */
  const [contactEmail, setContactEmail] = useState('');

  /**
   * 首頁輪播的自動換頁計時器。
   * 輪播照片已從 Hero 撤下（空間留給特效），所以這裡直接不啟動——
   * 否則會每 5 秒觸發一次沒有人看的 state 更新，白白重繪整個首頁。
   * 資料與後台多媒體管理都保留，要恢復輪播時把 return 拿掉即可。
   */
  const startHeroInterval = (totalSlides: number) => {
    if (heroIntervalRef.current) clearInterval(heroIntervalRef.current);
    if (!HERO_SLIDESHOW) return;
    if (totalSlides <= 1) return;
    heroIntervalRef.current = setInterval(() => {
      setHeroSlideIndex(prev => (prev + 1) % totalSlides);
    }, 5000);
  };

  /** 回傳是否成功，讓 loadMemberDataOnce 判斷這次去重要不要保留 */
  const loadMemberContacts = async (): Promise<boolean> => {
    try {
      const contacts = await getMemberContacts();
      setMemberContacts(contacts);
      return true;
    } catch {
      setMemberContacts([]);
      return false;
    }
  };

  const loadMemberProfile = async (): Promise<boolean> => {
    try {
      const p = await getProfile();
      setMemberProfile(p);
      return true;
    } catch {
      setMemberProfile(null);
      return false;
    }
  };

  /**
   * 已經替哪一位會員載過通訊錄與個人資料。
   *
   * 登入狀態下開首頁會重複抓三次（實測 2026-09-10：member_contacts ×3、
   * member_profiles ×3）——getSession() 抓一次，onAuthStateChange 訂閱時
   * 立刻送出的 INITIAL_SESSION 再抓一次，之後的事件又一次。三個各自進行的
   * 請求除了浪費，回應順序不保證，後到的舊資料會蓋掉新的。
   * 兩個入口都保留（拿掉任一個都會在某些時序下漏載），改成用這個 ref 去重。
   * 送出報名後那幾處是刻意要重抓的，直接呼叫 loadMemberContacts()，不走這裡。
   */
  const memberDataLoadedFor = React.useRef<string | null>(null);
  const loadMemberDataOnce = async (userId: string | undefined): Promise<void> => {
    if (!userId || memberDataLoadedFor.current === userId) return;
    memberDataLoadedFor.current = userId;
    touchMemberLastSeen(userId);   // 後台「一個月沒來官網」的提示（member_last_seen.sql）
    const ok = await Promise.all([loadMemberContacts(), loadMemberProfile()]);
    // 失敗就把記號清掉：去重之後只會嘗試一次，網路瞬斷若不放行，
    // 會員的通訊錄會一直是空的直到重新登入。另一個入口稍後還會再試一次。
    if (!ok.every(Boolean) && memberDataLoadedFor.current === userId) {
      memberDataLoadedFor.current = null;
    }
  };

  const handleOpenContactPicker = (form: 'lamp' | 'booking' | 'donation' | 'blessing' | 'repair', personId: string) => {
    if (!member) { setShowMemberPortal(true); return; }
    const hasProfile = !!(memberProfile && memberProfile.name);
    if (!hasProfile && memberContacts.length === 0) { alert('請先至會員中心填寫個人資料或新增聯絡人'); return; }
    setShowContactPicker({ form, personId });
  };

  useEffect(() => {
    // 常見問題：讀不到就沿用保底內容，不寫 console.error（表還沒建對訪客不是錯誤）
    getFaqItems()
      .then(rows => { if (rows.length) setFaqItems(rows.map(r => ({ q: r.question, a: r.answer }))); })
      .catch(() => {});
    getDonationTypes()
      // 資料庫那邊也濾一次：廟方哪天在後台把「遷址護持」建成一個類別，
      // 它就會出現在一般捐獻的下拉上，而那一項收的是另一個銀行帳戶（見 EXCLUDED_TYPES）
      .then(rows => {
        const names = rows.map(r => r.name).filter(n => !EXCLUDED_TYPES.includes(n));
        if (names.length) setDonationTypes(names);
      })
      .catch(() => {});
    getSiteInfo().then(setSiteInfo).catch(() => {});
    getBulletins().then(setBulletins).catch(console.error);
    getDeities().then(all => setDeities(all.filter(d => d.isVisible !== false))).catch(console.error);
    getDeityHalls().then(setDeityHalls).catch(console.error);
    getLampServiceConfigs(true).then(setLampConfigs).catch(console.error);
    getLampChoices().then(c => { setLampChoices(c); refreshLampChoiceCounts(c); });
    getBlessingEvents(true).then(setBlessingEvents).catch(console.error);
    // 社群帳號：後台可改，留空的平台前台不顯示
    getSocialSettings().then(s => { setSocial(s); setLineUrl(s.lineUrl); }).catch(console.error);
    Promise.all([getRepairProjects(), getRepairProjectTotals()])
      .then(([projects, totals]) => {
        setRepairProjects(projects.filter(p => p.isActive));
        setRepairProjectTotals(totals);
      }).catch(console.error);
    getSiteImages().then(images => {
      const about = images.find(img => img.sectionKey === 'about');
      // 後台沒設定或讀取失敗才退回本地保底圖，不要一開始就先載一張準備被換掉的
      setAboutImageUrl(about ? getSiteImagePublicUrl(about.storagePath) : ABOUT_IMAGE_FALLBACK);
    }).catch(e => { console.error(e); setAboutImageUrl(ABOUT_IMAGE_FALLBACK); });
    // 首頁「關於我們」摘要＝後台第一個顯示中的段落，與 /about 同一份資料，改一次兩邊同步
    getAboutSections().then(rows => setAboutLead(rows[0] ?? null))
      .catch(e => console.warn('讀取關於我們段落失敗，首頁改用保底文案:', e));
    getAboutFacts().then(setAboutFacts).catch(() => {});
    getHomeVideo().then(setHomeVideo).catch(() => setHomeVideo(DEFAULT_HOME_VIDEO));
    getAboutSections(false, 'relocation').then(rows => setRelocationLead(rows[0] ?? null))
      .catch(e => console.warn('讀取遷址段落失敗:', e));
    getRelocationHome().then(setRelocationHome).catch(() => {});
    getHeroSlides().then(slides => {
      setHeroSlides(slides);
      startHeroInterval(slides.length);
    }).catch(console.error);

    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user ?? null;
      setMember(u);
      loadMemberDataOnce(u?.id);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      setMember(session?.user ?? null);
      // setTimeout 脫離 onAuthStateChange callback：內部會再呼叫 auth.getUser()，
      // 在 callback 內同步呼叫有 supabase-js 已知的 auth lock 死鎖風險
      if (session?.user) { setTimeout(() => loadMemberDataOnce(session.user.id), 0); }
      else { memberDataLoadedFor.current = null; setMemberContacts([]); setMemberProfile(null); }
    });

    // ── 我開的、還沒送出的共享報名表 ──
    // 主要來源是帳號（get_my_shared_sessions）——這正是主揪要登入的理由，
    // 換一台裝置也查得回來。localStorage 只是補漏：2026-09-10 改為必須登入
    // 之前開的場次沒有 created_by，只能靠瀏覽器記號找回，否則會變成孤兒。
    if (ENABLE_GROUP_BOOKING) {
      (async () => {
        const byAccount = await getMySharedSessions().catch(() => []);
        const seen = new Set(byAccount.map(x => x.id));
        const legacy = await Promise.all(
          listMyShared().filter(m => !seen.has(m.id)).map(async meta => {
            const session = await getSharedSession(meta.id).catch(() => null);
            // 讀不到（被刪）、已送出、或已過期，就從清單清掉不再提醒
            if (!session || session.status !== 'open') { forgetMyShared(meta.id); return null; }
            return { meta, session };
          })
        );
        const fromAccount = byAccount.map(session => ({
          meta: { id: session.id, serviceType: session.serviceType, path: SERVICE_PATH[session.serviceType], createdAt: session.createdAt },
          session,
        }));
        setMyPending([...fromAccount, ...legacy.filter((r): r is { meta: MySharedSession; session: SharedSessionRecord } => r !== null)]);
      })();
    }

    // ── 共享報名表 URL 偵測 ──
    const shareId = new URLSearchParams(window.location.search).get('share');
    if (shareId) {
      getSharedSession(shareId).then(async session => {
        if (!session) {
          // 連結指到的表已不存在（主揪刪了、或 7 天到期被清）。原本這裡靜靜 return，
          // 親友點連結看到的是一般頁面，會以為網站壞了或自己按錯。要講清楚。
          setSharedMissing(true);
          return;
        }
        setSharedSession(session);
        // 主揪身分優先看帳號。這裡直接問 auth 而不是讀 member 狀態：
        // 這支 effect 與 getSession() 是兩個各自進行的非同步流程，
        // 讀 member 會賽跑——主揪自己開連結時常常還是 null，就被當成被揪的人。
        const { data: { user } } = await supabase.auth.getUser();
        // createdBy 為 null 的是這次改動之前的舊場次，那時只有瀏覽器記號可查，
        // 退回去用它，否則舊表會變成誰都不是主揪、永遠送不出去。
        setIsCreator(
          session.createdBy ? session.createdBy === user?.id : isMyShared(shareId)
        );
        // 共享報名連結：三種服務都已獨立成頁，直接切過去（不再用捲動）
        const target: SitePage =
          session.serviceType === 'lamp' ? 'lamps' :
          session.serviceType === 'blessing' ? 'blessing' : 'booking';
        setPage(target);
        setActiveSection(target);
      });
    }

    const handleScroll = () => {
      setIsScrolled(window.scrollY > 30);
      // Hero 是滿版高度，捲過七成就算離開了——等捲滿一整屏才顯示會慢半拍。
      setPastHero(window.scrollY > window.innerHeight * 0.7);
      // 捲滿一屏才給「回到頁首」：頁首還在視線內時這顆鈕是多餘的。
      // 這行要在下面那個「只有首頁」的 early return 之前——每一頁都要有這顆鈕。
      setShowToTop(window.scrollY > window.innerHeight);
      // 只有首頁需要捲動高亮；在獨立分頁時導覽亮的是該分頁本身，不該被捲動改掉
      if (pageFromPath() !== 'home') return;
      // 使用者剛點了導覽：平滑捲動還在飛，先不要讓捲動高亮插手（見 navLockRef）
      if (performance.now() < navLockRef.current) return;
      // 由下往上找第一個「已經捲進來」的區塊。四項服務已移出首頁，這裡只剩首頁上的區塊。
      // 判定線用視窗高度的比例而不是固定 120px：section 的 scroll-margin-top 是 80px，
      // 捲到定位時區塊頂端就落在 80，跟 120 只差 40——平滑捲動少捲 41px（觸控板碰一下、
      // 或圖片載入把版面往下推）高亮就會退回上一個區塊。這正是「點祀奉神尊卻亮關於我們」的成因。
      const line = Math.max(120, Math.min(window.innerHeight * 0.35, 300));
      // relocation-intro／services 是首頁區塊：前者對應導覽的「遷址募款」，
      // 後者沒有對應項目，就讓高亮停在「遷址募款」直到捲進常見問題。
      // 由下往上排，取第一個已捲過判定線的區塊，所以順序必須與頁面由下而上一致。
      // bulletin 夾在 about 與 home 之間（頁面上它在 hero 之下、關於我們之上）。
      // **沒有 donation**：2026-10-23 廟方要求那一區整個從首頁移除，現在只剩分頁 /donation，
      // 而分頁的高亮是 goToPage 直接設 activeSection，不走這張表。
      const pairs: [string, string][] = [
        ['faq', 'faq'], ['relocation-intro', 'relocation'], ['deities', 'deities'],
        ['about', 'about'],
        ...(ENABLE_BULLETIN ? [['bulletin', 'bulletin'] as [string, string]] : []),
        ['home', 'home'],
      ];
      for (const [id, navId] of pairs) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) {
          setActiveSection(navId);
          return;
        }
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    // 先跑一次：重新整理時瀏覽器會還原捲動位置，只掛監聽的話要等使用者再捲一下，
    // 導覽列與 LINE 浮動鈕會停在「還在最頂端」的狀態。
    handleScroll();
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (heroIntervalRef.current) clearInterval(heroIntervalRef.current);
      subscription.unsubscribe();
    };
  }, []);

  /**
   * 會員本人的預填值。四個表單共用，各自取自己有的欄位
   * （捐獻沒有生日／生肖，所以不能一律整包塞，會混進表單型別沒有的欄位）。
   */
  const selfDefaults = {
    name:      memberProfile?.name ?? '',
    gender:    memberProfile?.gender ?? '',
    address:   memberProfile?.address ?? '',
  };
  const selfWithBirth = {
    ...selfDefaults,
    birthDate: memberProfile?.birthDate ?? '',
    zodiac:    memberProfile?.zodiac,
  };

  /**
   * 會員資料載入後自動帶入，讓已登入的人不必每次重打自己的姓名生日地址。
   *
   * 兩層規則：
   *   1. 標記為「本人」的那張卡片 → 姓名、生日、生肖、性別、地址全部帶入；
   *   2. 其他人的卡片（父母親、兒女…）→ 只帶地址。姓名生日當然是別人的，不能亂填，
   *      但地址多半同戶，帶入省事；這是原本就有的行為，保留。
   * 兩層都只補「還沒填的欄位」，使用者改過的一律不動。
   *
   * 依賴整個 memberProfile 而不是單一欄位：會員在會員中心補填資料後要能立刻反映。
   */
  useEffect(() => {
    const prof = memberProfile;
    if (!prof) return;
    const addr = prof.address;
    const fillOthers = <T extends { address: string }>(e: T): T => (addr && !e.address ? { ...e, address: addr } : e);
    const isSelf = (label?: string): boolean => label === '本人';

    /**
     * 有生日欄位的卡片：帶入之後要遞增 `_bKey`。
     * BirthDatePicker 的年／月／日是自己的內部狀態，只在掛載時從 value 初始化一次；
     * 光改 birthDate 字串它不會跟著動，畫面上三個下拉會停在空值（實測過）。
     * key 帶著 `_bKey` 所以遞增等於強制重新掛載——通訊錄選取走的也是這條路。
     */
    const fillSelfCard = <T extends { birthDate: string; _bKey?: number }>(e: T): T => {
      const next = fillEmptyFields(e, selfWithBirth);
      if (next === e) return e;
      return next.birthDate !== e.birthDate ? { ...next, _bKey: (e._bKey ?? 0) + 1 } : next;
    };

    setLampPersons(prev => prev.map(e => isSelf(e.contactLabel) ? fillSelfCard(e) : fillOthers(e)));
    setBookingPersons(prev => prev.map(e => isSelf(e.contactLabel) ? fillSelfCard(e) : fillOthers(e)));
    setBlessingPersons(prev => prev.map(e => isSelf(e.contactLabel) ? fillSelfCard(e) : fillOthers(e)));
    setDonationPersons(prev => prev.map(e => isSelf(e.contactLabel) ? fillEmptyFields(e, selfDefaults) : fillOthers(e)));
    // 神尊修復只有一個姓名欄位，沒有卡片結構
    setRepairName(prev => prev || (prof.name ?? ''));
  }, [memberProfile]);

  /**
   * 用信箱註冊的會員，把帳號那個信箱帶進「電子信箱」欄。
   *
   * **信箱不在 memberProfile 裡**（`member_profiles` 沒有這一欄），所以不能併進
   * 上面那支 effect，要看 `member`（Supabase 的 User）。LINE 登入的帳號沒有信箱
   * ——那是正常的，LINE 不給——所以這裡常常什麼都不做。
   *
   * 為什麼要帶入而不是全靠後端那條備援（拿電話對會員帳號）：
   * **帶進來信眾才看得見、才改得掉。** 確認信要寄到哪裡是他的事，
   * 悄悄寄到他兩年前註冊用的信箱、而畫面上一片空白，是在替他決定。
   *
   * 只補空值（同 fillEmptyFields 的原則）：使用者自己打過的一律不動。
   */
  useEffect(() => {
    const e = member?.email;
    if (e) setContactEmail(prev => prev || e);
  }, [member]);

  /**
   * 捐款類別載入後，把卡片上「已經不存在的類別」校正成第一項。
   * 會發生的情境：預設值來自 `DonationType` 列舉，而廟方在後台把那個類別改名了——
   * 不校正的話送出的會是一個下拉裡根本沒有的字串。
   */
  useEffect(() => {
    if (donationTypes.length === 0) return;
    setDonationPersons(prev => {
      let changed = false;
      const next = prev.map(p => {
        if (donationTypes.includes(p.type)) return p;
        changed = true;
        return { ...p, type: defaultDonationType };
      });
      return changed ? next : prev;
    });
    // 也看 donationPersons：之後才新增／重置的卡片同樣要校正，否則 select 會顯示第一個選項、
    // state 卻是別的值（畫面寫「護持遷址」但沒被擋下來）
  }, [donationTypes, donationPersons]);

  /**
   * 常見問題的 FAQPage 結構化資料，在**執行期**依當下的內容重新產生。
   *
   * 為什麼不留給預渲染就好：FAQ 改成後台可編輯之後，`scripts/prerender.js` 產出的那份
   * 是建置當下的快照，廟方一改就過期。Google 會執行 JavaScript，所以由這裡覆蓋之後
   * **它看到的標記與畫面上的問答永遠一致**——標記與內容對不上正是 FAQPage 最容易踩的雷。
   *
   * 兩個必須遵守的細節：
   *  (1) 先移除預渲染留下的那份，否則同一頁會有兩個 FAQPage 節點；
   *  (2) **只有首頁才掛**。分頁上看不到問答區塊，掛了就是「標記的內容使用者看不到」。
   *      換頁時要主動清掉，SPA 不會自己重載 <head>。
   */
  useEffect(() => {
    const ID = 'faq-jsonld';
    const onHome = page === 'home' && !showFahui;

    // 預渲染注入的那份沒有 id，用內容認出來
    document.querySelectorAll('script[type="application/ld+json"]').forEach(el => {
      if (el.id !== ID && /"FAQPage"/.test(el.textContent ?? '')) el.remove();
    });

    const existing = document.getElementById(ID);
    if (!onHome || faqItems.length === 0) { existing?.remove(); return; }

    const el = (existing as HTMLScriptElement | null) ?? (() => {
      const node = document.createElement('script');
      node.type = 'application/ld+json';
      node.id = ID;
      document.head.appendChild(node);
      return node;
    })();
    el.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      '@id': 'https://heshengtan.tw/#faq',
      inLanguage: 'zh-TW',
      mainEntity: faqItems.map(item => ({
        '@type': 'Question',
        name: item.q,
        // **結構化資料要純文字**：答案裡可能有 `[文字](網址)`（例如第一題的
        // Google 地圖連結），原樣塞進 JSON-LD 等於把 markdown 符號餵給 Google
        acceptedAnswer: { '@type': 'Answer', text: plainInline(item.a) },
      })),
    }, null, 2);
  }, [faqItems, page, showFahui]);

  /**
   * 用後台的基本資料覆寫 index.html 裡那個 PlaceOfWorship 節點的
   * 電話、地址與開放時間。
   *
   * 為什麼要在執行期做：那段 JSON-LD 是靜態寫在 HTML 裡的，廟方在後台改了時間，
   * 它不會跟著變——Google 拿到的就會是舊資料，而且畫面上寫著新時間，兩邊打架。
   * Google 會執行 JavaScript，所以覆寫之後它讀到的一定是最新的。
   *
   * 只改這三個欄位、不整包換掉：那個節點還有 hasOfferCatalog、sameAs、
   * foundingDate 等等，整包重寫等於要在這裡維護第二份完整定義。
   */
  useEffect(() => {
    const node = [...document.querySelectorAll('script[type="application/ld+json"]')]
      .find(el => /"PlaceOfWorship"/.test(el.textContent ?? ''));
    if (!node) return;
    try {
      const data = JSON.parse(node.textContent ?? '{}');
      const graph = Array.isArray(data['@graph']) ? data['@graph'] : [data];
      const temple = graph.find((n: Record<string, unknown>) => {
        const t = n['@type'];
        return Array.isArray(t) ? t.includes('PlaceOfWorship') : t === 'PlaceOfWorship';
      });
      if (!temple) return;
      // 電話轉國際格式：只把開頭的 0 換成 +886-，保留原本的連字號分組。
      // 全部去掉會變成 +886-953945349 這種不上不下的格式，人和機器都不好讀。
      temple.telephone = siteInfo.phone.replace(/^0/, '+886-');
      temple.address = {
        '@type': 'PostalAddress',
        streetAddress: siteInfo.street,
        addressLocality: siteInfo.locality,
        addressRegion: siteInfo.region,
        postalCode: siteInfo.postalCode,
        addressCountry: 'TW',
      };
      temple.openingHoursSpecification = {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        opens: siteInfo.hoursOpen,
        closes: siteInfo.hoursClose,
      };
      node.textContent = JSON.stringify(data, null, 2);
    } catch { /* 靜態那份壞掉的話就別再動它，至少保留原內容 */ }
  }, [siteInfo]);

  // ── 問事場次 ──
  useEffect(() => {
    getBookingSessions(true).then(setBookingSessions).catch(() => {});
    getBookingCountsBySession().then(setSessionCounts).catch(() => {});
    getRegularSessions().then(setRegularSessions).catch(() => {});
  }, []);

  /**
   * 公佈欄＝廟方手寫的公告 ＋ 由服務資料衍生的卡（見 services/derivedBulletins.ts）。
   * 廟方 2026-10-01：「要在祈福管理上架一次，又要在公佈欄上架一次」——衍生的卡
   * 不寫進資料庫，服務那邊一改這裡立刻跟著變，不會有兩份資料對不起來。
   *
   * 排序與後端一致：置頂的在前，其餘依時間新到舊。衍生的卡一律不置頂，
   * 不然會把廟方特意置頂的那則擠掉。
   */
  const feedBulletins = useMemo(() => {
    const derived = deriveBulletins({
      blessingEvents, bookingSessions, regularSessions, lampConfigs, bulletins,
    });
    return [...bulletins, ...derived].sort((a, b) =>
      Number(b.isPinned) - Number(a.isPinned) || b.createdAt.localeCompare(a.createdAt));
  }, [bulletins, blessingEvents, bookingSessions, regularSessions, lampConfigs]);

  /**
   * 首頁要顯示的那幾則：置頂的全部列出（通常 0–1 則），其餘取最新 5 則。
   * 置頂不佔名額——廟方把一則置頂就是要它一直在最上面，被「最新 5 則」擠掉
   * 等於那個功能失效。
   */
  const homeBulletins = useMemo(() => {
    // 置頂的排前面，然後整串砍到總數上限——置頂也算在內（見 HOME_BULLETIN_TOTAL）
    const pinned = feedBulletins.filter(b => b.isPinned);
    const rest = feedBulletins.filter(b => !b.isPinned);
    return [...pinned, ...rest].slice(0, HOME_BULLETIN_TOTAL);
  }, [feedBulletins]);

  const toggleMenu = () => setIsMenuOpen(!isMenuOpen);

  /** 會員已登入但尚未填聯絡電話時，擋下送出並導引補填（避免電話存成空字串、廟方無法聯絡） */
  /**
   * 「本人」只能是填表的那個人（2026-11-27 廟方：會員鍾介凡幫鍾木森點燈，名單上卻寫「鍾木森 #本人」）。
   * 第一張卡預設是本人、帶入會員自己的資料；會員直接把姓名改成家人的，稱謂就一直停在「本人」。
   * 這會讓感謝狀的抬頭、親友合併、名冊的關係全部判斷錯，所以送出前擋兩件事：
   * - 不只一位「本人」：一定錯，擋下來。
   * - 「本人」那張的姓名跟會員姓名不同：多半是改了名字忘了改稱謂，問一次（不直接擋：
   *   會員資料可能寫的是舊名或少一個字）。訪客沒有會員姓名可以比，只檢查第一條。
   */
  const confirmSelfLabels = (persons: { name: string; contactLabel?: string }[]): boolean => {
    const selfs = persons.map((p, i) => ({ name: p.name.trim(), i })).filter((_, i) => persons[i].contactLabel === '本人');
    if (selfs.length > 1) {
      alert(`稱謂「本人」只能有一位（目前第 ${selfs.map(x => x.i + 1).join('、')} 位都是本人）。\n請把家人的稱謂改成他和您的關係，例如父母親、兒女。`);
      return false;
    }
    const me = member ? (memberProfile?.name ?? '').replace(/\s/g, '') : '';
    const s = selfs[0];
    if (me && s && s.name && s.name.replace(/\s/g, '') !== me) {
      return confirm(`第 ${s.i + 1} 位「${s.name}」的稱謂是「本人」，但您的會員姓名是「${memberProfile?.name}」。\n\n`
        + '如果是幫家人報名，請按「取消」，把稱謂改成他和您的關係（例如父母親、兒女）。\n確定就是您本人，請按「確定」送出。');
    }
    return true;
  };

  /**
   * 填寫當下的防呆（2026-11-27 廟方：「有辦法預防嗎？防呆」），送出前的 confirmSelfLabels 是最後一道：
   * 1. 「本人」那張的姓名改成別人，**離開姓名欄就把稱謂清空**，選單變紅要他重選——
   *    第一張卡預設本人並帶入會員資料，改姓名卻沒改稱謂就是這樣來的。
   * 2. 「本人」只能一位：別張已經選了，這張的「本人」變灰不能選。
   * 3. 稱謂必填（required），沒選送不出去。
   * 會員才比得了姓名；訪客沒有會員姓名，只有 2、3 兩條。
   */
  const myName = (): string => (member ? (memberProfile?.name ?? '').replace(/\s/g, '') : '');
  const releaseSelfLabel = <T extends { id: string; name: string; contactLabel?: string }>(
    set: React.Dispatch<React.SetStateAction<T[]>>, id: string,
  ) => set(prev => prev.map(x => {
    const me = myName();
    const nm = x.name.replace(/\s/g, '');
    return x.id === id && x.contactLabel === '本人' && me && nm && nm !== me ? { ...x, contactLabel: '' } : x;
  }));
  const relationOptions = (persons: { id: string; contactLabel?: string }[], id: string) =>
    RELATION_OPTIONS.map(r => {
      const taken = r === '本人' && persons.some(x => x.id !== id && x.contactLabel === '本人');
      return <option key={r} value={r} disabled={taken}>{taken ? '本人（已有一位）' : r}</option>;
    });
  /** 稱謂沒選時選單變紅，提醒「這位是您的誰」 */
  const relationCls = (label?: string) => label ? 'border-gray-300' : 'border-temple-red ring-1 ring-temple-red/30';

  const requireMemberPhone = (): boolean => {
    if (member && !isValidPhone(memberProfile?.phone)) {
      // 2026-12-09 起也看格式：會員資料裡打「1」「無」的，一樣聯絡不到人
      alert(memberProfile?.phone
        ? `會員資料的聯絡電話「${memberProfile.phone}」格式不正確，請至會員中心修正，以便廟方與您聯繫。`
        : '請先至會員中心填寫聯絡電話，以便廟方與您聯繫。');
      setShowMemberPortal(true);
      return false;
    }
    return true;
  };
  /** 送出前的電話檢查：會員看會員資料、訪客看表單上的電話欄（services/phone.ts） */
  const requirePhone = (): boolean => {
    if (member) return requireMemberPhone();
    if (!isValidPhone(guestPhone)) { alert(PHONE_FORMAT_HINT); return false; }
    return true;
  };

  /** 部分成功時：保留未成功名單、提示使用者勿重複填寫已成功者 */
  const alertPartialFailure = (ok: number) => {
    alert(`前 ${ok} 位已成功送出，其後的資料送出失敗。已為您保留尚未成功的名單，請確認網路後再按一次送出（已成功者請勿重複填寫）。`);
  };

  // ── 點燈送出（批次） ──
  const handleLampSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const invalid = lampPersons.find(p => !p.serviceId || !p.name.trim());
    if (invalid) { alert('請填寫所有人員的服務項目與姓名。'); return; }
    if (!requirePhone()) return;
    if (!confirmSelfLabels(lampPersons)) return;
    // 名額：送出前重抓一次計數再比——頁面開著的這段時間可能已經有人把最後幾盞報走
    if (lampPersons.some(p => p.choice && lampChoices[p.serviceId]?.quotas)) {
      const fresh = await refreshLampChoiceCounts();
      const short = quotaShortfall(lampChoices, fresh, lampPersons);
      if (short) { alert(short); return; }
    }
    setLampStatus('loading');
    // notify:false ＝整批送完才寄一封信。一次報好幾個人是同一筆訂單（廟方 2026-10-12）
    const ids = await submitSequentially(lampPersons, (p: LampPersonEntry) => submitLampRegistration({
      serviceId: p.serviceId, name: p.name, phone: member ? (memberProfile?.phone ?? '') : guestPhone, gender: p.gender || undefined, birthDate: p.birthDate, zodiac: p.zodiac, address: p.address || undefined, contactLabel: p.contactLabel, notes: (() => { const c = choiceFor(lampChoices, p.serviceId); return c ? withChoiceTag(lampNotes, c.label, p.choice) : lampNotes; })(), email: contactEmail || undefined,
    }, { notify: false }));
    // 部分成功也要通知：那幾筆已經在資料庫裡了，廟方該知道。剩下的重送時再寄一封
    notifyRegistration('lamp_registrations', ids);
    // 把匯款資訊推給信眾（LINE 或 email）——畫面上那份他關掉分頁就沒了
    sendPaymentInfo('lamp_registrations', ids);
    const ok = ids.length;
    if (ok < lampPersons.length) {
      if (ok > 0) { setLampPersons(prev => prev.slice(ok)); alertPartialFailure(ok); }
      setLampStatus('error');
      return;
    }
    if (member) {
      autoSaveContactsForMember(lampPersons, memberProfile?.phone ?? '', new Set(memberContacts.map(c => c.name)))
        .then(() => loadMemberContacts()).catch(() => {});
    }
    setLineLink({ table: 'lamp_registrations', ids });
    setLampStatus('success');
    setLampPersons([{ id: newId(), serviceId: '', ...selfWithBirth, contactLabel: '本人' }]);
    setLampNotes('');
  };

  // ── 問事送出（批次） ──
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSessionId) { alert('請選擇問事場次。'); return; }
    const selectedSession = bookingSessions.find(s => s.id === selectedSessionId);
    if (!selectedSession) { alert('場次不存在，請重新選擇。'); return; }
    if (!requirePhone()) return;
    if (!confirmSelfLabels(bookingPersons)) return;
    // 送出前重抓一次即時名額，降低超賣機率
    const freshCounts = await getBookingCountsBySession().catch(() => sessionCounts);
    setSessionCounts(freshCounts);
    const sessionRemaining = selectedSession.maxSlots - (freshCounts[selectedSessionId] || 0);
    if (bookingPersons.length > sessionRemaining) { alert(`此場次剩餘 ${Math.max(0, sessionRemaining)} 位，您共填寫 ${bookingPersons.length} 人，請減少人數或選擇其他場次。`); return; }
    setBookingStatus('loading');
    const ids = await submitSequentially(bookingPersons, (p: BookingPersonEntry) => submitBooking({
      name: p.name, phone: member ? (memberProfile?.phone ?? '') : guestPhone, gender: p.gender || undefined, birthDate: p.birthDate, zodiac: p.zodiac, address: p.address || undefined, contactLabel: p.contactLabel,
      bookingDate: selectedSession.sessionDate, bookingTime: selectedSession.sessionTime, sessionId: selectedSessionId, type: p.type, notes: p.notes || undefined,
      email: contactEmail || undefined,
    }, { notify: false }));
    notifyRegistration('bookings', ids);
    const ok = ids.length;
    // 無論成敗都刷新名額顯示
    getBookingCountsBySession().then(setSessionCounts).catch(() => {});
    if (ok < bookingPersons.length) {
      if (ok > 0) { setBookingPersons(prev => prev.slice(ok)); alertPartialFailure(ok); }
      setBookingStatus('error');
      return;
    }
    if (member) {
      autoSaveContactsForMember(bookingPersons, memberProfile?.phone ?? '', new Set(memberContacts.map(c => c.name)))
        .then(() => loadMemberContacts()).catch(() => {});
    }
    setLineLink({ table: 'bookings', ids });
    setBookingStatus('success');
    setBookingPersons([{ id: newId(), ...selfWithBirth, type: ConsultationType.CAREER, contactLabel: '本人' }]);
  };

  // ── 捐獻送出（批次） ──
  const donationHasRelocation = donationPersons.some(p => isRelocationType(p.type));
  const handleDonationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // 最後一道：遷址收的是另一個帳戶，這一頁絕對不收（按鈕已停用，這裡擋 Enter 送出）
    if (donationHasRelocation) { alert('護持遷址有專屬的匯款帳戶，請到「遷址募款」頁登記。'); return; }
    const invalid = donationPersons.find(p => !p.name.trim() || p.amount <= 0);
    if (invalid) { alert('請填寫所有人員的姓名與捐款金額。'); return; }
    if (!requirePhone()) return;
    if (!confirmSelfLabels(donationPersons)) return;
    setDonationStatus('loading');
    const ids = await submitSequentially(donationPersons, (p: DonationPersonEntry) => {
      const proj = repairProjects.find(r => r.id === p.repairProjectId);
      return submitDonation({
        name: p.name, phone: member ? (memberProfile?.phone ?? '') : guestPhone,
        gender: p.gender || undefined, address: p.address || undefined,
        contactLabel: p.contactLabel, amount: p.amount, type: p.type, notes: donationNotes,
        repairProjectId:   proj?.id,
        repairProjectName: proj?.name,
        email: contactEmail || undefined,
      }, { notify: false });
    });
    notifyRegistration('donations', ids);
    // 捐款人自己那封感謝信（廟方 2026-10-13「捐獻，直接寄感謝信」）。
    // 與上面那封是不同的收件人：notifyRegistration 寄給廟方，這支寄給捐款人。
    // 沒填信箱、電話也對不上會員帳號的話後端會安靜跳過，不必在這裡判斷。
    sendDonationThanks(ids);
    const ok = ids.length;
    if (ok < donationPersons.length) {
      if (ok > 0) { setDonationPersons(prev => prev.slice(ok)); alertPartialFailure(ok); }
      setDonationStatus('error');
      return;
    }
    setLineLink({ table: 'donations', ids });
    setDonationStatus('success');
    setDonationPersons([{ id: newId(), ...selfDefaults, amount: 0, type: defaultDonationType, contactLabel: '本人' }]);
    setDonationNotes('');
  };

  // ── 祈福送出 ──
  const handleBlessingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blessingModal) return;
    const invalid = blessingPersons.find(p => !p.name.trim());
    if (invalid) { alert('請填寫所有人員的姓名'); return; }
    const hasPackages = blessingModal.packages && blessingModal.packages.length > 0;
    if (hasPackages && blessingPersons.some(p => !p.packageId)) {
      alert('請為每位報名者選擇護持方案');
      return;
    }
    if (!requirePhone()) return;
    if (!confirmSelfLabels(blessingPersons)) return;
    setBlessingStatus('loading');
    // 加購金額已包含在報名記錄的 selected_addons 內，後台收入管理會直接計算；
    // 不再另寫一筆捐獻記錄，避免同一筆金額重複入帳。
    const ids = await submitSequentially(blessingPersons, (p: BlessingPersonEntry) => {
      const pkg = hasPackages ? blessingModal.packages.find(pk => pk.id === p.packageId) : undefined;
      const eventAddons = blessingModal.addons || [];
      const selectedAddons: BlessingAddon[] = [
        // 固定品項：勾選即加入
        ...eventAddons.filter(a => !a.voluntary && (p.selectedAddonIds || []).includes(a.id)),
        // 隨喜品項：有金額（≥1）才加入，fee 用自填值
        ...eventAddons
          .filter(a => a.voluntary && (p.voluntaryFees?.[a.id] ?? 0) >= 1)
          .map(a => ({ ...a, fee: p.voluntaryFees![a.id] })),
      ];
      // fee 要一起存：活動的供品價錢日後會被改，報名當下收多少得留在這一筆上
      const claimedOfferings = (blessingModal.offerings || [])
        .filter(o => (p.claimedOfferingIds || []).includes(o.id))
        .map(o => ({ id: o.id, name: o.name, fee: o.fee ?? 0 }));
      return createBlessingRegistration({
        eventId: blessingModal.id,
        name: p.name.trim(),
        phone: member ? (memberProfile?.phone ?? '') : guestPhone,
        birthDate: p.birthDate || undefined,
        zodiac: p.zodiac,
        gender: p.gender || undefined,
        address: p.address || undefined,
        contactLabel: p.contactLabel,
        notes: blessingNotes || undefined,
        packageName: pkg?.name,
        packageFee:  pkg?.fee,
        selectedAddons:   selectedAddons.length   > 0 ? selectedAddons   : undefined,
        claimedOfferings: claimedOfferings.length > 0 ? claimedOfferings : undefined,
        email: contactEmail || undefined,
      } as BlessingRegistrationData, { notify: false });
    });
    notifyRegistration('blessing_registrations', ids);
    // 同點燈：祈福也要先匯款，帳號要留在他手上
    sendPaymentInfo('blessing_registrations', ids);
    const ok = ids.length;
    if (ok < blessingPersons.length) {
      if (ok > 0) { setBlessingPersons(prev => prev.slice(ok)); alertPartialFailure(ok); }
      setBlessingStatus('error');
      return;
    }
    if (member) {
      autoSaveContactsForMember(blessingPersons, memberProfile?.phone ?? '', new Set(memberContacts.map(c => c.name)))
        .then(() => loadMemberContacts()).catch(() => {});
    }
    setLineLink({ table: 'blessing_registrations', ids });
    setBlessingStatus('success');
    setBlessingPersons([{ id: newId(), ...selfWithBirth, contactLabel: '本人' }]);
    setBlessingNotes('');
  };

  const [eventStats, setEventStats] = useState<{ packageCounts: Record<string, number>; offeringCounts: Record<string, number> }>({ packageCounts: {}, offeringCounts: {} });

  const openBlessingModal = (event: BlessingEventRecord) => {
    setBlessingModal(event);
    setBlessingPersons([{ id: newId(), ...selfWithBirth, contactLabel: '本人' }]);
    setBlessingNotes('');
    setBlessingStatus('idle');
    // 抓取此活動的報名統計（只有數字、不含個資），用於計算方案／供品剩餘名額
    getBlessingEventStats(event.id).then(setEventStats).catch(() => setEventStats({ packageCounts: {}, offeringCounts: {} }));
  };

  /**
   * 公佈欄那顆「前往○○登記」。
   *
   * **帶得到活動 id 就直接開那一場的報名表**（廟方 2026-10-23：「不要到祈福活動頁，
   * 直接進入報名表單，增加轉化率」）。原本一律只是換到 /blessing，信眾落在一整頁
   * 活動清單上還要自己認出剛才看的是哪一場——公告裡明明已經寫著是哪一場了。
   *
   * **還是要先 goToPage('blessing')**：報名彈窗的 JSX 掛在 `page === 'blessing'`
   * 底下，不換頁的話 state 設了也不會渲染。換頁不會清掉 blessingModal，
   * 所以兩件事一起做就好，不必另外做 pending ref。
   *
   * 找不到那一場（已下架、資料還沒載完）**或是已經截止**就退回原本的行為，
   * 落在 /blessing 讓那一場自己顯示「已截止」（廟方 2026-10-23：「過期的祈福卡
   * 也照舊換頁」）——寧可多一次點擊，也不要讓人填完一張收不了的表。
   */
  const openServiceFromBulletin = (
    svc: NonNullable<BulletinRecord['linkedService']>,
    eventId?: string,
  ) => {
    if (svc === 'blessing' && eventId) {
      const ev = blessingEvents.find(e => e.id === eventId);
      // externalForm 的活動不會產生衍生卡，所以這裡不必再擋一次
      if (ev && !isBlessingClosed(ev)) { goToPage('blessing'); openBlessingModal(ev); return; }
    }
    goToPage(SERVICE_PAGE[svc]);
  };


  /**
   * 平滑捲到某個元素，並在捲動期間鎖住捲動高亮。
   * 鎖的長度依距離估算（Chrome 的平滑捲動距離越遠花越久），寧可多鎖一點：
   * 鎖太短會讓中途的捲動事件把高亮改掉，鎖太長只是高亮晚幾百毫秒才跟著使用者的捲動走。
   */
  const smoothScrollToEl = (el: HTMLElement) => {
    const dist = Math.abs(el.getBoundingClientRect().top);
    navLockRef.current = performance.now() + Math.min(1400, 500 + dist * 0.25);
    el.scrollIntoView({ behavior: 'smooth' });
  };

  /**
   * 回到頁首。
   * **要跟著上鎖 navLockRef**：CSS 有全域 `scroll-behavior: smooth`，這一路會掃過
   * 中間每個區塊，不鎖的話導覽高亮會一路亂跳，最後才停在首頁（同 smoothScrollToEl）。
   * 鎖的長度依距離算，捲得越遠飛越久。
   */
  const scrollToTop = () => {
    /**
     * **開了「減少動態效果」的裝置要用 instant**（2026-10-16 修）。
     * `prefers-reduced-motion: reduce` 之下，瀏覽器**不是把平滑捲動變成瞬間，
     * 而是整個取消** —— `behavior: 'smooth'` 的 scrollTo 文風不動（CLAUDE.md 有實測）。
     * 也就是說這顆鈕對那些人**按了完全沒反應**，而本站信眾以長者居多、
     * 那個設定開著的比例不低。
     */
    const reduce = typeof window !== 'undefined'
      && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    // instant 的話不必鎖導覽高亮——它一步到位，不會沿途掃過每個區塊
    if (!reduce) navLockRef.current = performance.now() + Math.min(1400, 500 + window.scrollY * 0.25);
    if (pageFromPath() === 'home') setActiveSection('home');
    window.scrollTo({ top: 0, behavior: reduce ? 'instant' : 'smooth' });
  };

  /** 切換到獨立分頁（預約問事／新春點燈／祈福活動／神尊修復），或回首頁 */
  const goToPage = (target: SitePage) => {
    setPage(target);
    setActiveSection(target === 'home' ? 'home' : target);
    setIsMenuOpen(false);
    setMoreOpen(false);
    // 換頁要直接跳到頂端。CSS 設了 scroll-behavior: smooth，不指定 instant 的話
    // 會變成「內容已經換成新頁、畫面才慢慢滑上去」，而且滑動途中的捲動事件
    // 會把導覽高亮改掉（見 navLockRef）。
    navLockRef.current = performance.now() + 500;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    const path = target === 'home' ? '/' : PAGE_PATHS[target];
    if (stripSlash(window.location.pathname) !== stripSlash(path)) {
      // withKeptParams 會保留 ?share= / ?preview=1 / ?admin=1，只洗掉 utm_*。
      // 原本推的是純路徑，所以揪團連結進站後點一下導覽，?share= 就消失了。
      window.history.pushState({ page: target }, '', withKeptParams(path));
    }
  };

  /**
   * 捲到首頁上的某個區塊。若目前在獨立分頁，先切回首頁——
   * 區塊此刻還沒掛上 DOM，所以把目標記在 ref，等 page 變成 home 後的 effect 再捲。
   */
  const scrollToSection = (id: string) => {
    setIsMenuOpen(false);
    setMoreOpen(false);
    if (page !== 'home') {
      pendingScrollRef.current = id;
      goToPage('home');
      setActiveSection(id);
      return;
    }
    setActiveSection(id);
    const element = document.getElementById(id);
    if (element) smoothScrollToEl(element);
  };

  /** 導覽項目統一入口：分頁走 goToPage，區塊走 scrollToSection */
  const navTo = (item: NavItem) => {
    if (item.kind === 'page') goToPage(item.id as SitePage);
    else scrollToSection(item.id);
  };

  // 切回首頁後補捲到目標區塊（此時區塊才真的存在）
  useEffect(() => {
    if (page !== 'home' || !pendingScrollRef.current) return;
    const id = pendingScrollRef.current;
    pendingScrollRef.current = null;
    const el = document.getElementById(id);
    if (el) smoothScrollToEl(el);
  }, [page]);

  // 瀏覽器上一頁／下一頁要能在分頁之間正確切換
  useEffect(() => {
    const onPopPage = () => {
      const next = pageFromPath();
      setPage(next);
      setActiveSection(next === 'home' ? 'home' : next);
    };
    window.addEventListener('popstate', onPopPage);
    return () => window.removeEventListener('popstate', onPopPage);
  }, []);

  /**
   * 祈福活動的顯示順序：**已經辦完的排到最後面**（廟方 2026-10-12：「過期了」）。
   *
   * 原本只照 `sort_order` 再 `start_date`，跟活動過沒過期無關——現在看起來對是運氣，
   * 廟方新增一筆就會排到辦完的那筆後面。
   *
   * **判準是「活動辦完沒」不是「報名截止沒」**：報名截止但還沒辦的活動仍然是即將到來的事，
   * 信眾該先看到；把它壓到最後面，會讓明天就要辦的沉在下個月的活動底下。
   * 報名狀態另外由卡片上的「報名已截止」標籤表示，兩件事不要混在一起。
   *
   * 日期一律用本地時區組字串比對（見 CLAUDE.md：toISOString 在台灣早上 8 點前會差一天）。
   * 排序用 stable sort，同一組內維持原本的 sort_order／start_date。
   */
  const blessingEventsSorted = useMemo(() => {
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const isOver = (ev: BlessingEventRecord) => (ev.endDate || ev.startDate || '') < today;
    return [...blessingEvents].sort((a, b) => Number(isOver(a)) - Number(isOver(b)));
  }, [blessingEvents]);

  /**
   * 祈福活動的分頁。**頁碼要夾住**——廟方在後台把活動改成不公開、或是活動辦完被濾掉時
   * 總頁數會變少，停在最後一頁的人會看到一片空白而不是錯誤（同 /bulletins 的處理）。
   */
  const blessingPageCount = pageCountOf(blessingEventsSorted.length);
  const blessingSafePage = Math.min(blessingPage, blessingPageCount - 1);
  const blessingEventsPage = pageSlice(blessingEventsSorted, blessingSafePage);
  const goBlessingPage = (p: number) => {
    setBlessingPage(p);
    // 翻頁等於換一批活動，原本展開的那段說明已經不在畫面上了
    setExpandedEvent(null);
    if (blessingListRef.current) scrollCardToTop(blessingListRef.current);
  };

  /** 這種服務的揪團海報（帶內容版號）。沒設的服務回 undefined，面板就不顯示 */
  const sharedPoster = (t: SharedServiceType): string | undefined => {
    const f = SHARED_POSTERS[t];
    return f ? heroSrc(f) : undefined;
  };

  // ── 共享報名表 handlers ──
  const handleCreateSharedSession = async (type: SharedServiceType) => {
    setCreatingShare(true);
    // 主揪必須是會員：換裝置才找得回未送出的表，也才有「誰開的」可查。
    // 被揪的人不受影響，他們不必登入（見 supabase.ts 的說明）。
    if (!member) { setShowMemberPortal(true); return; }
    try {
      let config: SharedSessionConfig = {};
      if (type === 'blessing' && blessingModal)
        config = { eventId: blessingModal.id, eventTitle: blessingModal.title, fee: blessingModal.fee };
      else if (type === 'booking') {
        const sess = bookingSessions.find(s => s.id === selectedSessionId);
        config = { bookingDate: sess?.sessionDate ?? '', bookingTime: sess?.sessionTime ?? '' };
      }

      const session = await createSharedSession({ serviceType: type, config });
      setSharedSession(session);
      setIsCreator(true);
      localStorage.setItem(`shared_creator_${session.id}`, 'true');
      // 另外記進清單：只有 per-id 旗標的話，主揪一離開這個網址就再也找不到這張表
      rememberMyShared({ id: session.id, serviceType: type, path: window.location.pathname, createdAt: session.createdAt });
      setMyPending(prev => prev.filter(x => x.session.id !== session.id));
      // 從 withKeptParams 起手而不是 location.href：這個網址會停在網址列上，
      // 建立者若直接複製網址列轉傳，會把自己的 utm_* 一起傳給親友，
      // 親友的報名就被算成建立者的來源。（複製鈕給的 sharedSessionUrl 本來就乾淨）
      const url = new URL(withKeptParams(window.location.pathname), window.location.origin);
      url.searchParams.set('share', session.id);
      window.history.pushState({}, '', url.toString());
      setShowShareModal(true);
    } catch { alert('建立共享報名表失敗'); }
    finally { setCreatingShare(false); }
  };

  const handleAddSharedEntries = async (entries: Omit<SharedEntryData, 'sessionId'>[]) => {
    if (!sharedSession) return;
    await Promise.all(entries.map(e => addSharedEntry({ sessionId: sharedSession.id, ...e })));
    const updated = await getSharedSession(sharedSession.id);
    if (updated) setSharedSession(updated);
  };

  const handleSubmitSharedSession = async () => {
    if (!sharedSession || sharedSession.entries.length === 0) return;
    // 沒填電話的團員會用主揪的會員電話，所以主揪的要先是對的
    if (!requireMemberPhone()) return;
    // 揪團是先收名單、主揪最後才一起送，中間可能隔好幾天——名額要在送出這一刻再比一次
    if (sharedSession.serviceType === 'lamp') {
      const picks = sharedSession.entries.map(e => ({ serviceId: e.serviceId ?? '', choice: readChoiceTag(e.notes)?.value }));
      if (picks.some(p => p.choice && lampChoices[p.serviceId]?.quotas)) {
        const short = quotaShortfall(lampChoices, await refreshLampChoiceCounts(), picks);
        if (short) { alert(short); return; }
      }
    }
    setSharedSubmitStatus('loading');
    try {
      const entries = sharedSession.entries;
      // 揪團在廟方眼中就是一筆訂單，整團只寄一封信（廟方 2026-10-12）。
      // 所以每一筆都 notify:false，id 收齊之後在下面一次送出通知。
      let notifyTable: 'lamp_registrations' | 'blessing_registrations' | 'bookings' | '' = '';
      let ids: string[] = [];
      if (sharedSession.serviceType === 'lamp') {
        notifyTable = 'lamp_registrations';
        ids = await Promise.all(entries.map(e => submitLampRegistration({
          serviceId:    e.serviceId ?? '',
          name:         e.name,
          phone:        e.phone ?? memberProfile?.phone ?? '',
          birthDate:    e.birthDate ?? '',
          zodiac:       e.zodiac as ZodiacSign | undefined,
          address:      e.address,
          contactLabel: e.contactLabel,
          notes:        e.notes,
        }, { notify: false })));
      } else if (sharedSession.serviceType === 'blessing' && sharedSession.config.eventId) {
        notifyTable = 'blessing_registrations';
        const evt = blessingEvents.find(ev => ev.id === sharedSession.config.eventId);
        ids = await Promise.all(entries.map(e => {
          const pkg = evt?.packages.find(p => p.id === e.packageId);
          return createBlessingRegistration({
            eventId:     sharedSession.config.eventId!,
            name:        e.name,
            phone:       e.phone ?? memberProfile?.phone ?? '',
            birthDate:   e.birthDate,
            zodiac:      e.zodiac as ZodiacSign | undefined,
            gender:      e.gender,
            address:     e.address,
            contactLabel: e.contactLabel,
            notes:       e.notes,
            packageName: pkg?.name,
            packageFee:  pkg?.fee,
          }, { notify: false });
        }));
      } else if (sharedSession.serviceType === 'booking') {
        notifyTable = 'bookings';
        ids = await Promise.all(entries.map(e => submitBooking({
          name:        e.name,
          phone:       e.phone ?? memberProfile?.phone ?? '',
          birthDate:   e.birthDate ?? '',
          zodiac:      e.zodiac as ZodiacSign | undefined,
          address:     e.address,
          contactLabel: e.contactLabel,
          bookingDate: sharedSession.config.bookingDate ?? '',
          bookingTime: sharedSession.config.bookingTime ?? '',
          type:        (e.bookingType as any) ?? '',
          notes:       e.notes,
        } as BookingData, { notify: false })));
      }
      if (notifyTable) notifyRegistration(notifyTable, ids);
      await markSharedSessionSubmitted(sharedSession.id);
      forgetMyShared(sharedSession.id);
      setMyPending(prev => prev.filter(x => x.session.id !== sharedSession.id));
      setSharedSubmitStatus('success');
      const updated = await getSharedSession(sharedSession.id);
      if (updated) setSharedSession(updated);
    } catch {
      setSharedSubmitStatus('error');
    }
  };

  /**
   * 被邀請者檢視：開了 ?share= 連結、但不是建立者。
   *
   * 這種人只要「選方案 → 填自己的資料 → 加入」，其餘一律不該看到：
   *   服務介紹與方案行銷卡 —— 主揪早就決定好要辦什麼了，他只是來填名字
   *   主揪自己的登記表   —— **危險**：那張表的「送出登記」會開一筆與揪團無關的
   *                        獨立訂單，被邀請者很容易填錯那一張（廟方 2026-09-10 回報）
   * 實測改前：/lamps?share= 頁高 4221px，共享面板在 1238px，下方 3147px 起是主揪的表。
   */
  /** 這個服務底下、我開過但還沒送出的表。正在看的那一張不用再提醒 */
  const pendingSharedFor = (type: SharedServiceType) =>
    myPending.filter(r => r.session.serviceType === type && r.session.id !== sharedSession?.id);

  /** 回到某張未送出的表。整頁重載而不是改狀態：?share= 的載入流程只在進站時跑一次，
      手動同步狀態容易漏掉某一項（例如 isCreator、頁面切換），重載最不會錯 */
  const openMyShared = (meta: MySharedSession): void => {
    window.location.href = `${meta.path}?share=${meta.id}`;
  };

  /**
   * 主揪主動刪除一張共享報名表（廟方 2026-09-12 要求，原本只能等 7 天到期）。
   *
   * 一定要先警示：名單會跟著沒（ON DELETE CASCADE），而且分享出去的連結會失效——
   * 親友再點會看到「找不到這張報名表」。這兩件事都無法復原，要讓主揪看清楚再按。
   * 用 confirm() 與通訊錄刪聯絡人同一個做法，不另做一個彈窗。
   *
   * 刪完若正在看的就是這一張，整頁重載回沒有 ?share= 的網址——理由同 openMyShared，
   * 手動把 sharedSession／isCreator／網址／清單一項項清掉太容易漏。
   */
  const handleDeleteSharedSession = async (session: SharedSessionRecord): Promise<void> => {
    // 警示與刪除集中在 confirmAndDeleteSharedSession（會員中心的紀錄也用同一支）
    const deleted = await confirmAndDeleteSharedSession(session);
    if (deleted) handleSharedSessionRemoved(session.id);
  };

  /** 某張表已經不在了（這裡刪的、或會員中心刪的）：提示卡拿掉；正在看的就是它就重載 */
  const handleSharedSessionRemoved = (id: string): void => {
    setMyPending(prev => prev.filter(x => x.session.id !== id));
    if (sharedSession?.id === id) {
      window.location.href = withKeptParams(window.location.pathname, ['share']);
    }
  };

  const isSharedGuest = (type: SharedServiceType): boolean =>
    ENABLE_GROUP_BOOKING && !!sharedSession && !isCreator && sharedSession.serviceType === type;

  const sharedSessionUrl = sharedSession
    ? `${window.location.origin}${window.location.pathname}?share=${sharedSession.id}`
    : '';

  // 後台不計入流量分析（那是內部作業，不是訪客行為）
  if (adminBooting) return <PageLoading />;
  if (showAdmin) {
    return <Suspense fallback={<PageLoading />}><AdminDashboard onBack={() => setShowAdmin(false)} role={adminRole} /></Suspense>;
  }

  // 導覽列是否浮在深色 Hero 之上：只有首頁最頂端才是。
  // 其他分頁頂端是淺色內容，必須鋪米色底＋深色字才讀得到。
  const navOverHero = page === 'home' && !isScrolled;

  /**
   * 導覽列現在是不是「米色底」的狀態：捲過 Hero 之後是，**手機選單展開時也是**。
   *
   * **底色、文字顏色、品牌淡入一律用這一個判斷，不要各自去看 navOverHero。**
   * 各寫各的就會兜不起來：底色改成「選單展開也上色」而 X 關閉鈕還在看 navOverHero，
   * 結果是米色底配白色 X——實測對比只有 1.24:1，等於按鈕消失（2026-09-02 踩過）。
   * 品牌「和聖壇」同理，不跟著亮出來的話，展開選單時上面那條會是一片空白米色。
   */
  const navSolid = !navOverHero || isMenuOpen;
  // 青花試裝時導覽列要跟著變深，否則米黃的 bar 壓在靛藍紙上像兩個網站拼起來
  // 青花版的導覽列底色。**不要調得太深**（廟方 2026-10-17）：18,28,50 幾乎是黑的，
  // 那條 bar 壓在版面上太重。改成偏青花的中藍——量過泥金字 #E8CF9A 壓上去 7.3:1，
  // 還有很大的餘裕可以再亮，4.5:1 的門檻大約到 rgba(70,100,160) 才會碰到。
  const navFace   = INK_MODE ? 'rgba(44,66,118,0.95)' : 'rgba(240, 233, 206, 0.97)';
  // 導覽列左邊的宮壇名（捲動後才淡入）。青花版要用泥金——深褐字壓在中藍 bar 上
  // 量到 1.39:1，等於看不見。這顆與 hero 左上那個宮壇名是兩個不同的元素，
  // 改了一個要記得改另一個。
  const navBrand  = INK_MODE ? 'text-[#F0D9A4] hover:text-white focus-visible:text-white'
                             : 'text-[#3D2800] hover:text-[#7C5C1E] focus-visible:text-[#7C5C1E]';
  const navActive = INK_MODE ? 'bg-[#C49820]/25 text-[#F0D9A4] font-semibold'
                             : 'bg-temple-gold/15 text-temple-red font-semibold';
  const navIdle   = INK_MODE ? 'text-[#E8CF9A] hover:bg-[#C49820]/15 hover:text-[#F0D9A4]'
                             : 'text-[#3D2800] hover:bg-[#C49820]/10 hover:text-temple-red';

  // LINE 浮動鈕只在首頁的 Hero 期間收起來；其他分頁沒有 Hero，一進來就顯示。
  // 環島頁是全螢幕地圖（2026-12-12 廟方：「我要全版，無論是手機跟桌機」），浮動鈕會蓋住手機的底部面板，整組收起
  const hideLineFloat = (page === 'home' && !pastHero) || page === 'islandTour';
  /** 有全螢幕覆蓋層時，浮動鈕要讓位——那時捲的不是底下這一頁 */
  const overlayOpen = showMemberPortal || !!blessingModal || !!posterUrl;
  /** 回頂鈕現在看得到沒有。LINE 鈕要據此往上讓位，所以兩邊共用同一個條件 */
  const toTopShown = showToTop && !overlayOpen;

  // 追蹤用的「目前頁面」。報名表與聖母經現在各有網址（/fahui、/scripture），
  // 但它們是 state 不是 PAGE_PATHS 的一員，所以仍要在這裡明確對應。
  const analyticsPath =
    showShowerCheckin ? '/shower/checkin'
    : showShower ? '/shower'
    : showScripture ? (scriptureFull ? SCRIPTURE_FULL_PATH : SCRIPTURE_PATH)
    : showVolunteer ? '/volunteer'
    : showFahui ? '/fahui'
    : page === 'home' ? '/'
    : PAGE_PATHS[page];

  // 洗澡車兩頁排在最前面：它們是給現場用的，不該被任何著陸頁規則蓋掉
  if (showShowerCheckin) {
    return (<>
      <Analytics path={analyticsPath} />
      <Suspense fallback={<PageLoading />}><ShowerCheckinPage /></Suspense>
    </>);
  }

  if (showShower) {
    return (<>
      <Analytics path={analyticsPath} />
      <Suspense fallback={<PageLoading />}><ShowerPage /></Suspense>
      {/* 加了協會介紹之後這一頁變成四屏長，而香客真正要用的「開啟導航」在最上面——
          看完故事要回去按它，不該用滑的。這一頁也沒有 LINE 浮動鈕 */}
      <BackToTop show={showToTop} onClick={scrollToTop} />
    </>);
  }

  if (showScripture) {
    return (<>
      <Analytics path={analyticsPath} />
      <Suspense fallback={<PageLoading />}>
        {scriptureFull
          ? <ScriptureFullText onBack={closeScripture} onOpenAnnotated={() => openScripture(false)} />
          : <ScripturePage onBack={closeScripture} onOpenFull={() => openScripture(true)} />}
      </Suspense>
      {/* 聖母經 136 段、是全站最長的一頁，最需要這顆鈕，而它在獨立的 return 分支裡
          所以原本沒有（廟方 2026-10-16 指出） */}
      <BackToTop show={showToTop} onClick={scrollToTop} />
      {/**
        * 聖母經的浮動鈕堆疊（2026-12-06 廟方：「AI SEO 小有成績……跟其他頁一樣，只是把客服變成首頁」）。
        * 這一頁的訪客大多是從 Google／AI 搜尋直接進來、沒看過首頁的人：
        * 由下往上是 回頂（捲動後才出現）→ LINE → 回首頁（和聖壇 logo）。
        * 回首頁用真的 <a href="/">，檢索器也讀得到這一頁跟首頁的關係；點了照舊走 SPA 換頁。
        * 位置沿用 ChatWidget 的 SLOT 那三格（手機 bottom-24／164／232、桌機 8／108／184）。
        */}
      {social.lineUrl.trim() !== '' && (
        <button type="button" onClick={() => openLine('scripture-floating')} title="加入 LINE 官方帳號" aria-label="加入 LINE 官方帳號"
          className={`fixed right-4 sm:right-8 z-[60] flex items-center justify-center group transition-all duration-500
            ${showToTop ? 'bottom-[164px] sm:bottom-[108px]' : 'bottom-24 sm:bottom-8'}`}>
          <span className="absolute w-14 h-14 sm:w-16 sm:h-16 rounded-full line-ring" />
          <span className="relative bg-[#06C755] w-14 h-14 sm:w-16 sm:h-16 rounded-full shadow-2xl group-hover:scale-110 transition-transform flex items-center justify-center">
            <LineIcon className="w-9 h-9 sm:w-10 sm:h-10" />
          </span>
        </button>
      )}
      {(() => {
        const below = (showToTop ? 1 : 0) + (social.lineUrl.trim() !== '' ? 1 : 0);
        const pos = ['bottom-24 sm:bottom-8', 'bottom-[164px] sm:bottom-[108px]', 'bottom-[232px] sm:bottom-[184px]'][below];
        return (
          <a href="/" onClick={e => { e.preventDefault(); closeScripture(); }}
            title="和聖壇首頁" aria-label="回到和聖壇首頁"
            className={`fixed right-4 sm:right-8 z-[60] w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center
              hover:scale-110 transition-all duration-500 ${pos}`}>
            {/* 去背、不要底色圓（2026-12-06 廟方：「logo 要不要去背，不用白底」）。logo.png 本身是透明底，
                只留一層柔和陰影讓它在古紙上浮得出來 */}
            <img src="/logo.png" alt="" aria-hidden="true" className="w-14 h-14 sm:w-16 sm:h-16 object-contain drop-shadow-[0_3px_6px_rgba(60,35,10,.35)]" />
          </a>
        );
      })()}
    </>);
  }

  if (showVolunteer) {
    return (<>
      <Analytics path={analyticsPath} />
      <InkShell>
        <Suspense fallback={<PageLoading />}><VolunteerRegistration prefill={volunteerPrefill} onBack={closeVolunteer} open={VOLUNTEER_OPEN} /></Suspense>
      </InkShell>
    </>);
  }

  if (showFahui) {
    return (<>
      <Analytics path={analyticsPath} />
      <InkShell>
      <Suspense fallback={<PageLoading />}>
        {/* 停止收件時不傳 onVolunteer，成功頁的「我要報名志工」整顆按鈕就不出現 */}
        {/* onJoinMember：關掉報名表、帶著剛填的電話打開會員中心。
            電話會預填進個人資料，存檔後這一筆法會報名就對得上（紀錄以電話為鍵）。 */}
        <FahuiRegistration
          onBack={closeFahui}
          onVolunteer={VOLUNTEER_OPEN ? (contact) => openVolunteer(contact) : undefined}
          onJoinMember={(phone) => { closeFahui(); setMemberPortalPendingPhone(phone); setShowMemberPortal(true); }}
        />
      </Suspense>
      </InkShell>
    </>);
  }

  /* 哀悼期間（index.html 的 MOURNING，到 2026-12-21 00:00 自動結束）首頁影片移到「最新活動」之後，
     讓置頂的訃聞在神像大圖下方第一眼就看到（2026-11-30 廟方）。
     底色跟著對調：Hero 收邊淡進的是米色（HERO_FADE_RGB），緊接 Hero 的那一區要是米色，
     之後白、米交錯。class 由 index.html 在載入前就掛好，這裡讀一次即可。 */
  const mourningOrder = typeof document !== 'undefined' && document.documentElement.classList.contains('mourning');
  /* 環島專區（12/21～1/24）緊接 Hero，底色與 Hero 收邊同一個米色。占位高度避免載入後往下推 */
  const tourDay = page === 'home' ? homeTourDay() : null;
  const storyVideoSection = (
      <section id="story-video" className={`py-10 sm:py-20 ${mourningOrder ? 'bg-white' : 'bg-temple-bg'} relative overflow-hidden`}>
        {/* 團紋：每一段都要有（2026-10-30 廟方：「不是一頁只有一個，要一段就要有」）。
            左右交錯，相鄰兩段不會落在同一邊。父層的 relative overflow-hidden
            與內容的 relative z-10 都是必要的，見 PatternMedallion 的檔頭 */}
        <PatternMedallion motif="phoenix" side="l" />
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="sr sr-up text-center mb-8">
            <h2 className="text-temple-red font-serif text-lg font-bold tracking-widest mb-2 flex items-center justify-center gap-3">
              <span className="w-8 h-1 bg-temple-gold" />
              {/* 2026-11-29 廟方：「影像紀錄」改「遷址預告」（這一支現在放的是遷址的影片） */}
              遷址預告
              <span className="w-8 h-1 bg-temple-gold" />
            </h2>
            {/* 還沒載入時留一個不換行空白撐住高度，大標出現時版面不跳 */}
            <h3 className="text-4xl font-bold text-temple-dark font-serif">{homeVideo ? homeVideo.heading : '\u00a0'}</h3>
            <div className="flex items-center justify-center gap-3 mt-3" aria-hidden="true">
              <span className="w-12 h-px bg-temple-gold/70" />
              <span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" />
              <span className="w-12 h-px bg-temple-gold/70" />
            </div>
          </div>
          <figure className="sr sr-up sr-d1">
            {homeVideo ? (
            <VideoFacade
              id={homeVideo.id}
              title={homeVideo.title || homeVideo.heading}
              {...homeVideoCover(homeVideo)}
              /* 封面極慢推近（只在有滑鼠的裝置）。全站只有這一支開，
                 理由與作法見 VideoFacade 的 `livePreview` 與 index.html 的 vfDrift。 */
              livePreview
              playCorner
              /* **播放鈕的兩個顏色都要用方括號寫死，不能用 temple 色票。**
                 青花紙主題會把 .bg-white 壓成 rgba(255,255,255,.07)（鈕會消失），
                 也會把 text-temple-red 映成泥金 #C9A86A——泥金壓在米白的鈕上
                 實測只有 2.17:1，三角形幾乎看不見。
                 #FDFBF7／#6B4A14 都不在 inkTheme 的名單上，兩套主題長得一樣。 */
              accent={{ box: 'bg-temple-red', btn: 'bg-[#FDFBF7]', icon: 'text-[#6B4A14]' }}
            />
            ) : (
              <div className="aspect-video rounded-2xl bg-temple-red" aria-hidden="true" />
            )}
            {/* 拍攝者要標出來（同沐浴車那幾則新聞的 `source`）：這不是我們自己拍的。
                標題不再印一次——封面上自己就寫著「薪火相傳　承前啟後」，
                上面的大標是這一區的名字，兩者不是同一件事（同 ShowerPage 那條）。 */}
            {homeVideo?.author && (
              <figcaption className="mt-3 text-center text-sm text-gray-500">
                影片：{homeVideo.author}
              </figcaption>
            )}
          </figure>
          {/* **遷址介紹併進這一段**（2026-12-07 廟方：「首頁感覺過長」）：影片與下面原本那段「護持遷址」講的是同一件事，
              合成一段少一整個標題區。文字沿用後台「遷址募款」首頁摘要，照片不放（影片就是這一段的圖）。
              沒有影片時，下面的 #relocation-intro 照舊單獨出現。 */}
          {homeVideo && relocationLead && (
            // 靠左（2026-12-07 廟方：「這段應該要靠左，置中很怪」）：多行內文置中，每行起頭不齊很難讀
            <div className="sr sr-up mt-6 text-left">
              <p className="text-gray-600 leading-relaxed sm:text-lg">
                {renderInline(relocationHome.body || splitParagraphs(relocationLead.body)[0] || '')}
              </p>
              <button
                onClick={() => goToPage('relocation')}
                className="mt-5 inline-flex items-center gap-2 px-6 py-2.5 rounded-full border border-temple-gold/60 text-temple-red hover:bg-temple-gold/10 transition-colors"
              >
                了解遷址募款
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
          {/* IG 最新四則（2026-11-09）。帳號網址沿用後台「社群」那一欄，清空就整排不顯示 */}
          <InstagramStrip profileUrl={social.instagramUrl} />
        </div>
      </section>
  );

  return (
    <div className={`min-h-screen flex flex-col text-temple-dark selection:bg-temple-red selection:text-white${INK_MODE ? ' ink-paper' : ''}`}>
      {INK_MODE && <style>{INK_PAPER_CSS}</style>}
      <Analytics path={analyticsPath} />
      <a
        href="#main-content"
        className="fixed left-4 top-3 z-[200] -translate-y-20 rounded-lg bg-white px-4 py-2 text-sm font-bold text-[#7C5C1E] shadow-xl transition-transform focus:translate-y-0"
      >
        跳至主要內容
      </a>
      {/* Navigation */}
      {/* 導覽列底色用 inline style：本專案的 Tailwind CDN 不會產生 bg-[#F0E9CE] 這種任意色 class
          （實測 computed 是 transparent），原本一直靠 Hero 亮照片才看得清楚。
          Hero 改成深色底後，深棕選單字直接消失，所以在首頁頂端改為淺色字＋透明底，
          捲動後或在其他分頁才鋪米色底。 */}
      <nav
        className={`fixed w-full z-50 transition-all duration-300 border-b ${
          // 首頁頂端不畫下緣細線：標題穿過導覽列高度，有線會從字上橫切過去。
          //
          // **`border-b` 要一直掛著，只換顏色，不要靠加減 class 來決定有沒有線。**
          // Tailwind 的 preflight 把所有元素的預設邊框色設成 gray-200（rgb(229,231,235)）。
          // 若改用切換 `border-b` 的寫法，class 一移除顏色會立刻跳回那個灰白色，
          // 而 `transition-all` 讓寬度花 300ms 從 1px 縮到 0——這 300ms 就是一條很明顯的白線
          // （廟方回報「往下滑導覽列下緣會出現一條白線」）。維持寬度、只讓顏色在
          // 透明與金色之間過渡，就沒有中間狀態可言。
          navSolid ? 'backdrop-blur-md shadow-md border-[#C49820]/50' : 'border-transparent'
        }`}
        // 選單展開時一律給底色：不給的話上面那條（宮壇名＋關閉鈕）還停在透明狀態，
        // 跟下方的米色面板斷成兩截，而且那兩個元素自己也疊在金箔與神尊上。
        style={{ backgroundColor: navSolid ? navFace : 'transparent' }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className={`flex items-center justify-between transition-all duration-300 ${isScrolled ? 'h-16' : 'h-20'}`}>
            {/* Hero 頂端已有直式壇名，所以導覽列先隱藏品牌；往下滑進入米色選單後，
                左側淡入同款宋體「和聖壇」。保留固定寬度能避免淡入時右側選單跳動。 */}
            <button
              type="button"
              onClick={() => navTo({ id: 'home', label: '首頁', kind: 'section' })}
              aria-hidden={!navSolid}
              tabIndex={navSolid ? 0 : -1}
              className={`shrink-0 font-serif font-bold text-xl sm:text-2xl tracking-[0.25em] ${navBrand}
                transition-all duration-300
                ${navSolid ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2 pointer-events-none'}`}
            >
              和聖壇
            </button>

            <div className="hidden lg:flex items-center gap-1">
              {NAV_PRIMARY.map((item) => (
                <button
                  key={item.id}
                  onClick={() => navTo(item)}
                  className={`relative px-3 py-1.5 rounded-full text-sm font-medium transition-all duration-200 font-serif whitespace-nowrap
                    ${activeSection === item.id
                      ? (navSolid ? navActive : 'bg-white/15 text-white font-semibold')
                      : (navSolid ? navIdle : 'text-white/90 hover:bg-white/10 hover:text-white')}`}
                >
                  {item.label}
                  {activeSection === item.id && (
                    <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-4 h-0.5 bg-temple-gold rounded-full" />
                  )}
                </button>
              ))}

              {/* 「更多」收納次要項目。用 onBlur 關閉而非全域監聽：
                  容器有 tabIndex，focus 離開整個群組（含子按鈕）時才收合，
                  點選單內的項目不會因為先失焦而讓 onClick 落空。 */}
              <div
                className="relative"
                tabIndex={-1}
                onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setMoreOpen(false); }}
              >
                <button
                  onClick={() => setMoreOpen(o => !o)}
                  aria-expanded={moreOpen}
                  aria-haspopup="true"
                  className={`relative flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-medium transition-all duration-200 font-serif whitespace-nowrap
                    ${NAV_MORE.some(m => m.id === activeSection) || moreOpen
                      ? (navSolid ? navActive : 'bg-white/15 text-white font-semibold')
                      : (navSolid ? navIdle : 'text-white/90 hover:bg-white/10 hover:text-white')}`}
                >
                  更多
                  {/* 下拉裡有帶小紅標的項目（環島）：「更多」上加一個小紅點提示 */}
                  {NAV_MORE.some(m => m.tag) && !moreOpen && <span className="mourning-keep absolute top-1 right-1.5 w-1.5 h-1.5 rounded-full bg-red-500" aria-hidden="true" />}
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${moreOpen ? 'rotate-180' : ''}`} />
                </button>
                {moreOpen && (
                  <div className="mourning-filter absolute right-0 top-full mt-2 w-44 bg-[#F0E9CE] rounded-xl shadow-lg border border-[#C49820]/40 py-1.5 overflow-hidden">
                    {/* 天上聖母經放在下拉「最上面」而不是最下面。
                        這是經典內容不是服務項目，廟方要凸顯它；擺在分隔線下方等於
                        被當成附屬品。用金底＋襯線字與下面那些純文字連結區隔開，
                        才不會看起來只是「又一個選項」。
                        **不要沿用「目前所在頁」那組 bg-temple-gold/15 + text-temple-red**：
                        一來金底在這裡本來代表「你在這裡」，語意會打架；二來那組實測只有
                        4.54:1，比旁邊的純文字項目（11.49:1）還難讀——「凸顯」的那一項
                        反而最看不清楚。改用更濃的金底配深字。
                        為什麼不提到最外層那排：實測 1024px 時導覽列已經超出 4px，
                        再加一個項目一定擠爆——要提上去得先拿掉一個現有項目。 */}
                    <button
                      onClick={() => { openScripture(); setMoreOpen(false); }}
                      className="block w-full text-left px-4 py-3 text-sm font-serif font-bold text-[#3D2800] bg-temple-gold/30 border-l-2 border-temple-gold hover:bg-temple-gold/40 transition-colors"
                    >
                      天上聖母經
                    </button>
                    <div className="h-px bg-[#C49820]/30 my-1.5 mx-3" />
                    {NAV_MORE.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => navTo(item)}
                        className={`block w-full text-left px-4 py-2.5 text-sm font-serif transition-colors
                          ${activeSection === item.id
                            ? 'bg-temple-gold/15 text-temple-red font-semibold'
                            : 'text-[#3D2800] hover:bg-[#C49820]/15 hover:text-temple-red'}`}
                      >
                        {item.label}
                        {item.tag && <span className="mourning-keep ml-1.5 inline-block align-middle px-1.5 py-px rounded-full bg-temple-red text-white text-[10px] font-sans font-bold leading-4">{item.tag}</span>}
                      </button>
                    ))}

                  </div>
                )}
              </div>

              {/*
                桌機這一排**只留 LINE**（2026-10-17）。FB／IG／抖音在頁尾已經有一組
                一模一樣的，而這一列的寬度得空出來給「緊急祈願」——那是急難的人要
                一下就按到的東西，比第二份社群連結重要。手機選單不受影響，那是直的
                清單、放得下，四個照舊。
                LINE 留著是因為它在頁尾是「加入好友」按鈕、不是同一件事，而右下角
                那顆浮動鈕在首頁 Hero 期間是隱藏的，這裡剛好補上那段空窗。
              */}
              <div className="flex items-center gap-0.5">
                {visibleSocials(social).filter(i => i.key === 'lineUrl').map(({ key, label, url, Icon }) => (
                  <a
                    key={key}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={key === 'lineUrl' ? () => trackLine('nav') : undefined}
                    aria-label={label}
                    title={label}
                    className={`p-2 rounded-full transition-colors ${
                      navSolid
                        ? 'text-[#7C5C1E] hover:text-temple-red hover:bg-temple-gold/15'
                        : 'text-white/85 hover:text-white hover:bg-white/15'
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px]" />
                  </a>
                ))}
              </div>

              <div className={`w-px h-6 mx-1 ${navSolid ? 'bg-[#3D2800]/20' : 'bg-white/25'}`} />
              {/*
                會員入口降級成外框鈕。原本是紅底實心的大按鈕，視覺權重高過「預約問事」
                這種真正想推的動作——但它不能拿掉：登入後這裡是「會員中心」，
                裡面有報名紀錄與親友通訊錄，而其他登入入口全部藏在表單內部，
                拿掉的話已註冊的信眾得先假裝要報名才找得到自己的紀錄。
              */}
              <button
                onClick={() => setShowMemberPortal(true)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium border transition-colors ${
                  navSolid
                    ? 'border-temple-gold/70 text-[#7C5C1E] hover:bg-temple-gold/10 hover:border-temple-gold'
                    : 'border-white/40 text-white hover:bg-white/10'
                }`}
              >
                <UserIcon className="w-4 h-4" aria-hidden="true" />
                {member ? '會員中心' : '登入'}
              </button>
            </div>

            {/* **刻意不用 `-mr-2`**（2026-10-30）。那個負邊距原本是為了讓圖示的「墨水邊緣」
                對齊左側字標的 16px 內距——標準的圖示鈕對齊手法。但它把按鈕框推到距畫面
                右緣只剩 8px，而廟方的 OPPO A5 Pro 上那顆 ≡ 顯示不完整。
                我在 360x800 量到的是按鈕框 308–352、圖示 318–342，兩者都在畫面內而且
                看得到金色空隙，**本機重現不了**；字型退回系統襯線、`justify-between`
                兩個假設也都驗過不是。所以這是把可用的餘裕加大，不是對準已知的原因。
                代價：圖示不再與左側字標視覺對齊，會看起來稍微內縮一點。 */}
            <div className="flex lg:hidden">
              <button
                onClick={toggleMenu}
                aria-label={isMenuOpen ? '關閉導覽選單' : '開啟導覽選單'}
                aria-expanded={isMenuOpen}
                aria-controls="mobile-navigation"
                className={`inline-flex items-center justify-center p-2 rounded-full transition-colors ${
                  navSolid ? 'text-temple-red hover:text-temple-dark hover:bg-[#C49820]/10' : 'text-white hover:bg-white/10'
                }`}
              >
                {isMenuOpen ? <X className="h-7 w-7" /> : <Menu className="h-7 w-7" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile menu */}
        {/* 展開高度改用 vh 並允許內部捲動：項目增加後實際高度已達 600px，
            原本固定的 max-h-[500px] 會把最後幾項（聖母經、會員登入）裁掉。 */}
        <div id="mobile-navigation" className={`lg:hidden overflow-hidden transition-all duration-300 ${isMenuOpen ? 'max-h-[80vh] opacity-100' : 'max-h-0 opacity-0'}`}>
          {/* 底色用 inline style 而不是 Tailwind class。
              原本寫 `bg-[#F0E9CE]/98`——**那個 class 產不出來**：Tailwind 的不透明度
              級距沒有 98，整條規則被丟掉，面板只剩 backdrop-blur，變成沒有底色的
              純毛玻璃。疊在 Hero 的金箔與神尊上，選單文字幾乎看不見
              （廟方回報「玻璃霧面透明、看不清楚 menu 的內容」）。
              最惡劣的是它不會報錯，class 明明寫著顏色卻完全沒作用。
              **任意色配不透明度時，值必須落在 Tailwind 的級距上**（…90、95、100），
              要用 98 這種數字就得寫 `/[0.98]`，或像這裡直接給 inline style——
              與導覽列本體同一種寫法，兩者顏色也保證一致。 */}
          <div
            className="backdrop-blur-md border-t border-[#C49820]/30 px-4 pt-2 pb-4 space-y-1 max-h-[80vh] overflow-y-auto"
            style={{ backgroundColor: navFace }}
          >
            {/*
              社群：對應桌機導覽列右側的位置。放在選單最上方（廟方指定）。
              圖示做成 44px 的方塊（比 WCAG 的 24px 寬鬆）：手機選單是拇指操作，
              而且這幾個圖示彼此相鄰，太小容易點錯隔壁那個。
            */}
            {/* 社群與會員中心同一排（廟方要求）。
                兩者都是「工具」，導覽項目是另一回事——桌機導覽列右上角也是這樣排。

                **用 flex-wrap 而不是硬擠成一排**：4 個 44px 圖示＋間距約 200px、
                會員膠囊約 112px，合計約 320px。375 的手機可用寬 343px 塞得下，
                但 320px 的舊機型會溢出。wrap 讓它塞得下就一排、塞不下自動折兩排，
                不必為了排版把觸控範圍縮小。
                圖示維持 44px（WCAG 最小 24px，這裡放寬到 44）：手機選單是拇指操作，
                而且圖示彼此相鄰，太小容易點錯隔壁那個。

                **整排不要放進「有社群才渲染」的條件式**：後台把社群清空時
                visibleSocials 回傳空陣列，會員入口不能跟著消失；
                這一排至少還有會員鈕，不會變成空的。 */}
            <div className="flex flex-wrap items-center justify-center gap-2 pb-1">
              {visibleSocials(social).map(({ key, label, url, Icon }) => (
                <a
                  key={key}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => { if (key === 'lineUrl') trackLine('mobile-menu'); setIsMenuOpen(false); }}
                  aria-label={label}
                  className="w-11 h-11 flex items-center justify-center rounded-full text-[#7C5C1E] border border-[#C49820]/40 hover:bg-[#C49820]/15 hover:text-temple-red transition-colors"
                >
                  <Icon className="w-5 h-5" />
                </a>
              ))}
              {/* 高度對齊 44px 的圖示，同一排才不會高低不齊 */}
              <button
                onClick={() => { setShowMemberPortal(true); setIsMenuOpen(false); }}
                className="h-11 inline-flex items-center gap-2 px-4 rounded-full text-sm font-medium text-[#7C5C1E] border border-temple-gold/60 hover:bg-temple-gold/15 hover:border-temple-gold transition-colors"
              >
                <UserIcon className="w-4 h-4" aria-hidden="true" />
                {member ? '會員中心' : '會員登入'}
              </button>
            </div>
            <div className="h-px bg-[#C49820]/30 my-2 mx-4" />
            {/* 天上聖母經放在選單「最上方」（社群之下、導覽項目之上）。
                這是經典內容不是服務項目，廟方要凸顯它；原本擺在最底下、
                還被 max-h 裁掉過（見上方註解），等於藏起來。
                金底＋左側金條＋襯線字，與下面那排純文字項目明顯分開。 */}
            <button
              onClick={() => { openScripture(); setIsMenuOpen(false); }}
              className="block w-full text-left px-4 py-3.5 rounded-lg text-base font-serif font-bold text-[#3D2800] bg-temple-gold/30 border-l-4 border-temple-gold hover:bg-temple-gold/40 transition-colors"
            >
              天上聖母經
            </button>
            <div className="h-px bg-[#C49820]/30 my-2 mx-4" />
            {NAV_PRIMARY.map((item) => (
              <button
                key={item.id}
                onClick={() => navTo(item)}
                className={`block w-full text-left px-4 py-3 rounded-lg text-base font-medium transition-all duration-200
                  ${activeSection === item.id
                    ? 'bg-temple-gold/15 text-temple-red font-semibold'
                    : 'text-[#3D2800] hover:bg-[#C49820]/10 hover:text-temple-red'}`}
              >
                {item.label}
              </button>
            ))}
            {/* 手機選單本來就是直的、有空間，次要項目用分隔線區隔即可，
                不必再套一層下拉——多一層點擊只是增加操作成本。 */}
            <div className="h-px bg-[#C49820]/30 my-2 mx-4" />
            {NAV_MORE.map((item) => (
              <button
                key={item.id}
                onClick={() => navTo(item)}
                className={`block w-full text-left px-4 py-3 rounded-lg text-base font-medium transition-all duration-200
                  ${activeSection === item.id
                    ? 'bg-temple-gold/15 text-temple-red font-semibold'
                    : 'text-[#3D2800]/80 hover:bg-[#C49820]/10 hover:text-temple-red'}`}
              >
                {item.label}
                {item.tag && <span className="mourning-keep ml-2 inline-block align-middle px-2 py-px rounded-full bg-temple-red text-white text-xs font-bold leading-5">{item.tag}</span>}
              </button>
            ))}


          </div>
        </div>
      </nav>

      {/* ── 首頁內容（四項服務已各自獨立成頁，見下方 page === '…' 的區塊）── */}
      {page === 'home' && (<>
      {/* Hero Section */}
      <section id="home" className="hero-scene relative min-h-[100svh] flex items-center justify-center overflow-hidden">
        <span id="main-content" className="sr-only">主要內容</span>
        {/* 背景：由 HERO_VARIANTS 決定（正式站金箔牆，?hero=blue 換藍金流體畫）。
            底圖與翻面層必須像素對齊，所以兩張都交給元件，不在這裡各放一張。
            滿版沒有主體，任何方向裁切都成立，一律置中。
            注意排序：反光層必須在下面那道深色遮罩「之前」，
            否則翻面帶在被壓暗的頂部會比周圍亮，邊界接不起來。
            更早的金色祥雲織錦是 /hero-clouds.jpg（tone="silk"），檔案留著。 */}
        {'sumi' in HERO
          ? <Suspense fallback={<HeroInkGold />}><HeroSuminagashi fallback={<HeroInkGold />} /></Suspense>
          : 'inkgold' in HERO ? <HeroInkGold />
          : 'qinghua' in HERO ? <HeroQinghua />
          : 'studio' in HERO ? <HeroStudio />
          : <SilkSheen src={heroSrc(HERO.file)} tone={HERO.tone} className="absolute inset-0 z-0 overflow-hidden" />}
        {'caisson' in HERO && <HeroCaisson />}
        {/* 深色遮罩只壓在「有字的地方」，而且只壓上緣：
            底圖很亮，白色的導覽列與「和聖壇」疊上去對比不足；但整片壓暗就把顏色壓濁了。
            所以上緣壓到能讀（約 30% 高度內收乾淨），中段以下完全不壓——
            按鈕是深藍底金字，本來就是深壓淺，不需要遮罩幫忙。
            這道遮罩兩個底圖共用。藍金版實測 1440×900：最暗 17.6:1，壓在右上白金
            大理石那片的「新春點燈／更多／登入」5.75:1（AA 要求 4.5:1）。
            換底圖時要重量導覽列最右邊那幾項，別只看整體亮不亮。 */}
        <div
          className="absolute inset-0 z-0"
          style={{
            // 用純黑而不是有色的遮罩來壓暗：帶色的疊上去會把底圖的色相拉走
            // （褐色疊在金上會變橄欖綠），黑色是等比降低三個通道，色相不變。
            background: 'linear-gradient(to bottom, rgba(0,0,0,0.50) 0%, rgba(0,0,0,0.32) 12%, rgba(0,0,0,0.10) 24%, rgba(0,0,0,0) 36%, rgba(0,0,0,0) 100%)',
          }}
        />

        {/* 一炷清香：只有煙、沒有香枝，發射點壓在畫面底緣之下。
            粒子持續生成消散，所以沒有「循環播放」的接縫（作法見元件內的說明）。
            2026-10-16 廟方要求拿掉，由 ENABLE_INCENSE_SMOKE 控制（見該旗標的說明）。 */}
        {ENABLE_INCENSE_SMOKE && <IncenseSmoke />}

        {/* 宮壇名：左上角直式書寫，直接穿過導覽列的高度。
            導覽列左側已清空（無 logo 與全名），首頁頂端又是透明底，所以疊得上去。
            z-20 必須低於導覽列的 z-50：往下捲時導覽列轉成米色不透明，
            標題會自然滑進去被蓋掉；若把標題疊在導覽列之上，捲動時會看到字壓在色塊上。
            「台北古亭」與那條短線是照分享卡的字標帶（scripts/assets/og-hero-wordmark.jpg）
            補上的：卡片上一直有，網站上沒有，廟方 2026-09-12 要求兩邊一致。
            地名不放進 h1——h1 是宮壇名，地名是說明；分頁標題與 og:title 已經帶著「台北古亭」。 */}
        {/* 宮壇名的顏色跟著底圖走（廟方 2026-10-17「和聖壇要用金色不要白色」）：
            深色底（藍金／青花棚拍）用泥金，金箔牆仍然用白——金字壓在金箔上等於沒有字。
            暗影兩邊都要留：金字在藍底上也需要那圈影子才不會發虛。 */}
        {/* lockup 版把宮壇名搬進左欄並放大，這裡就不渲染——
            **兩個都畫會有兩個 h1**，而全站的驗收標準是每頁剛好一個。 */}
        {!('lockup' in HERO) && (
        <div
          /* 兩層暗影，缺一不可。外面那層軟的是原本就有的「不發虛」；
             **裡面那層硬的是給墨流用的**——金墨最亮處是 #F1D72E，而標題是
             #F0D9A4，兩個疊在一起量到 1.05:1，等於宮壇名整個不見。
             墨會不會掃到左上角完全看使用者，所以不能靠「通常不會」。
             夾一圈幾乎不透明的暗邊，金就不必為了標題變暗（廟方 2026-10-20
             要的是「再金一點」）。*/
          className="hero-title absolute top-4 sm:top-6 left-5 sm:left-10 z-20
                     drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]"
          style={{ color: 'dark' in HERO ? '#F0D9A4' : '#FFFFFF' }}
        >
          <h1
            className="font-serif font-bold text-4xl sm:text-6xl tracking-[0.25em]
                       [writing-mode:vertical-rl] [text-orientation:upright]"
          >
            和聖壇
          </h1>
          {/* 2026-10-25 依廟方要求，「台北古亭」與它上面那條短線**都移除了**，
              左上角現在只剩直式的「和聖壇」三個字。
              （先拿掉地名「不用再顯示，簡化」，同一天再拿掉短線——短線原本是
              「和聖壇」與地名之間的分隔，地名沒了它就只是一條懸著的裝飾。）
              **所以現在網站與分享卡 `scripts/assets/og-hero-wordmark.jpg` 不一致**：
              那張卡上仍有短線與地名。這是廟方知情的取捨，不是漏改；地名仍在分頁標題
              與 og:title 裡（「和聖壇」），SEO 不受影響。 */}
        </div>
        )}

        {/*
          左下角的書法（廟方 2026-10-25 提供原圖，「放在桌機版的左邊⋯讓畫面不要太空，平衡一點」）。

          **只在 lg 以上出現。** 桌機左側確實空著（1024×768 實測：字標右緣到最左那尊濟公
          之間有 279px 寬、字標下緣到收邊之間約 310px 高），但**手機沒有那塊空間**——
          三尊神尊橫跨整個寬度，字標與神尊頂端之間只剩一條窄帶，塞進去就是壓在主神的冠帽上
          （同 2026-10-24 影片那次的量測，理由一字不差）。手機的 Hero 本來就是滿的，
          「太空」講的是桌機。

          **墨是白的不是黑的**（廟方指定）。原圖是黑墨白紙，`scripts/` 沒有這支腳本——
          處理方式記在這裡：**拿亮度當 alpha**（越黑越不透明）再把顏色填成白，
          所以紙會變成透明、筆畫變成白的。不可以用「反白」，那會連紙一起變成白方塊。
          **印章保留原本的紅**：那是書家的落款，整張都白掉等於把簽名擦了。

          **白墨壓在金箔上一定要暗邊。** 本檔記過金底白字只有 3.17:1，而字標那一組
          雙層 drop-shadow 正是為此存在的。這裡沿用同一招（稍微放軟，書法筆畫比字標粗）。

          **z-20 與字標同層、在神尊（z-10）之上、按鈕（z-30）之下**，
          與字標同一個 `left`，兩者左緣對齊才像同一個版面而不是飄進來的第二個元素。
          裝飾性質，`alt` 留空——這一頁的 h1 已經是「和聖壇」，讀屏軟體不需要再聽一次圖。
        */}
        {!('lockup' in HERO) && (
          <picture>
            <source srcSet={heroSrc('hero-calligraphy.webp')} type="image/webp" />
            <img
              src={heroSrc('hero-calligraphy.png')}
              /* 2026-10-25 廟方把「像家就是家」放進分頁標題，它已經是品牌標語
                 不只是裝飾，所以給真的 alt、也不再 aria-hidden。 */
              alt="書法：像家就是家"
              width={1337}
              height={1836}
              /* eager 不是 lazy（2026-11-29）：class 寫 w-auto h-auto，圖還沒載入前是 0×0，
                 桌機版又貼在 Hero 底緣，lazy 判斷「不在畫面內」就一直不載。平常剛好擦邊載得到，
                 哀悼灰階一套上（img 自己有 filter）就不載了，桌機書法字整個不見。
                 手機版本來就一進頁面就載，改 eager 不多花流量。 */
              loading="eager"
              aria-hidden="true"
              /* **尺寸用「高度」鎖不是寬度**（廟方 2026-10-25「字大一點」）。
                 擋住它的從來不是左右而是上下：左邊到最左那尊神尊之間很寬（1280 時還有
                 480px），真正的上限是「字標下緣」到「Hero 底部收邊」那一段，而那一段
                 跟著視窗**高度**走、不跟寬度走。原本寫 `min(17vw,…)` 等於拿寬度去猜
                 高度，螢幕一矮就會頂到字標、一寬又長不大。
                 **`lg` 與 `xl` 是兩套擺法，不是同一套縮放**（廟方 2026-10-25「我希望這麼大」）。

                 `lg`（1024–1279）：留在字標**底下**、左緣對齊。那個寬度的神尊很靠左
                 （1024 時 x=319），往右挪反而擠掉寬度，所以維持原樣，高度受
                 `calc(85vh - 280px)` 限制（280 ＝ 拿掉「台北古亭」之後的字標下緣＋留白，
                 原本是 340）。

                 `xl`（1280 以上）：**移到字標右邊**（`left-32`，字標右緣只到 100px）。
                 一旦水平讓開，它就不必再受字標那條限制，可以從導覽列底下一路長到
                 Hero 收邊——這才是廟方圈的那個大小。寬螢幕的神尊也退得夠遠
                 （1920 時 x=939），放得下。

                 **`bottom-[max(14%,130px)]` 不是純百分比**：收邊是固定 128px 高，
                 用純百分比的話矮視窗會把書法的下襬推進收邊裡被洗淡（1366×640 實測
                 會進去 38px）。用 `max()` 讓它在矮視窗改用 130px，永遠停在收邊之上。

                 `max-w-[30vw]` 擋的是神尊：神尊的左緣會隨視窗移動，CSS 算不出來，
                 所以用一個量過的保守比例卡住，再靠實測確認（見 CLAUDE.md 那五個尺寸）。 */
              /* **用 `max-h` ＋ `max-w` 兩個上限，不要給固定 `h`。**
                 替換元素同時吃到「固定高度」與 `max-width` 時，瀏覽器會把寬度裁掉而
                 **高度照留——圖就被橫向壓扁**。2026-10-25 第一版就是這樣，1440 實測
                 長寬比 0.626、原圖是 0.728，窄了 14%，而且光看畫面看不太出來。
                 兩個都給上限、寬高都 auto，瀏覽器才會等比縮到框內。
                 **驗收要量長寬比**，不是只量有沒有疊到別人。 */
              /* **靠右貼著神尊，不是靠左**（廟方 2026-10-25：「要靠右，靠近神明，
                 最大，字就是背景圖」）。前幾版是 `left-10`／`xl:left-32` 靠左長，
                 結果字與神尊之間空一大片金箔，而廟方要的是字貼著神尊、佔滿左半邊。

                 **右緣直接算在神尊左緣前面 6px**。神尊那一組是**靠右**排的（不是置中），
                 尺寸全部以 `min(100vh, 110vw)` 為單位（見 `HERO_DEITIES` 的 `land:` 值）：

                     神尊左緣 = 100vw − 24px − 0.886 × min(100vh, 110vw)

                 所以 `right` ＝ `0.886 × min(100vh,110vw) + 30px`（24 ＋ 6 的留白）。
                 這條式子在 1024×768／1280×800／1280×1024／1440×900／1920×1080／
                 1366×640 六個尺寸上都準（319／547／349／618／939／774）。
                 **神尊的大小跟著視窗高度走，拿 `vw` 猜必然失準**——1280×1024 的神尊
                 左緣是 349、1280×800 是 547，之前用 vw 的版本在那裡疊到神尊
                 84,463px²，而四個常見尺寸全都正常。**驗收一定要測同寬不同高那一組。**

                 **`z-0` 是關鍵，不是隨便挑的**（廟方 2026-10-25：「像神尊碰到漸層一樣」）。
                 Hero 底部那道收邊（`.hero-bottom-fade`）的 z-index 是 `auto`，而
                 **有 z-index 的定位元素一律畫在 auto 之上**——所以之前寫 `z-[5]` 時，
                 書法是畫在收邊**上面**的，往下長只會被 `overflow:hidden` 切出一條硬邊，
                 不會化掉。改成 `z-0` 之後，它與收邊同屬一層、照 DOM 順序畫
                 （書法在前、收邊在後），收邊就蓋得到它——於是下襬自然化進紙裡，
                 跟金箔底一樣。這才是「碰到漸層」。
                 **神尊是另一回事**：那一層是 `z-10`，畫在收邊之上，它們的下襬會淡出
                 是因為**圖檔本身就做了淡出**（見 2026-09-02 的 changelog），
                 不是被這道收邊蓋的。兩者的機制不同，不要混在一起想。
                 字標是 `z-20`，仍然畫在書法之上（廟方要的「字就是背景圖」）。
                 **上緣仍留在導覽列底下（70px）不往上吃**：導覽列是白字，壓在白色的
                 筆畫上會讀不到——背景歸背景，不能吃掉導覽列。

                 `max-w` 擋的是「左邊跑出畫面」，外面包 `max(0px, …)`：極端直立視窗
                 （實測 1100×1200）算出來是負的，而**負的 max-width 是無效宣告、整條
                 會被丟掉**＝完全沒有上限，剛好是最糟的結果；包起來就退化成不顯示。 */
              /* **手機與桌機是兩套擺法**（廟方 2026-10-25：「手機也要有」「神尊可以遮到」）。
                 手機沒有「神尊左邊」那塊空間——三尊橫跨整個寬度（x −6 到 381），
                 字標下緣 151 到神尊頂端 372 之間只有 221px。但廟方說**神尊可以蓋過去**，
                 所以不必整幅塞進那條空檔：擺大一點、讓下襬自然沉到神尊後面
                 （書法是 `z-0`、神尊是 `z-10`，本來就會被擋住），露出來的上面那截
                 反而像字從神尊後面長出來。
                 手機是**置中**的（廟方 2026-10-25「字，也是大一點，置中」），
                 所以用 `left-1/2 -translate-x-1/2`。
                 **桌機那組要把這兩個都關掉（`lg:left-auto lg:translate-x-0`）**：
                 絕對定位的替換元素同時給了 `left` 與 `right` 時 `right` 會被忽略——
                 不關 `left`，桌機「右緣貼著神尊」整個失效；不關 `translate`，
                 整幅會再往左位移一半的寬度。兩者在畫面上都只是位置怪，不會報錯。 */
              /* **`md`（768–1023）是「桌機但沒有全螢幕」那一檔，不能照用手機的尺寸**
                 （2026-10-30 廟方：「桌機，不再全螢幕時，背景書法應該要再大一點」）。
                 把視窗從全螢幕縮回來，寬度常常落在 800–1000，`lg` 那套靠右貼神尊的
                 擺法還沒生效，就整個退回手機的 `min(52vh,430px)`——實測 850×580 只有
                 220×302，在那麼大的一片金箔上像一張貼紙。

                 **只能往下長，不能往上。** 同一次實測：上緣已經在 y=81，而導覽列佔 70px，
                 再往上就會壓到導覽列的白字（白墨壓白字，本檔記過金底白字只有 3.17:1）。
                 所以下緣直接收到 0、高度上限給滿 `100vh - 70px`——**垂直方向與 `lg`
                 完全同一套**（兩檔的差別只剩水平擺法：`lg` 靠右貼神尊，`md` 維持置中）。
                 850×580 實測 220×302 → **371×510**，佔到視窗高度的 88%。

                 **不設 px 上限、也不怕被神尊蓋住**（2026-10-30 廟方：「書法字要大才有氣勢，
                 被神尊遮住都沒關係」）。第一版還留了 560px 的上限怕平板直立太大，
                 廟方直接否掉了——它是背景不是插圖，露出來的那截夠大才有氣勢。
                 擋住的部分本來就會沉到神尊後面（書法 `z-0`、神尊 `z-10`）。
                 下襬沉進底部那道收邊被洗淡也是**刻意的**，與 `lg` 的 `bottom-0` 同一個效果。

                 **`md` 也不要置中，要從字標右邊起算**（2026-10-30 廟方：「這種螢幕尺寸，
                 書法就要靠左邊，因為左邊還有空間」）。窗一矮，書法的寬度是被**高度**
                 決定的（高 × 0.728），置中就會在左邊留一條空的金箔：875×592 實測書法
                 左緣 247，而字標「和聖壇」右緣只到 100——中間 147px 整片空著。
                 所以改成 `md:left-[120px]`：**120 是字標右緣 100 再留 20px**，
                 而字標是固定字級（`sm:text-6xl`），在整個 `md` 區間都是同一個數字。
                 刻意不與字標水平重疊，白墨壓白字那一題就不會發生（本檔上面那條）。

                 **`md:max-w-[calc(100vw-140px)]` 是配套，不能省**：靠左之後寬度不再是
                 置中那樣兩邊均分，窄一點的 `md`（768）書法本來就幾乎佔滿整個寬度
                 （660／768），再從 120 開始就會超出右邊 12px 被 `overflow-hidden` 切掉。
                 夾住之後它就變成「從字標右邊一路鋪到離右緣 20px」，高視窗吃寬度、
                 矮視窗吃高度，兩邊都不會出框。 */
              className="block absolute z-0 w-auto h-auto
                         left-1/2 -translate-x-1/2 bottom-[34%]
                         max-h-[min(52vh,430px)] max-w-[86vw]
                         md:left-[120px] md:translate-x-0 md:bottom-0
                         md:max-h-[calc(100vh_-_70px)] md:max-w-[calc(100vw_-_140px)]
                         lg:left-auto lg:translate-x-0 lg:bottom-0
                         lg:right-[calc(0.886*min(100vh,110vw)_+_30px)]
                         lg:max-h-[calc(100vh_-_70px)]
                         lg:max-w-[max(0px,calc(100vw_-_0.886*min(100vh,110vw)_-_40px))]
                         drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)] drop-shadow-[0_3px_12px_rgba(0,0,0,0.45)]"
            />
          </picture>
        )}

        {/*
          字標組（`?hero=lockup`）。把左邊那 43% 的空白填上「這是誰、我能做什麼」。
          **不是裝飾是內容**：原本首屏只有一個佔寬 4.7% 的角落字標、零顆按鈕，
          信眾看完第一屏仍然不知道能在這裡做什麼。

          **刻意放 absolute 不進那個 flex 容器**：那個容器是為了「按鈕欄與神尊互相避讓」
          設計的（見下面那段註解），而字標組在手機上要在神尊**上方**、桌機要在**左側**，
          跟原本按鈕欄的 order 規則剛好相反。硬塞進去要改動那一整套 order／flex-1 的
          平衡，而那是踩過平板直立被裁 144px 才調出來的。

          桌機垂直置中在左半部、手機貼上緣（神尊從 y=342 起算，上面放得下）。
          金箔牆上用白字不用金字——金字壓在金箔上等於沒有字（同 hero-title 那條）。
        */}
        {'lockup' in HERO && (
          <div
            className="hero-lockup absolute z-30 left-5 sm:left-10 top-6 land:top-1/2 land:-translate-y-1/2 max-w-[17rem] sm:max-w-[22rem] land:max-w-[26rem]"
            style={{ color: 'dark' in HERO ? '#F0D9A4' : '#FFFFFF' }}
          >
            {/*
              **桌機要直式**（廟方 2026-10-20：「桌機看和聖壇，字還是要直式，比較古典美」）。
              手機維持橫式：直排三個字加上去會吃掉 200px 以上的高度，而手機的首屏
              本來就要塞下字標、說明、兩顆按鈕與三尊神明。
              `land:` 不是 `sm:`——平板直立的首屏跟手機一樣是高窄的，用寬度切會讓
              直立的 iPad 也走直排（同下面神尊那一欄用 land: 的理由）。
            */}
            <h1 className="font-serif font-bold text-5xl sm:text-6xl land:text-7xl tracking-[0.16em] land:tracking-[0.25em] land:[writing-mode:vertical-rl] land:[text-orientation:upright] drop-shadow-[0_2px_10px_rgba(0,0,0,0.55)]">和聖壇</h1>
            <div aria-hidden="true" className="mt-4 sm:mt-5 w-14 sm:w-20 border-t-2" style={{ borderColor: 'dark' in HERO ? 'rgba(240,217,164,.75)' : 'rgba(255,255,255,.75)' }} />
            <p className="mt-4 font-serif text-base sm:text-xl tracking-[0.2em] [text-shadow:0_1px_4px_rgba(0,0,0,0.8)]">台北古亭　主祀天上聖母</p>
            <p className="mt-1.5 text-sm sm:text-base tracking-[0.1em] opacity-85 [text-shadow:0_1px_4px_rgba(0,0,0,0.8)]">創立於民國 73 年</p>
            <div className="mt-6 sm:mt-8 flex flex-wrap gap-3">
              {/* 主按鈕沿用 .btn-sutra（磁青底泥金字）：金底按鈕在金箔牆上會埋進背景，
                  那是 2026-10 已經換過一次的結論，不要走回去 */}
              <button
                onClick={() => navTo({ id: 'booking', label: '預約問事', kind: 'page' })}
                className="btn-sutra px-7 py-3 font-bold tracking-wider whitespace-nowrap transition-transform hover:scale-105"
              >
                預約問事
              </button>
              <button
                onClick={() => navTo({ id: 'bulletin', label: '最新活動', kind: 'section' })}
                className="hero-ghost px-7 py-3 font-bold tracking-wider whitespace-nowrap transition-transform hover:scale-105"
              >
                最新活動
              </button>
            </div>
          </div>
        )}

        {/* Hero 前景：行動按鈕與三尊神明放在同一個 flex 容器裡，讓瀏覽器自己算避讓。
            神明的寬度是由 vh 高度推出來的，用 vw 寫死按鈕位置在平板尺寸會夾在
            兩者之間、兩邊都撞到；交給 flex 就不必猜。
            **切換用 `land:` 而不是 `sm:`**（＝寬度 ≥640px 且視窗是橫的，定義見
            tailwind.config.cjs）。用寬度切會讓所有 iPad 直立的按鈕被推出畫面左緣：
            神明欄寬度由 min(98vh, 107.8vw) 推出，直立時算出來比視窗還寬，而它是
            shrink-0、按鈕欄是 flex-1。實測 820×1180 被裁 144px（按鈕全寬 223px）。
            直排（含所有直立平板）：神明在上、按鈕在下，兩者都水平置中。
                          直排時 items-* 控制的是水平對齊，所以置中要寫 items-center。
            橫排：神明佔右側自然寬度，按鈕落在左側、與宮壇名同一條左邊界（pl-10 對齊
                          標題的 left-10），形成「左上宮壇名 → 左下按鈕 → 右側神明」的三角。
                          橫排時 items-* 變成垂直對齊，改回 items-end 讓神明貼齊底部。
                          LINE 浮動鈕在 Hero 期間收起，所以按鈕可以直接沉到底部，不必再上抬。 */}
        {/* 這一層刻意**不給 z-index**。原本是 z-20，等於把「按鈕」與「神尊」關進同一個
            堆疊脈絡——手機版要讓煙插到神尊前面、又要留在按鈕後面時就辦不到（脈絡內的
            z 值出不去）。拆成子元素各自宣告：神尊 z-10、按鈕 z-30，煙在 index.html 是
            桌機 z-10、手機 z-25，剛好夾在中間。 */}
        <div className="absolute inset-0 pointer-events-none flex flex-col justify-end items-center land:flex-row land:items-end">
          {/* 直排原本是為了讓「傾斜提示」疊在報名鈕正上方。那顆提示鈕已移除
              （陀螺儀效果 2026-09-02 下架），版面保持不變：只有一個子元素時
              flex-col 的呈現與原本相同，之後要再加東西也還有位置。 */}
          {/* 收件結束時整欄不渲染，而不是渲染一個空的 div——空的 div 仍然吃掉
              sm:flex-1 的那一半寬度，神明會被擠到只剩右半邊。 */}
          {FAHUI_SIGNUP_OPEN && (
            <div className="hero-actions relative z-30 order-2 land:order-none w-full land:w-auto land:flex-1 flex flex-col items-center gap-3 land:items-start pb-8 land:pb-0 land:pl-10 land:mb-16">
              <button
                onClick={openFahui}
                // 配色見 index.html 的 .btn-sutra：龍藏經的磁青底＋泥金字＋雙金界欄。
                // 先前的金底按鈕與 Hero 的金色織錦同色系，等於埋進背景。
                className="hero-primary btn-sutra pointer-events-auto px-10 py-4 font-bold transition-all transform hover:scale-105 flex items-center justify-center gap-2 text-lg tracking-wider whitespace-nowrap"
              >
                <ClipboardList className="w-5 h-5" />
                報名普渡法會
              </button>
            </div>
          )}

          {/* 三尊神明：彼此底部對齊，像同壇並列。陣列順序＝畫面由左到右。
              手機用 order-1 排到按鈕上方；桌機回到 DOM 順序，落在按鈕右側。
              留空陣列則整區不渲染，按鈕會自動回到整個 Hero 的水平中央。 */}
          {HERO_DEITIES.length > 0 && (
            /* 每尊各自往下沉多少寫在 HERO_DEITIES 的 drop，不再由這一層統一控制——
               階梯感就是靠三個不同的沉沒量做出來的。
               桌機沉出去的部分由 Hero 的 overflow-hidden 裁掉；
               手機的神明上方還有按鈕在下面，所以這一層自己 overflow-hidden＋固定高度，
               否則沉下去的部分會壓到報名鈕。 */
            <div className="hero-deity-stage relative z-10 order-1 land:order-none shrink-0 w-full h-[121vw] max-h-[64vh] overflow-hidden land:w-auto land:h-auto land:max-h-none land:overflow-visible flex items-end justify-center land:justify-start land:pr-6 mb-4 land:mb-0">
              <div className="hero-aura" aria-hidden="true" />
              {HERO_DEITIES.slice(0, 3).map((d, i) => (
                // 以「高」為主、「寬」只是防呆上限：神像是直式，高度決定氣勢。
                // 負左邊距讓三尊彼此交疊，像同壇並列而不是三張圖並排。
                // <picture>：WebP 省一半流量，舊 Safari 退回調色盤 PNG，兩者只會下載其中一個。
                <picture
                  key={d.src}
                  className={`mourning-keep hero-deity hero-deity-${i + 1} ${d.drop} ${d.layer} ${d.gap ?? ''}`}
                >
                  <source srcSet={d.src} type="image/webp" />
                  <img
                    src={d.fallback}
                    alt={d.name}
                    // 三尊都在首屏，一律 eager：lazy 會讓後兩尊晚一拍才浮出來，
                    // 看起來像破圖補上去的。只有優先權分高低，讓主角那尊先到。
                    loading="eager"
                    decoding="async"
                    fetchPriority={d.priority ? 'high' : 'auto'}
                    className={`w-auto object-contain object-bottom drop-shadow-2xl ${d.size}`}
                  />
                </picture>
              ))}
            </div>
          )}
        </div>

        {/* Hero 左側的社群圖示列已移除（畫面留給三尊神明）。
            社群連結仍在頁尾，由後台「社群帳號設定」控制。 */}

        {/* 輪播圓點已隨輪播照片一起移除 */}

        {/* 遷址募款入口（2026-11-21 廟方：「首頁 hero 要不要加一個按鈕導引去遷址募款頁」）。
            **絕對定位、z-30**：不進 hero-actions 那一格（法會報名用的，會把神尊與書法擠動），
            版面一個像素都不動。手機在神尊腳下置中、桌機在左下角書法淡出的地方。
            深底泥金字（.btn-sutra）：金箔牆上白字只有 3.17:1。不加動畫（hero 動態已被否決四次）。 */}
        <button
          type="button"
          onClick={() => goToPage('relocation')}
          aria-label="遷址募款：護持和聖壇道場遷址"
          className="hero-reloc absolute z-30 bottom-5 left-1/2 -translate-x-1/2 lg:left-10 lg:translate-x-0 lg:bottom-10 whitespace-nowrap"
        >
          <span>
            <span className="rl-eyebrow">和聖壇道場遷址</span>
            <span className="rl-title">護持遷址募款</span>
          </span>
        </button>

        {/* 底部的倒三角切角已移除，改成平的收邊：
            用一道極短的漸層讓織錦自然過渡到下一段的米白，不做幾何造型。 */}
        <div
          /* 環島專區期間（12/21～1/24）Hero 下面接的是海：直接淡進海色，中間不夾一段米色（2026-12-18 廟方） */
          className={`hero-bottom-fade absolute bottom-0 inset-x-0 pointer-events-none${tourDay ? ' tour-hero-fade' : ''}`}
          /* **深色底要更長的淡出。** 128px 從靛藍直接收到純白，在交界處是一道
             很明顯的亮帶（廟方對青花版反映過「hero 與下一區塊間隔有點突兀」）；
             金箔牆本來就接近米色，128px 綽綽有餘。 */
          style={{
            '--hero-fade-rgb': tourDay ? TOUR_SEA_RGB : HERO_FADE_RGB,
            ...('dark' in HERO ? { '--hero-fade': '224px' } : {}),
          } as React.CSSProperties}
        />
      </section>

{/* ── 進香回顧影片（廟方 2026-10-24 提供）──
          **刻意不放進 Hero。** 廟方問的是「hero 左邊的空間可不可以放」，桌機確實空著
          （量過：字標右緣 100px 到最左那尊濟公的 547px 之間有 447×550 的空白），
          但手機上沒有那個空間——三尊神尊橫跨整個寬度（x −6 到 381），
          字標下緣 151px 到神尊頂端 372px 之間只剩一條 221px 高的橫帶，
          而 16:9 的影片在 375px 寬就是 193px 高，等於**整個卡死在主神的冠帽上面**。
          何況 Hero 這一支換過三輪才定在「不動」（見 CLAUDE.md），
          放一顆播放鈕上去是往反方向走。
          所以改放在 Hero 正下方：捲一下就看到，是「首頁最上面」的誠實版本，
          而且不必動 Hero 那層已經調好的疊放順序。
          手機量到整區約 430px（0.53 屏），首頁 7,605 → 8,035px。 */}
      {tourDay && (
        <section id="home-tour" aria-label="2027 承心環島"
          /* -mt-px：Hero 高度有小數時交界會透出一條 1px 的亮線，往上蓋住一像素 */
          className="relative -mt-px">
          <Suspense fallback={<div className="h-[900px] md:h-[700px]" style={{ backgroundColor: '#90ccb8' }} aria-hidden="true" />}>
            <HomeTour day={tourDay} onOpen={() => goToPage('islandTour')} onCleanup={() => goToPage('cleanup')} />
          </Suspense>
        </section>
      )}
      {page === 'home' && !mourningOrder && storyVideoSection}

      {/* Bulletin Section (公佈欄)。ENABLE_BULLETIN 關閉時整區不渲染 */}
      {ENABLE_BULLETIN && (
      <section id="bulletin" className={`py-10 sm:py-20 ${mourningOrder ? 'bg-temple-bg' : 'bg-white'} relative overflow-hidden`}>
        {/* 龍在鳳之上——這是首頁 Hero 之後的第一個區塊 */}
        <PatternMedallion motif="dragon" side="r" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="sr sr-up text-center mb-12">
            <h2 className="text-temple-red font-serif text-lg font-bold tracking-widest mb-2 flex items-center justify-center gap-3">
              <span className="w-8 h-1 bg-temple-gold" />
              壇務公告
              <span className="w-8 h-1 bg-temple-gold" />
            </h2>
            <h3 className="text-4xl font-bold text-temple-dark font-serif">最新活動</h3>
            <div className="flex items-center justify-center gap-3 mt-3 mb-2">
              <span className="w-12 h-px bg-temple-gold/70" />
              <span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" />
              <span className="w-12 h-px bg-temple-gold/70" />
            </div>
          </div>

          {/* 首頁只放精選：置頂的全列，其餘取最新 5 則。
              **分類篩選移到 /bulletins**——首頁只有幾則，篩下去常常是空的，
              那顆篩選鈕在這裡只是多一排要讀的東西（廟方 2026-10-11 要求精簡）。 */}
          {homeBulletins.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <Megaphone className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p className="text-lg">目前沒有公告</p>
            </div>
          ) : (
            <>
              {/*
                有海報的走輪播（2026-10-30 廟方：「要讓他凸顯，而不是點縮小圖才看到大圖」）。
                廟方的海報已經統一成 3:2，所以放進 banner 不必裁——理由與量測見 BulletinBanners。

                **banner 這一排在桌機要比下面的內文寬（`lg:max-w-6xl`）。**
                改成四則之後桌機是四欄，塞在原本的 `max-w-4xl`（896px）裡每張只剩
                209×140，海報上的字整個看不到——等於又回到縮圖。放寬到 6xl 之後是
                273×182，與改版前三欄的 285×190 幾乎一樣大，而且一列放得下四則。
                **下面的內文與卡片維持 `max-w-4xl`**：那是閱讀寬度，1152px 的中文內文太長。
              */}
              <div className="sr sr-up max-w-4xl lg:max-w-6xl mx-auto">
                <BulletinBanners
                  items={homeBulletins.filter(b => b.imageUrl)}
                  onOpen={(b) => {
                    const opening = expandedBulletin !== b.id;
                    setExpandedBulletin(opening ? b.id : null);
                    if (opening) setBulletinScrollTick(t => t + 1);
                  }}
                />
              </div>
              <div className="max-w-4xl mx-auto">

              {/* 點開的那一則只顯示內文與按鈕，**不再印一次海報**——上面那張 banner
                  就是大圖了，再印一次是同一件事講兩次（同全站那條原則）。 */}
              {(() => {
                const sel = homeBulletins.find(b => b.id === expandedBulletin && b.imageUrl);
                if (!sel) return null;
                return (
                  // scroll-mt：捲過來時留出固定頁首的高度，標題才不會被頁首蓋住
                  <div ref={bulletinDetailRef} className="mt-5 scroll-mt-24 rounded-2xl border border-temple-gold/30 bg-temple-bg/60 p-5">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <h4 className="font-serif font-bold text-lg text-temple-dark leading-snug">{sel.title}</h4>
                      <button
                        type="button"
                        onClick={() => setExpandedBulletin(null)}
                        aria-label="收合這則公告"
                        className="tap shrink-0 text-gray-400 hover:text-temple-red transition-colors"
                      >
                        <X className="w-5 h-5" aria-hidden="true" />
                      </button>
                    </div>
                    <BulletinBody content={sel.content} />
                    {sel.linkedService && (
                      <button
                        type="button"
                        onClick={() => openServiceFromBulletin(sel.linkedService!, sel.linkedEventId)}
                        className="tap mt-4 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full
                          bg-temple-red text-white text-sm font-semibold hover:bg-[#5C4310] transition-colors"
                      >
                        {SERVICE_CTA[sel.linkedService] ?? '前往登記'} →
                      </button>
                    )}
                  </div>
                );
              })()}

              {/* 還沒有形象圖的衍生卡（目前是誦經祈福）維持原本的卡片：它們本來就是
                  純文字、很矮，硬塞進輪播只會變成一塊空白的色塊。
                  廟方哪天生了圖，只要在 derivedBulletins 的 SERVICE_POSTER 補一行，
                  它自己就會跑到上面的輪播去。 */}
              {homeBulletins.some(b => !b.imageUrl) && (
                <div className="space-y-4 mt-6">
                  {homeBulletins.filter(b => !b.imageUrl).map((bulletin, bi) => (
                    // 進場包在外層：卡片本身有 transition-all，直接把 .sr 掛在卡片上
                    // 會被它的 150ms 覆蓋掉，變成快閃而不是緩緩浮起。
                    <div key={bulletin.id} className={`sr sr-up ${['', 'sr-d1', 'sr-d2'][Math.min(bi, 2)]}`}>
                      <BulletinCard
                        bulletin={bulletin}
                        open={expandedBulletin === bulletin.id}
                        onToggle={() => setExpandedBulletin(expandedBulletin === bulletin.id ? null : bulletin.id)}
                        onService={openServiceFromBulletin}
                      />
                    </div>
                  ))}
                </div>
              )}
              </div>
            </>
          )}

          {/* 還有更多就給入口。**數字要講出來**——「查看全部公告」看不出值不值得點，
              「還有 12 則」才有。少於等於上限時整顆不出現，不要給一個點進去沒有新東西的連結 */}
          {feedBulletins.length > homeBulletins.length && (
            <div className="text-center mt-10">
              <button
                type="button"
                onClick={() => goToPage('bulletins')}
                className="inline-flex items-center gap-2 px-7 py-3 rounded-full border border-temple-gold/60 text-temple-dark font-medium hover:bg-temple-gold/10 transition-colors"
              >
                查看全部公告（還有 {feedBulletins.length - homeBulletins.length} 則）
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </section>
      )}
      {/* 哀悼期間影片排在最新活動之後（見 mourningOrder） */}
      {page === 'home' && mourningOrder && storyVideoSection}

{/* About Section */}
      <section id="about" className="py-10 sm:py-20 bg-temple-bg relative overflow-hidden">
        {/* 這一段的照片在**左**邊，團紋放左邊會整個被照片蓋住（照片是不透明的）。
            團紋要挑比較空的那一側，見 PatternMedallion 的檔頭——文字那一側才透得出來。
            下面的「遷址緣起」照片在右，所以那一段反過來放左邊。 */}
        <PatternMedallion motif="phoenix" side="r" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid md:grid-cols-2 gap-8 md:gap-12 items-center">
            {/* 三層各司其職，不能疊在同一個元素上：
                外層 .sr 進場（transform 由 CSS 控制）、中層 .sr-figure 視差（transform 由 JS 每次捲動寫入）、
                內層才是照片與金框。兩個 transform 寫在同一層會互相蓋掉，效果只會剩一個。 */}
            <div className="sr sr-left">
              <div className="sr-figure">
                <div className="relative">
                  <div className="absolute -top-4 -left-4 w-full h-full border-4 border-temple-gold rounded-lg z-0"></div>
                  {aboutImageUrl ? (
                    <SiteImg
                      src={aboutImageUrl}
                      sizes="(max-width: 767px) 100vw, 560px"
                      alt="和聖壇介紹"
                      className="relative z-10 rounded-lg shadow-2xl w-full h-48 sm:h-[500px] object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    // 同尺寸佔位：還沒決定要載哪一張時先撐住高度，避免版面跳動
                    <div className="relative z-10 rounded-lg shadow-2xl w-full h-48 sm:h-[500px] bg-temple-gold/10" aria-hidden="true" />
                  )}
                </div>
              </div>
            </div>
            {/* 文字欄反向位移：與照片相反方向、較小幅度，兩層的速度差就是視差 */}
            <div className="sr-counter">
              <h2 className="sr sr-up text-temple-red font-serif text-lg font-bold tracking-widest mb-2 flex items-center gap-3">
                <span className="w-8 h-1 bg-temple-gold" />
                關於和聖壇
              </h2>
              {/* 標題與內文取自後台「關於我們」第一個顯示中的段落（與 /about 同一份資料）。
                  還沒載入或後台是空的時候，退回下面寫死的保底文案，不會開天窗。 */}
              <h3 className="sr sr-up sr-d1 balance-text text-3xl sm:text-4xl font-bold text-temple-dark mb-2 font-serif leading-snug">
                {aboutLead?.heading || '心中有善不畏苦；家有溫暖路有光。'}
              </h3>
              <div className="sr sr-up sr-d1 flex items-center gap-3 mt-2 mb-6">
                <span className="w-8 h-px bg-temple-gold/70" />
                <span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" />
                <span className="w-20 h-px bg-temple-gold/70" />
              </div>
              {/* 手機只顯示 4 行，完整的在 /about（2026-12-07 首頁縮短） */}
              <p className="sr sr-up sr-d2 text-gray-600 mb-6 sm:mb-8 leading-relaxed text-lg line-clamp-4 sm:line-clamp-none">
                {renderInline(
                  splitParagraphs(aboutLead?.body || '')[0]
                  || '和聖壇創立近四十年，秉持著天上聖母傳道的精神。我們深信，心中有善不畏苦；家有溫暖路有光。信仰不止於燒香祈福，更是落實於日常的為人處世。以信仰安頓身心，以善念引領前行，將媽祖的教誨實踐於生活之中，讓慈悲與善念一路延續。'
                )}
              </p>

              {/* 還沒載入就整塊不畫（見 aboutFacts 的註解）。不留佔位骨架是因為
                  這一區下面還有按鈕，留一塊空白反而讓版面跳兩次 */}
              {/*
                **兩張數字卡都是連結**（2026-10-30 廟方：「80+ 祀奉神尊應該加一個連結去看
                祀奉神尊頁，1984 建壇年份也要連結去關於我們頁」）。
                這兩個數字本來就是「還有更多可以看」的提示，底下卻只有一顆「更多」，
                信眾看到 80+ 想知道是哪 80 尊時沒有地方可以按。

                **目的地由標籤推，不是寫死位置。** 這兩筆是後台 `about_facts` 來的，
                廟方隨時會改字；用 fact1／fact2 的順序綁死，哪天他們對調就會指錯頁。
                認「神尊」兩個字 → 神尊頁，其餘 → 關於我們（這一段本來就是關於我們的摘要，
                落在那裡永遠說得通）。

                **不另外加「看全部神尊 ›」那種字**：標籤已經寫著祀奉神尊，再寫一次是
                同一件事講兩遍。可按這件事交給整張卡的游標、hover 與那個箭頭去講。
              */}
              <div className="grid grid-cols-2 gap-6">
                {(aboutFacts ? [[aboutFacts.fact1Value, aboutFacts.fact1Label], [aboutFacts.fact2Value, aboutFacts.fact2Label]] : []).map(([value, label], fi) => {
                  const target: SitePage = String(label).includes('神尊') ? 'deitiesAll' : 'about';
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => goToPage(target)}
                      aria-label={`${label} ${value}，看${target === 'deitiesAll' ? '祀奉神尊' : '關於我們'}`}
                      className={`tap sr sr-up ${fi === 0 ? 'sr-d2' : 'sr-d3'} group block w-full text-left bg-white p-6 rounded-lg shadow-md border-l-4 border-temple-gold hover:shadow-lg hover:bg-temple-gold/5 transition-all`}
                    >
                      <span className="text-4xl font-bold text-temple-red font-serif block mb-2">{value}</span>
                      <span className="text-gray-500 inline-flex items-center gap-1">
                        {label}
                        <ChevronRight className="w-4 h-4 text-temple-gold group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* 首頁這段是摘要，完整沿革與照片在 /about */}
              <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                onClick={() => goToPage('about')}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full border border-temple-gold/60 text-temple-red hover:bg-temple-gold/10 transition-colors"
              >
                更多
                <ChevronRight className="w-4 h-4" />
              </button>
              {/* 首頁到「認識媽祖」的入口（2026-12-07 強化媽祖 AI SEO）：**要用真的 <a href>**，
                  爬蟲只跟 href 走，button 的 onClick 它看不到；點擊仍走 SPA 換頁 */}
              <a
                href="/mazu"
                onClick={e => { e.preventDefault(); goToPage('mazu'); }}
                className="mourning-keep inline-flex items-center gap-2 px-6 py-2.5 rounded-full border border-temple-gold/60 text-temple-red hover:bg-temple-gold/10 transition-colors"
              >
                認識媽祖
                <ChevronRight className="w-4 h-4" />
              </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 和聖壇的足跡：照片夾在曬衣繩上（2026-12-06 試作，見 components/PhotoMemories.tsx） */}
      <Suspense fallback={null}><PhotoClothesline /></Suspense>

{/* Deities Section */}
      <section id="deities" className="py-10 sm:py-20 bg-white relative overflow-hidden">
        {/* 神尊是置中的卡片格狀排列，兩側一樣空；放左邊是為了不讓公告、關於、神尊
            連著三段都落在右邊，變成一條直的 */}
        <PatternMedallion motif="dragon" side="l" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="sr sr-up text-center mb-12">
            <h2 className="text-temple-red font-serif text-lg font-bold tracking-widest mb-2 flex items-center justify-center gap-3">
              <span className="w-8 h-1 bg-temple-gold" />
              神尊介紹
              <span className="w-8 h-1 bg-temple-gold" />
            </h2>
            <h3 className="text-4xl font-bold text-temple-dark font-serif">祀奉神尊</h3>
            <div className="flex items-center justify-center gap-3 mt-3 mb-2">
              <span className="w-12 h-px bg-temple-gold/70" />
              <span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" />
              <span className="w-12 h-px bg-temple-gold/70" />
            </div>
          </div>
          {deityHalls.length > 0 && (
            // 殿別篩選手機不顯示（2026-12-07 首頁縮短：手機只放兩尊，篩選沒有意義，完整篩選在 /deities）
            <div className="hidden sm:flex flex-wrap justify-center gap-2 mb-8">
              {/* 切換殿別要把展開數量歸零，否則從 12 尊的殿切到 3 尊的殿，
                  「更多」的剩餘數會算成負值、按鈕該收卻不收 */}
              <button
                onClick={() => { setSelectedHall(null); setDeityShown(DEITY_PAGE); }}
                className={`px-4 py-2 rounded-full text-sm font-medium border transition-all ${
                  selectedHall === null
                    ? 'bg-temple-red text-white border-temple-red shadow-md'
                    : 'bg-white text-gray-600 border-gray-300 hover:border-temple-red/50 hover:text-temple-red'
                }`}>
                全部
              </button>
              {deityHalls.map(h => (
                <button key={h.id}
                  onClick={() => { setSelectedHall(h.id); setDeityShown(DEITY_PAGE); }}
                  className={`px-4 py-2 rounded-full text-sm font-medium border transition-all ${
                    selectedHall === h.id
                      ? 'bg-temple-red text-white border-temple-red shadow-md'
                      : 'bg-white text-gray-600 border-gray-300 hover:border-temple-red/50 hover:text-temple-red'
                  }`}>
                  {h.name}
                </button>
              ))}
            </div>
          )}
          {(() => {
            const filteredDeities = selectedHall
              ? deities.filter(d => d.hallId === selectedHall)
              : deities;
            // 一次只顯示 DEITY_PAGE 尊，按一次「更多」再展開一批（不收合，符合逐步瀏覽的直覺）
            const shownDeities = filteredDeities.slice(0, deityShown);
            const remaining = filteredDeities.length - shownDeities.length;
            return filteredDeities.length > 0 ? (
            <>
            {/* 手機兩欄：一欄時一張卡 628px（3:4 照片 455 ＋ 文字 171），四張就是 2,584px、
                整個區塊佔掉首頁 26%。兩欄之後照片縮到約 207px，同樣四尊少掉約 1,700px。
                桌機本來就是四欄一列，lg 以上一個像素都沒變。 */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 sm:gap-8">
              {shownDeities.map((deity, di) => (
                // 只做進場（逐張錯開），**不要加視差**。
                // 曾經給單數欄 30px 的視差做高低錯落，結果捲動時四張卡上緣會差到 18px，
                // 廟方看到的是「牌卡沒有排整齊」——整齊的網格比錯落的動態重要。
                // 卡片高度靠 grid 的 stretch ＋ 內層 h-full 撐成等高，不要拿掉 h-full。
                // 手機只放前兩尊（一列），其餘看「看全部神尊」（2026-12-07 廟方：首頁過長）
                <div key={deity.id} className={di >= 2 ? 'hidden lg:block' : undefined}>
                  <DeityCard deity={deity} index={di} compact />
                </div>
              ))}
            </div>
            {/*
              「更多」改成換到 /deities 完整頁，不再一次展開四尊。
              舊做法尊數一多就把首頁灌爆，使用者捲很久也回不到別的區塊；
              而且展開的內容沒有自己的網址，分享不出去、Google 也看不到。
            */}
            {remaining > 0 && (
              <div className="text-center mt-10">
                <button
                  onClick={() => goToPage('deitiesAll')}
                  className="inline-flex items-center gap-2 px-8 py-3 rounded-full border border-temple-gold/60 text-temple-red font-medium hover:bg-temple-gold/10 hover:border-temple-gold transition-all"
                >
                  看全部神尊
                  <span className="text-sm text-gray-500">（共 {filteredDeities.length} 尊）</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
            </>
            ) : (
              <p className="text-center text-gray-400">{deities.length === 0 ? '載入中...' : '此殿尚無神明'}</p>
            );
          })()}
        </div>
      </section>

      {/* ── 遷址募款（首頁摘要）──
          內容取自後台「遷址募款」第一個顯示中的段落，與 /relocation 同一份資料。
          版型比照「關於和聖壇」，但不放數字卡——那兩張是關於我們專屬的。
          後台還沒有任何段落時整區不渲染，首頁不會出現空殼。 */}
      {relocationLead && !homeVideo && (
      <section id="relocation-intro" className="py-10 sm:py-20 bg-white relative overflow-hidden">
        <PatternMedallion motif="phoenix" side="l" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          {/* 照片在右、文字在左，與上方「關於和聖壇」左右相反，版面才不會一成不變 */}
          <div className={`grid gap-12 items-center ${relocationLead.imagePath ? 'md:grid-cols-2' : ''}`}>
            {relocationLead.imagePath && (
              // 照片在右，所以從右邊滑入；進場與視差一樣分成兩層（同「關於和聖壇」）
              <div className="sr sr-right md:order-2">
                <div className="sr-figure">
                  <div className="relative">
                    <div className="absolute -top-4 -left-4 w-full h-full border-4 border-temple-gold rounded-lg z-0" aria-hidden="true" />
                    <SiteImg
                      src={getSiteImagePublicUrl(relocationLead.imagePath)}
                      sizes="(max-width: 767px) 100vw, 560px"
                      alt={relocationLead.heading || '遷址'}
                      loading="lazy"
                      className="relative z-10 rounded-lg shadow-2xl w-full h-64 sm:h-[500px] object-cover"
                    />
                  </div>
                </div>
              </div>
            )}
            <div className={`sr-counter ${relocationLead.imagePath ? 'md:order-1' : 'max-w-3xl mx-auto text-center'}`}>
              <h2 className="sr sr-up text-temple-red font-serif text-lg font-bold tracking-widest mb-2 flex items-center gap-3">
                <span className="w-8 h-1 bg-temple-gold" />
                護持遷址
              </h2>
              <h3 className="sr sr-up sr-d1 balance-text text-3xl sm:text-4xl font-bold text-temple-dark mb-2 font-serif leading-snug">
                {relocationHome.heading || relocationLead.heading || '遷址募款'}
              </h3>
              <div className="sr sr-up sr-d1 flex items-center gap-3 mt-2 mb-6">
                <span className="w-8 h-px bg-temple-gold/70" />
                <span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" />
                <span className="w-20 h-px bg-temple-gold/70" />
              </div>
              <p className="sr sr-up sr-d2 text-gray-600 mb-8 leading-relaxed text-lg">
                {renderInline(relocationHome.body || splitParagraphs(relocationLead.body)[0] || '')}
              </p>
              <button
                onClick={() => goToPage('relocation')}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full border border-temple-gold/60 text-temple-red hover:bg-temple-gold/10 transition-colors"
              >
                更多
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Services Section */}
      <section id="services" className="py-10 sm:py-20 bg-white relative overflow-hidden">
        <PatternMedallion motif="dragon" side="r" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
          <h2 className="sr sr-up text-temple-red font-serif text-lg font-bold tracking-widest mb-2 flex items-center justify-center gap-3">
            <span className="w-8 h-1 bg-temple-gold" />
            宮廟服務
            <span className="w-8 h-1 bg-temple-gold" />
          </h2>
          <h3 className="sr sr-up sr-d1 text-4xl font-bold text-temple-dark mb-2 font-serif">
            媽祖救眾生發慈悲
          </h3>
          <div className="sr sr-up sr-d1 flex items-center justify-center gap-3 mt-3 mb-8 md:mb-12">
            <span className="w-12 h-px bg-temple-gold/70" />
            <span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" />
            <span className="w-12 h-px bg-temple-gold/70" />
          </div>

          {/* 手機「圖示在左、文字在右」（2026-12-07 廟方：首頁過長，服務區也縮短）；md 以上三欄。
              **不做卡片**（2026-12-18 廟方：「常常被批評整個網站都是一塊一塊的卡片」）：沒有底色、陰影、圓角框，
              欄與欄之間只用一條淡金線（手機是橫線）。
              滑過時整欄上浮、圓形圖示變金色（廟方要跟卡片版一樣；只剩變色的話，哀悼灰階期間兩色都是灰，看起來像沒反應）。 */}
          <div className="grid md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-temple-gold/40">
            {/* Service 1 —— 只做進場，**不要加視差**。
                曾經給三張卡不同的位移做高低錯落，結果捲動時三欄不齊，看起來像沒對好。
                卡片自己有 hover:-translate-y-2，那是第二個 transform；
                視差若寫在同一層，JS 寫的 inline transform 會把 hover 的位移吃掉。 */}
            <div className="sr sr-up h-full">
            <div className="h-full group py-6 md:py-2 md:px-8 flex md:block items-start gap-4 text-left md:text-center transition-transform duration-300 hover:-translate-y-2">
              <div className="w-12 h-12 md:w-16 md:h-16 shrink-0 bg-temple-red rounded-full flex items-center justify-center md:mx-auto md:mb-6 shadow-lg group-hover:bg-temple-gold group-hover:shadow-xl transition-[background-color,box-shadow]">
                <HeartHandshake className="w-6 h-6 md:w-8 md:h-8 text-white" />
              </div>
              <div className="flex-1 min-w-0">
              <h4 className="text-xl md:text-2xl font-bold mb-1 md:mb-4 font-serif text-temple-dark">問事服務<span className="ml-2 align-middle text-xs font-sans font-bold text-temple-gold border border-temple-gold/60 rounded px-1.5 py-0.5">熱門</span></h4>
              <p className="text-gray-600 text-[15px] md:text-base leading-relaxed mb-2 md:mb-6">
                事業、感情、家運遇有瓶頸，誠心向神明請示。本壇提供一對一專人解籤與問事服務。
              </p>
              <button onClick={() => goToPage('booking')} className="text-temple-red font-bold hover:text-temple-gold inline-flex items-center">
                線上預約 <ChevronRight className="w-4 h-4 ml-1" />
              </button>
              </div>
            </div>
            </div>

            
            {/* Service 2／3 的順序 2026-10-17 由廟方對調：祈福法會在前、光明燈在後。
                `sr-d1`／`sr-d2` 是進場的錯開延遲，綁的是「第幾張」不是內容，
                所以位置換了之後延遲要留在原位，不要跟著卡片一起搬。 */}
            {/* Service 2 */}
            <div className="sr sr-up sr-d1 h-full">
            <div className="h-full group py-6 md:py-2 md:px-8 flex md:block items-start gap-4 text-left md:text-center transition-transform duration-300 hover:-translate-y-2">
              <div className="w-12 h-12 md:w-16 md:h-16 shrink-0 bg-temple-red rounded-full flex items-center justify-center md:mx-auto md:mb-6 shadow-lg group-hover:bg-temple-gold group-hover:shadow-xl transition-[background-color,box-shadow]">
                {/* 太極（2026-11-10 廟方要求，原本是 Sparkles）。不用 ☯ 字元的理由見 TaijiIcon */}
                <TaijiIcon className="w-6 h-6 md:w-8 md:h-8 text-white" />
              </div>
              <div className="flex-1 min-w-0">
              <h4 className="text-xl md:text-2xl font-bold mb-1 md:mb-4 font-serif text-temple-dark">祈福法會</h4>
              <p className="text-gray-600 text-[15px] md:text-base leading-relaxed mb-2 md:mb-6">
                舉辦各式祈福法會，為信眾消災解厄、增福添壽，並提供個人與闔家平安祈福登記。
              </p>
              <button onClick={() => goToPage('blessing')} className="text-temple-red font-bold hover:text-temple-gold inline-flex items-center">
                立即報名 <ChevronRight className="w-4 h-4 ml-1" />
              </button>
              </div>
            </div>
            </div>

            {/* Service 3 */}
            <div className="sr sr-up sr-d2 h-full">
            <div className="h-full group py-6 md:py-2 md:px-8 flex md:block items-start gap-4 text-left md:text-center transition-transform duration-300 hover:-translate-y-2">
              <div className="w-12 h-12 md:w-16 md:h-16 shrink-0 bg-temple-red rounded-full flex items-center justify-center md:mx-auto md:mb-6 shadow-lg group-hover:bg-temple-gold group-hover:shadow-xl transition-[background-color,box-shadow]">
                <Flame className="w-6 h-6 md:w-8 md:h-8 text-white" />
              </div>
              <div className="flex-1 min-w-0">
              <h4 className="text-xl md:text-2xl font-bold mb-1 md:mb-4 font-serif text-temple-dark">光明燈 / 安太歲</h4>
              <p className="text-gray-600 text-[15px] md:text-base leading-relaxed mb-2 md:mb-6">
                農曆新年期間，提供太歲祈安燈、光明前程祈福燈、財源廣進財利燈、本命神明祈願燈，祈求流年順遂，元辰光彩。
              </p>
              <button onClick={() => goToPage('lamps')} className="text-temple-red font-bold hover:text-temple-gold inline-flex items-center">
                立即登記 <ChevronRight className="w-4 h-4 ml-1" />
              </button>
              </div>
            </div>
            </div>

            
          </div>
        </div>
      </section>
      </>)}

      {/* ── 預約問事（獨立分頁 /booking）── */}
      {page === 'booking' && (
      <div className="pt-20">
      <section id="booking" className="py-20 bg-temple-red relative overflow-hidden text-white">
        {/* 右邊界空 8/10。**這一區是深底**（#7C5C1E）：金色紋樣在這裡是「比底亮」，
            方向與淺底相反，實測亮度差只有淺底的六成，所以要 onDark 提高濃度 */}
        <PatternMedallion motif="dragon" side="r" onDark />
        {/* Pattern Overlay */}
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(#D4854A 1px, transparent 1px)', backgroundSize: '30px 30px' }}></div>

        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          {sharedMissing && page === 'booking' && <SharedMissingNotice />}
          {pendingSharedFor('booking').length > 0 && (
            <div className="max-w-2xl mx-auto">
              <PendingSharedCard rows={pendingSharedFor('booking')} onOpen={openMyShared} onDelete={handleDeleteSharedSession} />
            </div>
          )}
          <div className="text-center mb-12">
            <h2 className="text-temple-gold font-serif text-lg font-bold tracking-widest mb-2 flex items-center justify-center gap-3">
              <span className="w-8 h-1 bg-temple-gold" />
              線上服務
              <span className="w-8 h-1 bg-temple-gold" />
            </h2>
            {!isSharedGuest('booking') && (<>
            <h1 className="text-4xl sm:text-5xl font-bold mb-2 font-serif">
              預約問事表單
            </h1>
            <div className="flex items-center justify-center gap-3 mt-3 mb-4">
              <span className="w-12 h-px bg-temple-gold/60" />
              <span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" />
              <span className="w-12 h-px bg-temple-gold/60" />
            </div>
            {/* 時段不再寫死在這裡：可預約的場次由後台「問事管理」設定，
                下方的場次選擇器直接列出來，寫在文案裡只會兩邊不同步。 */}
            <p className="text-red-100 max-w-2xl mx-auto">
              請填寫下方資料，我們將儘速為您安排問事時間。
            </p>
            {/* 費用（2026-11-10 廟方：「問事每份金紙 100 元，其餘部分隨喜。要顯示出來」）。
                放在表單上方而不是下面的問事須知裡：要不要報名，先看的就是多少錢。
                同一句話只講這一次；noscript、Service 標記、llms.txt 與兩封問事通知信各有一份，改了要一起改。 */}
            {/* 兩句各自不換行：手機上整句一起折會把「到壇」拆成「到／壇」 */}
            <p className="mt-4 inline-block rounded-2xl sm:rounded-full border border-[#F5E6BE]/50 px-5 py-2 text-[#F5E6BE] font-semibold">
              <span className="whitespace-nowrap">費用：金紙每份 100 元，其餘隨喜。</span>
              <span className="whitespace-nowrap">到壇現場繳費，不需事先匯款。</span>
            </p>
            {/* 農曆七月不問事那一行 2026-10-01 依廟方要求移除（連同 booking-lunar7 的
                LINE 導流標記）。要復原就把它加回這裡：金色、較窄行寬，與上一句拉開。 */}
            </>)}
          </div>

          {ENABLE_GROUP_BOOKING && sharedSession?.serviceType === 'booking' && (
            <SharedFormPanel
              session={sharedSession} isCreator={isCreator}
              lampConfigs={lampConfigs} blessingEvent={null}
              memberProfile={memberProfile}
              posterUrl={sharedPoster(sharedSession.serviceType)}
              onPoster={openPoster}
              onAddEntries={handleAddSharedEntries}
              onSubmitAll={handleSubmitSharedSession}
              onDelete={() => handleDeleteSharedSession(sharedSession)}
              onRefresh={async () => { const u = await getSharedSession(sharedSession.id); if (u) setSharedSession(u); }}
              submitStatus={sharedSubmitStatus}
            />
          )}
          {/* 主揪自己的預約表。被邀請者要遮掉：那張的送出會開一筆與揪團無關的獨立預約 */}
          {!isSharedGuest('booking') && (
          <div className="bg-white text-gray-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-5 sm:p-8 md:p-12">
              {bookingStatus === 'success' ? (
                <SuccessPanel className="text-center py-12">
                  <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                    <CheckCircle2 className="w-10 h-10 text-green-600" />
                  </div>
                  <h4 className="text-2xl font-bold text-gray-900 mb-2">預約成功！</h4>
                  <p className="text-gray-600 mb-6">
                    感謝您的預約。廟方人員將於收到資料後，<br />透過電話與您確認最終問事時間。
                  </p>
                  {lineLink?.table === 'bookings' && <LineLinkCard table={lineLink.table} ids={lineLink.ids} className="mb-6" />}
                  {!member && (
                    <div className="mb-6 mx-auto max-w-sm bg-temple-gold/10 border border-temple-gold/40 rounded-xl p-5 text-center">
                      {/* **要點名 LINE**（2026-10-16）：長輩的門檻是「要記密碼」，而那件事
                          我們已經解決了（會員中心第一順位就是 LINE 登入），只是沒告訴他。
                          順帶一提，用 LINE 登入時會一併詢問要不要加官方帳號好友（bot_prompt），
                          所以這一行同時是 LINE 好友數的主要成長來源。 */}
                      <p className="text-sm font-semibold text-temple-dark mb-1">用 LINE 加入會員，查看您的問事紀錄</p>
                      <p className="text-xs text-gray-500 mb-3">一按就好，不必記密碼。加入後這次的預約會自動連結到您的電話，日後查詢、填表都更快。</p>
                      <button type="button" onClick={() => { setMemberPortalPendingPhone(guestPhone); setShowMemberPortal(true); }}
                        className="px-5 py-2 bg-temple-red text-white text-sm font-medium rounded-lg hover:bg-[#5C1A04] transition-colors">
                        立即加入會員 →
                      </button>
                    </div>
                  )}
                  <button
                    onClick={() => setBookingStatus('idle')}
                    className="px-6 py-3 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    再預約一筆
                  </button>
                </SuccessPanel>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {!member && <LineLoginHint />}
                  {/* ── 場次選擇 ──
                      **排在最前面**（廟方 2026-10-12）：先決定「哪一場」再填「誰要來」才是
                      信眾腦中的順序。原本排在人員卡片與「新增人員」之後，等於要人先把
                      全家的姓名生日填完，最後才發現那一場已經額滿、名額不夠。
                      而底下的揪團鈕本來就要先選場次才點得下去，順序一致之後那段提示才不突兀。
                      標題只留一個：這裡原本外層 label 與內層 span 都寫「選擇問事場次 *」，
                      畫面上同一句話印了兩次。留有包住 select 的那一個（才有可及名稱），
                      字級提到跟其他段落標題一樣。 */}
                  <div>
                    {bookingSessions.length === 0 ? (
                      <>
                        <span className="block text-sm font-medium text-gray-700 mb-1">選擇問事場次 *</span>
                        <div className="w-full px-4 py-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-700 text-sm flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          目前無開放場次，請關注最新公告。
                        </div>
                      </>
                    ) : (
                      <label className="block">
                        <span className="block text-sm font-medium text-gray-700 mb-1">選擇問事場次 *</span>
                        <select required value={selectedSessionId} onChange={e => setSelectedSessionId(e.target.value)}
                        className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red transition-all outline-none bg-white text-sm">
                        <option value="">請選擇場次...</option>
                        {bookingSessions.map(s => {
                          const remaining = s.maxSlots - (sessionCounts[s.id] || 0);
                          const isFull = remaining <= 0;
                          const d = new Date(s.sessionDate + 'T12:00:00');
                          const days = ['日', '一', '二', '三', '四', '五', '六'];
                          const label = `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日（${days[d.getDay()]}）${s.sessionTime}`;
                          return (
                            <option key={s.id} value={s.id} disabled={isFull}>
                              {label}　{isFull ? '【已額滿】' : `剩餘 ${remaining} 位`}
                            </option>
                          );
                        })}
                      </select>
                      </label>
                    )}
                    {selectedSessionId && (() => {
                      const s = bookingSessions.find(x => x.id === selectedSessionId);
                      if (!s) return null;
                      const remaining = s.maxSlots - (sessionCounts[selectedSessionId] || 0);
                      return (
                        <p className={`text-xs mt-1 flex items-center gap-1 ${remaining <= 3 ? 'text-red-500' : 'text-green-600'}`}>
                          <Clock className="w-3 h-3" /> 此場次尚餘 {remaining} 個名額
                        </p>
                      );
                    })()}
                  </div>

                  {/* 人員卡片列表 */}
                  {bookingPersons.map((p, idx) => (
                    <div key={p.id} className="p-3 sm:p-4 bg-gray-50 border border-gray-200 rounded-xl space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-gray-600">第 {idx + 1} 位問事者</span>
                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => handleOpenContactPicker('booking', p.id)}
                            className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-full bg-temple-gold/20 border border-temple-gold text-temple-dark hover:bg-temple-gold/40 transition-all">
                            <BookUser className="w-3 h-3 text-temple-red" /> 通訊錄
                          </button>
                          {bookingPersons.length > 1 && (
                            <button type="button" onClick={() => setBookingPersons(prev => prev.filter(x => x.id !== p.id))}
                              className="text-gray-400 hover:text-red-500 transition-colors p-0.5">
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                      {/* 姓名 / 稱謂 / 生日 / 生肖 / 問事項目 */}
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <label className="block">
                            <span className="block text-xs font-medium text-gray-600 mb-1">信眾大名 *</span>
                            <input required type="text"
                            value={p.name}
                            onChange={e => setBookingPersons(prev => prev.map(x => x.id === p.id ? { ...x, name: e.target.value } : x))}
                            onBlur={() => releaseSelfLabel(setBookingPersons, p.id)}
                            className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none" />
                          </label>
                          <label className="block">
                            <span className="block text-xs font-medium text-gray-600 mb-1">稱謂 / 關係 *</span>
                            <select required value={p.contactLabel || ''}
                            onChange={e => setBookingPersons(prev => prev.map(x => x.id === p.id ? { ...x, contactLabel: e.target.value } : x))}
                            className={`w-full px-3 py-2.5 rounded-lg border ${relationCls(p.contactLabel)} text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none bg-white`}>
                            <option value="">請選擇（這位是您的誰）</option>
                            {relationOptions(bookingPersons, p.id)}
                          </select>
                          </label>
                        </div>
                        {/* 生日選擇器 */}
                        <BirthDatePicker
                          key={`booking-${p.id}-${p._bKey ?? 0}`}
                          birthDate={p.birthDate}
                          zodiac={p.zodiac}
                          onChange={(birthDate, zodiac) => setBookingPersons(prev => prev.map(x => x.id === p.id ? { ...x, birthDate, zodiac } : x))}
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <label className="block">
                            <span className="block text-xs font-medium text-gray-600 mb-1">性別</span>
                            <select value={p.gender || ''}
                            onChange={e => setBookingPersons(prev => prev.map(x => x.id === p.id ? { ...x, gender: e.target.value } : x))}
                            className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none bg-white">
                            <option value="">性別（選填）</option>
                            {['信士', '信女', '小兒（16歲以下）', '小女兒（16歲以下）'].map(g => <option key={g} value={g}>{g}</option>)}
                          </select>
                          </label>
                          <label className="block">
                            <span className="block text-xs font-medium text-gray-600 mb-1">問事類型 *</span>
                            <select required value={p.type}
                            onChange={e => setBookingPersons(prev => prev.map(x => x.id === p.id ? { ...x, type: e.target.value as ConsultationType } : x))}
                            className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none bg-white">
                            {Object.values(ConsultationType).map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                          </label>
                        </div>
                        <label className="block">
                          <span className="block text-xs font-medium text-gray-600 mb-1">現居地址 *</span>
                          <input required type="text"
                          value={p.address}
                          onChange={e => setBookingPersons(prev => prev.map(x => x.id === p.id ? { ...x, address: e.target.value } : x))}
                          className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none" />
                        </label>
                        <label className="block">
                          <span className="block text-xs font-medium text-gray-600 mb-1">問事內容（選填）</span>
                          <textarea rows={2}
                          value={p.notes || ''}
                          onChange={e => setBookingPersons(prev => prev.map(x => x.id === p.id ? { ...x, notes: e.target.value } : x))}
                          className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none resize-none" />
                        </label>
                      </div>
                    </div>
                  ))}

                  {/* 新增人員 */}
                  <button type="button"
                    onClick={() => setBookingPersons(prev => [...prev, { id: newId(), name: '', birthDate: '', zodiac: undefined, address: memberProfile?.address ?? '', type: ConsultationType.CAREER, contactLabel: '' }])}
                    className="w-full py-2.5 border-2 border-dashed border-temple-gold/50 rounded-xl text-temple-red text-sm font-medium hover:border-temple-gold hover:bg-temple-gold/5 transition-all flex items-center justify-center gap-1.5">
                    <Plus className="w-4 h-4" /> 新增人員
                  </button>

                  {/* 訪客電話（未登入才顯示） */}
                  {!member && (
                    <div>
                      <label className="block">
                        <span className="block text-sm font-medium text-gray-700 mb-1">聯絡電話 *</span>
                        <input required type="tel" value={guestPhone} onChange={e => setGuestPhone(e.target.value)}
                        placeholder="請留下方便聯繫的電話"
                        className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red transition-all outline-none" />
                      </label>
                    </div>
                  )}
                  {/* 電子信箱（選填）。**不加 required、不加格式檢查以外的任何阻擋**：
                      這是報名的送出路徑，擋下來的那一刻就是一筆報名沒了，
                      而一個打錯的信箱遠比掉一筆報名輕微。 */}
                  <div>
                    <label className="block">
                      <span className="block text-sm font-medium text-gray-700 mb-1">電子信箱（選填）</span>
                      <input type="email" value={contactEmail} onChange={e => setContactEmail(e.target.value)}
                      placeholder="example@gmail.com"
                      className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red transition-all outline-none" />
                      <span className="block text-xs text-gray-400 mt-1">填了就會收到廟方確認後的通知；不填也可以報名。</span>
                    </label>
                  </div>

                  {bookingStatus === 'error' && (
                    <div role="alert" className="bg-red-50 text-red-700 p-4 rounded-lg flex items-center gap-2">
                      <AlertCircle className="w-5 h-5" aria-hidden="true" />
                      <span>預約提交失敗，請檢查網路或稍後再試。</span>
                    </div>
                  )}

                  <div className="pt-4">
                    <button type="submit" disabled={bookingStatus === 'loading'}
                      className="w-full py-4 text-lg font-bold rounded-lg shadow-lg flex items-center justify-center gap-2 transition-all bg-temple-red text-white hover:bg-[#5C1A04] hover:shadow-xl transform hover:-translate-y-1 disabled:opacity-60 disabled:cursor-not-allowed disabled:transform-none">
                      <BookOpen className="w-5 h-5" />
                      {bookingStatus === 'loading' ? '送出中...' : `確認送出預約（共 ${bookingPersons.length} 人）`}
                    </button>
                    <p className="text-center text-gray-500 text-sm mt-4">* 提交後即代表同意本宮隱私權政策</p>
                    {ENABLE_GROUP_BOOKING && !sharedSession && (
                      <>
                        {/* 揪團鈕要看得出來是一顆可以按的鈕（廟方 2026-10-12：「揪團的按鈕可以強化」）。
                            原本是虛線框＋text-temple-red/60 的淡字，看起來像被停用的次要連結，
                            而那個淡字對白底只有 2.3:1，本來就低於 WCAG。
                            改成實心金框＋淡金底＋深褐粗體（字對底 7.75:1），仍然比上面那顆
                            廟紅的「確認送出」弱一階——送出才是主要動作，揪團不該搶它。
                            **框要用加深的 #A37D15 不是 temple-gold**：鈕底只比頁面亮 1.20:1、
                            幾乎看不出來，界線完全靠那圈框，而純金框對白底只有 2.67:1，
                            低於 WCAG 對非文字界線的 3:1；加深後是 3.70:1。
                            三頁（問事／點燈／祈福）同一組 class，改一處要三處一起改。 */}
                        <button type="button" onClick={() => handleCreateSharedSession('booking')}
                          disabled={creatingShare || !selectedSessionId}
                          className="w-full py-3 mt-3 rounded-lg text-sm font-semibold border-2 border-[#A37D15] bg-temple-gold/20 text-[#5C4310] hover:bg-temple-gold/35 hover:border-temple-red transition-colors flex items-center justify-center gap-2 disabled:opacity-40">
                          <Share2 className="w-4 h-4" /> 建立共享報名表（揪團）
                        </button>
                        {/* 主揪要有帳號才找得回未送出的表；被揪的人不必登入 */}
                        {!member && <p className="mt-1.5 text-xs text-gray-400 text-center">揪團需登入會員，被您邀請的親友則不需要</p>}
                        {!selectedSessionId && (
                          <p className="text-center text-xs text-gray-400 mt-1.5">
                            ※ 請先選擇場次，才能建立揪團報名表
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </form>
              )}
            </div>
          </div>
          )}

          {/* 問事須知（2026-11-10 廟方：「優化『台北問事』這個關鍵字」）。
              搜這個字的人想知道的是「在哪、怎麼進行、要不要先付錢」，原本頁面上只有表單、
              一句都沒講。**只寫網站上本來就有、廟方確認過的事實**；與 prerender.js 的
              /booking 那一筆講同一套，改一邊要改另一邊。地址取後台「基本資料」，搬家只改那裡。
              被揪的人那一頁是刻意剝光的（isSharedGuest），這一塊也跟著不出現。 */}
          {!isSharedGuest('booking') && (
            <div className="mt-12 max-w-2xl mx-auto">
              <h2 className="text-2xl font-bold font-serif text-center mb-6">台北問事須知</h2>
              <dl className="space-y-5 text-red-50 leading-relaxed">
                <div>
                  <dt className="font-semibold text-[#F5E6BE] mb-1">問事是什麼</dt>
                  <dd>事業、感情、家運遇有瓶頸時，可誠心向神明請示。本壇由專人一對一解籤與問事。</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#F5E6BE] mb-1">流程</dt>
                  <dd>在上方選擇場次並填寫資料，廟方會以電話與您確認問事時間，再依約定時間到壇。線上預約不需要註冊會員，留姓名與聯絡電話即可。沒有預約也可以直接到壇現場報名，但建議先預約，方便廟方安排時間。</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#F5E6BE] mb-1">地點</dt>
                  <dd>{siteInfo.address}</dd>
                </div>
              </dl>
            </div>
          )}
        </div>
      </section>
      </div>
      )}

      {/* ── 新春點燈（獨立分頁 /lamps）── */}
      {page === 'lamps' && (
      <div className="pt-20">
      <section id="lamps" className="py-20 bg-temple-bg relative overflow-hidden">
        {/* 右邊界空 5/10、左邊 4/10 */}
        <PatternMedallion motif="phoenix" side="r" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          {/* 未送出的揪團提示放在**整個區塊最上面**。放在表單上方實測是 1238px，
              手機得先滑過四張行銷卡才看得到，等於沒提醒（廟方要求「要很明顯」）。 */}
          {sharedMissing && page === 'lamps' && <SharedMissingNotice />}
          {pendingSharedFor('lamp').length > 0 && (
            <div className="max-w-2xl mx-auto">
              <PendingSharedCard rows={pendingSharedFor('lamp')} onOpen={openMyShared} onDelete={handleDeleteSharedSession} />
            </div>
          )}
          {/* Header。被邀請者用精簡版：他是被找來填一筆資料的，不需要整套服務介紹 */}
          <div className={`text-center ${isSharedGuest('lamp') ? 'mb-8' : 'mb-14'}`}>
            <h2 className="text-temple-red font-serif text-lg font-bold tracking-widest mb-2 flex items-center justify-center gap-3">
              <span className="w-8 h-1 bg-temple-gold" />
              新春點燈
              <span className="w-8 h-1 bg-temple-gold" />
            </h2>
            {!isSharedGuest('lamp') && (
              <>
                {/* 名稱 2026-10-01 從「祈福點燈」改為「點燈服務」（廟方提議），2026-11-09 再改成「太歲點燈」（廟方：優化 SEO，「安太歲」是信眾實際在搜的字）、2026-11-27 再改成「新春點燈」（廟方）：
                    與「祈福活動」都掛著「祈福」，選單上並排分不出來。改名之後分法很清楚——
                    目的在祈福的（天赦日、神明聖誕的祈福點燈）在祈福活動，目的就是點燈的在這裡。
                    h1 的「年度」是這一頁與那些單場次點燈最大的差別，一年一期。 */}
                <h1 className="text-4xl sm:text-5xl font-bold text-temple-dark mb-2 font-serif">
                  {/* 2026-11-17 廟方改成「丁未點燈，太歲護佑」（SEO）。干支由日期算、九月起換下一年，見 services/lampChoice.ts */}
                  {lampYearGanZhi()}點燈，太歲護佑
                </h1>
                <div className="flex items-center justify-center gap-3 mt-3 mb-4">
                  <span className="w-12 h-px bg-temple-gold/70" />
                  <span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" />
                  <span className="w-12 h-px bg-temple-gold/70" />
                </div>
                {/* 2026-11-29 廟方：說明原本兩段，縮成一段、保留原意。
                    「單場次點燈去祈福活動」那句還在：找天赦日點燈的人仍可能先點進這一頁，兩頁互相指路（另一半在 /blessing 同位置） */}
                <p className="text-gray-500 max-w-xl mx-auto">
                  一年一期，為本人或家人點燈祈求平安順遂，線上登記後廟方將與您確認。<button type="button" onClick={() => goToPage('blessing')}
                    className="text-temple-red font-medium hover:underline">單場次的祈福點燈</button>請至祈福活動。
                </p>
              </>
            )}
          </div>

          {/* Service Cards。被邀請者不顯示：方案在共享面板的下拉裡就選得到，
              這幾張是給還在考慮要不要點燈的人看的行銷卡 */}
          {!isSharedGuest('lamp') && (lampConfigs.length > 0 ? (

            /* **有圖的時候整張卡改成「海報在上、文字在下」，大小跟最新活動的海報一樣**
               （2026-11-15 廟方：「新春點燈，現在有圖片，大小跟最新活動的圖一樣大」）。
               原本是 `w-20 h-20 object-cover` 的小方塊，3:2 的燈種海報被裁成中間一塊、
               上面印的字整個看不到——同公佈欄 2026-10-30 那次「縮圖只有海報面積 2%」。
               版型照 BulletinBanners：寬度收在 `max-w-6xl`、桌機四欄（1280 寬每張約 273），
               **手機一欄**（約 340 寬，與首頁輪播的 295 同級）——兩欄的話每張只剩 160，
               海報上的字又讀不到了。欄數跟著張數走，免得最後一列空一格。
               一張圖都沒有時維持原本的圖示卡片，不要為了對齊留一塊空白。 */
            (() => {
              const hasImg = lampConfigs.some(c => c.imageUrl);
              const n = lampConfigs.length;
              const grid = hasImg
                ? `grid-cols-1 max-w-6xl mx-auto ${n >= 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : n === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2 max-w-2xl'}`
                : (n <= 2 ? 'md:grid-cols-2 max-w-2xl mx-auto' : n === 3 ? 'md:grid-cols-3' : 'grid-cols-2 md:grid-cols-4');
              return (
            <div className={`grid gap-6 mb-16 ${grid}`}>
              {lampConfigs.map(cfg => (
                <LampCard key={cfg.id} cfg={cfg} onPoster={openPoster} onPick={pickLamp} />
              ))}
            </div>
              );
            })()
          ) : (
            <div className="text-center text-gray-400 mb-16 py-8">
              <Flame className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p>新春點燈資訊載入中...</p>
            </div>
          ))}

          {/* Registration Form */}
          <div id="lamp-form" className="max-w-2xl mx-auto scroll-mt-24">
            {ENABLE_GROUP_BOOKING && sharedSession?.serviceType === 'lamp' && (
              <SharedFormPanel
                session={sharedSession} isCreator={isCreator}
                lampConfigs={lampConfigs} lampChoices={lampChoices} lampChoiceCounts={lampChoiceCounts} blessingEvent={null}
                memberProfile={memberProfile}
                posterUrl={sharedPoster(sharedSession.serviceType)}
                onPoster={openPoster}
                onAddEntries={handleAddSharedEntries}
                onSubmitAll={handleSubmitSharedSession}
                onDelete={() => handleDeleteSharedSession(sharedSession)}
                onRefresh={async () => { const u = await getSharedSession(sharedSession.id); if (u) setSharedSession(u); }}
                submitStatus={sharedSubmitStatus}
              />
            )}
            {/* 主揪自己的登記表。**被邀請者一定要遮掉**：這張表的「送出登記」會開一筆
                與揪團無關的獨立訂單，而它就長在共享面板正下方，很容易填錯那一張。 */}
            {!isSharedGuest('lamp') && (
            <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-100">
              <div className="bg-temple-red px-8 py-5">
                <h4 className="text-xl font-bold text-white font-serif flex items-center gap-2">
                  <Flame className="w-5 h-5 text-temple-gold" />
                  線上登記點燈
                </h4>
                <p className="text-red-100 text-sm mt-1">填妥資料後送出，廟方人員將主動聯繫確認。</p>
              </div>
              <div className="p-5 sm:p-8">
                {lampStatus === 'success' ? (
                  <SuccessPanel className="text-center py-10">
                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <CheckCircle2 className="w-8 h-8 text-green-600" />
                    </div>
                    <h5 className="text-xl font-bold text-gray-800 mb-2">登記成功！</h5>
                    <p className="text-gray-500 mb-6">感謝您的登記，廟方人員將盡快與您聯繫確認。</p>
                    {lineLink?.table === 'lamp_registrations' && <LineLinkCard table={lineLink.table} ids={lineLink.ids} className="mb-6" />}
                    {!member && (
                      <div className="mb-6 mx-auto max-w-xs bg-temple-gold/10 border border-temple-gold/40 rounded-xl p-4 text-center">
                      {/* **要點名 LINE**（2026-10-16）：長輩的門檻是「要記密碼」，而那件事
                          我們已經解決了（會員中心第一順位就是 LINE 登入），只是沒告訴他。
                          順帶一提，用 LINE 登入時會一併詢問要不要加官方帳號好友（bot_prompt），
                          所以這一行同時是 LINE 好友數的主要成長來源。 */}
                        <p className="text-sm font-semibold text-temple-dark mb-1">用 LINE 加入會員</p>
                        <p className="text-xs text-gray-500 mb-3">一按就好，不必記密碼。下次填表更快，還能管理點燈通訊錄。</p>
                        <button type="button" onClick={() => setShowMemberPortal(true)}
                          className="px-4 py-2 bg-temple-red text-white text-xs font-medium rounded-lg hover:bg-[#5C1A04] transition-colors">
                          立即加入會員
                        </button>
                      </div>
                    )}
                    <button
                      onClick={() => setLampStatus('idle')}
                      className="px-6 py-2.5 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200 transition-colors text-sm font-medium"
                    >
                      再登記一筆
                    </button>
                  </SuccessPanel>
                ) : (
                  <form onSubmit={handleLampSubmit} className="space-y-4">
                    {!member && <LineLoginHint />}
                    {/* 人員卡片列表 */}
                    {lampPersons.map((p, idx) => (
                      <div key={p.id} className="p-3 sm:p-4 bg-gray-50 border border-gray-200 rounded-xl space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-gray-600">第 {idx + 1} 位燈主</span>
                          <div className="flex items-center gap-2">
                            <button type="button" onClick={() => handleOpenContactPicker('lamp', p.id)}
                              className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-full bg-temple-gold/20 border border-temple-gold text-temple-dark hover:bg-temple-gold/40 transition-all">
                              <BookUser className="w-3 h-3 text-temple-red" /> 通訊錄
                            </button>
                            {lampPersons.length > 1 && (
                              <button type="button" onClick={() => setLampPersons(prev => prev.filter(x => x.id !== p.id))}
                                className="text-gray-400 hover:text-red-500 transition-colors p-0.5">
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                        {/* 燈別 */}
                        <label className="block">
                          <span className="block text-xs font-medium text-gray-600 mb-1">點燈項目 *</span>
                          <select required value={p.serviceId}
                          onChange={e => setLampPersons(prev => prev.map(x => x.id === p.id ? { ...x, serviceId: e.target.value, choice: '' } : x))}
                          className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none bg-white">
                          <option value="">請選擇服務項目 *</option>
                          {lampConfigs.map(cfg => (
                            <option key={cfg.id} value={cfg.id}>{cfg.name}　NT$ {cfg.fee.toLocaleString()} / 年</option>
                          ))}
                        </select>
                        </label>
                        {/* 選了需要多選一格的燈種（專屬神明燈→指定神明）才出現、而且必選。選項在後台點燈管理設定 */}
                        {(() => {
                          const c = choiceFor(lampChoices, p.serviceId);
                          if (!c) return null;
                          return (
                            <label className="block">
                              <span className="block text-xs font-medium text-gray-600 mb-1">{c.label} *</span>
                              <select required value={p.choice ?? ''}
                                onChange={e => setLampPersons(prev => prev.map(x => x.id === p.id ? { ...x, choice: e.target.value } : x))}
                                className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none bg-white">
                                <option value="">請選擇{c.label}</option>
                                {c.options.map(o => {
                                  // 剩幾盞要扣掉同一張表裡其他人已經選了的，否則五個人都看到「剩 1」
                                  const base = remainingFor(c, o, lampChoiceCounts[p.serviceId] ?? null);
                                  const others = lampPersons.filter(x => x.id !== p.id && x.serviceId === p.serviceId && x.choice === o).length;
                                  const left = base == null ? null : base - others;
                                  const full = left != null && left <= 0 && p.choice !== o;
                                  return (
                                    <option key={o} value={o} disabled={full}>
                                      {o}{left == null ? '' : left <= 0 ? '（已額滿）' : `（剩 ${left} 盞）`}
                                    </option>
                                  );
                                })}
                              </select>
                            </label>
                          );
                        })()}
                        {/* 姓名 + 稱謂 */}
                        <div className="grid grid-cols-2 gap-2">
                          <label className="block">
                            <span className="block text-xs font-medium text-gray-600 mb-1">信眾大名 *</span>
                            <input required type="text"
                            value={p.name}
                            onChange={e => setLampPersons(prev => prev.map(x => x.id === p.id ? { ...x, name: e.target.value } : x))}
                            onBlur={() => releaseSelfLabel(setLampPersons, p.id)}
                            className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none" />
                          </label>
                          <label className="block">
                            <span className="block text-xs font-medium text-gray-600 mb-1">稱謂 / 關係 *</span>
                            <select required value={p.contactLabel || ''}
                            onChange={e => setLampPersons(prev => prev.map(x => x.id === p.id ? { ...x, contactLabel: e.target.value } : x))}
                            className={`w-full px-3 py-2.5 border ${relationCls(p.contactLabel)} rounded-lg text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none bg-white`}>
                            <option value="">請選擇（這位是您的誰）</option>
                            {relationOptions(lampPersons, p.id)}
                          </select>
                          </label>
                        </div>
                        {/* 生日選擇器 */}
                        <BirthDatePicker
                          key={`lamp-${p.id}-${p._bKey ?? 0}`}
                          birthDate={p.birthDate}
                          zodiac={p.zodiac}
                          onChange={(birthDate, zodiac) => setLampPersons(prev => prev.map(x => x.id === p.id ? { ...x, birthDate, zodiac } : x))}
                        />
                        {/* 性別 */}
                        <div>
                          <label className="block">
                            <span className="block text-xs font-medium text-gray-600 mb-1">性別</span>
                            <select value={p.gender || ''}
                            onChange={e => setLampPersons(prev => prev.map(x => x.id === p.id ? { ...x, gender: e.target.value } : x))}
                            className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none bg-white">
                            <option value="">性別（選填）</option>
                            {['信士', '信女', '小兒（16歲以下）', '小女兒（16歲以下）'].map(g => <option key={g} value={g}>{g}</option>)}
                          </select>
                          </label>
                        </div>
                        <label className="block">
                          <span className="block text-xs font-medium text-gray-600 mb-1">現居地址 *</span>
                          <input required type="text"
                          value={p.address}
                          onChange={e => setLampPersons(prev => prev.map(x => x.id === p.id ? { ...x, address: e.target.value } : x))}
                          className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none" />
                        </label>
                      </div>
                    ))}

                    {/* 新增人員 */}
                    <button type="button"
                      onClick={() => setLampPersons(prev => [...prev, { id: newId(), serviceId: '', name: '', birthDate: '', zodiac: undefined, address: memberProfile?.address ?? '', contactLabel: '' }])}
                      className="w-full py-2.5 border-2 border-dashed border-temple-gold/40 text-temple-red/70 rounded-xl text-sm hover:border-temple-gold hover:text-temple-red hover:bg-temple-gold/5 transition-all flex items-center justify-center gap-1.5">
                      <Plus className="w-4 h-4" /> 新增人員
                    </button>

                    {/* 訪客電話（未登入才顯示） */}
                    {!member && (
                      <div>
                        <label className="block">
                          <span className="block text-sm font-medium text-gray-700 mb-1">聯絡電話 *</span>
                          <input required type="tel" value={guestPhone} onChange={e => setGuestPhone(e.target.value)}
                          placeholder="請留下方便聯繫的電話"
                          className="w-full px-4 py-3 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none" />
                        </label>
                      </div>
                    )}

                    {/* 電子信箱（選填）。理由見另外兩處的註解與 contactEmail 的說明 */}
                    <div>
                      <label className="block">
                        <span className="block text-sm font-medium text-gray-700 mb-1">電子信箱（選填）</span>
                        <input type="email" value={contactEmail} onChange={e => setContactEmail(e.target.value)}
                        placeholder="example@gmail.com"
                        className="w-full px-4 py-3 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none" />
                        <span className="block text-xs text-gray-400 mt-1">填了就會收到廟方確認後的通知；不填也可以報名。</span>
                      </label>
                    </div>

                    {/* 匯款資訊 */}
                    <BankInfoBox account={BANK_GENERAL} />

                    {/* 備註（共用） */}
                    <div>
                      <label className="block">
                        <span className="block text-xs font-medium text-gray-600 mb-1">匯款帳號後五碼（選填）</span>
                        <input value={lampNotes} onChange={e => setLampNotes(e.target.value)}
                        placeholder="匯款後填寫，方便核對"
                        className="w-full px-4 py-3 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none" />
                      </label>
                    </div>

                    {lampStatus === 'error' && (
                      <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 px-4 py-3 rounded-lg">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        登記失敗，請稍後再試或直接與廟方聯繫。
                      </div>
                    )}

                    <button type="submit" disabled={lampStatus === 'loading'}
                      className="w-full py-3.5 bg-temple-red text-white font-bold rounded-lg hover:bg-[#5C1A04] active:scale-95 transition-all text-sm flex items-center justify-center gap-2 disabled:opacity-60">
                      <Flame className="w-4 h-4" />
                      {lampStatus === 'loading' ? '送出中...' : `送出登記（共 ${lampPersons.length} 人）`}
                    </button>
                    {ENABLE_GROUP_BOOKING && !sharedSession && (<>
                      <button type="button" onClick={() => handleCreateSharedSession('lamp')}
                        disabled={creatingShare}
                        className="w-full py-3 mt-2 rounded-lg text-sm font-semibold border-2 border-[#A37D15] bg-temple-gold/20 text-[#5C4310] hover:bg-temple-gold/35 hover:border-temple-red transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
                        <Share2 className="w-4 h-4" /> 建立共享報名表（揪團）
                      </button>
                      {/* 主揪要有帳號才找得回未送出的表；被揪的人不必登入 */}
                      {!member && <p className="mt-1.5 text-xs text-gray-400 text-center">揪團需登入會員，被您邀請的親友則不需要</p>}
                    </>)}
                  </form>
                )}
              </div>
            </div>
            )}
          </div>
        </div>
      </section>
      </div>
      )}

      {/* ── 祈福活動（獨立分頁 /blessing）── */}
      {page === 'blessing' && (
      <div className="pt-20">
      <section id="blessing" className="py-20 bg-white relative overflow-hidden">
        {/* 左右邊界都空 7/10，取右側與 /lamps 一致 */}
        <PatternMedallion motif="phoenix" side="r" />
        {/* 欄寬配海報不配文字，理由與算式見 components/BulletinsPage.tsx 同一處 */}
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          {sharedMissing && page === 'blessing' && <SharedMissingNotice />}
          {pendingSharedFor('blessing').length > 0 && (
            <div className="max-w-2xl mx-auto">
              <PendingSharedCard rows={pendingSharedFor('blessing')} onOpen={openMyShared} onDelete={handleDeleteSharedSession} />
            </div>
          )}
          <div className="text-center mb-12">
            <h2 className="text-temple-red font-serif text-lg font-bold tracking-widest mb-2 flex items-center justify-center gap-3">
              <span className="w-8 h-1 bg-temple-gold" />
              神明庇佑
              <span className="w-8 h-1 bg-temple-gold" />
            </h2>
            {!isSharedGuest('blessing') && (<>
            <h1 className="text-4xl sm:text-5xl font-bold text-temple-dark mb-2 font-serif">祈福活動</h1>
            <div className="flex items-center justify-center gap-3 mt-3 mb-4">
              <span className="w-12 h-px bg-temple-gold/70" />
              <span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" />
              <span className="w-12 h-px bg-temple-gold/70" />
            </div>
            {/* 2026-11-29 廟方：兩段縮成一段、保留原意。與 /lamps 那段互相指路，理由見該處註解 */}
            <p className="text-gray-500 max-w-xl mx-auto">
              法會、進香、祭典與單場次的祈福點燈，誠邀善信共同參與，祈求神明護佑。<button type="button" onClick={() => goToPage('lamps')}
                className="text-temple-red font-medium hover:underline">一年一期的點燈</button>請至新春點燈。
            </p>
            </>)}
          </div>

          {/* 活動列表。被邀請者不顯示：主揪已經替他選好要參加哪一場，
              共享面板裡就寫著場次名稱，這一整段只會把面板推到很下面

              **2026-10-01 移除了寫死的普渡法會橫幅**（廟方：法會辦完了要移除）。
              那個橫幅是寫在程式裡的，不是後台建的活動——以後的法會一律在
              「祈福管理」建一筆，辦完在後台下架即可，不必再改程式。
              法會辦過的紀錄留在歲時節慶上（blessing_events 那一筆，見
              blessing_event_pudu_2026.sql），刪掉那一筆行事曆上 9/13 就空了。 */}
          {!isSharedGuest('blessing') && (<>
          {blessingEvents.length === 0 ? (
            <div className="text-center text-gray-400 py-12 text-sm space-y-2">
              <p>目前暫無其他祈福活動</p>
              {/* 公佈欄關閉時不要留這顆——它會捲到一個不存在的區塊，等於按了沒反應 */}
              {ENABLE_BULLETIN && (
                <button onClick={() => scrollToSection('bulletin')}
                  className="text-temple-red text-xs font-medium hover:underline flex items-center gap-1 mx-auto py-2">
                  查看最新公告 →
                </button>
              )}
            </div>
          ) : (
            <div ref={blessingListRef} className="space-y-5 scroll-mt-24">
              {blessingEventsPage.map(ev => {
                const now = new Date();
                const deadlinePassed = isBlessingClosed(ev, now);
                const daysLeft = ev.registrationDeadline
                  ? Math.ceil((new Date(ev.registrationDeadline).getTime() - now.getTime()) / 86400000)
                  : null;
                return (
                  <div key={ev.id} className="bg-white rounded-2xl border border-temple-gold/30 shadow-sm overflow-hidden hover:shadow-md transition-shadow">
                    {/*
                      **海報在上、整張卡寬**（2026-10-30 廟方確認「不用輪播」）。
                      這是廟方 2026-10-11 對公佈欄下的同一條結論——「直接就把圖在欄位內
                      大大的展開，下面再接文字即可，這樣比較大氣」——祈福活動頁當時沒跟上。

                      **而且這一頁的海報是縮水過的，不只是一直都小。** 原本的框
                      `max-h-32 max-w-24`（128×96）是配**直式**海報調的：853×1280 會塞滿
                      高度變成 85×128。廟方後來把海報統一成 3:2 橫式（1526×1030），
                      同一個框就被寬度卡住、變成 96×65，**面積只剩四成**，而且不會報錯。

                      尺寸與占位的規則（不裁、不壓、載入前先把位置留好）都在 PosterImage，
                      與公佈欄共用同一支。
                      還是可以點開看原圖——海報上的小字（祈願文、注意事項）這個尺寸仍讀不到。
                    */}
                    {ev.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setPosterUrl(ev.imageUrl!)}
                        aria-label={`看 ${ev.title} 的海報大圖`}
                        /* **不要襯底色**（2026-10-30）：直式海報不裁不壓就一定會在兩側留白，
                           襯一塊金色等於把那段留白框成燈箱、整張圖看起來反而更小。
                           卡片是白的，海報置中放在白底上，留白自然看不見。
                           這與公佈欄、神明管理那條「不要框也不要底色」是同一條規則。 */
                        /* 哀悼灰階期間海報一律保留原色（廟方 2026-12-03：過往活動海報也要彩色；原本 11-29 只留收報名中的） */
                        className={`mourning-keep tap block w-full focus:outline-none focus:ring-2 focus:ring-inset focus:ring-temple-red/40`}
                      >
                        <PosterImage
                          src={ev.imageUrl}
                          maxH={POSTER_LIST_MAX_H}
                          className="hover:opacity-95 transition-opacity"
                        />
                      </button>
                    )}
                    <div className="p-6">
                      <div className="flex flex-wrap items-start gap-4">
                        {/* 沒有海報的活動才給圖示佔位，不要留一塊空白 */}
                        {!ev.imageUrl && (
                          <div className="w-12 h-12 bg-temple-red/10 rounded-full flex items-center justify-center shrink-0">
                            <HeartHandshake className="w-6 h-6 text-temple-red" aria-hidden="true" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            <h4 className="text-xl font-bold text-temple-dark font-serif">{ev.title}</h4>
                            {/* 配色取自全站那組（components/tagStyles.ts）。
                                「剩 N 天」原本是 orange-100，在廟紅＋金的版面上是外來色；
                                改用褐實心——它本來就要是這一排裡最醒目的那一個。 */}
                            <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${TAG_BROWN}`}>{ev.eventType}</span>
                            {deadlinePassed && <span className={`text-xs px-2.5 py-1 rounded-full ${TAG_STATE_OVER}`}>報名已截止</span>}
                            {!deadlinePassed && daysLeft !== null && daysLeft <= 7 && daysLeft > 0 && (
                              <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${TAG_SOLID}`}>剩 {daysLeft} 天截止</span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-gray-500 mb-3">
                            <span className="flex items-center gap-1.5">
                              <Calendar className="w-4 h-4 text-temple-gold" />
                              {ev.startDate === ev.endDate ? ev.startDate : `${ev.startDate} ～ ${ev.endDate}`}
                            </span>
                            {ev.packages && ev.packages.length > 0 ? (
                              <span className="flex items-center gap-1.5">
                                <span className="text-temple-gold">$</span>
                                {ev.packages.length} 個方案・起 NT${Math.min(...ev.packages.map(p => p.fee)).toLocaleString()}
                              </span>
                            ) : ev.fee > 0 && (
                              <span className="flex items-center gap-1.5">
                                <span className="text-temple-gold">$</span>費用 NT${ev.fee.toLocaleString()}
                              </span>
                            )}
                            {ev.registrationDeadline && !deadlinePassed && (
                              <span className="flex items-center gap-1.5">
                                <Clock className="w-4 h-4 text-temple-gold" />
                                報名截至 {new Date(ev.registrationDeadline).toLocaleDateString('zh-TW')}
                              </span>
                            )}
                          </div>
                          {/* 收起時不套 whitespace-pre-line：廟方每行只有 8–12 字，
                              照原樣斷行的話兩行只剩二十幾個字，引子等於沒寫。
                              展開後才還原他們的斷行（同公佈欄的處理）。 */}
                          {ev.description && (() => {
                            const open = expandedEvent === ev.id;
                            // 短說明不需要開關。70 字約是手機上兩行的量，再多才會被截
                            const long = ev.description.trim().length > 70;
                            return (
                              <>
                                <p className={`text-sm text-gray-500 leading-relaxed ${
                                  open ? 'whitespace-pre-line' : long ? 'line-clamp-2' : ''
                                }`}>
                                  {ev.description}
                                </p>
                                {long && (
                                  <button type="button"
                                    onClick={() => setExpandedEvent(open ? null : ev.id)}
                                    aria-expanded={open}
                                    className="mt-1.5 inline-flex items-center gap-1 text-sm font-medium text-temple-red hover:underline py-1">
                                    {open ? '收合說明' : '看完整說明'}
                                    <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
                                  </button>
                                )}
                              </>
                            );
                          })()}
                        </div>
                        {/* 手機上整條攤開、自己一列：375px 扣掉海報與內距只剩約 170px 給文字，
                            報名鈕再擠進同一列會把活動名稱壓成兩三行。桌機空間夠，維持在右側

                            **報名走外部表單的活動不給這顆鈕**（externalForm，目前只有普渡）：
                            它開的是一般祈福報名流程，跟那個活動無關，信眾填了會變成一筆
                            對不到任何場次的孤兒訂單。這種活動平常靠 is_active 擋在列表外，
                            這裡是第二道——只靠一個旗標擋，誰手滑打開就出事。 */}
                        <button
                          onClick={() => openBlessingModal(ev)}
                          disabled={deadlinePassed || !!ev.externalForm}
                          className="w-full sm:w-auto shrink-0 px-5 py-2.5 bg-temple-red text-white text-sm font-semibold rounded-xl hover:bg-temple-red/90 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
                        >
                          {ev.externalForm ? '本活動另有報名表' : deadlinePassed ? '已截止' : '我要報名'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <Pagination
            page={blessingSafePage}
            count={blessingPageCount}
            onChange={goBlessingPage}
            label="祈福活動"
          />
          </>)}
        </div>

        {/* ── 共享報名 Panel（祈福）── */}
        {ENABLE_GROUP_BOOKING && sharedSession?.serviceType === 'blessing' && (
          <div className="max-w-2xl mx-auto px-4 mt-6">
            <SharedFormPanel
              session={sharedSession} isCreator={isCreator}
              lampConfigs={lampConfigs}
              blessingEvent={blessingEvents.find(ev => ev.id === sharedSession.config.eventId) ?? null}
              memberProfile={memberProfile}
              onAddEntries={handleAddSharedEntries}
              onSubmitAll={handleSubmitSharedSession}
              posterUrl={blessingEvents.find(ev => ev.id === sharedSession.config.eventId)?.imageUrl
                ?? sharedPoster(sharedSession.serviceType)}
              onPoster={openPoster}
              onDelete={() => handleDeleteSharedSession(sharedSession)}
              onRefresh={async () => { const u = await getSharedSession(sharedSession.id); if (u) setSharedSession(u); }}
              submitStatus={sharedSubmitStatus}
            />
          </div>
        )}

        {/* ── 祈福報名 Modal ── */}
        {/* 海報大圖。z-[60] 壓在報名視窗（z-50）之上——從報名視窗裡點開的圖
            若疊在它下面，等於點了沒反應。Esc 與點背景都關得掉。 */}
        {posterUrl && (
          <div className="fixed inset-0 z-[60] bg-black/85 overflow-auto overscroll-contain p-4 sm:p-8"
            role="dialog" aria-modal="true" aria-label="活動海報"
            onClick={() => setPosterUrl(null)}>
            <button type="button" onClick={() => setPosterUrl(null)} aria-label="關閉"
              className="fixed top-4 right-4 z-10 p-2 rounded-full bg-black/60 text-white hover:bg-black/80">
              <X className="w-6 h-6" />
            </button>
            {/* 放大圖保留原色（2026-11-29 哀悼灰階期間），已截止的祈福活動除外 */}
            <img src={posterUrl} alt="活動海報"
              className={`mourning-keep block mx-auto w-full max-w-2xl h-auto rounded-lg`} onClick={e => e.stopPropagation()} />
          </div>
        )}

        {blessingModal && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setBlessingModal(null)}>
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between rounded-t-2xl z-10">
                <div>
                  <h3 className="font-bold text-gray-800 text-lg font-serif">{blessingModal.title}</h3>
                  <p className="text-xs text-gray-400 mt-0.5">{blessingModal.startDate === blessingModal.endDate ? blessingModal.startDate : `${blessingModal.startDate} ～ ${blessingModal.endDate}`}</p>
                </div>
                <button onClick={() => setBlessingModal(null)} className="text-gray-400 hover:text-gray-600 p-1"><X className="w-5 h-5" /></button>
              </div>

              <div className="px-6 py-5">
                {/* 海報放在報名表最上面：信眾是看完海報才決定要不要報名的，
                    把它留在上一頁等於要他關掉視窗再回去看。送出成功後不再顯示——
                    那一頁要講的是「報名好了」，海報已經沒有作用。 */}
                {blessingModal.imageUrl && blessingStatus !== 'success' && (
                  <button type="button" onClick={() => openPoster(blessingModal.imageUrl!)}
                    className="block w-full mb-5 rounded-xl overflow-hidden focus:outline-none focus:ring-2 focus:ring-temple-red/40"
                    aria-label="看海報大圖">
                    <img src={blessingModal.imageUrl} alt={`${blessingModal.title} 海報`}
                      /* 哀悼灰階期間保留原色：開得了報名視窗的就是還在收報名的活動 */
                      className="mourning-keep block mx-auto w-auto h-auto max-w-full max-h-[22rem] rounded-xl border border-temple-gold/20" />
                    <span className="block mt-1.5 text-xs text-gray-400">點圖看大圖</span>
                  </button>
                )}
                {blessingStatus === 'success' ? (
                  <SuccessPanel className="text-center py-8">
                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <CheckCircle2 className="w-8 h-8 text-green-500" />
                    </div>
                    <h4 className="text-xl font-bold text-gray-800 mb-2">報名成功！</h4>
                    <p className="text-gray-500 text-sm mb-2">感謝您的報名，廟方將與您確認相關細節。</p>
                    <p className="text-gray-400 text-xs mb-4">共 {blessingPersons.length} 人</p>
                    {lineLink?.table === 'blessing_registrations' && <LineLinkCard table={lineLink.table} ids={lineLink.ids} className="mb-6" />}
                    {!member && (
                      <div className="mb-4 mx-auto max-w-xs bg-temple-gold/10 border border-temple-gold/40 rounded-xl p-4 text-center">
                      {/* **要點名 LINE**（2026-10-16）：長輩的門檻是「要記密碼」，而那件事
                          我們已經解決了（會員中心第一順位就是 LINE 登入），只是沒告訴他。
                          順帶一提，用 LINE 登入時會一併詢問要不要加官方帳號好友（bot_prompt），
                          所以這一行同時是 LINE 好友數的主要成長來源。 */}
                        <p className="text-sm font-semibold text-temple-dark mb-1">用 LINE 加入會員</p>
                        <p className="text-xs text-gray-500 mb-3">一按就好，不必記密碼。下次填表更快，還能管理親友通訊錄。</p>
                        <button type="button" onClick={() => { setBlessingModal(null); setShowMemberPortal(true); }}
                          className="px-4 py-2 bg-temple-red text-white text-xs font-medium rounded-lg hover:bg-[#5C1A04] transition-colors">
                          立即加入會員
                        </button>
                      </div>
                    )}
                    <button onClick={() => setBlessingModal(null)} className="px-6 py-2.5 bg-gray-100 text-gray-600 rounded-lg text-sm font-medium hover:bg-gray-200 transition-colors">關閉</button>
                  </SuccessPanel>
                ) : (
                  <form onSubmit={handleBlessingSubmit} className="space-y-4">
                    {!member && <LineLoginHint />}
                    {/* 人員卡片列表 */}
                    {blessingPersons.map((p, idx) => (
                      <div key={p.id} className="p-3 sm:p-4 bg-gray-50 border border-gray-200 rounded-xl space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-gray-600">
                            第 {idx + 1} 位報名者{p.contactLabel ? <span className="ml-1.5 text-xs text-temple-red font-normal bg-temple-red/10 px-1.5 py-0.5 rounded-full">{p.contactLabel}</span> : null}
                          </span>
                          <div className="flex items-center gap-2">
                            <button type="button" onClick={() => handleOpenContactPicker('blessing', p.id)}
                              className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-full bg-temple-gold/20 border border-temple-gold text-temple-dark hover:bg-temple-gold/40 transition-all">
                              <BookUser className="w-3 h-3 text-temple-red" /> 通訊錄
                            </button>
                            {blessingPersons.length > 1 && (
                              <button type="button" onClick={() => setBlessingPersons(prev => prev.filter(x => x.id !== p.id))}
                                className="p-1 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block">
                              <span className="block text-xs font-medium text-gray-600 mb-1">姓名 *</span>
                              <input required value={p.name} onChange={e => setBlessingPersons(prev => prev.map(x => x.id === p.id ? { ...x, name: e.target.value } : x))}
                              onBlur={() => releaseSelfLabel(setBlessingPersons, p.id)}
                              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none" />
                            </label>
                          </div>
                          <div>
                            <label className="block">
                              <span className="block text-xs font-medium text-gray-600 mb-1">性別</span>
                              <select value={p.gender} onChange={e => setBlessingPersons(prev => prev.map(x => x.id === p.id ? { ...x, gender: e.target.value } : x))}
                              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none bg-white">
                              <option value="">不指定</option>
                              {['信士', '信女', '小兒（16歲以下）', '小女兒（16歲以下）'].map(g => <option key={g} value={g}>{g}</option>)}
                            </select>
                            </label>
                          </div>
                          <div className="col-span-2">
                            <label className="block">
                              <span className="block text-xs font-medium text-gray-600 mb-1">稱謂 / 關係 *</span>
                              <select required value={p.contactLabel || ''}
                              onChange={e => setBlessingPersons(prev => prev.map(x => x.id === p.id ? { ...x, contactLabel: e.target.value } : x))}
                              className={`w-full border ${relationCls(p.contactLabel)} rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none bg-white`}>
                              <option value="">請選擇（這位是您的誰）</option>
                              {relationOptions(blessingPersons, p.id)}
                            </select>
                            </label>
                          </div>
                        </div>
                        {/* 護持方案（有多方案時才顯示） */}
                        {blessingModal.packages && blessingModal.packages.length > 0 && (() => {
                          // 各方案已報名人數（來自統計 RPC）
                          const pkgCount = eventStats.packageCounts;
                          return (
                            <div>
                              <label className="block text-xs font-medium text-gray-600 mb-1.5">護持方案 *</label>
                              <div className="space-y-1.5">
                                {blessingModal.packages.map(pkg => {
                                  const claimed = pkgCount[pkg.name] || 0;
                                  const remaining = pkg.totalQty ? pkg.totalQty - claimed : null;
                                  const isFull = remaining !== null && remaining <= 0;
                                  const isSelected = p.packageId === pkg.id;
                                  return (
                                    <label key={pkg.id} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border cursor-pointer transition-all select-none ${
                                      isFull ? 'opacity-50 cursor-not-allowed border-gray-200 bg-gray-50'
                                      : isSelected ? 'border-temple-red bg-temple-red/5'
                                      : 'border-gray-200 hover:border-temple-red/40 bg-white'
                                    }`}>
                                      <input type="radio" name={`pkg-${p.id}`} required
                                        disabled={isFull}
                                        checked={isSelected}
                                        onChange={() => !isFull && setBlessingPersons(prev => prev.map(x => x.id === p.id ? { ...x, packageId: pkg.id } : x))}
                                        className="accent-temple-red w-4 h-4 shrink-0" />
                                      <div className="flex-1 min-w-0">
                                        <span className="text-sm font-medium text-gray-800">{pkg.name}</span>
                                        {pkg.description && <span className="text-xs text-gray-400 ml-1.5">{pkg.description}</span>}
                                      </div>
                                      <div className="text-right shrink-0">
                                        <p className="text-sm font-semibold text-temple-red">NT${pkg.fee.toLocaleString()}</p>
                                        {remaining !== null && (
                                          <p className={`text-[11px] ${isFull ? 'text-red-500 font-semibold' : 'text-gray-400'}`}>
                                            {isFull ? '名額已滿' : `剩 ${remaining} 名`}
                                          </p>
                                        )}
                                      </div>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })()}
                        {/* 加購項目（有設定時才顯示） */}
                        {blessingModal.addons && blessingModal.addons.length > 0 && (() => {
                          const fixedAddons = blessingModal.addons.filter(a => !a.voluntary);
                          const voluntaryAddons = blessingModal.addons.filter(a => a.voluntary);
                          // 金額一律在下面那塊「此人合計」算，這裡只畫項目——
                          // 算兩次就是兩份會各自走樣的算式（同 serviceAmount.ts 那條教訓）
                          return (
                            <>
                            {/**
                             * 隨喜。**排在加購之前，而且是整個區塊裡最顯眼的一塊**
                             * （廟方 2026-10-23：「隨喜是很重要的！」「隨喜再明顯，放在加購上面」）。
                             *
                             * 它原本是「加購項目（可多選）」裡的最後一列，等於把它框成一件可以買的
                             * 商品——而隨喜不是商品是心意，擺在購物清單的尾巴，語意與份量都不對。
                             *
                             * 顏色也整個換掉：原本是 Tailwind 的綠（border-green-200／bg-green-50／
                             * text-green-600），全站規則是「綠色只留給送出成功的勾勾與進度條」，
                             * 而且 inkTheme 根本沒有 green 的規則，青花紙底下整塊掉成灰濁的藍，
                             * 廟方的原話是「配色真的很讓人沒感覺，不想報名」。
                             *
                             * **常見金額是給長者用的**：全站主要使用者是長輩，在手機上叫出數字鍵盤
                             * 再打四位數是真實的門檻。那三個數字取自本壇自己的價目（300／600／1200），
                             * 不是憑空訂的；要改就改 VOLUNTARY_PRESETS。按一下填入、再按一下清掉，
                             * 旁邊永遠留著可以自己打的欄位——隨喜的意義就是不拘金額。
                             */}
                            {voluntaryAddons.length > 0 && (
                              /* **單色底不要漸層。** 漸層會讓這一塊對對比稽核整個隱形——量法遇到
                                  backgroundImage 就跳過（那是刻意的，漸層讀不出單一顏色），
                                  於是新加的這塊完全沒被檢查，實測「NT$」在漸層亮端只有 3.91:1。
                                  換成 bg-temple-gold/15 之後，既有那條「金底上的 temple-red 要亮
                                  一階」也接得到（選擇器比對的是 bg-temple-gold/，漸層的
                                  from-temple-gold/ 比對不到）。 */
                              <div className="border-2 border-temple-gold rounded-xl overflow-hidden bg-temple-gold/15 shadow-sm">
                                {/* 標頭：整個報名流程裡只有這一塊有，份量就是靠它拉開的。
                                    **深底配白字，不要金底配白字**——金底（#C49820）上的白字量到只有
                                    3.17:1，正是本專案記過的「金字壓在金箔上等於沒有字」。
                                    深字在金底上雖有 4.92:1，但 inkTheme 會把品牌深色翻成亮色
                                    （它假設背景是深的），兩套主題顧不了。
                                    改成 temple-red 深底：白字在深褐上 6 倍以上，而且 div 不會被
                                    inkTheme 的 section/button 規則碰到，深淺兩套長得一樣。 */}
                                <div className="bg-temple-red px-4 py-2.5 flex items-center gap-2">
                                  <HeartHandshake className="w-5 h-5 text-white shrink-0" aria-hidden="true" />
                                  <span className="text-sm font-bold text-white tracking-wide">隨喜功德</span>
                                </div>
                                <div className="p-4">
                                  {voluntaryAddons.map((addon, vi) => {
                                    const cur = p.voluntaryFees?.[addon.id] || 0;
                                    const setVol = (v: number) => setBlessingPersons(prev => prev.map(x => x.id === p.id ? {
                                      ...x, voluntaryFees: { ...(x.voluntaryFees || {}), [addon.id]: v },
                                    } : x));
                                    return (
                                      <div key={addon.id} className={vi > 0 ? 'mt-4 pt-4 border-t border-temple-gold/30' : ''}>
                                        {/* 只有一項隨喜時不再印一次名稱——標頭已經寫了，兩行一樣的字是重複 */}
                                        {(voluntaryAddons.length > 1 || (addon.name && addon.name !== '隨喜')) && (
                                          <p className="text-sm font-bold text-temple-red mb-1">{addon.name || '隨喜'}</p>
                                        )}
                                        <p className="text-sm text-gray-700 leading-relaxed">
                                          {addon.description || '不拘金額，一分心意即是一分功德。'}
                                        </p>
                                        <div className="flex flex-wrap items-center gap-2 mt-3">
                                          {VOLUNTARY_PRESETS.map(amt => (
                                            <button key={amt} type="button"
                                              onClick={() => setVol(cur === amt ? 0 : amt)}
                                              aria-pressed={cur === amt}
                                              className={`px-4 py-2 rounded-full border-2 text-sm font-bold transition-colors ${
                                                cur === amt
                                                  ? 'bg-temple-red border-temple-red text-white'
                                                  : 'bg-white border-temple-gold/60 text-temple-red hover:border-temple-gold hover:bg-temple-gold/15'}`}>
                                              NT${amt.toLocaleString()}
                                            </button>
                                          ))}
                                          <label className="flex items-center gap-1.5">
                                            <span className="text-sm text-temple-red font-bold">NT$</span>
                                            <input type="number" min="1" inputMode="numeric" placeholder="自填"
                                              value={cur || ''}
                                              onChange={e => setVol(e.target.value ? Number(e.target.value) : 0)}
                                              className="w-24 px-3 py-2 rounded-lg border-2 border-temple-gold/50 bg-white text-sm font-semibold text-right focus:outline-none focus:ring-2 focus:ring-temple-gold" />
                                          </label>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {fixedAddons.length > 0 && (
                            <div className="border border-temple-gold/30 rounded-xl p-3 bg-temple-gold/5">
                              <p className="text-xs font-semibold text-temple-dark mb-2 flex items-center gap-1.5">
                                <ShoppingBag className="w-3.5 h-3.5" /> 加購項目（可多選）
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                {fixedAddons.map(addon => (
                                  <label key={addon.id} className="flex items-center gap-2 p-2.5 rounded-lg border border-temple-gold/35 bg-temple-gold/5 cursor-pointer hover:border-temple-gold hover:bg-temple-gold/15 transition-all">
                                    <input type="checkbox" className="accent-temple-red w-4 h-4"
                                      checked={(p.selectedAddonIds || []).includes(addon.id)}
                                      onChange={e => setBlessingPersons(prev => prev.map(x => x.id === p.id ? {
                                        ...x,
                                        selectedAddonIds: e.target.checked
                                          ? [...(x.selectedAddonIds || []), addon.id]
                                          : (x.selectedAddonIds || []).filter(id => id !== addon.id)
                                      } : x))} />
                                    <span className="text-sm text-gray-700 flex-1">{addon.name}</span>
                                    <span className="text-xs font-semibold text-temple-red">NT${addon.fee.toLocaleString()}</span>
                                  </label>
                                ))}
                              </div>
                            </div>
                            )}
                            </>
                          );
                        })()}
                        {/* 供品名額認領（有設定時才顯示） */}
                        {blessingModal.offerings && blessingModal.offerings.length > 0 && (() => {
                          // 每個供品實際已認領數（來自統計 RPC）
                          const offeringClaimedMap = eventStats.offeringCounts;
                          return (
                            /* **整塊原本是 Tailwind 的橘**（orange-300／50／800／500／700），
                               跟加購的綠一樣不在站上的色票裡，而 inkTheme 也沒有 orange 的規則——
                               青花紙底下整塊掉成灰的，廟方 2026-10-23 回報「配色很讓人沒感覺」。
                               **標題原本還掛著 🕯 emoji**，而全站規則是不用 emoji、裝飾用線條與色塊。 */
                            <div className="border border-temple-gold/40 rounded-xl p-3 bg-temple-gold/5">
                              <p className="text-xs font-semibold text-temple-red mb-2 flex items-center gap-1.5">
                                <Flame className="w-3.5 h-3.5" aria-hidden="true" /> 法會供品認領（限量，先到先得）
                              </p>
                              <div className="space-y-1.5">
                                {blessingModal.offerings.map(off => {
                                  const dbClaimed = offeringClaimedMap[off.id] || 0;
                                  const remaining = off.totalQty - dbClaimed;
                                  const isFull = remaining <= 0;
                                  const isChecked = (p.claimedOfferingIds || []).includes(off.id);
                                  return (
                                    <label key={off.id} className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-all select-none ${
                                      isFull && !isChecked ? 'opacity-50 cursor-not-allowed border-gray-200 bg-gray-50'
                                      : isChecked ? 'border-temple-gold bg-temple-gold/20 cursor-pointer'
                                      : 'border-temple-gold/30 bg-white hover:border-temple-gold hover:bg-temple-gold/10 cursor-pointer'
                                    }`}>
                                      <input type="checkbox"
                                        disabled={isFull && !isChecked}
                                        checked={isChecked}
                                        onChange={e => setBlessingPersons(prev => prev.map(x => x.id === p.id ? {
                                          ...x,
                                          claimedOfferingIds: e.target.checked
                                            ? [...(x.claimedOfferingIds || []), off.id]
                                            : (x.claimedOfferingIds || []).filter(id => id !== off.id)
                                        } : x))}
                                        className="accent-temple-red w-4 h-4 shrink-0" />
                                      <div className="flex-1 min-w-0">
                                        <span className="text-sm text-gray-800 font-medium">{off.name}</span>
                                        {off.description && <span className="text-xs text-gray-400 ml-1.5">{off.description}</span>}
                                      </div>
                                      <div className="shrink-0 text-right">
                                        {off.fee && off.fee > 0
                                          ? <span className="text-xs font-semibold text-temple-red">NT${off.fee.toLocaleString()}</span>
                                          : <span className="text-xs text-gray-400">免費認領</span>}
                                        <div className={`text-[11px] mt-0.5 ${isFull ? 'text-gray-500 font-semibold' : 'text-gray-400'}`}>
                                          {isFull ? '已全數認領' : `剩餘 ${remaining} 份`}
                                        </div>
                                      </div>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })()}
                        {/**
                         * 此人合計。**放在所有項目之後**（廟方 2026-10-23：「應該要放到最後」）。
                         * 它是「這個人要付多少」，排在方案／隨喜／加購／供品全部挑完之後才合理；
                         * 原本夾在加購與供品中間，等於清單還沒列完就先報一個總數。
                         *
                         * **算式只有這一份**。加購那一塊以前也算一次，兩份遲早各自走樣——
                         * 祈福的金額就因為算式被複製了三份而錯了三個月（見 serviceAmount.ts）。
                         * 搬到外面也順便修掉一個 bug：「只設隨喜、沒有固定加購」的活動，
                         * 合計以前長在加購框裡，而那個框沒有固定品項就整個不顯示。
                         *
                         * **要與後台算的一致**：方案 ＋ 加購 ＋ 隨喜 ＋ 供品，與
                         * services/serviceAmount.ts 的 blessingAmount 同一套規則。
                         * 前台少算一項，信眾就會匯錯錢。
                         */}
                        {(() => {
                          const pkg = blessingModal.packages?.find(pk => pk.id === p.packageId);
                          const pkgFee = pkg?.fee ?? (blessingModal.packages?.length ? 0 : (blessingModal.fee ?? 0));
                          const addons = blessingModal.addons || [];
                          const fixedTotal = addons
                            .filter(a => !a.voluntary && (p.selectedAddonIds || []).includes(a.id))
                            .reduce((sum, a) => sum + a.fee, 0);
                          const volTotal = addons
                            .filter(a => a.voluntary)
                            .reduce((sum, a) => sum + (p.voluntaryFees?.[a.id] || 0), 0);
                          const offerTotal = (blessingModal.offerings || [])
                            .filter(o => (p.claimedOfferingIds || []).includes(o.id))
                            .reduce((sum, o) => sum + (o.fee || 0), 0);
                          const total = pkgFee + fixedTotal + volTotal + offerTotal;
                          if (total <= 0) return null;
                          return (
                            <p className="text-right text-sm border-t border-temple-gold/40 pt-2.5">
                              <span className="font-bold text-temple-red">此人合計 NT${total.toLocaleString()}</span>
                              {pkgFee > 0 && (
                                <span className="text-xs text-gray-500 ml-1.5">（含方案 NT${pkgFee.toLocaleString()}）</span>
                              )}
                            </p>
                          );
                        })()}

                        {/* 生日選擇器 */}
                        <BirthDatePicker
                          key={`blessing-${p.id}-${p._bKey ?? 0}`}
                          birthDate={p.birthDate}
                          zodiac={p.zodiac}
                          onChange={(birthDate, zodiac) => setBlessingPersons(prev => prev.map(x => x.id === p.id ? { ...x, birthDate, zodiac } : x))}
                        />
                        <label className="block">
                          <span className="block text-xs font-medium text-gray-600 mb-1">現居地址（選填）</span>
                          <input value={p.address} onChange={e => setBlessingPersons(prev => prev.map(x => x.id === p.id ? { ...x, address: e.target.value } : x))}
                          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none" />
                        </label>
                      </div>
                    ))}

                    {/* 新增報名者 */}
                    <button type="button"
                      onClick={() => setBlessingPersons(prev => [...prev, { id: newId(), name: '', birthDate: '', zodiac: undefined, gender: '', address: memberProfile?.address ?? '', contactLabel: '' }])}
                      className="w-full py-2.5 border-2 border-dashed border-temple-gold/40 rounded-xl text-sm text-temple-red hover:border-temple-gold hover:bg-temple-gold/5 transition-all flex items-center justify-center gap-2">
                      <Plus className="w-4 h-4" /> 新增報名者
                    </button>

                    {/* 訪客電話（未登入才顯示） */}
                    {!member && (
                      <div>
                        <label className="block">
                          <span className="block text-sm font-medium text-gray-700 mb-1">聯絡電話 *</span>
                          <input required type="tel" value={guestPhone} onChange={e => setGuestPhone(e.target.value)}
                          placeholder="請留下方便聯繫的電話"
                          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none" />
                        </label>
                      </div>
                    )}

                    {/* 電子信箱（選填）。理由見另外兩處的註解與 contactEmail 的說明 */}
                    <div>
                      <label className="block">
                        <span className="block text-sm font-medium text-gray-700 mb-1">電子信箱（選填）</span>
                        <input type="email" value={contactEmail} onChange={e => setContactEmail(e.target.value)}
                        placeholder="example@gmail.com"
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none" />
                        <span className="block text-xs text-gray-400 mt-1">填了就會收到廟方確認後的通知；不填也可以報名。</span>
                      </label>
                    </div>

                    {/* 匯款資訊 */}
                    <BankInfoBox account={BANK_GENERAL} />

                    {/* 備註（共用） */}
                    <div>
                      <label className="block">
                        <span className="block text-xs font-medium text-gray-600 mb-1">匯款帳號後五碼（選填）</span>
                        <input value={blessingNotes} onChange={e => setBlessingNotes(e.target.value)}
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none" placeholder="匯款後填寫，方便核對" />
                      </label>
                    </div>

                    {blessingStatus === 'error' && (
                      <div role="alert" className="flex items-center gap-2 text-red-600 text-sm bg-red-50 px-4 py-3 rounded-lg">
                        <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                        送出失敗，請稍後再試。
                      </div>
                    )}
                    <button type="submit" disabled={blessingStatus === 'loading'}
                      className="w-full py-3 bg-temple-red text-white font-bold rounded-lg hover:bg-[#5C1A04] transition-colors disabled:opacity-60 flex items-center justify-center gap-2">
                      {blessingStatus === 'loading' ? '送出中...' : `確認報名（共 ${blessingPersons.length} 人）`}
                    </button>
                    {ENABLE_GROUP_BOOKING && !sharedSession && (<>
                      <button type="button" onClick={() => handleCreateSharedSession('blessing')}
                        disabled={creatingShare}
                        className="w-full py-3 mt-2 rounded-lg text-sm font-semibold border-2 border-[#A37D15] bg-temple-gold/20 text-[#5C4310] hover:bg-temple-gold/35 hover:border-temple-red transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
                        <Share2 className="w-4 h-4" /> 建立共享報名表（揪團）
                      </button>
                      {/* 主揪要有帳號才找得回未送出的表；被揪的人不必登入 */}
                      {!member && <p className="mt-1.5 text-xs text-gray-400 text-center">揪團需登入會員，被您邀請的親友則不需要</p>}
                    </>)}
                  </form>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
      </div>
      )}

      {/* ── 緊急祈願燈（獨立分頁 /urgent）──
          急難時代為稟告、祈福點燈，不收費。三種情況（手術住院／升學考試／冥福接引）
          共用一張表，欄位隨情況切換。會員的姓名地址電話只補空欄位，同其他表單。 */}
      {page === 'urgent' && (
        <Suspense fallback={<PageLoading />}>
          <UrgentPrayerPage
            defaults={{
              name: selfDefaults.name,
              address: selfDefaults.address,
              phone: member ? (memberProfile?.phone ?? '') : '',
              email: contactEmail || undefined,
            }}
            templePhone={siteInfo.phone}
          />
        </Suspense>
      )}

      {/* ── 關於我們完整版（獨立分頁 /about）──
          入口是首頁「關於我們」區塊的「更多」按鈕；導覽列的「關於我們」仍捲到首頁區塊 */}
      {page === 'about' && <AboutPage onBack={() => goToPage('home')} />}
      {page === 'mazu' && <Suspense fallback={<PageLoading />}><MazuPage onBack={() => goToPage('home')} /></Suspense>}
      {page === 'islandTour' && <Suspense fallback={<PageLoading />}><IslandTourPage onBack={() => goToPage('home')} onCleanup={() => goToPage('cleanup')} /></Suspense>}
      {page === 'cleanup' && (
        <Suspense fallback={<PageLoading />}>
          <BeachCleanupPage defaults={{ name: selfDefaults.name, phone: member ? (memberProfile?.phone ?? '') : '' }} onTour={() => goToPage('islandTour')} />
        </Suspense>
      )}

      {/* ── 歲時節慶（獨立分頁 /calendar）──
          入口在導覽列的「更多」下拉最上方。聖誕來自 deity_feasts（存農曆規則，
          每年換算），壇務活動來自 blessing_events（存確定的國曆日） */}
      {page === 'calendar' && (
        <Suspense fallback={<PageLoading />}><CalendarPage onBack={() => goToPage('home')} onSignup={id => openServiceFromBulletin('blessing', id)}
          onBook={id => { setSelectedSessionId(id); goToPage('booking'); }} /></Suspense>
      )}

      {/* ── 公佈欄完整清單（獨立分頁 /bulletins）──
          入口是首頁 #bulletin 底下那顆「查看全部公告」，不進導覽列。
          資料直接傳 feedBulletins：那份已經把真公告與衍生卡合併排序過了，
          這一頁再抓一次只會出現「兩邊順序不一樣」的怪事。 */}
      {page === 'bulletins' && (
        <Suspense fallback={<PageLoading />}>
          <BulletinsPage
            bulletins={feedBulletins}
            initialId={bulletinIdFromPath()}
            onBack={() => goToPage('home')}
            onService={openServiceFromBulletin}
          />
        </Suspense>
      )}

      {/* ── 隱私權政策（獨立分頁 /privacy）──
          內文與頁尾那個彈出視窗共用 PrivacyContent，不是另寫一份。
          這一頁存在的理由是「要有一個網址可以填給別人」（LINE Developers
          要求 Login channel 的隱私權政策網址），所以版面從簡：
          標題、內文、回首頁，不加導覽列入口也不放行銷元素。 */}
      {page === 'privacy' && (
        <div className="relative pt-20 bg-white min-h-screen overflow-hidden">
          <PatternMedallion motif="phoenix" side="r" />
          <section className="page-content py-16 sm:py-20 relative z-10">
            <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
              {/* 標題：小標 h2 → 大標 h1 → 分隔飾（全站統一寫法，見 CLAUDE.md） */}
              <header className="text-center mb-10">
                <h2 className="text-temple-red font-serif text-lg font-bold tracking-widest mb-2 flex items-center justify-center gap-3">
                  <span className="w-8 h-1 bg-temple-gold" aria-hidden="true" />個資保護
                  <span className="w-8 h-1 bg-temple-gold" aria-hidden="true" />
                </h2>
                <h1 className="text-3xl sm:text-4xl font-serif font-bold text-temple-dark">隱私權政策</h1>
                <div className="flex items-center justify-center gap-3 mt-3" aria-hidden="true">
                  <span className="w-12 h-px bg-temple-gold/70" />
                  <span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" />
                  <span className="w-12 h-px bg-temple-gold/70" />
                </div>
              </header>
              <div className="space-y-5 text-sm sm:text-base text-gray-700 leading-relaxed">
                <PrivacyContent siteInfo={siteInfo} />
              </div>
              <div className="mt-14 text-center">
                <button type="button" onClick={() => goToPage('home')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-temple-gold/50 text-temple-dark hover:bg-temple-gold/10 transition-colors">
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />回首頁
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ── 遷址募款（獨立分頁 /relocation）──
          入口在導覽列的「更多」下拉 */}
      {/* donorDefaults 是單向往下傳的（這一頁懶載入，不能反向 import App）：
          已登入的人不必在遷址登記表重打自己的姓名生日地址，規則同四個表單——只補空欄位。 */}
      {page === 'relocation' && (
        <RelocationPage
          onBack={() => goToPage('home')}
          donorDefaults={{ ...selfWithBirth, phone: memberProfile?.phone ?? '' }}
        />
      )}

      {/* ── 祀奉神尊（獨立分頁 /deities）──
          首頁區塊只放前 DEITY_PAGE 尊，這裡列出全部。殿別篩選與首頁共用
          selectedHall，所以從首頁篩了某一殿再點進來，篩選會延續。 */}
      {page === 'deitiesAll' && (
      <div className="pt-20">
        <section className="py-16 sm:py-20 bg-white relative overflow-hidden">
          <PatternMedallion motif="dragon" side="r" />
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="text-center mb-12 sr sr-up">
              <h2 className="text-temple-red font-serif text-lg font-bold tracking-widest mb-2 flex items-center justify-center gap-3">
                <span className="w-8 h-1 bg-temple-gold" />
                神尊介紹
                <span className="w-8 h-1 bg-temple-gold" />
              </h2>
              <h1 className="text-4xl sm:text-5xl font-bold text-temple-dark font-serif">祀奉神尊</h1>
              <div className="flex items-center justify-center gap-3 mt-3 mb-4">
                <span className="w-12 h-px bg-temple-gold/70" />
                <span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" />
                <span className="w-12 h-px bg-temple-gold/70" />
              </div>
              <p className="text-gray-600 max-w-2xl mx-auto">
                和聖壇奉祀的諸位神尊，誠邀諸善信大德一同參拜。
              </p>
            </div>

            {deityHalls.length > 0 && (
              <div className="flex flex-wrap justify-center gap-2 mb-10">
                <button
                  onClick={() => setSelectedHall(null)}
                  className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                    selectedHall === null
                      ? 'bg-temple-red text-white shadow-md'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  全部
                </button>
                {deityHalls.map(h => (
                  <button
                    key={h.id}
                    onClick={() => setSelectedHall(h.id)}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                      selectedHall === h.id
                        ? 'bg-temple-red text-white shadow-md'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {h.name}
                  </button>
                ))}
              </div>
            )}

            {(() => {
              const list = selectedHall ? deities.filter(d => d.hallId === selectedHall) : deities;
              if (list.length === 0) {
                return <p className="text-center text-gray-400">{deities.length === 0 ? '載入中...' : '此殿尚無神明'}</p>;
              }
              return (
                <>
                  <p className="text-center text-sm text-gray-400 mb-8">共 {list.length} 尊</p>
                  <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
                    {list.map((deity, di) => <DeityCard key={deity.id} deity={deity} index={di} />)}
                  </div>
                </>
              );
            })()}

            <div className="mt-16 text-center">
              <button
                onClick={() => goToPage('home')}
                className="px-6 py-2.5 rounded-full border border-temple-gold/60 text-temple-red hover:bg-temple-gold/10 transition-colors"
              >
                返回首頁
              </button>
            </div>
          </div>
        </section>
      </div>
      )}

      {/* ── 神尊修復（獨立分頁 /repair）── */}
      {page === 'repair' && (
      <div className="pt-20">
      {repairProjects.length === 0 && (
        <section className="py-32 text-center relative overflow-hidden">
          {/* 空狀態也是一段，一樣要有團紋——整片空白又什麼紋樣都沒有，
              看起來比較像壞掉而不是「目前沒有」 */}
          <PatternMedallion motif="phoenix" side="r" />
          <div className="relative z-10">
            <h3 className="text-3xl font-bold text-temple-dark font-serif mb-4">神尊修復專區</h3>
            <p className="text-gray-500">目前沒有進行中的修復專案，感謝您的關心。</p>
            <button onClick={() => goToPage('home')} className="mt-8 px-6 py-2.5 rounded-full border border-temple-gold/60 text-temple-red hover:bg-temple-gold/10 transition-colors">
              返回首頁
            </button>
          </div>
        </section>
      )}
      {repairProjects.length > 0 && (
      <section id="repair" className="py-20 bg-white relative overflow-hidden">
        <PatternMedallion motif="phoenix" side="r" />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center mb-12">
            <h2 className="text-temple-red font-serif text-lg font-bold tracking-widest mb-2 flex items-center justify-center gap-3">
              <span className="w-8 h-1 bg-temple-gold" />
              護持修復
              <span className="w-8 h-1 bg-temple-gold" />
            </h2>
            <h1 className="text-4xl sm:text-5xl font-bold text-temple-dark mb-2 font-serif">
              神尊修復專區
            </h1>
            <div className="flex items-center justify-center gap-3 mt-3 mb-4">
              <span className="w-12 h-px bg-amber-400/70" />
              <span className="w-2 h-2 rotate-45 bg-amber-500 inline-block" />
              <span className="w-12 h-px bg-amber-400/70" />
            </div>
            <p className="text-gray-600 max-w-2xl mx-auto">
              點選神尊卡片即可捐獻，您的善心將專款專用於修復指定神尊。
            </p>
          </div>

          {/* 神尊卡片牆：直式大圖，點卡片開啟詳情與捐獻視窗 */}
          {(() => {
            const shown = repairProjects.slice(0, repairShown);
            const remaining = repairProjects.length - shown.length;
            return (
              <div className="space-y-8">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-5 sm:gap-6">
                  {shown.map(proj => {
                    const raised = repairProjectTotals[proj.id] || 0;
                    const pct = proj.targetAmount > 0
                      ? Math.min(100, Math.round((raised / proj.targetAmount) * 100))
                      : null;
                    const reached = pct !== null && pct >= 100;
                    return (
                      <button type="button" key={proj.id}
                        onClick={() => { setRepairSelectedProj(proj); setRepairFormStatus('idle'); }}
                        className="group text-left rounded-2xl overflow-hidden bg-white border border-gray-200 hover:border-amber-400 hover:shadow-xl transition-all">
                        {/* 直式比例：神尊立像是直的，方形會把頭尾裁掉 */}
                        <div className="relative aspect-[3/4] bg-gradient-to-br from-amber-50 to-gray-100 overflow-hidden">
                          {proj.imageUrl
                            ? <SiteImg src={proj.imageUrl} alt={proj.name} loading="lazy" sizes="(max-width: 639px) 50vw, 300px"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                            : <div className="w-full h-full flex items-center justify-center">
                                <Flame className="w-12 h-12 text-amber-200" />
                              </div>}
                          {/* 「已達標」壓在照片上，所以用實心的那一個（白字才讀得到）。
                              原本是 bg-green-500——綠色在本站只留給「送出成功」的勾勾
                              與進度條，標籤一律走 components/tagStyles.ts 那組 */}
                          {reached && (
                            <span className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-[11px] font-bold shadow ${TAG_SOLID}`}>
                              已達標
                            </span>
                          )}
                          {/* 名稱壓在圖片下緣，深色漸層確保白字讀得到 */}
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-3 pt-8 pb-2.5">
                            <p className="text-white font-bold font-serif text-base sm:text-lg leading-tight drop-shadow">{proj.name}</p>
                          </div>
                        </div>
                        <div className="p-3 sm:p-4 space-y-2">
                          {proj.description && (
                            <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">{proj.description}</p>
                          )}
                          {pct !== null ? (
                            <div className="space-y-1">
                              <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                                <div className={`h-full rounded-full transition-all ${reached ? 'bg-green-500' : 'bg-amber-500'}`} style={{ width: `${pct}%` }} />
                              </div>
                              <div className="flex justify-between text-[11px] text-gray-500">
                                <span>已募 NT${raised.toLocaleString()}</span>
                                <span className="font-bold">{pct}%</span>
                              </div>
                            </div>
                          ) : (
                            <p className="text-[11px] text-gray-400">隨喜護持</p>
                          )}
                          <span className="block text-center text-sm font-bold text-amber-600 group-hover:text-amber-700 pt-1">
                            護持修復 →
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {remaining > 0 && (
                  <div className="text-center">
                    <button type="button"
                      onClick={() => setRepairShown(n => n + REPAIR_PAGE_SIZE)}
                      className="inline-flex items-center gap-2 px-8 py-3 rounded-full border border-amber-400 text-amber-700 font-medium hover:bg-amber-50 transition-all">
                      顯示更多
                      <span className="text-sm text-gray-500">（還有 {remaining} 尊）</span>
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })()}

          {/* 神尊詳情與捐獻：用視窗而非接在卡片牆下方。
              十尊以上時，表單長在整面卡片牆底下會離被點的卡片很遠，
              使用者按完會以為沒反應。 */}
          {repairSelectedProj && (
            <div
              className="fixed inset-0 z-[70] overflow-y-auto bg-black/60 backdrop-blur-sm"
              onClick={() => setRepairSelectedProj(null)}
            >
            {/* 捲動容器要是外層的 fixed，置中放在內層並加 min-h-full。
                若把 items-center 直接放在 fixed+overflow 的同一層，內容比視窗高時
                上緣會被推到捲動起點之上、永遠捲不到——關閉鈕與神尊的頭就消失了。 */}
            <div className="flex min-h-full items-start sm:items-center justify-center p-0 sm:p-6">
            <div
              className="bg-white w-full sm:max-w-2xl sm:rounded-2xl shadow-2xl overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              {/* 大圖：這是使用者要求的重點——看得清楚神尊本尊 */}
              <div className="relative">
                {repairSelectedProj.imageUrl
                  ? <img src={repairSelectedProj.imageUrl} alt={repairSelectedProj.name}
                      className="w-full max-h-[55vh] object-contain bg-gradient-to-b from-amber-50 to-white" />
                  : <div className="w-full h-56 bg-amber-50 flex items-center justify-center">
                      <Flame className="w-16 h-16 text-amber-200" />
                    </div>}
                <button type="button" onClick={() => setRepairSelectedProj(null)}
                  className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6">
                <h4 className="text-2xl font-bold text-temple-dark font-serif mb-1">{repairSelectedProj.name}</h4>
                <p className="text-xs text-amber-600 mb-3">專款專用 · 修復捐獻</p>
                {repairSelectedProj.description && (
                  <p className="text-sm text-gray-600 leading-relaxed mb-4 whitespace-pre-wrap">{repairSelectedProj.description}</p>
                )}
                {repairSelectedProj.targetAmount > 0 && (() => {
                  const raised = repairProjectTotals[repairSelectedProj.id] || 0;
                  const pct = Math.min(100, Math.round((raised / repairSelectedProj.targetAmount) * 100));
                  return (
                    <div className="mb-5 space-y-1">
                      <div className="w-full h-3 bg-gray-200 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${pct >= 100 ? 'bg-green-500' : 'bg-amber-500'}`} style={{ width: `${pct}%` }} />
                      </div>
                      <div className="flex justify-between text-xs text-gray-500">
                        <span>已募 NT${raised.toLocaleString()}</span>
                        <span>目標 NT${repairSelectedProj.targetAmount.toLocaleString()}（{pct}%）</span>
                      </div>
                    </div>
                  );
                })()}

              {repairFormStatus === 'success' ? (
                <SuccessPanel className="text-center py-8 bg-green-50 rounded-2xl border border-green-200">
                  <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-3" />
                  <p className="text-lg font-bold text-gray-900 mb-1">感謝您護持修復「{repairSelectedProj.name}」！</p>
                  <p className="text-sm text-gray-500 mb-4">廟方人員將與您聯繫後續事宜。</p>
                  {repairDoneId && <LineLinkCard table="donations" ids={[repairDoneId]} className="mb-5" />}
                  <button type="button"
                    onClick={() => { setRepairDoneId(''); setRepairSelectedProj(null); setRepairName(''); setRepairAmount(0); setRepairNotes(''); setRepairFormStatus('idle'); }}
                    className="px-5 py-2 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200 transition-colors text-sm">
                    返回
                  </button>
                </SuccessPanel>
              ) : (
                <form onSubmit={async (e) => {
                  e.preventDefault();
                  if (!repairSelectedProj) return;
                  if (!requirePhone()) return;
                  setRepairFormStatus('loading');
                  try {
                    const did = await submitDonation({
                      name: repairName,
                      phone: member ? (memberProfile?.phone ?? '') : guestPhone,
                      amount: repairAmount,
                      type: DonationType.REPAIR,
                      repairProjectId: repairSelectedProj.id,
                      repairProjectName: repairSelectedProj.name,
                      notes: repairNotes || undefined,
                      email: contactEmail || undefined,
                    });
                    // 這張表沒有信箱欄位（它只收姓名與金額），但電話可能對得上
                    // 用信箱註冊的會員——後端會去對，對不上就安靜跳過
                    sendDonationThanks([did]);
                    setRepairDoneId(did);
                    setRepairFormStatus('success');
                    // 重新載入進度
                    getRepairProjectTotals().then(setRepairProjectTotals).catch(() => {});
                  } catch {
                    setRepairFormStatus('error');
                  }
                }} className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-5 sm:p-6 space-y-4">
                  {!member && <LineLoginHint />}
                  {/* 神尊名稱與大圖已在視窗上方，這裡不重複 */}
                  <div className="flex items-center gap-2">
                    <label className="block flex-1">
                      <span className="block text-xs font-medium text-gray-600 mb-1">大德姓名 *</span>
                      <input required type="text" value={repairName}
                      onChange={e => setRepairName(e.target.value)}
                      className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-amber-300/30 focus:border-amber-400 transition-all outline-none" />
                    </label>
                    <button type="button" onClick={() => handleOpenContactPicker('repair', '__repair__')}
                      className="flex items-center gap-1 text-xs px-2.5 py-2 rounded-full bg-temple-gold/20 border border-temple-gold text-temple-dark hover:bg-temple-gold/40 transition-all shrink-0">
                      <BookUser className="w-3 h-3 text-temple-red" /> 通訊錄
                    </button>
                  </div>
                  <label className="block">
                    <span className="block text-xs font-medium text-gray-600 mb-1">捐款金額（NTD）*</span>
                    <input required type="number" min="1" value={repairAmount || ''}
                    onChange={e => setRepairAmount(Number(e.target.value))}
                    className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-amber-300/30 focus:border-amber-400 transition-all outline-none" />
                  </label>
                  {!member && (
                    <label className="block">
                      <span className="block text-xs font-medium text-gray-600 mb-1">聯絡電話 *</span>
                      <input required type="tel" value={guestPhone}
                      onChange={e => setGuestPhone(e.target.value)}
                      className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-amber-300/30 focus:border-amber-400 transition-all outline-none" />
                    </label>
                  )}
                  <BankInfoBox account={BANK_GENERAL} tip="匯款完成後請於下方備註填寫後五碼！" />
                  <label className="block">
                    <span className="block text-xs font-medium text-gray-600 mb-1">備註 / 匯款帳號後五碼（選填）</span>
                    <input type="text" value={repairNotes}
                    onChange={e => setRepairNotes(e.target.value)}
                    className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-amber-300/30 focus:border-amber-400 transition-all outline-none" />
                  </label>
                  {repairFormStatus === 'error' && (
                    <div role="alert" className="bg-red-50 text-red-700 p-3 rounded-lg flex items-center gap-2 text-sm">
                      <AlertCircle className="w-4 h-4" aria-hidden="true" /> 提交失敗，請稍後再試。
                    </div>
                  )}
                  <button type="submit" disabled={repairFormStatus === 'loading'}
                    className="w-full py-3 text-lg font-bold rounded-xl shadow-lg bg-amber-500 text-white hover:bg-amber-600 hover:shadow-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                    <Wrench className="w-5 h-5" />
                    {repairFormStatus === 'loading' ? '送出中...' : '確認捐獻修復'}
                  </button>
                </form>
              )}
              </div>
            </div>
            </div>
            </div>
          )}
        </div>
      </section>
      )}
      </div>
      )}

      {/* ── 隨喜捐獻表單（獨立分頁 /donation，2026-10-23 從首頁搬過來）──
          **遷址有自己的專款帳戶與自己的頁（/relocation），兩者不要混**（見 BankInfoBox）。
          大標用 h1：獨立頁每頁剛好一個 h1，這是 2026-09-04 那次「四個服務頁一個 h1 都沒有」
          的教訓（CLAUDE.md 區塊標題那節）。 */}
      {page === 'donation' && (
      <div className="pt-20">
      <section className="py-12 sm:py-20 bg-temple-bg relative overflow-hidden">
        <PatternMedallion motif="phoenix" side="l" />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center mb-12">
            <h2 className="text-temple-red font-serif text-lg font-bold tracking-widest mb-2 flex items-center justify-center gap-3">
              <span className="w-8 h-1 bg-temple-gold" />
              功德無量
              <span className="w-8 h-1 bg-temple-gold" />
            </h2>
            <h1 className="text-4xl sm:text-5xl font-bold text-temple-dark mb-2 font-serif">
              隨喜捐獻 / 護持項目
            </h1>
            <div className="flex items-center justify-center gap-3 mt-3 mb-4">
              <span className="w-12 h-px bg-temple-gold/70" />
              <span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" />
              <span className="w-12 h-px bg-temple-gold/70" />
            </div>
            <p className="text-gray-600 max-w-2xl mx-auto">
              您的每一分心意，都是支持和聖壇持續弘揚神恩、服務大眾的力量。
            </p>
          </div>

          <div className="bg-white rounded-2xl shadow-xl border border-temple-gold/20 overflow-hidden">
            <div className="p-5 sm:p-8 md:p-12">
              {donationStatus === 'success' ? (
                <SuccessPanel className="text-center py-12">
                  <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                    <CheckCircle2 className="w-10 h-10 text-green-600" />
                  </div>
                  <h4 className="text-2xl font-bold text-gray-900 mb-2">感謝您的護持！</h4>
                  <p className="text-gray-600 mb-6">
                    功德無量。我們已收到您的捐款意向，<br />廟方人員將會與您聯繫後續事宜。
                  </p>
                  {lineLink?.table === 'donations' && <LineLinkCard table={lineLink.table} ids={lineLink.ids} className="mb-6" />}
                  {!member && (
                    <div className="mb-6 mx-auto max-w-xs bg-temple-gold/10 border border-temple-gold/40 rounded-xl p-4 text-center">
                      {/* **要點名 LINE**（2026-10-16）：長輩的門檻是「要記密碼」，而那件事
                          我們已經解決了（會員中心第一順位就是 LINE 登入），只是沒告訴他。
                          順帶一提，用 LINE 登入時會一併詢問要不要加官方帳號好友（bot_prompt），
                          所以這一行同時是 LINE 好友數的主要成長來源。 */}
                      <p className="text-sm font-semibold text-temple-dark mb-1">用 LINE 加入會員</p>
                      <p className="text-xs text-gray-500 mb-3">一按就好，不必記密碼。下次填表更快，也記錄每一次的護持功德。</p>
                      <button type="button" onClick={() => setShowMemberPortal(true)}
                        className="px-4 py-2 bg-temple-red text-white text-xs font-medium rounded-lg hover:bg-[#5C1A04] transition-colors">
                        立即加入會員
                      </button>
                    </div>
                  )}
                  <button
                    onClick={() => setDonationStatus('idle')}
                    className="px-6 py-3 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    返回
                  </button>
                </SuccessPanel>
              ) : (
                <form onSubmit={handleDonationSubmit} className="space-y-4">
                  {!member && <LineLoginHint />}
                  {/* ── 人員卡片 ── */}
                  {donationPersons.map((p, idx) => (
                    <div key={p.id} className="p-3 sm:p-4 bg-gray-50 border border-gray-200 rounded-xl space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-gray-600">第 {idx + 1} 位大德</span>
                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => handleOpenContactPicker('donation', p.id)}
                            className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-full bg-temple-gold/20 border border-temple-gold text-temple-dark hover:bg-temple-gold/40 transition-all">
                            <BookUser className="w-3 h-3 text-temple-red" /> 通訊錄
                          </button>
                          {donationPersons.length > 1 && (
                            <button type="button"
                              onClick={() => setDonationPersons(prev => prev.filter(x => x.id !== p.id))}
                              className="text-gray-400 hover:text-red-500 transition-colors p-1">
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                        <label className="block">
                          <span className="block text-xs font-medium text-gray-600 mb-1">大德姓名 *</span>
                          <input
                          required
                          type="text"
                          value={p.name}
                          onChange={e => setDonationPersons(prev => prev.map(x => x.id === p.id ? { ...x, name: e.target.value } : x))}
                          onBlur={() => releaseSelfLabel(setDonationPersons, p.id)}
                          className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red transition-all outline-none text-sm"
                        />
                        </label>
                        {/* 捐獻原本沒有稱謂欄：第一張預設本人，改了姓名就沒地方改回（2026-11-27 補） */}
                        <label className="block">
                          <span className="block text-xs font-medium text-gray-600 mb-1">稱謂 / 關係 *</span>
                          <select required value={p.contactLabel || ''}
                          onChange={e => setDonationPersons(prev => prev.map(x => x.id === p.id ? { ...x, contactLabel: e.target.value } : x))}
                          className={`w-full px-3 py-2 rounded-lg border ${relationCls(p.contactLabel)} focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red transition-all outline-none bg-white text-sm`}>
                            <option value="">請選擇（這位是您的誰）</option>
                            {relationOptions(donationPersons, p.id)}
                          </select>
                        </label>
                        <label className="block">
                          <span className="block text-xs font-medium text-gray-600 mb-1">捐款金額（NTD）*</span>
                          <input
                          required
                          type="number"
                          min="1"
                          value={p.amount || ''}
                          onChange={e => setDonationPersons(prev => prev.map(x => x.id === p.id ? { ...x, amount: Number(e.target.value) } : x))}
                          className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red transition-all outline-none text-sm"
                        />
                        </label>
                        <label className="block">
                          <span className="block text-xs font-medium text-gray-600 mb-1">捐款類別 *</span>
                          <select
                          required
                          value={p.type}
                          onChange={e => setDonationPersons(prev => prev.map(x => x.id === p.id ? { ...x, type: e.target.value as DonationType } : x))}
                          className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red transition-all outline-none bg-white text-sm"
                        >
                          {donationTypes.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                        </label>
                        {/* 遷址不在這一頁收：帳戶不同，導到 /relocation（廟方 2026-11-24） */}
                        {isRelocationType(p.type) && (
                          <div role="status" className="sm:col-span-2 rounded-lg border border-temple-gold/50 bg-temple-bg p-4 space-y-3">
                            <p className="text-sm text-temple-dark leading-relaxed">
                              護持遷址有專屬的匯款帳戶與護持方案，請到「遷址募款」頁登記。
                              {donationPersons.length > 1 && '其他人的捐獻請先改選類別或移除這一位，再於本頁送出。'}
                            </p>
                            <button type="button" onClick={() => goToPage('relocation')}
                              className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-temple-red text-white text-sm font-bold hover:bg-[#5C1A04] transition-colors">
                              前往遷址募款
                            </button>
                          </div>
                        )}
                        <label className="block">
                          <span className="block text-xs font-medium text-gray-600 mb-1">性別</span>
                          <select
                          value={p.gender || ''}
                          onChange={e => setDonationPersons(prev => prev.map(x => x.id === p.id ? { ...x, gender: e.target.value } : x))}
                          className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red transition-all outline-none bg-white text-sm"
                        >
                          <option value="">性別（選填）</option>
                          {['信士', '信女', '小兒（16歲以下）', '小女兒（16歲以下）'].map(g => <option key={g} value={g}>{g}</option>)}
                        </select>
                        </label>
                        <label className="block sm:col-span-2">
                          <span className="block text-xs font-medium text-gray-600 mb-1">現居地址（選填）</span>
                          <input
                          type="text"
                          value={p.address}
                          onChange={e => setDonationPersons(prev => prev.map(x => x.id === p.id ? { ...x, address: e.target.value } : x))}
                          className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red transition-all outline-none text-sm"
                        />
                        </label>
                      </div>
                    </div>
                  ))}

                  <button type="button"
                    onClick={() => setDonationPersons(prev => [...prev, { id: newId(), name: '', address: '', amount: 0, type: defaultDonationType }])}
                    className="w-full py-2 border-2 border-dashed border-temple-gold/50 rounded-xl text-temple-red text-sm font-medium hover:border-temple-gold hover:bg-temple-gold/5 transition-all flex items-center justify-center gap-1">
                    <Plus className="w-4 h-4" /> 新增人員
                  </button>

                  {/* 訪客電話（未登入才顯示） */}
                  {!member && (
                    <div>
                      <label className="block">
                        <span className="block text-sm font-medium text-gray-700 mb-1">聯絡電話 *</span>
                        <input required type="tel" value={guestPhone} onChange={e => setGuestPhone(e.target.value)}
                        placeholder="請留下方便聯繫的電話"
                        className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red transition-all outline-none" />
                      </label>
                    </div>
                  )}
                  {/* 電子信箱（選填）。**不加 required、不加格式檢查以外的任何阻擋**：
                      這是送出路徑，擋下來的那一刻就是一筆捐獻沒了，
                      而一個打錯的信箱遠比掉一筆捐獻輕微。 */}
                  <div>
                    <label className="block">
                      <span className="block text-sm font-medium text-gray-700 mb-1">電子信箱（選填）</span>
                      <input type="email" value={contactEmail} onChange={e => setContactEmail(e.target.value)}
                      placeholder="example@gmail.com"
                      className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red transition-all outline-none" />
                      {/* 捐獻與其他三種不同：不等廟方確認，送出就寄感謝信（廟方 2026-10-13） */}
                      <span className="block text-xs text-gray-400 mt-1">填了就會收到本壇的感謝信；不填也可以捐獻。</span>
                    </label>
                  </div>

                  {/* 匯款資訊 */}
                  {/* 選了遷址就不顯示一般帳戶，免得照著匯錯 */}
                  {!donationHasRelocation && <BankInfoBox account={BANK_GENERAL} />}

                  <div className={donationHasRelocation ? 'hidden' : undefined}>
                    <label htmlFor="don_notes" className="block text-sm font-medium text-gray-700 mb-1">備註 / 匯款帳號後五碼（選填）</label>
                    <input
                      id="don_notes"
                      value={donationNotes}
                      onChange={e => setDonationNotes(e.target.value)}
                      className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red transition-all outline-none"
                      placeholder="匯款後填寫，方便核對"
                    />
                  </div>

                  {donationStatus === 'error' && (
                    <div role="alert" className="bg-red-50 text-red-700 p-4 rounded-lg flex items-center gap-2">
                      <AlertCircle className="w-5 h-5" aria-hidden="true" />
                      <span>提交失敗，請檢查網路或稍後再試。</span>
                    </div>
                  )}

                  <div className="pt-4">
                    <button
                      type="submit"
                      disabled={donationStatus === 'loading' || donationHasRelocation}
                      className="w-full py-4 text-lg font-bold rounded-lg shadow-lg flex items-center justify-center gap-2 transition-all bg-temple-red text-white hover:bg-[#5C1A04] hover:shadow-xl transform hover:-translate-y-1 disabled:opacity-60 disabled:cursor-not-allowed disabled:transform-none"
                    >
                      <HeartHandshake className="w-5 h-5" />
                      {donationStatus === 'loading' ? '送出中...' : donationHasRelocation ? '護持遷址請至遷址募款頁登記' : `確認捐獻護持（共 ${donationPersons.length} 人）`}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
      </div>
      )}

      {/* ── 常見問題（首頁；內容來自 content/faq.json，與結構化資料共用同一份）── */}
      {page === 'home' && (
      <section id="faq" className="py-10 sm:py-20 bg-white relative overflow-hidden">
        {/* 兩側各 240px 空邊界。2026-10-23 隨喜捐獻那一塊（鳳左）從首頁移除之後，
            這一塊直接接在 #bulletin（龍右）之後，所以換成鳳左才維持左右交錯。 */}
        <PatternMedallion motif="phoenix" side="l" />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          {/* 標題結構與其他區塊一致：小標＋大標＋菱形分隔飾＋說明（見 #deities、#bulletin） */}
          <div className="text-center mb-12 sr sr-up">
            <h2 className="text-temple-red font-serif text-lg font-bold tracking-widest mb-2 flex items-center justify-center gap-3">
              <span className="w-8 h-1 bg-temple-gold" />
              有問必答
              <span className="w-8 h-1 bg-temple-gold" />
            </h2>
            <h3 className="text-4xl font-bold text-temple-dark mb-2 font-serif">
              常見問題
            </h3>
            <div className="flex items-center justify-center gap-3 mt-3 mb-4">
              <span className="w-12 h-px bg-temple-gold/70" />
              <span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" />
              <span className="w-12 h-px bg-temple-gold/70" />
            </div>
            <p className="text-gray-600 max-w-2xl mx-auto">
              初次前來或有疑問，先看看這裡。
            </p>
          </div>
          {/*
            折疊式：首頁本來就長，八題全展開會再多推一大段。
            用原生 <details> 而不是自己管展開狀態——鍵盤可操作、關閉 JS 也能展開，
            重點是**答案的文字一直都在 DOM 裡**，只是視覺上收起來。
            Google 的 FAQPage 規則要求標記的內容使用者要看得到，
            「點一下就展開」算數；真的把文字拿掉就不算了。
            樣式在 index.css 的 .faq-item（箭頭是用邊框畫的，沒有多一個圖檔）。
          */}
          <div className="divide-y divide-temple-gold/20 border-y border-temple-gold/20">
            {/* 先列前 3 題，其餘仍在 DOM 裡（FAQPage 結構化資料不變），只是收起來 */}
            {faqItems.map((item, qi) => (
              <details key={item.q} className={`faq-item sr sr-up${!faqAll && qi >= 3 ? ' hidden' : ''}`}>
                <summary>
                  <span className="text-temple-red mr-3 select-none" aria-hidden="true">問</span>
                  <span className="flex-1">{item.q}</span>
                  <span className="faq-chevron" aria-hidden="true" />
                </summary>
                <div className="faq-answer">
                  <span className="text-temple-red/70 mr-3 select-none" aria-hidden="true">答</span>
                  {/* **答案要吃行內標記**（2026-10-30 廟方：第一題「建議可以有 Google 地圖
                      或是圖片」）。沿用全站那支 `renderInline`（`**粗體**`、`[文字](網址)`），
                      不另立一套，也維持「永遠不碰 dangerouslySetInnerHTML」的原則——
                      後台打進來的永遠是文字，沒有注入的可能。
                      **選連結不選圖**：地圖圖片是死的，按不了也不會導航；一張靜態圖
                      還要多載幾百 KB。連結按下去直接開 Google 地圖導航，那才是
                      「怎麼過去」要的答案。
                      純文字版（給 JSON-LD 與 noscript）見 `plainInline`。 */}
                  <span>{renderInline(item.a)}</span>
                </div>
              </details>
            ))}
          </div>
          {!faqAll && faqItems.length > 3 && (
            <div className="text-center mt-6">
              <button type="button" onClick={() => setFaqAll(true)}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full border border-temple-gold/60 text-temple-red hover:bg-temple-gold/10 transition-colors">
                看其餘 {faqItems.length - 3} 個問題
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          )}
          <p className="text-center text-sm text-gray-500 mt-8">
            還有其他問題，歡迎透過{' '}
            <a
              href={getLineUrl()}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackLine('faq')}
              className="text-temple-gold hover:text-temple-red underline underline-offset-4"
            >
              官方 LINE 帳號
            </a>
            {' '}或電話 <a href={telHref} className="text-temple-gold hover:text-temple-red">{siteInfo.phone}</a> 詢問。
          </p>
        </div>
      </section>
      )}

      {/* Footer（各分頁共用） */}
      {/* mourning-dark-bg：logo 要保留原色（2026-11-29 廟方），頁尾就成了 logo 的祖先、不會被灰階，底色要自己換成灰 */}
      {/* 環島頁是全螢幕地圖，不接頁尾（地圖吃掉觸控捲動，手機根本滑不到頁尾） */}
      <footer id="contact" hidden={page === 'islandTour'} className="mourning-dark-bg bg-temple-dark text-white border-t border-white/10 pt-10 md:pt-16 pb-6 md:pb-8">
        {/* 手機縮短（2026-12-07 廟方：「頁尾能的話也縮短，但保留 google map」）：間距、標題下距、地圖高度只在手機收小，md 以上照舊 */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-3 gap-8 md:gap-12 mb-8 md:mb-12">
            <div>
              <div className="flex items-center space-x-3 mb-4 md:mb-6">
                <img src="/logo.png" alt="和聖壇 Logo" className="mourning-keep w-10 h-10 object-contain" referrerPolicy="no-referrer" />
                <span className="text-xl font-bold font-serif tracking-widest">和聖壇</span>
              </div>
              {/* 原本這裡有「神明慈悲為懷…共沐神恩」兩句，2026-12-07 廟方要求刪掉（頁尾縮短） */}
              {/* LINE 用官方那顆「加入好友」按鈕，其餘維持圓形圖示（廟方 2026-10-16）。
                  **不是在圓圈旁邊再加一顆**——同一個帳號在同一區塊出現兩次是同一件事
                  講兩次；是把那顆圓圈換掉。圓圈只寫著「LINE」，沒有動詞，看的人不知道
                  按下去會發生什麼；官方那張直接寫「加入好友」，而且是信眾認得的樣子。
                  點擊照樣走 openLine('footer')，後台的導流統計不受影響；
                  後台把 lineUrl 清空時整顆一樣會消失（visibleSocials 控制）。 */}
              <div className="flex items-center flex-wrap gap-4">
                {/* LINE 那顆排最後：它是一條 124px 的長條，排在前面的話，平板那一段
                    （首欄只剩 208px）會把三顆圓圈拆成「一顆在上、兩顆在下」。
                    排最後就折得乾淨——三顆圓圈是一組、整組留在同一行。
                    是真的調 DOM 順序不是用 CSS 的 order：後者會讓 Tab 鍵的順序
                    與看到的順序對不起來。 */}
                {[...visibleSocials(social)]
                  .sort((a, b) => Number(a.key === 'lineUrl') - Number(b.key === 'lineUrl'))
                  .map(({ key, label, url, Icon }) =>
                  key === 'lineUrl' ? (
                    <button
                      key={key}
                      onClick={() => openLine('footer')}
                      className="px-1 py-1 rounded-md hover:opacity-85 transition-opacity"
                      title={label}
                    >
                      <span className="sr-only">加入 LINE 官方帳號</span>
                      <img
                        src={heroSrc('line-add-friend.png')}
                        alt=""
                        width={116}
                        height={36}
                        className="block h-9 w-auto"
                      />
                    </button>
                  ) : (
                    <a
                      key={key}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={label}
                      className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-temple-gold hover:text-temple-red transition-colors"
                    >
                      <span className="sr-only">{label}</span>
                      <Icon className="h-5 w-5" />
                    </a>
                  )
                )}
              </div>
            </div>

            <div>
              <h4 className="text-lg font-bold font-serif text-temple-gold mb-3 md:mb-6">聯絡資訊</h4>
              <div className="space-y-2 md:space-y-4">
                <div className="flex items-start space-x-3 text-gray-400">
                  <MapPin className="w-5 h-5 mt-1 text-temple-red" />
                  <span>{siteInfo.address}</span>
                </div>
                <div className="flex items-center space-x-3 text-gray-400">
                  <Phone className="w-5 h-5 text-temple-red" />
                  <a href={telHref} className="hover:text-temple-gold transition-colors">{siteInfo.phone}</a>
                </div>
                <div className="flex items-center space-x-3 text-gray-400">
                  <Clock className="w-5 h-5 text-temple-red" />
                  <span>每日 {siteInfo.hoursOpen} - {siteInfo.hoursClose}</span>
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-lg font-bold font-serif text-temple-gold mb-3 md:mb-6">交通指引</h4>
              <a
                href={`https://www.google.com/maps/search/${encodeURIComponent(siteInfo.address)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="block w-full h-44 md:h-52 rounded-lg overflow-hidden border border-gray-700 hover:opacity-90 transition-opacity"
              >
                <iframe
                  title="和聖壇地圖"
                  src={`https://maps.google.com/maps?q=${encodeURIComponent(siteInfo.address)}&output=embed&hl=zh-TW`}
                  width="100%"
                  height="100%"
                  style={{ border: 0, pointerEvents: 'none' }}
                  allowFullScreen
                  loading="lazy"
                />
              </a>
              <p className="text-sm text-gray-500 mt-2 md:mt-3">
                點擊地圖可在 Google Maps 中開啟導航
              </p>
            </div>
          </div>

          <div className="border-t border-white/10 pt-5 md:pt-8 flex flex-col md:flex-row justify-between items-center text-gray-500 text-sm gap-2 md:gap-4">
            <p>&copy; {new Date().getFullYear()} 和聖壇. All rights reserved. 網站設計：和聖壇管理委員會</p>
            <div className="flex items-center gap-4">
              {/* py-2 把點擊區從 20px 撐到 36px：WCAG 的最小目標是 24px，
                  而頁尾是長者最常誤點的地方。文字色也從 gray-500 提到 gray-300——
                  深色底上的 gray-500 只有 2.3:1，看不清楚。 */}
              <button
                /* 本來是開彈出視窗。改成換頁之後隱私權政策只有一個地方可看，
                   而且有網址可以貼給 LINE／搜尋引擎（見 PAGE_PATHS 的 privacy） */
                onClick={() => goToPage('privacy')}
                className="py-2 text-gray-300 hover:text-temple-gold transition-colors"
              >
                隱私權政策
              </button>
              <span className="text-gray-600" aria-hidden="true">·</span>
              <button
                onClick={() => setShowLoginModal(true)}
                className="flex items-center py-2 text-gray-300 hover:text-temple-gold transition-colors"
              >
                <Settings className="w-4 h-4 mr-1" aria-hidden="true" /> 管理員登入
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating LINE Button — 手機與桌機都在右下角（2026-10-30 廟方：「桌機時，可以放在右下角，
          出現時間跟現在一樣，只是換邊，這樣比較符合使用者習慣」）；後台把 LINE 網址清空就整顆不顯示。
          首頁的 Hero 期間先收起來：它會壓在三尊神明的裙擺上，也綁死了 Hero 按鈕能放的位置。
          捲過 Hero 才淡入；其他分頁沒有 Hero，一進來就顯示。
          用 opacity＋pointer-events 隱藏而不是不渲染，才有淡入淡出；同時關掉 aria 與 Tab 焦點。 */}
      {social.lineUrl.trim() !== '' && (
      <button
        onClick={() => openLine('floating')}
        title="加入 LINE 官方帳號"
        aria-hidden={hideLineFloat}
        tabIndex={hideLineFloat ? -1 : 0}
        className={`fixed right-4 sm:right-8 z-[60] flex items-center justify-center group
          transition-all duration-500
          ${/**
             * 回頂鈕一出現就往上讓位（手機 96+56+12、桌機 32+64+12），LINE 疊在它上面。
             * **讓位的是 LINE 不是回頂鈕**：回頂鈕要捲滿一屏才出現，固定它、讓先出現的
             * 那顆移動，畫面才不會有「下面空一格」的狀態。移動只發生在捲動的當下，
             * 手指不在按鈕上，不會誤按。
             */''}
          ${toTopShown ? 'bottom-[164px] sm:bottom-[108px]' : 'bottom-24 sm:bottom-8'}
          ${hideLineFloat ? 'opacity-0 translate-y-6 pointer-events-none' : 'opacity-100 translate-y-0'}`}
      >
        {/* Pulse ring */}
        {/* **不要換回 `animate-ping`**：它靠 transform 放大，會讓這個圈凸出畫面右緣 12px，
            在 Android 上把整頁的版面視窗撐寬、畫面每秒跳一下。
            `.line-ring` 用 box-shadow，完全不參與版面計算（理由見 index.html 的 lineRing）。
            底色也拿掉了——現在發光的是陰影不是這個圓本身。 */}
        <span className="absolute w-14 h-14 sm:w-16 sm:h-16 rounded-full line-ring" />
        <span className="relative bg-[#06C755] w-14 h-14 sm:w-16 sm:h-16 rounded-full shadow-2xl group-hover:scale-110 transition-transform flex items-center justify-center">
          <LineIcon className="w-9 h-9 sm:w-10 sm:h-10" />
        </span>
      </button>
      )}

      {/* 回到頁首。疊在 LINE 鈕正上方；沒有 LINE 鈕時就佔它的位置（見 BackToTop）。
          有全螢幕覆蓋層（會員中心／報名視窗／海報燈箱）時收起來：那時捲的不是這一頁，
          按了只會讓背景偷偷跑掉。 */}
      <BackToTop show={toTopShown} onClick={scrollToTop} />

      {/**
        * AI 客服：浮動鈕堆疊的第三格（2026-10-30 廟方要求「跟 line 官方帳號與 back top 放一起」）。
        * **傳「下面有幾顆鈕」而不是傳旗標**：LINE 那顆在後台把社群清空時整個不渲染，
        * 只看 toTopShown 的話那時中間會空一格。
        * 覆蓋層開著時收起來（同回頂鈕）：那時使用者在看另一個東西，再飄一顆鈕上去只是擋路。
        */}
      <ChatWidget
        below={(toTopShown ? 1 : 0) + (social.lineUrl.trim() !== '' && !hideLineFloat ? 1 : 0)}
        hidden={overlayOpen || hideLineFloat}
        onNavigate={goToPage}
      />

      {/* Member Portal */}
      {showMemberPortal && (
        <Suspense fallback={<PageLoading />}>
          <MemberPortal
            pendingPhone={memberPortalPendingPhone}
            onSharedSessionDeleted={handleSharedSessionRemoved}
            onProfileSaved={loadMemberProfile}
            onClose={() => {
              setShowMemberPortal(false);
              setMemberPortalPendingPhone('');
              /**
               * **個人資料也要重抓，不是只有通訊錄**（2026-10-13 廟方回報
               * 「LINE 登入後補了姓名電話生日，報名時卻沒有自動帶入」）。
               *
               * 會員在這裡填完資料存檔，動到的是資料庫；App 手上那份 `memberProfile`
               * 是登入當下抓的，不會自己更新。原本只重抓 contacts，profile 就一直是舊的
               * ——自動帶入依賴的正是 profile，於是永遠沒東西可帶，要整頁重新整理才會好。
               *
               * **LINE 登入的人 100% 會遇到**：那是全新帳號，profile 本來就是 null，
               * 而他的動線必然是「登入 → 馬上補資料 → 去報名」。
               * 信箱註冊的老會員因為早就填過，反而看不出這個問題。
               */
              if (member) { loadMemberContacts(); loadMemberProfile(); }
            }}
          />
        </Suspense>
      )}

      {/* Contact Picker Modal */}
      {showContactPicker && (
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4" onClick={() => setShowContactPicker(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="bg-temple-red px-6 py-4 flex items-center justify-between">
              <h3 className="text-white font-bold font-serif flex items-center gap-2">
                <BookUser className="w-4 h-4" /> 選擇聯絡人
              </h3>
              <button onClick={() => setShowContactPicker(null)} className="text-white/70 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 space-y-2 max-h-80 overflow-y-auto">
              {/* 本人（個人資料） */}
              {memberProfile && memberProfile.name && (() => {
                const applyProfile = () => {
                  const { form, personId } = showContactPicker!;
                  const addr = memberProfile.address || '';
                  const lbl = '本人';
                  if (form === 'lamp') {
                    setLampPersons(prev => prev.map(x => x.id === personId ? { ...x, name: memberProfile.name, birthDate: memberProfile.birthDate, zodiac: memberProfile.zodiac, address: addr, contactLabel: lbl, _bKey: (x._bKey ?? 0) + 1 } : x));
                  } else if (form === 'booking') {
                    setBookingPersons(prev => prev.map(x => x.id === personId ? { ...x, name: memberProfile.name, birthDate: memberProfile.birthDate, zodiac: memberProfile.zodiac, address: addr, contactLabel: lbl, _bKey: (x._bKey ?? 0) + 1 } : x));
                  } else if (form === 'donation') {
                    setDonationPersons(prev => prev.map(x => x.id === personId ? { ...x, name: memberProfile.name, address: addr, contactLabel: lbl } : x));
                  } else if (form === 'blessing') {
                    setBlessingPersons(prev => prev.map(x => x.id === personId ? { ...x, name: memberProfile.name, birthDate: memberProfile.birthDate, zodiac: memberProfile.zodiac, gender: memberProfile.gender || '', address: addr, contactLabel: lbl, _bKey: (x._bKey ?? 0) + 1 } : x));
                  } else if (form === 'repair') {
                    setRepairName(memberProfile.name);
                    if (memberProfile.phone) setGuestPhone(memberProfile.phone);
                  }
                  setShowContactPicker(null);
                };
                return (
                  <button
                    key="__self__"
                    type="button"
                    onClick={applyProfile}
                    className="w-full text-left px-4 py-3 rounded-lg border border-temple-gold/40 bg-temple-gold/5 hover:bg-temple-gold/10 hover:border-temple-gold/60 transition-all flex items-center gap-3"
                  >
                    <span className="text-xs bg-temple-red text-white px-2 py-0.5 rounded-full font-medium shrink-0">本人</span>
                    <div>
                      <p className="font-medium text-gray-800">{memberProfile.name}</p>
                      <p className="text-xs text-gray-500">
                        {memberProfile.phone}{memberProfile.birthDate ? ` · ${memberProfile.birthDate}` : ''}
                      </p>
                    </div>
                  </button>
                );
              })()}
              {/* 分隔線（有本人且有其他聯絡人時顯示） */}
              {memberProfile && memberProfile.name && memberContacts.length > 0 && (
                <div className="flex items-center gap-2 py-1">
                  <div className="flex-1 h-px bg-gray-100" />
                  <span className="text-xs text-gray-300">親友</span>
                  <div className="flex-1 h-px bg-gray-100" />
                </div>
              )}
              {/* 通訊錄聯絡人 */}
              {memberContacts.map(contact => (
                <button
                  key={contact.id}
                  type="button"
                  onClick={() => {
                    const { form, personId } = showContactPicker!;
                    const addr = contact.address || '';
                    const lbl = contact.label;
                    if (form === 'lamp') {
                      setLampPersons(prev => prev.map(x => x.id === personId ? { ...x, name: contact.name, birthDate: contact.birthDate, zodiac: contact.zodiac, address: addr, contactLabel: lbl, _bKey: (x._bKey ?? 0) + 1 } : x));
                    } else if (form === 'booking') {
                      setBookingPersons(prev => prev.map(x => x.id === personId ? { ...x, name: contact.name, birthDate: contact.birthDate, zodiac: contact.zodiac, address: addr, contactLabel: lbl, _bKey: (x._bKey ?? 0) + 1 } : x));
                    } else if (form === 'donation') {
                      setDonationPersons(prev => prev.map(x => x.id === personId ? { ...x, name: contact.name, address: addr, contactLabel: lbl } : x));
                    } else if (form === 'blessing') {
                      setBlessingPersons(prev => prev.map(x => x.id === personId ? { ...x, name: contact.name, birthDate: contact.birthDate, zodiac: contact.zodiac, gender: contact.gender || '', address: addr, contactLabel: lbl, _bKey: (x._bKey ?? 0) + 1 } : x));
                    } else if (form === 'repair') {
                      setRepairName(contact.name);
                      if (contact.phone) setGuestPhone(contact.phone);
                    }
                    setShowContactPicker(null);
                  }}
                  className="w-full text-left px-4 py-3 rounded-lg border border-gray-100 hover:bg-temple-bg hover:border-temple-gold/30 transition-all flex items-center gap-3"
                >
                  <span className="text-xs bg-temple-red/10 text-temple-red px-2 py-0.5 rounded-full font-medium shrink-0">{contact.label}</span>
                  <div>
                    <p className="font-medium text-gray-800">{contact.name}</p>
                    <p className="text-xs text-gray-500">{contact.phone}{contact.birthDate ? ` · ${contact.birthDate}` : ''}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Admin Login Modal */}
      {/* ── 共享報名表連結 Modal ── */}
      {ENABLE_GROUP_BOOKING && showShareModal && sharedSession && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setShowShareModal(false)}>
          <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full" onClick={e => e.stopPropagation()}>
            <div className="text-center mb-6">
              <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 className="w-7 h-7 text-green-600" />
              </div>
              <h3 className="text-xl font-bold text-temple-dark">共享報名表已建立！</h3>
              <p className="text-sm text-gray-500 mt-1">將連結傳給親友，他們可加入報名資料</p>
            </div>
            <div className="bg-gray-50 rounded-xl px-4 py-3 flex items-center gap-3">
              <span className="flex-1 text-xs text-gray-600 break-all">{sharedSessionUrl}</span>
              <button onClick={() => {
                navigator.clipboard.writeText(sharedSessionUrl);
                setUrlCopied(true);
                setTimeout(() => setUrlCopied(false), 2000);
              }} className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-temple-red text-white text-xs rounded-lg hover:bg-temple-red/90 transition-colors">
                {urlCopied ? <><CheckCircle className="w-3.5 h-3.5" />已複製</> : <><Copy className="w-3.5 h-3.5" />複製</>}
              </button>
            </div>
            <p className="text-xs text-gray-400 text-center mt-3">連結 7 天後自動失效</p>
            <button onClick={() => setShowShareModal(false)}
              className="w-full mt-4 py-2.5 bg-temple-red text-white rounded-xl font-medium text-sm hover:bg-temple-red/90 transition-colors">
              開始收集資料
            </button>
          </div>
        </div>
      )}

      {/* ── 隱私權政策 Modal ── */}

      {showLoginModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={handleCloseLoginModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-login-title"
            className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="bg-temple-red px-6 py-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-white/20 p-2 rounded-full">
                  <Lock className="w-5 h-5 text-white" />
                </div>
                <h2 id="admin-login-title" className="text-white text-lg font-bold font-serif tracking-wide">管理員登入</h2>
              </div>
              <button
                onClick={handleCloseLoginModal} aria-label="關閉管理員登入"
                className="text-white/70 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleAdminLogin} className="px-6 py-6">
              <p className="text-gray-500 text-sm mb-5">請輸入管理員帳號與密碼以進入後台管理系統。</p>

              <div className="mb-3">
                <label htmlFor="admin-email" className="sr-only">管理員電子郵件</label>
                <input
                  id="admin-email"
                  type="email"
                  value={loginEmail}
                  onChange={(e) => { setLoginEmail(e.target.value); setLoginError(''); }}
                  placeholder="管理員電子郵件"
                  autoComplete="username"
                  autoFocus
                  required
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 text-gray-800 focus:outline-none focus:ring-2 focus:ring-temple-red focus:border-transparent"
                />
              </div>

              <div className="relative mb-2">
                <label htmlFor="admin-password" className="sr-only">密碼</label>
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  value={loginPassword}
                  onChange={(e) => { setLoginPassword(e.target.value); setLoginError(''); }}
                  placeholder="密碼"
                  autoComplete="current-password"
                  required
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 pr-12 text-gray-800 focus:outline-none focus:ring-2 focus:ring-temple-red focus:border-transparent"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? '隱藏密碼' : '顯示密碼'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>

              {loginError && (
                <p className="text-red-500 text-sm mb-4 flex items-center gap-1">
                  <AlertCircle className="w-4 h-4" /> {loginError}
                </p>
              )}

              <div className="flex gap-3 mt-5">
                <button
                  type="button"
                  onClick={handleCloseLoginModal}
                  disabled={loginLoading}
                  className="flex-1 px-4 py-3 border border-gray-300 text-gray-600 rounded-lg hover:bg-gray-50 transition-colors font-medium disabled:opacity-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={loginLoading}
                  className="flex-1 px-4 py-3 bg-temple-red text-white rounded-lg hover:bg-[#5C1A04] transition-colors font-medium flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loginLoading ? (
                    <span className="flex items-center gap-2"><svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/></svg>登入中...</span>
                  ) : (
                    <><Lock className="w-4 h-4" /> 登入後台</>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
