# PRD：智慧判斷支付系統 Smart Choice Engine
**版本：** v0.1.1 MVP（補充結帳條碼流程）  
**日期：** 2026-03-30  
**負責人：** Product Team  

---

## 1. 產品概述

### 1.1 背景與問題陳述
台灣信用卡市場競爭激烈，各銀行針對不同通路（超商、餐廳、網購、交通）提供不同回饋率。用戶痛點：
- 持有多張信用卡卻不知道「這個場合用哪張最划算」
- 手動查詢回饋規則複雜，條件繁多（最高回饋、上限、指定通路）
- 結帳當下沒有即時提示，事後才發現用錯卡

### 1.2 產品目標
打造「結帳當下的最佳支付顧問」— 當用戶進入特定商家時，自動推薦當前場景最高回饋的支付組合，並顯示剩餘可用額度。

### 1.3 目標用戶
| 用戶類型 | 描述 |
|---------|------|
| 主要用戶 | 持有 2–5 張信用卡的台灣消費者 |
| 次要用戶 | 想優化消費回饋的理財族 |
| 使用情境 | 站在收銀台前、打開 App 的 3 秒內 |

---

## 2. 功能規格

### 2.1 功能優先級（MoSCoW）

| 優先級 | 功能 | 說明 |
|--------|------|------|
| Must Have | 支付推薦引擎 | 根據商家類別排序最佳信用卡 |
| Must Have | 商家類別偵測 | Geofencing / 手動選擇商家 |
| Must Have | 回饋試算顯示 | 顯示每張卡的回饋金額與百分比 |
| Must Have | 剩餘額度試算 | 顯示每張卡本月剩餘回饋額度 |
| Should Have | 動畫切換介面 | 結帳時卡片輪播動畫 |
| Should Have | 消費歷史累計 | 本月已獲回饋統計 |
| Should Have | 結帳條碼流程 | 掃描店家條碼或出示手機付款碼（見 §2.5） |
| Could Have | 卡片設定管理 | 新增/刪除持卡資訊 |
| Won't Have (v1) | 真實信用卡 API 串接 | MVP 使用 mock 資料庫 |
| Won't Have (v1) | 真實相機解碼 | MVP 以 UI +「模擬掃描」完成動線驗證 |

### 2.2 核心使用流程

```
[進入 App]
    ↓
[偵測位置 / 選擇商家] ← Geofencing 或手動選擇
    ↓
[推薦引擎計算] → 依回饋率排序
    ↓
[顯示最佳支付組合] → 動畫展示 #1 卡片
    ↓
[用戶按下「使用此卡結帳」]
    ↓
[付款方式步驟] ← 必經（見 §2.5：掃描店家條碼 OR 出示付款條碼/QR）
    ↓
[使用者確認「付款步驟已完成」]
    ↓
[結帳完成頁] → 記錄消費（Demo） → 更新剩餘額度
```

### 2.5 結帳與條碼支付流程（MVP）

實體店結帳常見兩種動線，產品需**先**完成其中一種互動，**不可**在按下「使用此卡結帳」後立刻顯示結帳完成，以免誤導用戶略過掃碼／出示付款碼步驟。

#### 2.5.1 支援的兩種付款步頁

| 模式 | 使用者動作 | MVP 實作說明 |
|------|------------|--------------|
| **掃描店家條碼** | 用戶以開啟相機／掃碼器，掃描**店家櫃台**的收款 QR 或一維條碼 | 畫面顯示取景框與操作說明；以「模擬掃描成功」按鈕代表相機已解碼（未接真實 BarcodeDetector／相機 API） |
| **出示付款碼** | 用戶將**手機上的付款條碼或 QR** 給店員掃描（如 mobile pay / 錢包 App 常見流程） | 畫面顯示依訂單與卡片產生的**示意條碼／QR 圖樣**（非真實金流 payload）；以「店員已掃描完成」代表店內系統已讀碼 |

兩種模式**擇一**完成後，才解鎖「完成並記錄本筆回饋」按鈕，進入 **§2.2** 末尾的結帳完成頁並更新 mock 額度。

#### 2.5.2 與真實環境的對齊（Roadmap 提示）

- **Post-MVP**：可改接 [Barcode Detection API](https://developer.mozilla.org/en-US/docs/Web/API/Barcode_Detection_API) 或原生掃碼 SDK，將「模擬掃描」替換為真實解碼。  
- **金流**：本版不包含銀行／第三方支付即時授權，結帳完成頁仍為「試算 + 本地記帳 Demo」。

### 2.3 推薦演算法邏輯

```
得分 = 回饋率 × min(消費金額, 當月剩餘上限) × 優先係數

優先係數規則：
  - 距上限 < 20%：係數 = 0.5（快滿，降低推薦）
  - 距上限 20–80%：係數 = 1.0
  - 首刷/活動加碼期間：係數 = 1.5

最終排序：得分由高到低，顯示 Top 3
```

### 2.4 商家類別與回饋資料（Mock 範例）

```python
CARD_DATABASE = {
    "玉山 Pi 拍錢包卡": {
        "categories": {
            "便利商店": 0.03,   # 3%
            "餐廳": 0.02,
            "網購": 0.025,
            "其他": 0.01
        },
        "monthly_limit": 500   # TWD 回饋上限
    },
    "國泰 CUBE 卡": {
        "categories": {
            "超市": 0.06,       # 6%
            "便利商店": 0.03,
            "交通": 0.03,
            "其他": 0.01
        },
        "monthly_limit": 300
    },
    "台新 @GoGo 卡": {
        "categories": {
            "網購": 0.03,
            "串流": 0.03,
            "便利商店": 0.02,
            "其他": 0.008
        },
        "monthly_limit": 400
    }
}

MERCHANT_MAP = {
    "全家": "便利商店",
    "7-ELEVEN": "便利商店",
    "全聯": "超市",
    "家樂福": "超市",
    "麥當勞": "餐廳",
    "Shopee": "網購"
}
```

---

## 3. UI/UX 規範

### 3.1 設計原則
- **即時性**：3 秒內給出推薦，不能有等待感
- **清晰優先**：最佳卡片佔畫面主視覺，次選小而清晰
- **動感信任**：卡片切換動畫讓用戶感受「AI 正在幫你選」

### 3.2 色彩規範
```css
--bg-dark: #0A0E1A;      /* 深夜藍底 */
--card-premium: #1E2D50; /* 卡片深色 */
--gold: #F5C842;          /* 金色 - 最高回饋 */
--green: #00E5A0;         /* 螢光綠 - 確認/推薦 */
--muted: #8892A4;         /* 灰色 - 次要資訊 */
--surface: #151B2E;       /* 表面層 */
```

### 3.3 頁面架構
```
App
├── HomeScreen
│   ├── LocationBar（目前位置/商家）
│   ├── CardRecommendation（主推薦卡片動畫）
│   │   ├── TopCard（最佳選擇，大卡片）
│   │   └── AlternativeCards（次選，小卡列表）
│   ├── RewardSummary（本月回饋統計）
│   └── QuickMerchants（常用商家快選）
├── MerchantSelector（商家選擇頁）
│   ├── SearchBar
│   ├── CategoryGrid
│   └── NearbyList（mock 地點）
├── CardDetail（卡片詳情）
│   ├── RewardBreakdown（回饋明細）
│   ├── RemainingQuota（剩餘額度）
│   └── MonthlyUsage（本月使用進度）
├── CheckoutPaymentScreen（使用推薦卡後的付款步驟，§2.5）
│   ├── 模式切換：掃描店家條碼 / 出示付款碼
│   ├── 掃描：取景提示 + MVP 模擬掃描成功
│   └── 出示：示意條碼與 QR + MVP 店員已掃描
└── Settings（卡片管理）
    ├── MyCards（我的卡片列表）
    └── AddCard（新增卡片）
```

---

## 4. 技術規格

### 4.1 Tech Stack
| 層級 | 技術 |
|------|------|
| 前端框架 | React 18 + TypeScript |
| 樣式 | Tailwind CSS v3 |
| 動畫 | Framer Motion |
| 推薦演算法 | Python 3.11（獨立模組）|
| 狀態管理 | Zustand |
| Mock 地理位置 | 靜態 JSON 模擬 Geofencing |
| 打包 | Vite |

### 4.2 目錄結構
```
smart-choice-engine/
├── backend/
│   ├── recommendation_engine.py  # 核心演算法
│   ├── card_database.py          # 信用卡資料庫
│   ├── merchant_data.py          # 商家分類資料
│   └── tests/
│       └── test_engine.py
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── CardCarousel.tsx      # 卡片輪播動畫
│   │   │   ├── RewardBadge.tsx       # 回饋標籤
│   │   │   ├── MerchantPicker.tsx    # 商家選擇
│   │   │   ├── QuotaBar.tsx          # 額度進度條
│   │   │   └── LocationIndicator.tsx # 位置顯示
│   │   ├── pages/
│   │   │   ├── Home.tsx
│   │   │   ├── MerchantSelect.tsx
│   │   │   └── CardDetail.tsx
│   │   ├── store/
│   │   │   └── usePaymentStore.ts   # Zustand store
│   │   ├── data/
│   │   │   ├── mockCards.ts
│   │   │   ├── mockMerchants.ts
│   │   │   └── mockGeofence.ts
│   │   └── utils/
│   │       └── recommendEngine.ts   # JS 版演算法（mock）
│   └── package.json
└── README.md
```

### 4.3 核心資料型別
```typescript
interface CreditCard {
  id: string;
  name: string;
  bank: string;
  color: string;         // 卡面顏色（用於 UI）
  lastFour: string;
  categories: Record<string, number>;  // 回饋率 map
  monthlyLimit: number;  // TWD
  usedThisMonth: number; // 本月已使用回饋
}

interface Merchant {
  id: string;
  name: string;
  category: MerchantCategory;
  location?: { lat: number; lng: number };
  logo?: string;
}

interface Recommendation {
  card: CreditCard;
  rewardRate: number;
  estimatedReward: number;  // 本筆預估回饋 TWD
  remainingQuota: number;
  score: number;            // 演算法得分
  reason: string;           // 推薦原因文字
}
```

---

## 5. Python 推薦演算法規格

### 5.1 輸入/輸出
```python
def recommend_payment(
    merchant_category: str,   # e.g. "便利商店"
    amount: float,            # 消費金額 TWD
    cards: list[CardData],    # 用戶持有卡片
    month_usage: dict         # 本月已用回饋 {card_id: amount}
) -> list[Recommendation]:
    """
    回傳排序後的推薦清單（最多 3 張）
    """
```

### 5.2 邏輯步驟
1. 取得每張卡對該商家類別的回饋率
2. 計算剩餘可用回饋額度
3. 計算本筆預估回饋金額
4. 套用優先係數（額度接近上限 → 降權）
5. 計算總得分並排序
6. 回傳 Top 3 + 推薦原因

---

## 6. 驗收標準

| 功能 | 驗收條件 |
|------|---------|
| 推薦顯示 | 進入頁面 < 1 秒顯示推薦卡片 |
| 切換動畫 | 換商家時卡片有滑動/翻轉動畫 |
| 排序正確 | 給定場景下，得分最高的卡排第一 |
| 額度顯示 | 正確顯示剩餘回饋額度（mock 資料） |
| 商家切換 | 切換商家後推薦即時更新 |
| RWD | 375px 手機版正常顯示 |

---

## 7. 未來 Roadmap（Post-MVP）

- **v0.2**：串接實際銀行 Open API 取得卡面資訊
- **v0.3**：整合手機 GPS Geofencing（PWA Geolocation API）
- **v0.4**：Apple Pay / Google Pay 自動切換提示
- **v1.0**：與各銀行 App 深度連結（Deep Link）
