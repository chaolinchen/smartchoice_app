import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Barcode from "react-barcode";
import { QRCodeSVG } from "qrcode.react";

// ─── Types ────────────────────────────────────────────────────────────────────
interface CreditCard {
  id: string;
  name: string;
  bank: string;
  color: string;
  gradient: string;
  lastFour: string;
  categories: Record<string, number>;
  monthlyLimit: number;
  usedThisMonth: number;
}

interface Merchant {
  id: string;
  name: string;
  category: string;
  emoji: string;
}

interface Recommendation {
  card: CreditCard;
  rewardRate: number;
  estimatedReward: number;
  remainingQuota: number;
  score: number;
  reason: string;
}

// ─── Mock Data ─────────────────────────────────────────────────────────────────
const INITIAL_CARDS: CreditCard[] = [
  {
    id: "esun_pi",
    name: "玉山 Pi 拍錢包卡",
    bank: "玉山銀行",
    color: "#6366F1",
    gradient: "linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)",
    lastFour: "4242",
    categories: { 便利商店: 0.03, 餐廳: 0.02, 網購: 0.025, 超市: 0.01, 其他: 0.01 },
    monthlyLimit: 500,
    usedThisMonth: 120,
  },
  {
    id: "cathay_cube",
    name: "國泰 CUBE 卡",
    bank: "國泰世華",
    color: "#0EA5E9",
    gradient: "linear-gradient(135deg, #0369A1 0%, #06B6D4 100%)",
    lastFour: "8831",
    categories: { 超市: 0.06, 便利商店: 0.03, 交通: 0.03, 餐廳: 0.015, 其他: 0.01 },
    monthlyLimit: 300,
    usedThisMonth: 280,
  },
  {
    id: "taishin_gogo",
    name: "台新 @GoGo 卡",
    bank: "台新銀行",
    color: "#10B981",
    gradient: "linear-gradient(135deg, #047857 0%, #10B981 100%)",
    lastFour: "5566",
    categories: { 網購: 0.03, 串流: 0.03, 便利商店: 0.02, 餐廳: 0.02, 其他: 0.008 },
    monthlyLimit: 400,
    usedThisMonth: 50,
  },
  {
    id: "ctbc_jcb",
    name: "中信 JCB 鑽石卡",
    bank: "中國信託",
    color: "#F59E0B",
    gradient: "linear-gradient(135deg, #B45309 0%, #F59E0B 100%)",
    lastFour: "9999",
    categories: { 餐廳: 0.05, 旅遊: 0.05, 便利商店: 0.02, 超市: 0.02, 其他: 0.015 },
    monthlyLimit: 800,
    usedThisMonth: 200,
  },
];

function cloneCards(source: CreditCard[]): CreditCard[] {
  return source.map((c) => ({
    ...c,
    categories: { ...c.categories },
  }));
}

const MERCHANTS: Merchant[] = [
  { id: "fm", name: "全家", category: "便利商店", emoji: "🏪" },
  { id: "se", name: "7-ELEVEN", category: "便利商店", emoji: "🏪" },
  { id: "ql", name: "全聯", category: "超市", emoji: "🛒" },
  { id: "mc", name: "麥當勞", category: "餐廳", emoji: "🍔" },
  { id: "kt", name: "鼎泰豐", category: "餐廳", emoji: "🥟" },
  { id: "sp", name: "Shopee", category: "網購", emoji: "📦" },
  { id: "nf", name: "Netflix", category: "串流", emoji: "🎬" },
  { id: "tr", name: "高鐵", category: "交通", emoji: "🚄" },
];

const MOCK_GEOFENCE: { merchant: Merchant; distance: number } = {
  merchant: MERCHANTS[0],
  distance: 42,
};

// ─── Engine (JS Port) ─────────────────────────────────────────────────────────
function getRecommendations(merchant: Merchant, amount: number, cardList: CreditCard[]): Recommendation[] {
  return cardList.map((card) => {
    const rate = card.categories[merchant.category] ?? card.categories["其他"] ?? 0.01;
    const remaining = card.monthlyLimit - card.usedThisMonth;
    const gross = amount * rate;
    const estimated = Math.min(gross, remaining);
    const usageRatio = card.usedThisMonth / card.monthlyLimit;
    const priority = usageRatio > 0.8 ? 0.4 : usageRatio > 0.6 ? 0.75 : 1.0;
    const score = estimated * priority;
    const reason =
      usageRatio > 0.8
        ? `額度剩餘不多 (NT$${remaining.toFixed(0)})`
        : `${merchant.category} ${(rate * 100).toFixed(1)}% 回饋`;
    return { card, rewardRate: rate, estimatedReward: estimated, remainingQuota: remaining, score, reason };
  }).sort((a, b) => b.score - a.score);
}

// ─── Components ───────────────────────────────────────────────────────────────

function CardVisual({
  card,
  large = false,
  pulse = false,
}: {
  card: CreditCard;
  large?: boolean;
  pulse?: boolean;
}) {
  return (
    <div
      className={`relative rounded-2xl shadow-2xl overflow-hidden transition-all duration-500 ${
        large ? "w-full aspect-[1.6/1]" : "w-full aspect-[1.6/1]"
      } ${pulse ? "animate-pulse" : ""}`}
      style={{ background: card.gradient }}
    >
      {/* Sheen */}
      <div className="absolute inset-0 opacity-20"
        style={{ background: "radial-gradient(circle at 30% 30%, rgba(255,255,255,0.6), transparent 60%)" }} />
      {/* Chip */}
      <div className={`absolute ${large ? "top-5 left-5" : "top-3 left-3"} w-8 h-6 rounded-md bg-yellow-300 opacity-90`}
        style={{ background: "linear-gradient(135deg, #FDE68A, #F59E0B)" }} />
      {/* Network logo */}
      <div className={`absolute ${large ? "top-4 right-5" : "top-3 right-3"} flex`}>
        <div className={`${large ? "w-7 h-7" : "w-5 h-5"} rounded-full bg-red-500 opacity-80`} />
        <div className={`${large ? "w-7 h-7" : "w-5 h-5"} rounded-full bg-yellow-400 opacity-80 -ml-3`} />
      </div>
      {/* Card details */}
      <div className={`absolute bottom-0 left-0 right-0 ${large ? "p-5" : "p-3"}`}>
        <p className={`text-white font-mono opacity-70 ${large ? "text-base mb-1" : "text-xs mb-0.5"}`}>
          •••• •••• •••• {card.lastFour}
        </p>
        <p className={`text-white font-bold ${large ? "text-lg" : "text-xs"} truncate`}>{card.name}</p>
        <p className={`text-white opacity-60 ${large ? "text-sm" : "text-xs"}`}>{card.bank}</p>
      </div>
    </div>
  );
}

type CheckoutPayMode = "scan_store" | "show_wallet";

/** CODE128 僅建議 ASCII；避免中文或符號造成編碼問題 */
function buildCode128Payload(
  merchantId: string,
  cardId: string,
  amount: number,
  lastFour: string
): string {
  return `SC|${merchantId}|${cardId}|${amount}|${lastFour}`;
}

function QuotaBar({ used, total, color }: { used: number; total: number; color: string }) {
  const pct = Math.min(100, (used / total) * 100);
  const isNearLimit = pct > 80;
  return (
    <div className="w-full">
      <div className="flex justify-between text-xs mb-1">
        <span className="text-gray-400">本月回饋</span>
        <span className={`font-bold ${isNearLimit ? "text-red-500" : "text-gray-600"}`}>
          NT${used} / NT${total}
        </span>
      </div>
      <div className="w-full h-2 bg-gray-700 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, backgroundColor: isNearLimit ? "#EF4444" : color }}
        />
      </div>
    </div>
  );
}

export default function SmartChoiceApp() {
  const [cards, setCards] = useState<CreditCard[]>(() => cloneCards(INITIAL_CARDS));
  const [selectedMerchant, setSelectedMerchant] = useState<Merchant>(MERCHANTS[0]);
  const [amount, setAmount] = useState(150);
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [geofenceAlert, setGeofenceAlert] = useState(true);
  const [page, setPage] = useState<
    "home" | "merchants" | "checkout_pay" | "cards" | "stats" | "checkout_success"
  >("home");
  const [checkoutSession, setCheckoutSession] = useState<{
    rec: Recommendation;
    mode: CheckoutPayMode;
    stepDone: boolean;
  } | null>(null);
  const [checkoutReceipt, setCheckoutReceipt] = useState<{
    merchant: Merchant;
    amount: number;
    rec: Recommendation;
    payMethod: CheckoutPayMode;
  } | null>(null);

  useEffect(() => {
    setRecs(getRecommendations(selectedMerchant, amount, cards));
  }, [selectedMerchant, amount, cards]);

  const handleMerchantChange = (m: Merchant) => {
    if (m.id === selectedMerchant.id) return;
    setSelectedMerchant(m);
    setCheckoutSession(null);
    if (page !== "checkout_success") setPage("home");
  };

  const startCheckout = (rec: Recommendation) => {
    setCheckoutSession({ rec, mode: "scan_store", stepDone: false });
    setPage("checkout_pay");
  };

  const cancelCheckoutPay = () => {
    setCheckoutSession(null);
    setPage("home");
  };

  const finalizeCheckout = (rec: Recommendation, payMethod: CheckoutPayMode) => {
    const add = Math.min(
      rec.estimatedReward,
      Math.max(0, rec.card.monthlyLimit - rec.card.usedThisMonth)
    );
    setCards((prev) =>
      prev.map((c) =>
        c.id === rec.card.id
          ? { ...c, usedThisMonth: Math.min(c.monthlyLimit, c.usedThisMonth + add) }
          : c
      )
    );
    setCheckoutReceipt({
      merchant: selectedMerchant,
      amount,
      rec,
      payMethod,
    });
    setCheckoutSession(null);
    setPage("checkout_success");
  };

  const finishCheckoutAndReturn = () => {
    setCheckoutReceipt(null);
    setPage("home");
  };

  const topRec = recs[0];
  const altRecs = recs.slice(1);

  return (
    <div className="min-h-screen font-sans text-white select-none dark:bg-slate-950"
      style={{ background: "linear-gradient(160deg, #0A0E1A 0%, #0F172A 60%, #0A1628 100%)" }}>
      <div className="max-w-sm mx-auto px-4 pt-6 pb-28 relative">

        {/* Geofence Alert — 結帳流程中暫緩，避免干擾掃碼／出示付款碼 */}
        {geofenceAlert && page !== "checkout_pay" && page !== "checkout_success" && (
          <div className="mb-4 rounded-2xl border border-green-500 border-opacity-30 bg-green-900 bg-opacity-20 px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-green-400 text-lg">📡</span>
              <div>
                <p className="text-green-300 font-bold text-sm">附近發現商家</p>
                <p className="text-green-400 text-xs">{MOCK_GEOFENCE.merchant.emoji} {MOCK_GEOFENCE.merchant.name} · {MOCK_GEOFENCE.distance}m</p>
              </div>
            </div>
            <button onClick={() => { handleMerchantChange(MOCK_GEOFENCE.merchant); setGeofenceAlert(false); }}
              className="text-xs bg-green-500 text-white font-bold px-3 py-1.5 rounded-xl active:scale-95 transition-all">
              使用
            </button>
          </div>
        )}

        {page === "checkout_pay" && checkoutSession ? (
          <>
            <button
              type="button"
              onClick={cancelCheckoutPay}
              className="flex items-center gap-2 text-gray-400 mb-4 active:text-white transition-colors"
            >
              ← 返回推薦
            </button>
            <h1 className="text-xl font-black tracking-tight mb-1">付款步驟</h1>
            <p className="text-gray-400 text-xs mb-4 leading-relaxed">
              請先完成掃描店家條碼，或向店員出示手機付款碼；MVP 以按鈕模擬相機與店員掃碼（見 PRD §2.5）。
            </p>

            <div className="rounded-2xl border border-white border-opacity-10 bg-white bg-opacity-5 p-3 mb-4">
              <div className="flex items-center gap-2 text-sm">
                <span className="text-lg">{selectedMerchant.emoji}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-bold truncate">{selectedMerchant.name}</p>
                  <p className="text-gray-500 text-xs">NT${amount} · {checkoutSession.rec.card.name}</p>
                </div>
              </div>
            </div>

            <div className="flex rounded-2xl bg-black bg-opacity-30 p-1 mb-4">
              {(
                [
                  { id: "scan_store" as const, label: "掃描店家條碼" },
                  { id: "show_wallet" as const, label: "出示付款碼" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() =>
                    setCheckoutSession((s) =>
                      s ? { ...s, mode: tab.id, stepDone: false } : s
                    )
                  }
                  className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    checkoutSession.mode === tab.id
                      ? "bg-white bg-opacity-15 text-white shadow-md"
                      : "text-gray-500"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {checkoutSession.mode === "scan_store" ? (
              <div className="rounded-3xl border border-cyan-500 border-opacity-30 bg-cyan-950 bg-opacity-20 p-4 mb-4">
                <p className="text-cyan-200 text-xs font-semibold mb-3">掃描店家收款條碼</p>
                <div
                  className="relative aspect-[4/3] rounded-2xl border-2 border-dashed border-cyan-400 border-opacity-50 bg-black bg-opacity-40 flex items-center justify-center overflow-hidden"
                  style={{ boxShadow: "inset 0 0 0 1px rgba(34,211,238,0.15)" }}
                >
                  <div className="absolute inset-8 border-2 border-cyan-400 rounded-lg opacity-80 pointer-events-none" />
                  <p className="text-cyan-100 text-xs text-center px-6 relative z-10">
                    將取景框對準櫃台 QR 或條碼
                    <br />
                    <span className="text-cyan-400/80">（正式版可接相機 / BarcodeDetector API）</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setCheckoutSession((s) => (s ? { ...s, stepDone: true } : s))
                  }
                  className="w-full mt-4 py-3 rounded-2xl bg-cyan-500 text-slate-900 font-black text-sm active:scale-[0.98] transition-transform"
                >
                  Demo：模擬掃描成功
                </button>
              </div>
            ) : (
              <div className="rounded-3xl border border-amber-500 border-opacity-30 bg-amber-950 bg-opacity-20 p-4 mb-4">
                <p className="text-amber-200 text-xs font-semibold mb-3">出示 Smart Choice 付款碼</p>
                <p className="text-amber-100/90 text-[11px] mb-3 leading-relaxed">
                  請把手機轉向店員：上方為 <span className="text-amber-200 font-semibold">Code 128</span>{" "}
                  條碼，下方為 <span className="text-amber-200 font-semibold">QR Code</span>
                  （Demo  payload，非真實扣款）。
                </p>
                <div className="bg-white rounded-xl p-3 flex justify-center overflow-x-auto">
                  <Barcode
                    key={`${selectedMerchant.id}-${checkoutSession.rec.card.id}-${amount}-${checkoutSession.rec.card.lastFour}`}
                    value={buildCode128Payload(
                      selectedMerchant.id,
                      checkoutSession.rec.card.id,
                      amount,
                      checkoutSession.rec.card.lastFour
                    )}
                    format="CODE128"
                    displayValue
                    width={1.8}
                    height={52}
                    margin={8}
                    background="#ffffff"
                    lineColor="#171717"
                    fontSize={12}
                  />
                </div>
                <div className="mt-4 flex justify-center bg-white rounded-xl p-4">
                  <QRCodeSVG
                    key={`qr-${selectedMerchant.id}-${checkoutSession.rec.card.id}-${amount}`}
                    value={[
                      "smartchoice://pay",
                      `merchant=${encodeURIComponent(selectedMerchant.name)}`,
                      `id=${selectedMerchant.id}`,
                      `card=${checkoutSession.rec.card.id}`,
                      `last4=${checkoutSession.rec.card.lastFour}`,
                      `amount=${amount}`,
                    ].join("&")}
                    size={176}
                    level="M"
                    bgColor="#ffffff"
                    fgColor="#171717"
                    marginSize={2}
                    title="Smart Choice 付款 QR"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setCheckoutSession((s) => (s ? { ...s, stepDone: true } : s))
                  }
                  className="w-full mt-4 py-3 rounded-2xl bg-amber-500 text-slate-900 font-black text-sm active:scale-[0.98] transition-transform"
                >
                  Demo：店員已掃描完成
                </button>
              </div>
            )}

            {checkoutSession.stepDone && (
              <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/30 px-4 py-3 mb-4">
                <p className="text-emerald-300 text-xs font-bold">付款步驟已完成</p>
                <p className="text-emerald-200/70 text-[11px] mt-1">
                  確認離開收銀台後，將記錄本筆試算回饋並更新本月額度（Demo）。
                </p>
              </div>
            )}

            <button
              type="button"
              disabled={!checkoutSession.stepDone}
              onClick={() => finalizeCheckout(checkoutSession.rec, checkoutSession.mode)}
              className={`w-full py-3.5 rounded-2xl font-black text-sm transition-all ${
                checkoutSession.stepDone
                  ? "bg-white text-slate-900 active:scale-[0.98]"
                  : "bg-white/10 text-gray-500 cursor-not-allowed"
              }`}
            >
              完成並記錄本筆回饋
            </button>
          </>
        ) : page === "checkout_success" && checkoutReceipt ? (
          <>
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-emerald-500 bg-opacity-20 text-3xl mb-3">
                ✓
              </div>
              <h1 className="text-2xl font-black tracking-tight">結帳完成</h1>
              <p className="text-gray-400 text-sm mt-1">已記錄本筆消費（Demo · 本月回饋累計已更新）</p>
              <p className="text-gray-500 text-[11px] mt-2">
                付款方式：
                {checkoutReceipt.payMethod === "scan_store"
                  ? "已掃描店家條碼"
                  : "已出示手機付款碼"}
              </p>
            </div>

            <div
              className="rounded-3xl overflow-hidden border border-white border-opacity-10 shadow-2xl mb-5"
              style={{ background: "rgba(255,255,255,0.05)" }}
            >
              <div className="p-4 border-b border-white border-opacity-10">
                <p className="text-gray-400 text-xs uppercase tracking-widest mb-2">交易摘要</p>
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{checkoutReceipt.merchant.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold truncate">{checkoutReceipt.merchant.name}</p>
                    <p className="text-gray-400 text-xs">{checkoutReceipt.merchant.category}</p>
                  </div>
                  <p className="font-black text-lg shrink-0">NT${checkoutReceipt.amount}</p>
                </div>
              </div>
              <div className="p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-20 flex-shrink-0">
                    <CardVisual
                      card={
                        cards.find((x) => x.id === checkoutReceipt.rec.card.id) ??
                        checkoutReceipt.rec.card
                      }
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-gray-400">結帳卡片</p>
                    <p className="font-bold text-sm truncate">{checkoutReceipt.rec.card.name}</p>
                    <p className="text-gray-500 text-xs">尾號 {checkoutReceipt.rec.card.lastFour}</p>
                  </div>
                </div>
                <div className="flex justify-between items-baseline rounded-2xl bg-white bg-opacity-5 px-4 py-3">
                  <span className="text-gray-400 text-sm">本筆預估回饋</span>
                  <span className="font-black text-xl" style={{ color: checkoutReceipt.rec.card.color }}>
                    NT${checkoutReceipt.rec.estimatedReward.toFixed(0)}
                  </span>
                </div>
                {(() => {
                  const c = cards.find((x) => x.id === checkoutReceipt.rec.card.id);
                  if (!c) return null;
                  return (
                    <QuotaBar used={c.usedThisMonth} total={c.monthlyLimit} color={c.color} />
                  );
                })()}
                <p className="text-gray-500 text-[10px] text-center leading-relaxed">
                  實際回饋以銀行帳單為準。下一步可返回推薦首頁繼續試算，或到「我的卡」查看額度。
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={finishCheckoutAndReturn}
              className="w-full py-3.5 rounded-2xl font-black text-sm bg-white text-slate-900 active:scale-[0.98] transition-transform"
            >
              返回推薦首頁
            </button>
          </>
        ) : page === "home" || page === "merchants" ? (
          page === "home" ? (
          <>
            {/* Header */}
            <div className="flex items-center justify-between mb-5">
              <div>
                <h1 className="text-2xl font-black tracking-tight">Smart Choice</h1>
                <p className="text-gray-400 text-sm">幫你找最划算的支付方式</p>
              </div>
              <button className="w-9 h-9 rounded-xl bg-white bg-opacity-10 flex items-center justify-center text-lg">
                ⚙️
              </button>
            </div>

            {/* Merchant & Amount Row */}
            <div className="flex gap-3 mb-5">
              <button onClick={() => setPage("merchants")}
                className="flex-1 flex items-center gap-2 bg-white bg-opacity-10 border border-white border-opacity-10 rounded-2xl px-4 py-3 active:scale-95 transition-all">
                <span className="text-xl">{selectedMerchant.emoji}</span>
                <div className="text-left flex-1 min-w-0">
                  <p className="text-white font-bold text-sm truncate">{selectedMerchant.name}</p>
                  <p className="text-gray-400 text-xs">{selectedMerchant.category}</p>
                </div>
                <span className="text-gray-400 text-xs">›</span>
              </button>
              <div className="flex items-center bg-white bg-opacity-10 border border-white border-opacity-10 rounded-2xl px-3 py-2">
                <span className="text-gray-400 text-xs mr-1">NT$</span>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="w-16 bg-transparent text-white font-bold text-sm outline-none text-right"
                />
              </div>
            </div>

            {/* Top Recommendation Card — 商家切換時 3D 翻轉 */}
            <div className="mb-4" style={{ perspective: 1200 }}>
              <AnimatePresence mode="wait">
                {topRec && (
                  <motion.div
                    key={selectedMerchant.id}
                    initial={{ rotateY: -90, opacity: 0 }}
                    animate={{ rotateY: 0, opacity: 1 }}
                    exit={{ rotateY: 90, opacity: 0 }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    style={{
                      transformStyle: "preserve-3d",
                      backfaceVisibility: "hidden",
                    }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs text-yellow-400 font-bold uppercase tracking-widest">🏆 最佳選擇</span>
                      <span className="text-xs text-gray-400">
                        {selectedMerchant.category} · {(topRec.rewardRate * 100).toFixed(1)}% 回饋
                      </span>
                    </div>

                    <div
                      className="rounded-3xl overflow-hidden border border-white border-opacity-10 shadow-2xl"
                      style={{ background: "rgba(255,255,255,0.05)" }}
                    >
                      <div className="p-4">
                        <CardVisual card={topRec.card} large />
                      </div>
                      <div className="px-4 pb-4 space-y-3">
                        <div className="flex gap-3">
                          <div className="flex-1 bg-white bg-opacity-5 rounded-2xl p-3 text-center">
                            <p className="text-gray-400 text-xs mb-1">預估回饋</p>
                            <p className="font-black text-xl" style={{ color: topRec.card.color }}>
                              NT${topRec.estimatedReward.toFixed(0)}
                            </p>
                          </div>
                          <div className="flex-1 bg-white bg-opacity-5 rounded-2xl p-3 text-center">
                            <p className="text-gray-400 text-xs mb-1">回饋率</p>
                            <p className="font-black text-xl" style={{ color: topRec.card.color }}>
                              {(topRec.rewardRate * 100).toFixed(1)}%
                            </p>
                          </div>
                        </div>
                        <QuotaBar
                          used={topRec.card.usedThisMonth}
                          total={topRec.card.monthlyLimit}
                          color={topRec.card.color}
                        />
                        <p className="text-gray-400 text-xs text-center">💡 {topRec.reason}</p>
                        <button
                          type="button"
                          onClick={() => startCheckout(topRec)}
                          className="w-full py-3.5 rounded-2xl font-black text-sm transition-all active:scale-95 shadow-lg"
                          style={{ background: topRec.card.gradient }}
                        >
                          ✓ 使用此卡結帳
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Alternative Cards */}
            <div className="mb-3">
              <p className="text-gray-400 text-xs font-semibold uppercase tracking-widest mb-3">其他選項</p>
              <div className="space-y-2">
                {altRecs.map((rec, i) => (
                  <div key={rec.card.id}
                    className="flex items-center gap-3 bg-white bg-opacity-5 border border-white border-opacity-8 rounded-2xl px-4 py-3"
                    style={{ opacity: 1 - i * 0.15 }}>
                    <div className="w-14 flex-shrink-0">
                      <CardVisual card={rec.card} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm truncate">{rec.card.name}</p>
                      <p className="text-gray-400 text-xs">{rec.reason}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-black text-sm" style={{ color: rec.card.color }}>
                        {(rec.rewardRate * 100).toFixed(1)}%
                      </p>
                      <p className="text-gray-400 text-xs">NT${rec.estimatedReward.toFixed(0)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Monthly Summary */}
            <div className="bg-white bg-opacity-5 border border-white border-opacity-10 rounded-2xl p-4">
              <p className="text-gray-400 text-xs font-semibold mb-3 uppercase tracking-widest">本月回饋統計</p>
              <div className="grid grid-cols-2 gap-2">
                {cards.map((card) => (
                  <div key={card.id} className="bg-white bg-opacity-5 rounded-xl p-3">
                    <div className="w-4 h-4 rounded-full mb-2" style={{ background: card.gradient }} />
                    <p className="text-white font-bold text-xs truncate">{card.name.split(" ").slice(-1)[0]}</p>
                    <p className="text-xs mt-1" style={{ color: card.color }}>NT${card.usedThisMonth}</p>
                    <div className="w-full h-1 bg-gray-700 rounded-full mt-1.5 overflow-hidden">
                      <div className="h-full rounded-full"
                        style={{
                          width: `${(card.usedThisMonth / card.monthlyLimit) * 100}%`,
                          background: card.gradient
                        }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
          ) : (
            /* Merchant Picker Page */
            <>
              <button
                onClick={() => setPage("home")}
                className="flex items-center gap-2 text-gray-400 mb-5 active:text-white transition-colors"
              >
                ← 返回
              </button>
              <h2 className="text-xl font-black mb-4">選擇商家</h2>
              <div className="grid grid-cols-2 gap-3">
                {MERCHANTS.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => handleMerchantChange(m)}
                    className={`flex items-center gap-3 rounded-2xl px-4 py-4 border transition-all active:scale-95 ${
                      selectedMerchant.id === m.id
                        ? "border-blue-500 bg-blue-500 bg-opacity-20"
                        : "border-white border-opacity-10 bg-white bg-opacity-5"
                    }`}
                  >
                    <span className="text-2xl">{m.emoji}</span>
                    <div className="text-left">
                      <p className="font-bold text-sm">{m.name}</p>
                      <p className="text-gray-400 text-xs">{m.category}</p>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )
        ) : page === "cards" ? (
          <>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h1 className="text-2xl font-black tracking-tight">我的卡</h1>
                <p className="text-gray-400 text-sm">已綁定 {cards.length} 張卡片</p>
              </div>
            </div>
            <div className="space-y-4">
              {cards.map((card) => (
                <div
                  key={card.id}
                  className="rounded-3xl overflow-hidden border border-white border-opacity-10 shadow-xl"
                  style={{ background: "rgba(255,255,255,0.05)" }}
                >
                  <div className="p-4">
                    <CardVisual card={card} large />
                  </div>
                  <div className="px-4 pb-4 space-y-3">
                    <QuotaBar used={card.usedThisMonth} total={card.monthlyLimit} color={card.color} />
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(card.categories)
                        .slice(0, 5)
                        .map(([cat, rate]) => (
                          <span
                            key={cat}
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-lg bg-white bg-opacity-10 text-gray-300"
                          >
                            {cat} {(rate * 100).toFixed(1)}%
                          </span>
                        ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          /* stats placeholder */
          <>
            <h1 className="text-2xl font-black tracking-tight mb-2">統計</h1>
            <p className="text-gray-400 text-sm mb-6">本月回饋總覽即將推出</p>
            <div className="bg-white bg-opacity-5 border border-white border-opacity-10 rounded-2xl p-6 text-center text-gray-500 text-sm">
              敬請期待
            </div>
          </>
        )}

        {/* Bottom Nav */}
        <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-white border-opacity-10 backdrop-blur-lg"
          style={{ background: "rgba(10,14,26,0.95)" }}>
          <div className="max-w-sm mx-auto flex justify-around py-3">
            {(
              [
                {
                  id: "home" as const,
                  icon: "🃏",
                  label: "推薦",
                  active:
                    page === "home" ||
                    page === "merchants" ||
                    page === "checkout_pay" ||
                    page === "checkout_success",
                },
                { id: "cards" as const, icon: "💳", label: "我的卡", active: page === "cards" },
                { id: "stats" as const, icon: "📊", label: "統計", active: page === "stats" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === "home") {
                    setCheckoutReceipt(null);
                    setCheckoutSession(null);
                    setPage("home");
                  } else if (tab.id === "cards") setPage("cards");
                  else setPage("stats");
                }}
                className={`flex flex-col items-center transition-all ${
                  tab.active ? "text-white" : "text-gray-500"
                }`}
              >
                <span className="text-xl">{tab.icon}</span>
                <span className="text-xs font-semibold mt-0.5">{tab.label}</span>
              </button>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}
