# Grandmaster Chess — 设计文档

> 版本：v1.2.1 · 最后更新：2026-05-01

---

## 一、项目概述

### 目标

构建一个功能完整的 Web 端国际象棋应用，支持：

- 本地多人 / 人机 / AI 自战
- 基于 LLM 的可配置 AI 对手（兼容任意 OpenAI 接口）
- 实时线上多人对战（含观战）
- 中英文双语界面

### 技术栈

| 层级 | 技术 |
|------|------|
| 前端框架 | React 18 + TypeScript |
| 构建工具 | Vite |
| 样式 | Tailwind CSS |
| 棋局逻辑 | chess.js |
| 实时通信 | Socket.io v4 |
| 后端 | Node.js + Express 5 |
| 容器化 | Docker 多阶段构建（node:22-alpine） |

---

## 二、系统架构

### 模块划分

```
mychess/
├── src/
│   ├── App.tsx                  # 根组件：布局、视图路由、状态编排
│   ├── types.ts                 # 共享类型、棋盘/棋子主题、常量
│   ├── i18n.ts                  # 翻译字符串（zh / en）
│   ├── socket.ts                # Socket.io 客户端单例
│   ├── hooks/
│   │   ├── useGameSession.ts    # 游戏状态 + 线上对战（合并 hook）
│   │   └── useAi.ts             # AI 走法生成、模型管理
│   └── components/
│       └── ModelSelector.tsx    # AI 模型选择器 UI
├── server/
│   ├── index.ts                 # Express + Socket.io 服务端
│   ├── RoomManager.ts           # 内存房间注册表（Map）
│   └── types.ts                 # 服务端类型（Room, Player, RoomSummary）
├── public/pieces/               # 棋子 SVG 资源（23 套）
├── Dockerfile                   # 多阶段构建
└── docker-compose.yml           # Portainer 部署栈
```

### 视图路由

```
home          主页，选择对战模式
 ├─ game      棋局页（pvp / pve / eve / online）
 ├─ settings  AI 模型配置
 └─ online_lobby  线上大厅（创建 / 加入 / 公开房间列表）
```

### 前后端通信

开发模式下，Vite 代理 `/socket.io` 至 `localhost:3001`；生产模式下，Node.js 同时托管静态文件和 WebSocket，单端口（3001）对外。

```
开发：浏览器 → Vite(:5173) → [proxy] → Node.js(:3001)
生产：浏览器 → Node.js(:3001) [静态文件 + WebSocket]
```

---

## 三、核心数据结构

### 客户端

```typescript
// src/types.ts
type View     = 'home' | 'game' | 'settings' | 'online_lobby';
type GameMode = 'pvp' | 'pve' | 'eve' | 'online';
type Difficulty = 'easy' | 'medium' | 'hard';

interface AiConfig {
  endpoint: string;   // OpenAI 兼容接口地址（含 /v1）
  model: string;
  provider: string;   // 'lm-studio' | 'openai' | 'custom'
  apiKey: string;
}

interface OnlineRoom {
  roomId: string;
  name: string;
  status: 'waiting' | 'playing' | 'finished';
  white: { nickname: string } | null;
  black: { nickname: string } | null;
  fen: string;
  history: string[];
  lastMove: { from: string; to: string } | null;
  clocks: { w: number; b: number };
  spectatorCount?: number;
}
```

### 服务端

```typescript
// server/types.ts
interface Player {
  socketId: string;
  nickname: string;
  token: string;       // 断线重连令牌（UUID）
}

interface Room {
  roomId: string;      // 6 位随机码，如 "A3F7K2"
  name: string;
  password: string;
  isPublic: boolean;
  status: 'waiting' | 'playing' | 'finished';
  white: Player | null;
  black: Player | null;
  spectators: string[];  // 观战者 socket ID 列表
  fen: string;
  history: string[];
  lastMove: { from: string; to: string } | null;
  clocks: { w: number; b: number };
  clockInterval?: NodeJS.Timeout;  // 不序列化，不发送给客户端
  createdAt: number;
}
```

> **注意**：`clockInterval` 含循环引用，序列化时须通过 `toClientRoom()` 剥离，否则 `JSON.stringify` 抛出异常导致服务崩溃。

---

## 四、游戏模式

| 模式 | 说明 |
|------|------|
| PvP 双人对战 | 两名玩家在同一设备轮流落子 |
| PvAI 人机对战 | 白方人类 vs 黑方 AI |
| AI vs AI | 两个 LLM 自动对弈，玩家观察 |
| Online 线上对战 | Socket.io 实时房间，含时钟、密码、观战 |

### AI 难度

| 难度 | Temperature | 人设 |
|------|-------------|------|
| 简单 | 1.0 | 初学者（800–1000 Elo），高随机性 |
| 中等 | 0.5 | 俱乐部棋手（1400–1600 Elo），遵循开局原则 |
| 困难 | 0.1 | 特级大师引擎，7 条大师原则，先分析威胁再落子 |

AI 通过 `/v1/chat/completions` 接口调用，提示词包含当前 FEN、走法历史、物质平衡（中等/困难）。

---

## 五、线上多人对战

### Socket.io 事件

**客户端 → 服务端**

| 事件 | 参数 | 说明 |
|------|------|------|
| `create_room` | `{ name, password, isPublic, nickname }` | 创建房间 |
| `join_room` | `{ roomId, password, nickname }` | 加入房间 |
| `watch_room` | `{ roomId, password? }` | 以观战者身份加入 |
| `make_move` | `{ from, to, promotion? }` | 走棋 |
| `resign` | — | 认输 |
| `leave_room` | — | 主动离开（立即结束对局） |
| `rejoin_room` | `{ token }` | 断线重连 |
| `get_rooms` | — | 获取公开房间列表 |

**服务端 → 客户端**

| 事件 | 参数 | 说明 |
|------|------|------|
| `room_joined` | `{ room, color, token }` | 加入成功 |
| `room_rejoined` | `{ room, color, token }` | 重连成功 |
| `game_started` | `{ room }` | 双方就位，开始对局 |
| `move_made` | `{ fen, history, lastMove, clocks }` | 走棋广播 |
| `clock_tick` | `{ clocks }` | 每秒时钟同步 |
| `game_over` | `{ reason, winner }` | 游戏结束 |
| `watch_joined` | `{ room, spectatorCount }` | 观战加入成功 |
| `spectator_count` | `{ count }` | 观众数变化 |
| `player_disconnected` | `{ color }` | 玩家掉线 |
| `player_reconnected` | `{ color }` | 玩家重连 |
| `rooms_list` | `{ rooms }` | 公开房间列表 |
| `error` | `{ message }` | 错误提示 |

### 断线处理

- **主动离开**（`leave_room`）：服务端立即将对局置为 `finished` 并广播 `game_over`。
- **意外断线**（网络中断）：广播 `player_disconnected`，30 秒后若未重连则结束对局。
- **观战者断线**：从 `spectators` 列表移除，广播更新后的观众数，不触发对局逻辑。

---

## 六、界面设计

### 视觉风格

- 整体风格：暗色简约 + 局部强调色
- 背景：深灰/石板色系
- AI 思考指示：紫色系
- 合法走法提示：翠绿色（`rgba(16, 185, 129, …)`）
- 强调/警告：琥珀/橙色系

### 棋盘主题（10 款）

| 主题 ID | 名称 |
|---------|------|
| `classic` | 经典绿 |
| `walnut` | 胡桃木 |
| `paper` | 纸墨灰 |
| `blue` | 海雾蓝 |
| `midnight` | 午夜黑 |
| `purple` | 皇家紫 |
| `forest` | 松林绿 |
| `coral` | 珊瑚红 |
| `marble` | 大理石 |

每个主题定义：`light`、`dark`（格子色）、`selected`、`lastMove`、`opponentLastMove`、`option`、`capture` 共 8 个颜色变量。

### 棋子集（23 套）

Cburnett、Merida、Alpha、Staunty、Maestro、Tatiana、Companion、Chess7、Horsey、Pixel、MPChess、Letter、Dubrovny、Kosal、Pirouetti、Fresca、Governor、Fantasy、IC Pieces、Shapes、Spatial、Reilly Craig、Riohacha。

SVG 文件托管于 `public/pieces/{theme}/{color}{piece}.svg`，部署后访问路径为 `/pieces/…`。

### 交互设计

- **点击**：选中棋子 → 显示合法走法（绿点）→ 点击目标落子
- **拖放**：拖起棋子 → 放入目标格子
- **观战**：棋盘只读，无法选中或拖放棋子（`canMovePieceFrom` 在 `myColor === null` 时返回 `false`）

---

## 七、部署

### Docker 多阶段构建

```dockerfile
# Stage 1: 构建
FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build          # 前端 → dist/
RUN npm run build:server   # 服务端 → server/dist/

# Stage 2: 运行
FROM node:22-alpine
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server/dist ./server
COPY package*.json ./
RUN npm ci --omit=dev
EXPOSE 3001
CMD ["node", "server/index.js"]
```

### Portainer 部署

宿主机 **3100** → 容器 **3001**。镜像由 GitLab CI 自动构建并推送至 `registry.arnas.fun`，CI 流水线通过 Portainer Webhook 触发自动更新。

---

## 八、国际化

翻译文件：`src/i18n.ts`，导出 `zh` 和 `en` 两个对象，键名相同（TypeScript 强制对齐）。

语言检测优先级：`localStorage('chess_lang')` → `navigator.language` → 默认中文。

页眉提供 EN / 中 切换按钮，偏好持久化至 `localStorage`。
