# 线上多人对战设计方案（简化版）

> 版本：v2.0 · 日期：2026-04-30

---

## 一、核心思路

当前是纯前端 SPA（nginx 托管静态文件）。加入多人对战只需：

1. 在项目里新增 `server/` 目录，写一个 Node.js 服务
2. 该服务用 Express 托管前端打包产物（替代 nginx），同时处理 WebSocket
3. 房间状态存在内存（一个 `Map`），服务重启房间消失，对棋局完全合理
4. 部署仍是单容器，docker-compose 几乎不变

```
之前：  浏览器 → nginx (静态文件)
之后：  浏览器 → Node.js (静态文件 + WebSocket)
```

---

## 二、项目结构

在现有项目里新增 `server/` 目录，其余不动：

```
mychess/
├── src/                   # React 前端（不变）
├── server/
│   ├── index.ts           # 入口：Express + Socket.io
│   ├── RoomManager.ts     # 房间状态管理（内存 Map）
│   ├── GameEngine.ts      # chess.js 服务端走法校验
│   └── tsconfig.json
├── package.json           # 增加 server 相关依赖
├── Dockerfile             # 更新：Node.js 服务替代 nginx
├── docker-compose.yml     # 几乎不变，只改端口
└── ...
```

---

## 三、房间数据结构

```typescript
interface Room {
  roomId: string;          // 6 位随机码，如 "A3F7K2"
  name: string;
  password: string;        // 明文即可（临时房间，无安全需求）
  isPublic: boolean;
  status: 'waiting' | 'playing' | 'finished';
  white: Player | null;
  black: Player | null;
  fen: string;
  history: string[];       // SAN 走法列表
  clocks: { w: number; b: number };  // 剩余秒数
}

interface Player {
  socketId: string;
  nickname: string;
}

// 内存存储，就这一行
const rooms = new Map<string, Room>();
```

---

## 四、Socket.io 事件

### 客户端发给服务端

| 事件 | 参数 | 说明 |
|------|------|------|
| `create_room` | `{ name, password, isPublic, nickname }` | 创建房间 |
| `join_room` | `{ roomId, password, nickname }` | 加入房间 |
| `make_move` | `{ from, to, promotion? }` | 走棋 |
| `resign` | — | 认输 |
| `get_rooms` | — | 获取公开房间列表 |

### 服务端发给客户端

| 事件 | 参数 | 说明 |
|------|------|------|
| `room_joined` | `{ room, color }` | 加入成功，告知执棋颜色 |
| `rooms_list` | `{ rooms }` | 公开房间列表 |
| `game_started` | `{ room }` | 双方就位 |
| `move_made` | `{ fen, history, clocks }` | 走棋广播 |
| `game_over` | `{ result, reason }` | 游戏结束 |
| `error` | `{ message }` | 错误提示 |

---

## 五、前端新增页面

在现有 `home / game / settings` 基础上增加两个视图：

```
home
 ├── [人人对战]  → game (pvp)      已有
 ├── [人机对战]  → game (pve)      已有
 ├── [AI对战]   → game (eve)      已有
 └── [线上对战] → online_lobby    新增

online_lobby（大厅）
 ├── 输入昵称
 ├── [创建房间]（弹窗：房间名、密码、公开）
 ├── [输入房间号加入]
 └── 公开房间列表（点击加入）

online_game（线上对局）
 ├── 复用现有棋盘组件
 ├── 等待对手加入提示
 ├── 计时器（来自服务端）
 └── 认输按钮
```

---

## 六、Dockerfile 更新

```dockerfile
# Stage 1: 构建前端
FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build          # 产出 /app/dist
RUN npm run build:server   # 编译 server/index.ts → server/dist/

# Stage 2: 运行
FROM node:22-alpine
WORKDIR /app
COPY --from=builder /app/dist ./dist          # 前端静态文件
COPY --from=builder /app/server/dist ./server # 后端编译产物
COPY package*.json ./
RUN npm ci --omit=dev
EXPOSE 3100
CMD ["node", "server/index.js"]
```

Node.js 服务：
- `express.static('./dist')` 托管前端文件
- `/*` fallback 返回 `dist/index.html`（SPA 路由）
- `/socket.io` 处理 WebSocket

---

## 七、docker-compose 更新

```yaml
services:
  mychess:
    image: registry.arnas.fun/lsproject/applications/mychess:latest
    pull_policy: always
    container_name: mychess
    restart: unless-stopped
    ports:
      - "3100:3100"    # 改为 Node.js 端口
    networks:
      - mychess_net

networks:
  mychess_net:
    driver: bridge
```

---

## 八、开发步骤

### Step 1 — 后端（2天）
1. 安装依赖：`socket.io`、`express`、`chess.js`（后端）、`tsx`（开发运行）
2. 写 `server/index.ts`：Express 静态托管 + Socket.io 初始化
3. 写 `server/RoomManager.ts`：`Map` 管理房间，增删查
4. 写 `server/GameEngine.ts`：用 chess.js 校验走法
5. 实现所有事件处理

### Step 2 — 前端（2天）
1. 安装 `socket.io-client`
2. 创建 `src/socket.ts`：初始化 Socket.io 连接（单例）
3. 在 `App.tsx` 增加 `online_lobby` 和 `online_game` 视图
4. 线上对战棋盘：走棋由 socket 驱动，禁用本地 AI 逻辑

### Step 3 — 部署（0.5天）
1. 更新 `Dockerfile`
2. 更新 `docker-compose.yml`
3. 更新 `.gitlab-ci.yml`（构建命令增加 `build:server`）
4. 推送部署验证

**总计：约 4~5 天**

---

## 九、开发时本地运行

```bash
# 终端1：前端开发服务器（热重载）
npm run dev

# 终端2：后端（文件变化自动重启）
npx tsx watch server/index.ts
```

前端 `vite.config.ts` 配置代理，把 `/socket.io` 转发到本地 Node.js：

```typescript
server: {
  proxy: {
    '/socket.io': {
      target: 'http://localhost:3001',
      ws: true,
    }
  }
}
```
