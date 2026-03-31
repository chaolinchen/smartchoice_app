/**
 * Smart Choice Engine - 推薦演算法核心
 * TypeScript port of recommendation_enginepy（Demo / MVP）
 */

// ─── Data Models ─────────────────────────────────────────────────────────────

export interface CreditCard {
  id: string;
  name: string;
  bank: string;
  color: string;
  last_four: string;
  categories: Record<string, number>;
  monthly_limit: number;
  used_this_month: number;
}

export interface Merchant {
  id: string;
  name: string;
  category: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface Recommendation {
  card: CreditCard;
  reward_rate: number;
  estimated_reward: number;
  remaining_quota: number;
  score: number;
  reason: string;
  rank: number;
}

// ─── Mock / lookup（與 Python 版一致）────────────────────────────────────────

export const MOCK_CARDS: CreditCard[] = [
  {
    id: "esun_pi",
    name: "玉山 Pi 拍錢包卡",
    bank: "玉山銀行",
    color: "#6366F1",
    last_four: "4242",
    categories: {
      便利商店: 0.03,
      餐廳: 0.02,
      網購: 0.025,
      交通: 0.01,
      超市: 0.01,
      其他: 0.01,
    },
    monthly_limit: 500,
    used_this_month: 120,
  },
  {
    id: "cathay_cube",
    name: "國泰 CUBE 卡",
    bank: "國泰世華",
    color: "#0EA5E9",
    last_four: "8831",
    categories: {
      超市: 0.06,
      便利商店: 0.03,
      交通: 0.03,
      餐廳: 0.015,
      網購: 0.01,
      其他: 0.01,
    },
    monthly_limit: 300,
    used_this_month: 280,
  },
  {
    id: "taishin_gogo",
    name: "台新 @GoGo 卡",
    bank: "台新銀行",
    color: "#10B981",
    last_four: "5566",
    categories: {
      網購: 0.03,
      串流: 0.03,
      便利商店: 0.02,
      餐廳: 0.02,
      其他: 0.008,
    },
    monthly_limit: 400,
    used_this_month: 50,
  },
  {
    id: "ctbc_jcb",
    name: "中信 JCB 鑽石卡",
    bank: "中國信託",
    color: "#F59E0B",
    last_four: "9999",
    categories: {
      餐廳: 0.05,
      旅遊: 0.05,
      便利商店: 0.02,
      超市: 0.02,
      其他: 0.015,
    },
    monthly_limit: 800,
    used_this_month: 200,
  },
];

export const MERCHANT_CATEGORY_MAP: Record<string, string> = {
  全家便利商店: "便利商店",
  "7-ELEVEN": "便利商店",
  萊爾富: "便利商店",
  OK便利商店: "便利商店",
  全聯福利中心: "超市",
  家樂福: "超市",
  大潤發: "超市",
  麥當勞: "餐廳",
  摩斯漢堡: "餐廳",
  肯德基: "餐廳",
  鼎泰豐: "餐廳",
  "Shopee蝦皮": "網購",
  momo購物: "網購",
  PChome: "網購",
  Netflix: "串流",
  Spotify: "串流",
  台灣高鐵: "交通",
  捷運悠遊卡: "交通",
};

// ─── 等同 Python property: remaining_quota / quota_usage_ratio ──────────────

function remainingQuota(card: CreditCard): number {
  return Math.max(0, card.monthly_limit - card.used_this_month);
}

function quotaUsageRatio(card: CreditCard): number {
  if (card.monthly_limit === 0) {
    return 1.0;
  }
  return card.used_this_month / card.monthly_limit;
}

function resolveCategoryRate(card: CreditCard, category: string): number {
  if (Object.prototype.hasOwnProperty.call(card.categories, category)) {
    return card.categories[category]!;
  }
  if (Object.prototype.hasOwnProperty.call(card.categories, "其他")) {
    return card.categories["其他"]!;
  }
  return 0;
}

// ─── Core Algorithm ──────────────────────────────────────────────────────────

export function calculate_priority_factor(card: CreditCard): number {
  const ratio = quotaUsageRatio(card);
  if (ratio > 0.8) {
    return 0.4;
  }
  if (ratio > 0.6) {
    return 0.75;
  }
  if (ratio < 0.1) {
    return 0.9;
  }
  return 1.0;
}

export function calculate_estimated_reward(
  card: CreditCard,
  category: string,
  amount: number
): number {
  const rate = resolveCategoryRate(card, category);
  const gross_reward = amount * rate;
  const actual_reward = Math.min(gross_reward, remainingQuota(card));
  return Math.round(actual_reward * 100) / 100;
}

function _build_reason(
  card: CreditCard,
  category: string,
  rate: number,
  reward: number
): string {
  const pct = `${(rate * 100).toFixed(1)}%`;
  if (quotaUsageRatio(card) > 0.8) {
    return `${category}回饋 ${pct}，但本月額度剩餘不多 (NT$${remainingQuota(card).toFixed(0)})`;
  }
  if (reward > 0) {
    return `${category}享 ${pct} 回饋，本筆預估回饋 NT$${reward.toFixed(0)}`;
  }
  return `此卡${category}回饋 ${pct}`;
}

export function recommend_payment(
  merchant_name: string,
  amount: number,
  cards: CreditCard[] | null = null,
  top_n: number = 3
): Recommendation[] {
  const cardList = cards ?? MOCK_CARDS;

  const category = MERCHANT_CATEGORY_MAP[merchant_name] ?? "其他";

  const recommendations: Recommendation[] = [];

  for (const card of cardList) {
    const rate = resolveCategoryRate(card, category);
    const estimated_reward = calculate_estimated_reward(card, category, amount);
    const priority_factor = calculate_priority_factor(card);

    const score = estimated_reward * priority_factor;

    const reason = _build_reason(card, category, rate, estimated_reward);

    recommendations.push({
      card,
      reward_rate: rate,
      estimated_reward,
      remaining_quota: remainingQuota(card),
      score,
      reason,
      rank: 0,
    });
  }

  recommendations.sort((a, b) => b.score - a.score);

  const topSlice = recommendations.slice(0, top_n);
  for (let i = 0; i < topSlice.length; i++) {
    topSlice[i]!.rank = i + 1;
  }

  return topSlice;
}
