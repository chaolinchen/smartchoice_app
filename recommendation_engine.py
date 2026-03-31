"""
Smart Choice Engine - 推薦演算法核心
recommendation_engine.py

針對台灣信用卡回饋最大化的支付推薦系統 (MVP Mock)
"""

from dataclasses import dataclass, field
from typing import Optional
import json

# ─── Data Models ──────────────────────────────────────────────────────────────

@dataclass
class CreditCard:
    id: str
    name: str
    bank: str
    color: str
    last_four: str
    categories: dict[str, float]   # {"便利商店": 0.03, ...}
    monthly_limit: float           # 最高回饋上限 TWD
    used_this_month: float = 0.0   # 本月已累積回饋 TWD

    @property
    def remaining_quota(self) -> float:
        return max(0, self.monthly_limit - self.used_this_month)

    @property
    def quota_usage_ratio(self) -> float:
        if self.monthly_limit == 0:
            return 1.0
        return self.used_this_month / self.monthly_limit


@dataclass
class Merchant:
    id: str
    name: str
    category: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None


@dataclass
class Recommendation:
    card: CreditCard
    reward_rate: float
    estimated_reward: float   # 本筆預估回饋 TWD
    remaining_quota: float
    score: float
    reason: str
    rank: int = 0


# ─── Mock Card Database ────────────────────────────────────────────────────────

MOCK_CARDS: list[CreditCard] = [
    CreditCard(
        id="esun_pi",
        name="玉山 Pi 拍錢包卡",
        bank="玉山銀行",
        color="#6366F1",
        last_four="4242",
        categories={
            "便利商店": 0.030,
            "餐廳": 0.020,
            "網購": 0.025,
            "交通": 0.010,
            "超市": 0.010,
            "其他": 0.010,
        },
        monthly_limit=500,
        used_this_month=120,
    ),
    CreditCard(
        id="cathay_cube",
        name="國泰 CUBE 卡",
        bank="國泰世華",
        color="#0EA5E9",
        last_four="8831",
        categories={
            "超市": 0.060,
            "便利商店": 0.030,
            "交通": 0.030,
            "餐廳": 0.015,
            "網購": 0.010,
            "其他": 0.010,
        },
        monthly_limit=300,
        used_this_month=280,
    ),
    CreditCard(
        id="taishin_gogo",
        name="台新 @GoGo 卡",
        bank="台新銀行",
        color="#10B981",
        last_four="5566",
        categories={
            "網購": 0.030,
            "串流": 0.030,
            "便利商店": 0.020,
            "餐廳": 0.020,
            "其他": 0.008,
        },
        monthly_limit=400,
        used_this_month=50,
    ),
    CreditCard(
        id="ctbc_jcb",
        name="中信 JCB 鑽石卡",
        bank="中國信託",
        color="#F59E0B",
        last_four="9999",
        categories={
            "餐廳": 0.050,
            "旅遊": 0.050,
            "便利商店": 0.020,
            "超市": 0.020,
            "其他": 0.015,
        },
        monthly_limit=800,
        used_this_month=200,
    ),
]

# ─── Merchant Data ─────────────────────────────────────────────────────────────

MERCHANT_CATEGORY_MAP: dict[str, str] = {
    "全家便利商店": "便利商店",
    "7-ELEVEN": "便利商店",
    "萊爾富": "便利商店",
    "OK便利商店": "便利商店",
    "全聯福利中心": "超市",
    "家樂福": "超市",
    "大潤發": "超市",
    "麥當勞": "餐廳",
    "摩斯漢堡": "餐廳",
    "肯德基": "餐廳",
    "鼎泰豐": "餐廳",
    "Shopee蝦皮": "網購",
    "momo購物": "網購",
    "PChome": "網購",
    "Netflix": "串流",
    "Spotify": "串流",
    "台灣高鐵": "交通",
    "捷運悠遊卡": "交通",
}

MOCK_MERCHANTS: list[Merchant] = [
    Merchant("fm001", "全家便利商店", "便利商店", 25.0339, 121.5645),
    Merchant("se001", "7-ELEVEN", "便利商店", 25.0478, 121.5170),
    Merchant("ql001", "全聯福利中心", "超市", 25.0521, 121.5432),
    Merchant("mc001", "麥當勞", "餐廳", 25.0401, 121.5678),
    Merchant("sp001", "Shopee蝦皮", "網購"),
    Merchant("nf001", "Netflix", "串流"),
]


# ─── Core Algorithm ────────────────────────────────────────────────────────────

def calculate_priority_factor(card: CreditCard) -> float:
    """
    優先係數：
    - 額度剩餘 < 20%：降權（避免浪費回饋）
    - 額度剩餘 20-80%：標準
    - 額度使用 < 20%（剛開始用）：稍微降（還很充裕）
    """
    ratio = card.quota_usage_ratio
    if ratio > 0.80:
        return 0.4   # 快滿了，大幅降低推薦
    elif ratio > 0.60:
        return 0.75
    elif ratio < 0.10:
        return 0.9   # 幾乎沒用，稍微降（可能還沒達到門檻）
    else:
        return 1.0


def calculate_estimated_reward(card: CreditCard, category: str, amount: float) -> float:
    """計算本筆消費的預估回饋金額 TWD"""
    rate = card.categories.get(category, card.categories.get("其他", 0.0))
    gross_reward = amount * rate
    # 不能超過剩餘額度
    actual_reward = min(gross_reward, card.remaining_quota)
    return round(actual_reward, 2)


def recommend_payment(
    merchant_name: str,
    amount: float,
    cards: list[CreditCard] | None = None,
    top_n: int = 3,
) -> list[Recommendation]:
    """
    主推薦函數

    Args:
        merchant_name: 商家名稱（如 "全家便利商店"）
        amount: 消費金額 TWD
        cards: 用戶持有卡片列表（None 使用 mock 資料）
        top_n: 回傳幾張推薦

    Returns:
        依分數排序的推薦清單
    """
    if cards is None:
        cards = MOCK_CARDS

    # 取得商家類別
    category = MERCHANT_CATEGORY_MAP.get(merchant_name, "其他")

    recommendations: list[Recommendation] = []

    for card in cards:
        rate = card.categories.get(category, card.categories.get("其他", 0.0))
        estimated_reward = calculate_estimated_reward(card, category, amount)
        priority_factor = calculate_priority_factor(card)

        # 最終得分
        score = estimated_reward * priority_factor

        # 推薦原因文字
        reason = _build_reason(card, category, rate, estimated_reward)

        recommendations.append(Recommendation(
            card=card,
            reward_rate=rate,
            estimated_reward=estimated_reward,
            remaining_quota=card.remaining_quota,
            score=score,
            reason=reason,
        ))

    # 依分數排序
    recommendations.sort(key=lambda r: r.score, reverse=True)

    # 加上排名
    for i, rec in enumerate(recommendations[:top_n]):
        rec.rank = i + 1

    return recommendations[:top_n]


def _build_reason(card: CreditCard, category: str, rate: float, reward: float) -> str:
    """生成推薦原因文字"""
    pct = f"{rate * 100:.1f}%"
    if card.quota_usage_ratio > 0.80:
        return f"{category}回饋 {pct}，但本月額度剩餘不多 (NT${card.remaining_quota:.0f})"
    elif reward > 0:
        return f"{category}享 {pct} 回饋，本筆預估回饋 NT${reward:.0f}"
    else:
        return f"此卡{category}回饋 {pct}"


# ─── Geofencing (Mock) ────────────────────────────────────────────────────────

def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """計算兩點間的距離（公尺）"""
    import math
    R = 6371000  # 地球半徑（公尺）
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def detect_nearby_merchant(
    user_lat: float,
    user_lng: float,
    radius_meters: float = 100,
) -> Optional[Merchant]:
    """
    偵測用戶附近的商家（Mock Geofencing）

    Args:
        user_lat / user_lng: 用戶 GPS 位置
        radius_meters: 觸發半徑

    Returns:
        最近的商家，或 None
    """
    nearest: Optional[Merchant] = None
    min_dist = float("inf")

    for merchant in MOCK_MERCHANTS:
        if merchant.latitude is None:
            continue
        dist = haversine_distance(user_lat, user_lng, merchant.latitude, merchant.longitude)
        if dist < radius_meters and dist < min_dist:
            min_dist = dist
            nearest = merchant

    return nearest


# ─── CLI Demo ─────────────────────────────────────────────────────────────────

def demo():
    print("=" * 55)
    print("  Smart Choice Engine - 支付推薦演算法 Demo")
    print("=" * 55)

    test_cases = [
        ("全家便利商店", 150),
        ("全聯福利中心", 800),
        ("麥當勞", 250),
        ("Shopee蝦皮", 3000),
        ("Netflix", 390),
    ]

    for merchant_name, amount in test_cases:
        print(f"\n📍 商家：{merchant_name}  |  消費金額：NT${amount}")
        print("-" * 55)
        recommendations = recommend_payment(merchant_name, amount)
        for rec in recommendations:
            bar_used = "█" * int(rec.card.quota_usage_ratio * 10)
            bar_empty = "░" * (10 - len(bar_used))
            print(f"  #{rec.rank} {rec.card.name} [{rec.card.last_four}]")
            print(f"     回饋率：{rec.reward_rate * 100:.1f}%  預估回饋：NT${rec.estimated_reward:.0f}")
            print(f"     剩餘額度：NT${rec.remaining_quota:.0f}  [{bar_used}{bar_empty}]")
            print(f"     💡 {rec.reason}")
            print(f"     得分：{rec.score:.2f}")

    # Geofencing Demo
    print("\n" + "=" * 55)
    print("  📡 Geofencing Demo")
    print("=" * 55)
    user_lat, user_lng = 25.0340, 121.5646   # 接近全家
    nearby = detect_nearby_merchant(user_lat, user_lng)
    if nearby:
        print(f"\n  📍 偵測到附近商家：{nearby.name} ({nearby.category})")
        recs = recommend_payment(nearby.name, 200)
        print(f"  🏆 推薦使用：{recs[0].card.name} ({recs[0].reward_rate * 100:.1f}%)")
    else:
        print("  未偵測到附近商家")


if __name__ == "__main__":
    demo()
