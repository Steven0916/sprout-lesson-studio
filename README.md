# 小芽教案室

幼兒園教案設計工具，部署在 Cloudflare Pages，資料存於 D1。

- 編輯內容會自動同步到雲端，網址會變成 `?id=xxxx`，把網址傳給別人即可共同編輯。
- 「版本紀錄」可還原最近 40 個版本。

## 結構
- `public/` 前端（index.html、app.js、style.css、word.js）
- `functions/api/plans/[[path]].js` API（Pages Functions）
- `migrations/` D1 資料表

## 指令
```
npm install
npm run db:local && npm run dev   # 本機測試 http://localhost:8788
npm run deploy                     # 部署到 Cloudflare
npm run db:remote                  # 套用資料表變更到雲端
```
