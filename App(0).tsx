import { useEffect, useRef, useState } from 'react';
import {
  ClerkProvider,
  SignIn,
  SignUp,
  useClerk,
  useUser,
} from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { dark } from '@clerk/themes';
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from '@tanstack/react-query';
import {
  getGetWalletBalanceQueryKey,
  usePurchaseWalletTickets,
  useRedeemWalletPromoCode,
  useSpinWalletTickets,
  useGetWalletBalance,
} from '@workspace/api-client-react';
import {
  Link,
  Redirect,
  Route,
  Router as WouterRouter,
  Switch,
  useLocation,
} from 'wouter';
import {
  Star,
  Ticket,
  Target,
  Trophy,
  ChevronRight,
  KeyRound,
  CheckCircle2,
  UserRound,
  WalletCards,
  ShieldCheck,
  RefreshCw,
  ArrowLeft,
  CircleDollarSign,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { ManualTopUpPanel } from './components/ManualTopUpPanel';

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const queryClient = new QueryClient();

if (!clerkPubKey) {
  throw new Error('Не задан ключ авторизации Clerk');
}

const clerkAppearance = {
  theme: dark,
  cssLayerName: 'clerk',
  options: {
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: '#00c2d1',
    colorForeground: '#e8edf3',
    colorMutedForeground: '#8995a8',
    colorDanger: '#d96666',
    colorBackground: '#111722',
    colorInput: '#0b1019',
    colorInputForeground: '#e8edf3',
    colorNeutral: '#293342',
    fontFamily: "'DM Sans', sans-serif",
    borderRadius: '14px',
  },
  elements: {
    rootBox: 'w-full flex justify-center',
    cardBox:
      'bg-[#111722] border border-[#283342] rounded-[20px] !w-full !max-w-full overflow-hidden shadow-[0_28px_90px_rgba(0,0,0,.42)]',
    card: '!w-full !max-w-full !shadow-none !border-0 !bg-transparent !rounded-none',
    footer: '!shadow-none !border-0 !bg-transparent !rounded-none',
    headerTitle: 'text-white',
    headerSubtitle: 'text-slate-300',
    socialButtonsBlockButtonText: 'text-white',
    formFieldLabel: 'text-slate-200',
    footerActionLink: 'text-cyan-300',
    footerActionText: 'text-slate-300',
    dividerText: 'text-slate-300',
    identityPreviewEditButton: 'text-cyan-300',
    formFieldSuccessText: 'text-emerald-300',
    alertText: 'text-red-200',
    logoBox: 'rounded-xl overflow-hidden',
    logoImage: 'object-contain',
    socialButtonsBlockButton:
      'bg-[#0b1019] border border-[#303b49] hover:bg-[#18212d]',
    formButtonPrimary: 'bg-[#00c2d1] text-[#071014] hover:bg-[#38d2dc]',
    formFieldInput: 'bg-[#0b1019] text-[#e8edf3] border-[#303b49]',
    footerAction: 'text-slate-300',
    dividerLine: 'bg-slate-700',
    alert: 'bg-red-950 border border-red-900',
    otpCodeFieldInput: 'bg-slate-950 text-white border-slate-700',
    formFieldRow: 'text-slate-200',
    main: 'text-white',
  },
};

// Each card slot = 100px wide + 6px margin on each side = 112px per step.
// The tape starts at left: calc(50% - 56px) so that card 0 is already
// centered under the pointer when distance = 0. Spinning to card i means:
//   distance = i * CARD_STEP
//   track.style.transform = `translateX(-${distance}px)`
const CARD_STEP = 112;

type PrizeType =
  | 'miss'
  | 'diamonds_25'
  | 'diamonds_100'
  | 'diamonds_300'
  | 'diamonds_500'
  | 'diamonds_1000'
  | 'diamonds_2000'
  | 'diamonds_5000'
  | 'account'
  | 'voucher_week'
  | 'voucher_month'
  | 'ticket';

interface PrizeTemplate {
  type: PrizeType;
  icon: string;
  label: string;
  labelClass: string;
  cardClass: string;
}

interface PrizeItem extends Omit<PrizeTemplate, 'weight'> {
  id: string;
}

// Prize cards from the product specification.
const PRIZE_TEMPLATES: PrizeTemplate[] = [
  { type: 'miss',          icon: '❌', label: 'МИМО',    labelClass: 'text-[#647087]',                                            cardClass: 'border-[#1a2238]' },
  { type: 'diamonds_25',   icon: '💎', label: '25',      labelClass: 'text-[#00d2ff]',                                            cardClass: 'border-[#1a2238]' },
  { type: 'diamonds_100',  icon: '💎', label: '100',     labelClass: 'text-[#00d2ff]',                                            cardClass: 'border-[rgba(0,210,255,0.3)]' },
  { type: 'miss',          icon: '❌', label: 'МИМО',    labelClass: 'text-[#647087]',                                            cardClass: 'border-[#1a2238]' },
  { type: 'diamonds_300',  icon: '💎', label: '300',     labelClass: 'text-[#00ffcc]',                                            cardClass: 'border-[rgba(0,210,255,0.5)]' },
  { type: 'diamonds_500',  icon: '💎', label: '500',    labelClass: 'text-[#fbbf24]',                                            cardClass: 'border-[rgba(251,191,36,0.4)]' },
  { type: 'diamonds_1000', icon: '💎', label: '1000',    labelClass: 'text-[#ef4444] font-bold',                                  cardClass: 'border-[rgba(239,68,68,0.5)] shadow-[inset_0_0_10px_rgba(239,68,68,0.1)]' },
  { type: 'miss',          icon: '❌', label: 'МИМО',    labelClass: 'text-[#647087]',                                            cardClass: 'border-[#1a2238]' },
  { type: 'diamonds_2000', icon: '💎', label: '2000',    labelClass: 'text-[#fb923c] font-bold',                                  cardClass: 'border-[rgba(251,146,60,0.6)] shadow-[0_0_15px_rgba(251,146,60,0.25)]' },
  { type: 'diamonds_5000', icon: '💎', label: '5000',    labelClass: 'text-[#facc15] font-black',                                 cardClass: 'border-[rgba(250,204,21,0.6)] shadow-[0_0_20px_rgba(250,204,21,0.3)]' },
  { type: 'miss',          icon: '❌', label: 'МИМО',    labelClass: 'text-[#647087]',                                            cardClass: 'border-[#1a2238]' },
  { type: 'account',       icon: '👤', label: 'АККАУНТ', labelClass: 'text-[#a855f7] font-black uppercase',                       cardClass: 'border-[rgba(168,85,247,0.6)] shadow-[0_0_15px_rgba(168,85,247,0.3)]' },
  { type: 'voucher_week',  icon: '🎫', label: 'ВАУЧЕР 7Д',  labelClass: 'text-[#fbbf24] font-bold',                              cardClass: 'border-[rgba(251,191,36,0.4)]' },
  { type: 'voucher_month', icon: '🎫', label: 'ВАУЧЕР 30Д', labelClass: 'text-[#ef4444] font-bold',                              cardClass: 'border-[rgba(239,68,68,0.5)] shadow-[inset_0_0_10px_rgba(239,68,68,0.1)]' },
  { type: 'ticket',        icon: '🎟️', label: 'БИЛЕТ',       labelClass: 'text-[#4ade80] font-bold',                              cardClass: 'border-[rgba(74,222,128,0.45)] shadow-[0_0_12px_rgba(74,222,128,0.15)]' },
];

// Reel = presentation only. It does not determine the actual result.
const TRACK_SEQUENCE: PrizeTemplate[] = [
  PRIZE_TEMPLATES[0], // miss
  PRIZE_TEMPLATES[0], // miss
  PRIZE_TEMPLATES[1], // 25
  PRIZE_TEMPLATES[14], // ticket
  PRIZE_TEMPLATES[0], // miss
  PRIZE_TEMPLATES[1], // 25
  PRIZE_TEMPLATES[0], // miss
  PRIZE_TEMPLATES[0], // miss
  PRIZE_TEMPLATES[2], // 100
  PRIZE_TEMPLATES[0], // miss
  PRIZE_TEMPLATES[1], // 25
  PRIZE_TEMPLATES[0], // miss
  PRIZE_TEMPLATES[4], // 300
  PRIZE_TEMPLATES[0], // miss
  PRIZE_TEMPLATES[5], // 500
  PRIZE_TEMPLATES[0], // miss
  PRIZE_TEMPLATES[6], // 1000
  PRIZE_TEMPLATES[0], // miss
  PRIZE_TEMPLATES[8], // 2000
  PRIZE_TEMPLATES[0], // miss
  PRIZE_TEMPLATES[9], // 5000
  PRIZE_TEMPLATES[0], // miss
  PRIZE_TEMPLATES[11], // account
];

// Result = real odds. Keep them independent from TRACK_SEQUENCE so changing
// the visual reel cannot change the probability of winning.
const RESULT_OUTCOMES: Array<{ template: PrizeTemplate; chance: number }> = [
  { template: PRIZE_TEMPLATES[0], chance: 99.99 },   // Мимо
  { template: PRIZE_TEMPLATES[14], chance: 0.003 },  // Билет
  { template: PRIZE_TEMPLATES[1], chance: 0.002 },   // 25
  { template: PRIZE_TEMPLATES[2], chance: 0.001 },   // 100
  { template: PRIZE_TEMPLATES[4], chance: 0.001 },   // 300
  { template: PRIZE_TEMPLATES[5], chance: 0.001 },   // 500
  { template: PRIZE_TEMPLATES[6], chance: 0.0005 },  // 1000
  { template: PRIZE_TEMPLATES[8], chance: 0.0005 },  // 2000
  { template: PRIZE_TEMPLATES[9], chance: 0.0005 },  // 5000
  { template: PRIZE_TEMPLATES[11], chance: 0.0005 }, // Аккаунт
];

const getWinner = (): PrizeItem => {
  const totalChance = RESULT_OUTCOMES.reduce(
    (sum, outcome) => sum + outcome.chance,
    0,
  );
  let roll = Math.random() * totalChance;

  for (const outcome of RESULT_OUTCOMES) {
    roll -= outcome.chance;
    if (roll <= 0) {
      return {
        id: `winner-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        ...outcome.template,
      };
    }
  }

  return {
    id: `winner-${Date.now()}`,
    ...PRIZE_TEMPLATES[0],
  };
};

const generateTape = (count: number): PrizeItem[] =>
  Array.from({ length: count }).map((_, index) => {
    const template = TRACK_SEQUENCE[index % TRACK_SEQUENCE.length];
    return { id: `${template.type}-${index}`, ...template };
  });

function RouletteAppContent() {
  const { user, isLoaded, isSignedIn } = useUser();
  const { signOut } = useClerk();
  const queryClient = useQueryClient();
  const walletQuery = useGetWalletBalance({
    query: {
      queryKey: getGetWalletBalanceQueryKey(),
      enabled: isSignedIn,
      refetchInterval: isSignedIn ? 15_000 : false,
    },
  });
  const [guestTickets, setGuestTickets] = useState(0);
  const [guestPromoRedeemed, setGuestPromoRedeemed] = useState(false);
  const [ticketQuantity, setTicketQuantity] = useState(1);
  const tickets = isSignedIn
    ? (walletQuery.data?.ticketBalance ?? 0)
    : guestTickets;
  const promoRedeemed = isSignedIn
    ? (walletQuery.data?.promoRedeemed ?? false)
    : guestPromoRedeemed;
  const ticketTotalTjs = ticketQuantity * 5;
  const availableMoneyTjs = Number(walletQuery.data?.balanceTjs ?? 0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [noAnimation, setNoAnimation] = useState(false);
  const [activeTab, setActiveTab] = useState<
    'roulette' | 'prizes' | 'topup' | 'promo' | 'profile'
  >('roulette');
  const [promoCode, setPromoCode] = useState('');
  const [promoMessage, setPromoMessage] = useState('');
  const [ticketPurchaseMessage, setTicketPurchaseMessage] = useState('');
  const [rouletteMessage, setRouletteMessage] = useState('');
  const purchaseWalletTickets = usePurchaseWalletTickets({
    mutation: {
      onSuccess: async (purchase) => {
        setTicketPurchaseMessage(
          `Куплено ${purchase.quantity} билетов за ${purchase.chargedTjs} сомони.`,
        );
        await queryClient.invalidateQueries({
          queryKey: getGetWalletBalanceQueryKey(),
        });
      },
    },
  });
  const spinWalletTickets = useSpinWalletTickets();
  const redeemWalletPromoCode = useRedeemWalletPromoCode();
  
  const [tape, setTape] = useState<PrizeItem[]>(() => generateTape(100));
  // Track position in a ref — no re-render needed, avoids stale-closure bugs.
  const currentIndexRef = useRef(0);
  const tapeRef = useRef<HTMLDivElement>(null);
  const [highlight, setHighlight] = useState(false);

  const [wonPrizes, setWonPrizes] = useState<PrizeItem[]>([]);
  const displayName = isLoaded
    ? user?.fullName ||
      user?.username ||
      user?.primaryEmailAddress?.emailAddress ||
      'Гость'
    : 'Загрузка…';
  const avatarLabel =
    user?.firstName?.charAt(0).toUpperCase() ||
    displayName.charAt(0).toUpperCase();

  const redeemPromoCode = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (promoRedeemed) {
      setPromoMessage('Этот промокод уже использован');
      return;
    }

    if (promoCode.trim().toUpperCase() !== 'SHEROZJAN') {
      setPromoMessage('Промокод не найден');
      return;
    }

    if (isSignedIn) {
      redeemWalletPromoCode.mutate(
        { data: { code: promoCode.trim().toUpperCase() } },
        {
          onSuccess: async () => {
            setPromoMessage('Промокод активирован — +5 билетов');
            await queryClient.invalidateQueries({
              queryKey: getGetWalletBalanceQueryKey(),
            });
          },
          onError: () => {
            setPromoMessage('Промокод уже использован или не найден');
          },
        },
      );
      return;
    }

    setGuestTickets((previous) => previous + 5);
    setGuestPromoRedeemed(true);
    setPromoMessage('Промокод активирован — +5 билетов');
  };

  const animateRouletteResult = (winner: PrizeItem) => {
    setHighlight(false);

    const steps = 30 + Math.floor(Math.random() * 20);
    const nextIndex = currentIndexRef.current + steps;

    // Compute the next tape snapshot synchronously so winner lookup never
    // reads from a stale closure when the tape was just extended.
    let nextTape = tape;
    if (nextIndex > tape.length - 20) {
      nextTape = [...tape, ...generateTape(50)];
      setTape(nextTape);
    }

    currentIndexRef.current = nextIndex;

    // ── Direct DOM animation ──────────────────────────────────────────────
    const distance = nextIndex * CARD_STEP;
    if (tapeRef.current) {
      tapeRef.current.style.transition = noAnimation
        ? 'none'
        : 'transform 3s cubic-bezier(0.25, 1, 0.5, 1)';
      tapeRef.current.style.transform = `translateX(-${distance}px)`;
    }
    // ─────────────────────────────────────────────────────────────────────

    const durationMs = noAnimation ? 0 : 3000;

    setTimeout(() => {
      setIsSpinning(false);
      setHighlight(true);

      setWonPrizes(prev => [winner, ...prev]);

      if (winner.type === 'ticket' && !isSignedIn) {
        setGuestTickets(previous => previous + 1);
      }

      setTimeout(() => setHighlight(false), 1000);
    }, durationMs);
  };

  const runRoulette = (count: 1 | 10) => {
    if (tickets < count || isSpinning) return;
    setRouletteMessage('');
    setIsSpinning(true);

    if (isSignedIn) {
      spinWalletTickets.mutate(
        { data: { ticketCount: count } },
        {
          onSuccess: async (result) => {
            const template =
              PRIZE_TEMPLATES.find(
                (candidate) => candidate.type === result.winnerType,
              ) ?? PRIZE_TEMPLATES[0];
            animateRouletteResult({
              id: `winner-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              ...template,
            });
            await queryClient.invalidateQueries({
              queryKey: getGetWalletBalanceQueryKey(),
            });
          },
          onError: async () => {
            setIsSpinning(false);
            setRouletteMessage('Не удалось начать игру. Проверьте баланс билетов.');
            await queryClient.invalidateQueries({
              queryKey: getGetWalletBalanceQueryKey(),
            });
          },
        },
      );
      return;
    }

    setGuestTickets(previous => previous - count);
    animateRouletteResult(getWinner());
  };

  return (
    <div className="w-full h-full max-w-[480px] mx-auto flex flex-col bg-[#05070f] relative shadow-2xl overflow-hidden">
      <header className="flex items-center justify-between p-4 shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className="flex min-w-0 items-center gap-3 text-left"
          aria-label="Открыть профиль"
        >
          <div className="w-9 h-9 bg-[#00d2ff] rounded-full flex items-center justify-center font-bold text-black text-[15px] shadow-[0_0_10px_rgba(0,210,255,0.4)]">
            {avatarLabel}
          </div>
          <span className="max-w-[120px] truncate text-[14px] font-[600] text-white">
            {displayName}
          </span>
        </button>
        <div className="flex items-center gap-4 text-[14px] font-semibold bg-[#0d1222] border border-[#1a2238] rounded-full px-3 py-1.5 shadow-sm">
          <div className="flex items-center gap-1.5 text-white">
            <Star className="w-4 h-4 text-[#fbbf24] fill-[#fbbf24]" /> 
            <span>1</span>
          </div>
          <div className="w-[1px] h-4 bg-[#1a2238]"></div>
          <div className="flex items-center gap-1.5 text-white">
            <Ticket className="w-4 h-4 text-[#4ade80]" /> 
            <motion.span 
              key={tickets}
              initial={{ y: -10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="tabular-nums"
            >
              {tickets}
            </motion.span>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col pb-4">
        {activeTab === 'roulette' ? (
          <>
            <div className="text-center mt-4 mb-8 shrink-0">
              <h1 className="text-[36px] font-[900] tracking-[3px] uppercase leading-tight text-white drop-shadow-[0_0_15px_rgba(0,210,255,0.2)]">Рулетка</h1>
              <p className="text-[#647087] text-[14px] mt-1">Крути и выигрывай ценные призы</p>
            </div>

            <div className="relative w-full h-[140px] flex items-center shrink-0">
              {/* left: calc(50% - 56px) centres card 0 under the pointer at distance=0 */}
              <div
                ref={tapeRef}
                style={{ left: 'calc(50% - 56px)', top: '15px', willChange: 'transform' }}
                className="absolute flex gap-[12px]"
              >
                {tape.map((item) => (
                  <div key={item.id} className={`w-[100px] h-[110px] shrink-0 bg-[#0d1222] border rounded-[14px] flex flex-col items-center justify-center gap-2 ${item.cardClass}`}>
                    <span className="text-[38px] leading-none drop-shadow-md">{item.icon}</span>
                    <span className={`text-[11px] font-bold tracking-wider uppercase leading-tight text-center ${item.labelClass}`}>{item.label}</span>
                  </div>
                ))}
              </div>
              
              <motion.div 
                animate={{ 
                  boxShadow: highlight 
                    ? '0 0 30px rgba(0,210,255,0.8), inset 0 0 20px rgba(0,210,255,0.5)'
                    : '0 0 20px rgba(0,210,255,0.4), inset 0 0 15px rgba(0,210,255,0.2)'
                }}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[100px] h-[110px] pointer-events-none rounded-[14px] border-2 border-[#00d2ff] bg-gradient-to-b from-[rgba(0,210,255,0.05)] to-transparent z-20"
              />

              <div className="absolute left-0 top-0 bottom-0 w-20 bg-gradient-to-r from-[#05070f] to-transparent pointer-events-none z-30"></div>
              <div className="absolute right-0 top-0 bottom-0 w-20 bg-gradient-to-l from-[#05070f] to-transparent pointer-events-none z-30"></div>
            </div>

            <div className="flex items-center justify-center gap-3 mt-8 shrink-0">
              <span className="text-[#647087] text-[13px] font-medium">Без анимации</span>
              <button 
                onClick={() => setNoAnimation(!noAnimation)}
                className={`w-[38px] h-[22px] rounded-full p-[2px] transition-colors duration-300 flex items-center ${noAnimation ? 'bg-[#00d2ff]' : 'bg-[#1a2238]'}`}
              >
                <div className={`w-[18px] h-[18px] bg-white rounded-full shadow-md transition-transform duration-300 ${noAnimation ? 'translate-x-[16px]' : 'translate-x-0'}`} />
              </button>
            </div>

            <div className="grid grid-cols-[2fr_1fr] gap-3 px-4 mt-8 shrink-0">
              <button 
                disabled={tickets < 1 || isSpinning}
                onClick={() => runRoulette(1)}
                className="bg-[#131a2e] border border-[#202b48] rounded-[16px] p-[16px] flex flex-col items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition-all shadow-lg hover:border-[#2a385e]"
              >
                <span className="font-bold text-[16px] tracking-wide flex items-center gap-1.5 text-white">
                  ⟳ {tickets < 1 ? 'НЕТ' : 'КРУТИТЬ'}
                </span>
                {tickets >= 1 && (
                  <span className="text-[12px] text-[#647087] mt-1 flex items-center gap-1 font-medium">
                    1 <Ticket className="w-3 h-3 text-[#4ade80]" />
                  </span>
                )}
              </button>
              
              <button 
                disabled={tickets < 10 || isSpinning}
                onClick={() => runRoulette(10)}
                className="bg-[#131a2e] border border-[#202b48] rounded-[16px] p-[16px] flex flex-col items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition-all shadow-lg hover:border-[#2a385e]"
              >
                <span className="font-bold text-[16px] tracking-wide flex items-center gap-1.5 text-white">
                  ⟳ 10X
                </span>
                <span className="text-[12px] text-[#647087] mt-1 flex items-center gap-1 font-medium">
                  10 <Ticket className="w-3 h-3 text-[#4ade80]" />
                </span>
              </button>
            </div>

            <div className="h-6 mt-4 shrink-0 flex items-center justify-center">
              {tickets === 0 && (
                <motion.div 
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-[#ef4444] text-[13px] font-medium"
                >
                  Нет билетов — получите бонус или купите ниже
                </motion.div>
              )}
            </div>
            {rouletteMessage && (
              <p
                role="status"
                data-testid="status-roulette-message"
                className="px-4 text-center text-[11px] text-[#fca5a5]"
              >
                {rouletteMessage}
              </p>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('topup')}
              className="mx-4 mt-auto mb-2 bg-[#0f172a] border border-[#1e293b] rounded-[14px] p-4 flex items-center justify-between text-left cursor-pointer hover:bg-[#131d36] hover:border-[#2a385e] hover:shadow-[0_0_15px_rgba(0,210,255,0.05)] transition-all group shrink-0"
            >
              <div className="flex items-center gap-4">
                <div className="bg-[#fbbf24]/10 p-2.5 rounded-xl">
                  <Ticket className="w-6 h-6 text-[#fbbf24]" />
                </div>
                <div className="flex flex-col">
                  <span className="text-[15px] font-bold text-white">Купить билеты</span>
                  <span className="text-[12px] text-[#647087] mt-0.5">1 билет — 5 сомони</span>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-[#647087] group-hover:text-[#00d2ff] group-hover:translate-x-1 transition-all" />
            </button>
          </>
        ) : activeTab === 'prizes' ? (
          <div className="p-4 flex flex-col gap-3 flex-1 overflow-y-auto">
            <h2 className="text-[20px] font-bold mb-4 text-white">Ваши призы</h2>
            {wonPrizes.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-[#647087] opacity-60">
                <Trophy className="w-16 h-16 mb-4 stroke-[1.5]" />
                <p className="text-[15px]">Вы пока ничего не выиграли</p>
              </div>
            ) : (
              <div className="grid gap-3">
                {wonPrizes.map((prize, i) => (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    key={i} 
                    className="flex items-center gap-4 bg-[#0d1222] border border-[#1a2238] rounded-[14px] p-3 shadow-sm"
                  >
                    <div className="w-[48px] h-[48px] bg-[#05070f] rounded-[10px] flex items-center justify-center text-[24px]">
                      {prize.icon}
                    </div>
                    <span className={`font-bold tracking-wide uppercase text-[14px] ${prize.labelClass}`}>{prize.label}</span>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        ) : activeTab === 'promo' ? (
          <div className="p-4 flex flex-col flex-1 overflow-y-auto">
            <div className="text-center mt-8 mb-8">
              <div className="mx-auto mb-4 w-16 h-16 rounded-[20px] bg-[#00d2ff]/10 border border-[#00d2ff]/20 flex items-center justify-center shadow-[0_0_24px_rgba(0,210,255,0.12)]">
                <KeyRound className="w-8 h-8 text-[#00d2ff]" strokeWidth={1.7} />
              </div>
              <h2 className="text-[28px] font-black tracking-wide text-white">Промокод</h2>
              <p className="text-[#647087] text-[14px] mt-2 leading-relaxed">
                Введите промокод, чтобы получить дополнительные билеты
              </p>
            </div>

            <form onSubmit={redeemPromoCode} className="bg-[#0d1222] border border-[#1a2238] rounded-[18px] p-4 shadow-lg">
              <label htmlFor="promo-code" className="block text-[12px] font-semibold uppercase tracking-wider text-[#8b99b5] mb-2">
                Ваш промокод
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#647087]" />
                <input
                  id="promo-code"
                  type="text"
                  value={promoCode}
                  onChange={(event) => {
                    setPromoCode(event.target.value);
                    if (!promoRedeemed) setPromoMessage('');
                  }}
                  placeholder="Введите код"
                  autoComplete="off"
                  disabled={promoRedeemed}
                  className="w-full h-12 rounded-[12px] border border-[#202b48] bg-[#080c18] pl-10 pr-3 text-[14px] font-semibold tracking-[1px] text-white placeholder:text-[#46536e] outline-none transition-colors focus:border-[#00d2ff] disabled:opacity-60 select-text"
                />
              </div>
              <button
                type="submit"
                disabled={
                  !promoCode.trim() ||
                  promoRedeemed ||
                  redeemWalletPromoCode.isPending
                }
                className="mt-3 w-full h-12 rounded-[12px] bg-[#00d2ff] text-[14px] font-bold tracking-wide text-[#031018] shadow-[0_0_16px_rgba(0,210,255,0.2)] transition-all hover:bg-[#35dcff] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
              >
                {promoRedeemed
                  ? 'Промокод активирован'
                  : redeemWalletPromoCode.isPending
                    ? 'Проверяем…'
                    : 'Активировать'}
              </button>

              {promoMessage && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  role="status"
                  className={`mt-3 flex items-center justify-center gap-2 text-center text-[13px] font-medium ${promoRedeemed ? 'text-[#4ade80]' : 'text-[#ef4444]'}`}
                >
                  {promoRedeemed && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                  <span>{promoMessage}</span>
                </motion.div>
              )}
            </form>

            <div className="mt-auto pt-8 text-center text-[12px] leading-relaxed text-[#46536e]">
              <p>Один промокод можно активировать только один раз.</p>
              <p className="mt-1">Награда появится в вашем балансе билетов.</p>
            </div>
          </div>
        ) : activeTab === 'topup' ? (
          <div className="p-4 flex flex-col flex-1 overflow-y-auto">
            <div className="text-center mt-8 mb-8">
              <div className="mx-auto mb-4 w-16 h-16 rounded-[20px] bg-[#fbbf24]/10 border border-[#fbbf24]/20 flex items-center justify-center shadow-[0_0_24px_rgba(251,191,36,0.1)]">
                <WalletCards className="w-8 h-8 text-[#fbbf24]" strokeWidth={1.7} />
              </div>
              <h2 className="text-[28px] font-black tracking-wide text-white">Покупка билетов</h2>
              <p className="text-[#647087] text-[14px] mt-2">1 билет стоит 5 сомони</p>
            </div>

            <div className="rounded-[18px] border border-[#1a2238] bg-[#0d1222] p-5 shadow-lg">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-wider text-[#647087]">Билеты</p>
                  <p className="mt-2 text-[32px] font-black tabular-nums text-white">{tickets}</p>
                </div>
                <div className="w-14 h-14 rounded-[16px] bg-[#05070f] flex items-center justify-center">
                  <Ticket className="w-7 h-7 text-[#4ade80]" />
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-[18px] border border-[#202b48] bg-[#0d1222] p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[14px] font-bold text-white">Сколько билетов купить?</p>
                  <p className="mt-1 text-[11px] text-[#647087]">Списание с денежного баланса</p>
                </div>
                <div className="flex items-center gap-2 rounded-[10px] border border-[#202b48] bg-[#080c18] p-1">
                  <button
                    type="button"
                    aria-label="Уменьшить количество билетов"
                    data-testid="button-ticket-quantity-decrease"
                    disabled={ticketQuantity <= 1}
                    onClick={() => {
                      setTicketQuantity((quantity) => Math.max(1, quantity - 1));
                      setTicketPurchaseMessage('');
                    }}
                    className="grid h-9 w-9 place-items-center rounded-[8px] text-[20px] text-white transition hover:bg-[#172033] disabled:opacity-30"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    step={1}
                    value={ticketQuantity}
                    onChange={(event) => {
                      const nextQuantity = Number(event.target.value);
                      if (Number.isFinite(nextQuantity)) {
                        setTicketQuantity(Math.min(1000, Math.max(1, Math.floor(nextQuantity) || 1)));
                        setTicketPurchaseMessage('');
                      }
                    }}
                    aria-label="Количество билетов для покупки"
                    data-testid="input-ticket-purchase-quantity"
                    className="w-12 bg-transparent text-center text-[15px] font-bold tabular-nums text-white outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Увеличить количество билетов"
                    data-testid="button-ticket-quantity-increase"
                    disabled={ticketQuantity >= 1000}
                    onClick={() => {
                      setTicketQuantity((quantity) => Math.min(1000, quantity + 1));
                      setTicketPurchaseMessage('');
                    }}
                    className="grid h-9 w-9 place-items-center rounded-[8px] text-[20px] text-white transition hover:bg-[#172033] disabled:opacity-30"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#202b48] pt-3">
                <span className="text-[12px] text-[#8b99b5]">Итого</span>
                <span className="text-[19px] font-black tabular-nums text-[#fbbf24]">
                  {ticketTotalTjs.toFixed(2)} сомони
                </span>
              </div>

              {!isSignedIn ? (
                <button
                  type="button"
                  data-testid="button-ticket-purchase-sign-in"
                  onClick={() => setActiveTab('profile')}
                  className="mt-4 h-12 w-full rounded-[12px] bg-[#00c2d1] text-[13px] font-bold text-[#071014] transition hover:bg-[#38d2dc]"
                >
                  Войдите, чтобы купить билеты
                </button>
              ) : (
                <>
                  <div className="mt-3 flex items-center justify-between text-[11px]">
                    <span className="text-[#647087]">Денежный баланс</span>
                    <span className="font-semibold tabular-nums text-white">
                      {walletQuery.isLoading
                        ? 'Загрузка…'
                        : walletQuery.data
                          ? `${walletQuery.data.balanceTjs} сомони`
                          : 'Недоступен'}
                    </span>
                  </div>
                  {walletQuery.data && availableMoneyTjs < ticketTotalTjs && (
                    <p className="mt-3 text-[11px] text-[#fca5a5]">
                      Недостаточно сомони на балансе.
                    </p>
                  )}
                  {walletQuery.isError && (
                    <p role="alert" className="mt-3 text-[11px] text-[#fca5a5]">
                      Не удалось загрузить денежный баланс.
                    </p>
                  )}
                  <button
                    type="button"
                    data-testid="button-purchase-tickets"
                    disabled={
                      !walletQuery.data ||
                      walletQuery.isError ||
                      availableMoneyTjs < ticketTotalTjs ||
                      purchaseWalletTickets.isPending
                    }
                    onClick={() =>
                      purchaseWalletTickets.mutate({
                        data: { quantity: ticketQuantity },
                      })
                    }
                    className="mt-4 h-12 w-full rounded-[12px] bg-[#fbbf24] text-[14px] font-bold tracking-wide text-[#171103] transition-all hover:bg-[#fcd34d] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {purchaseWalletTickets.isPending
                      ? 'Покупаем…'
                      : `Купить ${ticketQuantity} ${ticketQuantity === 1 ? 'билет' : 'билетов'}`}
                  </button>
                </>
              )}

              {ticketPurchaseMessage && (
                <p
                  role="status"
                  data-testid="status-ticket-purchase"
                  className="mt-3 text-[11px] leading-relaxed text-[#8ed9bd]"
                >
                  {ticketPurchaseMessage}
                </p>
              )}
              {purchaseWalletTickets.isError && (
                <p role="alert" className="mt-3 text-[11px] text-[#fca5a5]">
                  Покупка не прошла. Проверьте баланс и попробуйте ещё раз.
                </p>
              )}
            </div>

            <p className="mt-auto pt-6 text-center text-[11px] leading-relaxed text-[#46536e]">
              Билеты зачисляются сразу после списания денег с баланса.
            </p>
          </div>
        ) : (
          <div className="flex flex-1 flex-col overflow-y-auto p-4 sm:p-5">
            <div className="mb-6 mt-2 flex items-end justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#00c2d1]">Личный кабинет</p>
                <h2 className="mt-1 font-['Manrope'] text-[28px] font-extrabold tracking-tight text-[#eef3f6]">
                  Профиль
                </h2>
              </div>
              <span className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-[#344151] bg-[#111a25] px-2.5 py-1 text-[10px] font-semibold text-[#9ca9b8]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#00c2d1]" />
                Аккаунт защищён
              </span>
            </div>

            <section className="relative overflow-hidden rounded-[20px] border border-[#34414f] bg-[linear-gradient(130deg,#17222d_0%,#111822_62%,#151b22_100%)] p-5 shadow-[0_16px_40px_rgba(0,0,0,.18)]">
              <div className="pointer-events-none absolute -right-8 -top-12 h-36 w-36 rounded-full border border-[#00c2d1]/10" />
              <div className="pointer-events-none absolute -right-2 -top-6 h-24 w-24 rounded-full border border-[#00c2d1]/10" />
              <div className="relative flex min-w-0 items-center gap-4">
                <div data-testid="avatar-profile" className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-[18px] border border-[#00c2d1]/35 bg-[#00c2d1]/10 font-['Manrope'] text-[23px] font-extrabold text-[#66e0e4]">
                  {avatarLabel}
                </div>
                <div className="min-w-0">
                  <p data-testid="text-profile-name" className="truncate font-['Manrope'] text-[17px] font-bold text-[#f0f4f6]">
                    {displayName}
                  </p>
                  <p data-testid="text-profile-email" className="mt-1 truncate text-[12px] text-[#9aa7b6]">
                    {user?.primaryEmailAddress?.emailAddress ?? (isLoaded ? 'Почта не указана' : 'Загрузка почты…')}
                  </p>
                </div>
              </div>
              <div className="relative mt-4 flex items-center gap-2 border-t border-white/[.08] pt-3 text-[11px] text-[#8291a0]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#58c89b]" />
                Данные аккаунта привязаны к вашей почте
              </div>
            </section>

            {isSignedIn ? (
              <WalletBalanceCard />
            ) : (
              <div className="mt-4 rounded-[16px] border border-[#303b49] bg-[#111722] p-4">
                <p className="text-[14px] font-semibold text-white">
                  Войдите, чтобы открыть личный баланс
                </p>
                <p className="mt-1 text-[12px] leading-relaxed text-[#647087]">
                  Баланс в сомони будет привязан к вашему аккаунту.
                </p>
                <div className="mt-4 flex gap-3">
                  <Link
                    href="/sign-in"
                    data-testid="link-profile-sign-in"
                    className="flex-1 rounded-[10px] bg-[#00c2d1] px-3 py-2.5 text-center text-[13px] font-bold text-[#071014]"
                  >
                    Войти
                  </Link>
                  <Link
                    href="/sign-up"
                    data-testid="link-profile-sign-up"
                    className="flex-1 rounded-[10px] border border-[#303b49] px-3 py-2.5 text-center text-[13px] font-semibold text-white"
                  >
                    Регистрация
                  </Link>
                </div>
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-[16px] border border-[#283442] bg-[#101620] p-4">
                <div className="flex items-center gap-2 text-[#4ade80]">
                  <Ticket className="w-4 h-4" />
                  <span className="text-[12px] font-semibold text-[#8b99b5]">Билеты</span>
                </div>
                <p data-testid="text-profile-ticket-count" className="mt-3 font-['Manrope'] text-[26px] font-extrabold tabular-nums text-white">{tickets}</p>
              </div>
              <div className="rounded-[16px] border border-[#283442] bg-[#101620] p-4">
                <div className="flex items-center gap-2 text-[#fbbf24]">
                  <Trophy className="w-4 h-4" />
                  <span className="text-[12px] font-semibold text-[#8b99b5]">Выигрыши</span>
                </div>
                <p data-testid="text-profile-prize-count" className="mt-3 font-['Manrope'] text-[26px] font-extrabold tabular-nums text-white">{wonPrizes.length}</p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-[16px] border border-[#1a2238] bg-[#0d1222] p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-[12px] bg-[#05070f] flex items-center justify-center">
                  <KeyRound className="w-5 h-5 text-[#00d2ff]" />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-white">Промокод SHEROZJAN</p>
                  <p className="mt-1 text-[11px] text-[#647087]">
                    {promoRedeemed ? 'Активирован' : 'Ещё не активирован'}
                  </p>
                </div>
              </div>
              {promoRedeemed && <CheckCircle2 className="w-5 h-5 text-[#4ade80]" />}
            </div>
            {isSignedIn && (
              <button
                type="button"
                data-testid="button-profile-sign-out"
                onClick={() => signOut({ redirectUrl: basePath || '/' })}
                className="mt-4 w-full rounded-[12px] border border-[#202b48] py-3 text-[13px] font-semibold text-[#8b99b5] transition-colors hover:border-[#ef4444]/50 hover:text-[#ef4444]"
              >
                Выйти из аккаунта
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mt-auto border-t border-[#1a2238] flex items-center bg-[#05070f] pb-[env(safe-area-inset-bottom)] shrink-0 z-40 relative">
        <button 
          onClick={() => setActiveTab('roulette')}
          className={`flex-1 flex flex-col items-center justify-center gap-1.5 py-3 transition-colors ${activeTab === 'roulette' ? 'text-[#00d2ff]' : 'text-[#647087] hover:text-[#8b99b5]'}`}
        >
          <Target className="w-6 h-6 stroke-[1.5]" />
          <span className="text-[11px] font-semibold tracking-wide">Рулетка</span>
        </button>
        <button 
          onClick={() => setActiveTab('prizes')}
          className={`flex-1 flex flex-col items-center justify-center gap-1.5 py-3 transition-colors ${activeTab === 'prizes' ? 'text-[#00d2ff]' : 'text-[#647087] hover:text-[#8b99b5]'}`}
        >
          <Trophy className="w-6 h-6 stroke-[1.5]" />
          <span className="text-[11px] font-semibold tracking-wide">Призы</span>
        </button>
        <button
          onClick={() => setActiveTab('promo')}
          className={`flex-1 flex flex-col items-center justify-center gap-1.5 py-3 transition-colors ${activeTab === 'promo' ? 'text-[#00d2ff]' : 'text-[#647087] hover:text-[#8b99b5]'}`}
        >
          <KeyRound className="w-6 h-6 stroke-[1.5]" />
          <span className="text-[11px] font-semibold tracking-wide">Промокод</span>
        </button>
        <button
          onClick={() => setActiveTab('profile')}
          className={`flex-1 flex flex-col items-center justify-center gap-1.5 py-3 transition-colors ${activeTab === 'profile' ? 'text-[#00d2ff]' : 'text-[#647087] hover:text-[#8b99b5]'}`}
        >
          <UserRound className="w-6 h-6 stroke-[1.5]" />
          <span className="text-[11px] font-semibold tracking-wide">Профиль</span>
        </button>
      </div>
    </div>
  );
}

function WalletBalanceCard() {
  const { data, isLoading, isError, refetch } = useGetWalletBalance({
    query: {
      queryKey: getGetWalletBalanceQueryKey(),
      refetchInterval: 15_000,
    },
  });
  const [showManualTopUp, setShowManualTopUp] = useState(false);
  const balanceStatus = isLoading ? 'loading' : isError ? 'error' : data ? 'ready' : 'unavailable';

  return (
    <section data-testid="section-wallet-balance" className="mt-4 overflow-hidden rounded-[18px] border border-[#335057] bg-[linear-gradient(145deg,#122127,#101720_70%)] p-4 shadow-[0_12px_30px_rgba(0,0,0,.16)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.13em] text-[#9aabb4]">
            <CircleDollarSign className="h-4 w-4 text-[#64cbd0]" />
            Денежный баланс
          </p>
          <p
            data-testid="status-wallet-balance-value"
            data-state={balanceStatus}
            aria-live="polite"
            className="mt-2 font-['Manrope'] text-[29px] font-extrabold tracking-tight tabular-nums text-[#f0f4f4]"
          >
            {isLoading ? 'Загрузка…' : isError ? 'Баланс недоступен' : data ? `${data.balanceTjs} сомони` : 'Баланс недоступен'}
          </p>
          <p className="mt-1 text-[11px] text-[#8798a2]">Таджикский сомони · TJS</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-[13px] border border-[#5dc3c7]/15 bg-[#5dc3c7]/[.08]">
          <WalletCards className="h-5 w-5 text-[#65cbd0]" />
        </div>
      </div>
      <button
        type="button"
        data-testid="button-wallet-top-up"
        aria-haspopup="dialog"
        aria-expanded={showManualTopUp}
        aria-controls="wallet-manual-top-up"
        onClick={() => setShowManualTopUp(true)}
        className="mt-4 w-full rounded-[11px] bg-[#00c2d1] px-4 py-3 text-[13px] font-bold text-[#071014] transition hover:bg-[#38d2dc] active:scale-[0.99]"
      >
        Пополнить баланс
      </button>
      <p id="wallet-top-up-note" data-testid="status-wallet-top-up" data-state="manual-review" className="mt-2 text-[11px] leading-relaxed text-[#8a99a3]">
        Запрос на пополнение проверяется вручную до зачисления денег.
      </p>
      {showManualTopUp && (
        <ManualTopUpPanel
          open={showManualTopUp}
          onOpenChange={setShowManualTopUp}
        />
      )}
      {isError && (
        <button
          type="button"
          data-testid="button-wallet-retry"
          onClick={() => void refetch()}
          className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#75d1d5] hover:text-[#a5e6e8]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Повторить загрузку баланса
        </button>
      )}
    </section>
  );
}

function AuthLoading() {
  return (
    <div className="grid min-h-screen place-items-center bg-[#05070f] text-[13px] text-[#8b99b5]">
      Загружаем профиль…
    </div>
  );
}

function HomePage() {
  const { isLoaded, isSignedIn } = useUser();
  if (!isLoaded) return <AuthLoading />;
  return isSignedIn ? <Redirect to="/app" /> : <RouletteAppContent />;
}

function AuthenticatedAppPage() {
  const { isLoaded, isSignedIn } = useUser();
  if (!isLoaded) return <AuthLoading />;
  return isSignedIn ? <RouletteAppContent /> : <Redirect to="/" />;
}

function SignInPage() {
  return (
    <main className="auth-scene relative grid min-h-[100dvh] place-items-center overflow-y-auto px-4 py-8 sm:px-6">
      <div className="auth-panel w-full max-w-[460px]">
        <Link
          href="/"
          data-testid="link-auth-home-sign-in"
          className="mb-7 inline-flex items-center gap-2 text-[12px] font-semibold text-[#9aa8b6] transition-colors hover:text-[#65d2d8]"
        >
          <ArrowLeft className="h-4 w-4" />
          На главную
        </Link>
        <div className="mb-5 flex items-center gap-3">
          <img src={`${basePath}/logo.svg`} alt="" className="h-10 w-10 rounded-[13px] border border-[#62d1d6]/20" />
          <div>
            <p className="font-['Manrope'] text-[14px] font-extrabold tracking-[.04em] text-[#eef3f5]">CROKODIL ROULETTE</p>
            <p className="mt-0.5 text-[11px] text-[#82909f]">Вход в личный аккаунт</p>
          </div>
        </div>
        <div className="mb-5 max-w-[400px]">
          <h1 className="font-['Manrope'] text-[26px] font-extrabold tracking-tight text-[#eef3f5]">С возвращением</h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#9aa7b5]">
            Войдите по электронной почте, чтобы открыть профиль и посмотреть отдельный баланс в TJS.
          </p>
        </div>
        <SignIn
          routing="path"
          path={`${basePath}/sign-in`}
          signUpUrl={`${basePath}/sign-up`}
        />
        <p className="mx-auto mt-4 max-w-[360px] text-center text-[10px] leading-relaxed text-[#738191]">
          Данные профиля и денежный баланс отображаются отдельно от игровых билетов.
        </p>
      </div>
    </main>
  );
}

function SignUpPage() {
  return (
    <main className="auth-scene relative grid min-h-[100dvh] place-items-center overflow-y-auto px-4 py-8 sm:px-6">
      <div className="auth-panel w-full max-w-[460px]">
        <Link
          href="/"
          data-testid="link-auth-home-sign-up"
          className="mb-7 inline-flex items-center gap-2 text-[12px] font-semibold text-[#9aa8b6] transition-colors hover:text-[#65d2d8]"
        >
          <ArrowLeft className="h-4 w-4" />
          На главную
        </Link>
        <div className="mb-5 flex items-center gap-3">
          <img src={`${basePath}/logo.svg`} alt="" className="h-10 w-10 rounded-[13px] border border-[#62d1d6]/20" />
          <div>
            <p className="font-['Manrope'] text-[14px] font-extrabold tracking-[.04em] text-[#eef3f5]">CROKODIL ROULETTE</p>
            <p className="mt-0.5 text-[11px] text-[#82909f]">Новый игровой аккаунт</p>
          </div>
        </div>
        <div className="mb-5 max-w-[400px]">
          <h1 className="font-['Manrope'] text-[26px] font-extrabold tracking-tight text-[#eef3f5]">Начните с аккаунта</h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#9aa7b5]">
            Зарегистрируйтесь по почте. Ваш профиль и денежный баланс останутся привязаны к аккаунту.
          </p>
        </div>
        <SignUp
          routing="path"
          path={`${basePath}/sign-up`}
          signInUrl={`${basePath}/sign-in`}
        />
        <p className="mx-auto mt-4 max-w-[360px] text-center text-[10px] leading-relaxed text-[#738191]">
          Денежные средства в сомони не являются игровыми билетами.
        </p>
      </div>
    </main>
  );
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const currentUserId = useRef<string | null>(null);

  useEffect(() => {
    let hasInitialUser = false;
    const unsubscribe = addListener(({ user }) => {
      const nextUserId = user?.id ?? null;
      if (hasInitialUser && currentUserId.current !== nextUserId) {
        queryClient.clear();
      }
      currentUserId.current = nextUserId;
      hasInitialUser = true;
    });
    return unsubscribe;
  }, [addListener]);

  return null;
}

function ClerkAppRoutes() {
  const [, setLocation] = useLocation();
  const stripBase = (path: string) =>
    basePath && path.startsWith(basePath)
      ? path.slice(basePath.length) || '/'
      : path;

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      routerPush={(path) => setLocation(stripBase(path))}
      routerReplace={(path) =>
        setLocation(stripBase(path), { replace: true })
      }
      appearance={clerkAppearance}
      localization={{
        signIn: {
          start: {
            title: 'С возвращением',
            subtitle: 'Войдите, чтобы открыть профиль и личный баланс.',
          },
        },
        signUp: {
          start: {
            title: 'Создайте аккаунт',
            subtitle: 'Профиль и баланс будут привязаны к вашей почте.',
          },
        },
      }}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <Switch>
          <Route path="/" component={HomePage} />
          <Route path="/app" component={AuthenticatedAppPage} />
          <Route path="/sign-in/*?" component={SignInPage} />
          <Route path="/sign-up/*?" component={SignUpPage} />
          <Route>
            <Redirect to="/" />
          </Route>
        </Switch>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

export default function App() {
  return (
    <WouterRouter base={basePath}>
      <ClerkAppRoutes />
    </WouterRouter>
  );
}
