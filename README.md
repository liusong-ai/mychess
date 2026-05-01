# Grandmaster Chess

> [中文](README.zh.md)

A full-featured chess web app with local play, AI opponents powered by any OpenAI-compatible LLM, and real-time online multiplayer with spectator support.

## Features

- **4 game modes** — Player vs Player, Player vs AI, AI vs AI (watch two models battle), Online Multiplayer
- **AI difficulty** — Easy / Medium / Hard, each with distinct personality prompts tuned to that Elo range
- **Any LLM backend** — point the AI at any OpenAI-compatible endpoint (LM Studio, Ollama, cloud APIs …)
- **Online multiplayer** — create or join rooms with optional password; 10-minute clock per side
- **Spectator mode** — join a full room as a read-only observer; live spectator count shown in-game
- **10 board themes** — Classic, Walnut, Paper Gray, Ocean Blue, Midnight, Royal Purple, Forest, Coral, Marble, plus more
- **23 piece sets** — Cburnett, Merida, Alpha, Staunty, Maestro, Tatiana, and 17 others
- **i18n** — English / 中文, follows browser language, toggle in header

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 · TypeScript · Vite · Tailwind CSS |
| Backend | Node.js · Express 5 · Socket.io v4 |
| Chess logic | chess.js |
| Container | Docker (multi-stage) · node:22-alpine |

## Quick Start (Development)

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

## AI Setup

1. Open the **AI Settings** page (gear icon in the header).
2. Set the **Endpoint** to your LLM server (e.g. `http://localhost:1234/v1` for LM Studio).
3. Select or type a model name.
4. Return to Home and choose **Player vs AI** or **AI vs AI**.

The AI communicates via the standard `/v1/chat/completions` endpoint — no special plugin needed.

## Build & Production

```bash
npm run build         # Vite frontend → dist/
npm run build:server  # TypeScript server → server/dist/
npm start             # node server/dist/index.js  (serves dist/ as static files)
```

## Docker

```bash
docker build -t mychess .
docker run -p 3001:3001 mychess
```

Or use the provided Compose file (maps host **3100** → container **3001**):

```bash
docker compose up -d
```

## Project Structure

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
