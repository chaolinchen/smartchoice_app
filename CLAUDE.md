# SmartChoice_App — 信用卡支付推薦引擎

## 專案目標
結帳當下推薦最佳信用卡，根據商家類別與消費金額計算回饋，引導完成條碼結帳流程。

## 技術棧
- React 18 + TypeScript + Tailwind CSS + Vite + Framer Motion
- 條碼：react-barcode (CODE128) + qrcode.react
- 推薦演算法：TypeScript（src/utils/recommendEngine.ts）+ Python（recommendation_engine.py）

## 常用指令
```bash
npm run dev      # 開發伺服器
npm run build    # 生產建置
npm run preview  # 預覽 build

# Python 演算法 CLI demo
python recommendation_engine.py
```

## 推薦演算法
`得分 = 回饋率 × min(消費金額, 剩餘額度) × 優先係數`
- 額度使用 > 80%：係數 0.4
- 額度使用 60–80%：係數 0.75
- 額度使用 < 10%：係數 0.9
- 其他：係數 1.0

## 目前狀態（2026-03-30）
- 推薦引擎完整（TypeScript + Python 雙版本）
- UI 完整：推薦頁、商家選擇、付款流程、卡片管理
- 3D 翻轉動畫、條碼/QR 生成
- 已有 PRD 文件：PRD_SmartChoiceEngine.md
- 已有 production build

## 已知問題 / 待完成
- 統計頁面（stats）顯示「敬請期待」，尚未實作
- 設定頁（齒輪圖標）無功能
- Geofencing 是靜態 mock，未串真實 GPS
- 相機/掃碼未接 Barcode Detection API
- 無真實銀行 API 串接
- 無多語言支援
