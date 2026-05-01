# Grandmaster Chess

> [中文](#中文说明) | [English](#english)

---

## English

A full-featured chess web app with local play, AI opponents powered by any OpenAI-compatible LLM, and real-time online multiplayer with spectator support.

### Features

- **4 game modes** — Player vs Player, Player vs AI, AI vs AI (watch two models battle), Online Multiplayer
- **AI difficulty** — Easy / Medium / Hard, each with distinct personality prompts tuned to that Elo range
- **Any LLM backend** — point the AI at any OpenAI-compatible endpoint (LM Studio, Ollama, cloud APIs …)
- **Online multiplayer** — create or join rooms with optional password; 10-minute clock per side
- **Spectator mode** — join a full room as a read-only observer; live spectator count shown in-game
- **10 board themes** — Classic, Walnut, Paper Gray, Ocean Blue, Midnight, Royal Purple, Forest, Coral, Marble, plus more
- **23 piece sets** — Cburnett, Merida, Alpha, Staunty, Maestro, Tatiana, and 17 others
- **i18n** — English / 中文, follows browser language, toggle in header

### Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 · TypeScript · Vite · Tailwind CSS |
| Backend | Node.js · Express 5 · Socket.io v4 |
| Chess logic | chess.js |
| Container | Docker (multi-stage) · node:22-alpine |

### Quick Start (Development)

```bash
# 1. Install dependencies
npm install

# 2. Start both the Vite dev server and the Socket.io backend
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The backend runs on port **3001** and is proxied automatically by Vite.

To run frontend and backend separately:

```bash
npm run dev:client   # Vite on :5173
npm run dev:server   # tsx watch on :3001
```

### AI Setup

1. Open the **AI Settings** page (gear icon in the header).
2. Set the **Endpoint** to your LLM server (e.g. `http://localhost:1234/v1` for LM Studio).
3. Select or type a model name.
4. Return to Home and choose **Player vs AI** or **AI vs AI**.

The AI communicates via the standard `/v1/chat/completions` endpoint — no special plugin needed.

### Build & Production

```bash
npm run build         # Vite frontend → dist/
npm run build:server  # TypeScript server → server/dist/
npm start             # node server/dist/index.js  (serves dist/ as static files)
```

### Docker

```bash
docker build -t mychess .
docker run -p 3001:3001 mychess
```

Or use the provided Compose file (maps host **3100** → container **3001**):

```bash
docker compose up -d
```

### Project Structure

```
├── src/
│   ├── App.tsx                  # Root component & layout
│   ├── types.ts                 # Shared types, themes, constants
│   ├── i18n.ts                  # Translation strings (zh / en)
│   ├── socket.ts                # Socket.io client singleton
│   ├── hooks/
│   │   ├── useGameSession.ts    # Game state + online multiplayer
│   │   └── useAi.ts             # AI move logic & model management
│   └── components/
│       └── ModelSelector.tsx    # AI model picker UI
└── server/
    ├── index.ts                 # Express + Socket.io server
    ├── RoomManager.ts           # In-memory room registry
    └── types.ts                 # Server-side types
```

---

## 中文说明

功能完整的国际象棋 Web 应用，支持本地对战、接入任意 OpenAI 兼容 LLM 的 AI 对手，以及带观战功能的实时线上多人对弈。

### 功能特性

- **4 种对战模式** — 双人对战、人机对战、AI 对战（观看两个模型对弈）、线上多人对战
- **AI 难度分级** — 简单 / 中等 / 困难，各自使用针对对应 Elo 段调校的人设提示词
- **兼容任意 LLM 后端** — 指向任意 OpenAI 兼容接口（LM Studio、Ollama、云端 API 等）
- **线上多人对战** — 创建或加入房间（支持密码），每方 10 分钟计时
- **观战模式** — 以只读身份进入已满房间观战，游戏界面实时显示观众数
- **10 款棋盘主题** — 经典绿、胡桃木、纸墨灰、海雾蓝、午夜黑、皇家紫、松林绿、珊瑚红、大理石等
- **23 套棋子样式** — Cburnett、Merida、Alpha、Staunty、Maestro、Tatiana 等 23 套
- **中英双语** — 跟随浏览器语言，可在页眉切换

### 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | React 18 · TypeScript · Vite · Tailwind CSS |
| 后端 | Node.js · Express 5 · Socket.io v4 |
| 棋局逻辑 | chess.js |
| 容器化 | Docker（多阶段构建）· node:22-alpine |

### 快速启动（开发模式）

```bash
# 1. 安装依赖
npm install

# 2. 同时启动 Vite 开发服务器和 Socket.io 后端
npm run dev
```

访问 [http://localhost:5173](http://localhost:5173)。后端运行在 **3001** 端口，Vite 自动代理。

前后端分开启动：

```bash
npm run dev:client   # Vite，端口 5173
npm run dev:server   # tsx watch，端口 3001
```

### AI 配置

1. 点击页眉齿轮图标进入 **AI 模型配置** 页面。
2. 将 **终端地址** 设置为你的 LLM 服务地址（例如 LM Studio 默认为 `http://localhost:1234/v1`）。
3. 选择或手动输入模型名称。
4. 返回主页，选择 **人机对战** 或 **AI 对战**。

AI 通过标准 `/v1/chat/completions` 接口通信，无需额外插件。

### 构建与生产部署

```bash
npm run build         # Vite 前端构建 → dist/
npm run build:server  # TypeScript 服务端构建 → server/dist/
npm start             # node server/dist/index.js（同时托管 dist/ 静态文件）
```

### Docker 部署

```bash
docker build -t mychess .
docker run -p 3001:3001 mychess
```

或使用项目自带的 Compose 文件（宿主机 **3100** 映射容器 **3001**）：

```bash
docker compose up -d
```

### 项目结构

```
├── src/
│   ├── App.tsx                  # 根组件与布局
│   ├── types.ts                 # 共享类型、主题、常量
│   ├── i18n.ts                  # 翻译字符串（中文 / 英文）
│   ├── socket.ts                # Socket.io 客户端单例
│   ├── hooks/
│   │   ├── useGameSession.ts    # 游戏状态 + 线上对战逻辑
│   │   └── useAi.ts             # AI 走法生成与模型管理
│   └── components/
│       └── ModelSelector.tsx    # AI 模型选择器 UI
└── server/
    ├── index.ts                 # Express + Socket.io 服务端
    ├── RoomManager.ts           # 内存房间注册表
    └── types.ts                 # 服务端类型定义
```
