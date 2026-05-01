# Changelog

## v1.2.1 — 2026-05-01

### Bug Fixes
- **观战崩溃修复**：`watch_room` 事件向客户端发送房间数据时，`clockInterval`（`NodeJS.Timeout`）包含循环引用导致 `JSON.stringify` 抛出异常、服务端进程崩溃并重启，所有在线对局因此中断。新增 `toClientRoom()` 工具函数，仅序列化客户端所需字段，`room_joined`、`game_started`、`room_rejoined`、`watch_joined` 均改用此函数。
- **玩家离开不结束比赛**：棋手点击「返回主页」时仅断开 socket，服务端 30 秒重连计时器到期前对局状态保持 `playing`，另一方无法继续。新增 `leave_room` 事件：客户端主动离开时先发送该事件，服务端立即将房间置为 `finished` 并广播 `game_over`；非主动断线（网络中断）仍保留 30 秒重连窗口。

## v1.2.0 — 2026-05-01

### Features
- **观战功能**：房间人满后大厅列表显示「观战」按钮（绿色），点击进入只读棋盘。服务端新增 `watch_room` Socket 事件，加入房间 Socket.io 频道后自动接收所有走法、时钟、游戏结束广播。观战者断线自动从列表移除，不触发重连倒计时。
- **实时观众数**：服务端广播 `spectator_count` 事件，大厅列表显示当前在线观众数，游戏状态栏显示「观战中」标记及人数徽章，右侧控制区观战时替换为观众数展示面板。

### Improvements
- **代码拆分重构**：将 1900 行的 `App.tsx` 拆分为 `src/types.ts`、`src/hooks/useGameSession.ts`、`src/hooks/useAi.ts`、`src/components/ModelSelector.tsx`，`App.tsx` 缩减至 ~790 行。
- **AI 日志精简**：游戏内日志面板移除 FEN、PGN、物质平衡、候选走法等技术细节，仅保留「AI 正在思考」、决策走法、错误/备用提示；详细诊断信息保留在浏览器控制台。
- **日志前缀优化**：`[网络] 发送请求` 改为 `[思考] AI 正在思考`，更贴近玩家视角。
- **浏览器控制台诊断**：每次 AI 走法均输出 `console.group`，包含完整请求参数、响应状态、耗时、finish_reason、token 用量；模型预热输出独立日志组。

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
