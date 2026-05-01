# Changelog

## v1.1.0 — 2026-04-30

### Features
- **i18n 中英文支持**：新增 `src/i18n.ts`，覆盖全页面 200+ 条字符串；页眉右上角增加 EN/中 切换按钮，语言偏好存入 localStorage，默认跟随浏览器语言（`navigator.language`）。
- **棋盘主题 +6**：新增午夜黑、皇家紫、松林绿、珊瑚红、大理石、海雾蓝，合计 10 款棋盘配色。
- **棋子样式下拉菜单**：将原来展开的 2 列按钮网格替换为紧凑下拉组件，带棋子预览图和当前选中勾选标记，点击外部自动关闭。
- **AI 难度全面升级**：
  - 简单（temp=1.0）：初学者人设（800–1000 Elo），纯高随机性，无策略引导。
  - 中等（temp=0.5）：俱乐部棋手人设（1400–1600 Elo），注入开局原则（开子、控制中心、王安全、避免悬子、简单战术），附带完整 PGN 历史和物质平衡。
  - 困难（temp=0.1）：特级大师引擎人设，7 条大师原则（战术优先、子力、王安全、棋子活跃度、兵型、主动性、残局），要求先分析威胁再落子，max_tokens=256。
- **版本页脚**：页面底部显示 `Grandmaster Chess v{version}`，从 package.json 动态读取。

### Improvements
- **手机端响应式头部**：`< sm` 断点下按钮只保留图标（隐藏文字），标题缩小，副标题隐藏，防止语言切换按钮被挤出视图。
- **移除损坏棋子集**：删除 libra（12 个 0 字节 SVG），避免棋盘出现破图。

## v1.0.0 — 2026-04-30

- Fixed the production Node/Express server startup for Express 5 by replacing the legacy `app.get('*')` SPA fallback with an Express 5-compatible route.
- Fixed production static file serving so `npm start` and the Docker runtime serve the built Vite app from the project `dist` directory.
- Updated local development startup so `npm run dev` launches both the Vite client and the Socket.io server.
- Added separate `npm run dev:client` and `npm run dev:server` commands for split frontend/backend development.
- Improved online multiplayer connection handling with limited socket reconnect attempts and clearer UI errors when the server is unavailable.
- Added `.dockerignore` to keep Docker/Kaniko build contexts clean.
- Expanded GitLab CI verification to run frontend and backend production builds before image publishing.
- Confirmed the Portainer stack should map host `3100` to container `3001` for the new Node-based runtime.
