# Changelog

## 2026-04-30

- Fixed the production Node/Express server startup for Express 5 by replacing the legacy `app.get('*')` SPA fallback with an Express 5-compatible route.
- Fixed production static file serving so `npm start` and the Docker runtime serve the built Vite app from the project `dist` directory.
- Updated local development startup so `npm run dev` launches both the Vite client and the Socket.io server.
- Added separate `npm run dev:client` and `npm run dev:server` commands for split frontend/backend development.
- Improved online multiplayer connection handling with limited socket reconnect attempts and clearer UI errors when the server is unavailable.
- Added `.dockerignore` to keep Docker/Kaniko build contexts clean.
- Expanded GitLab CI verification to run frontend and backend production builds before image publishing.
- Confirmed the Portainer stack should map host `3100` to container `3001` for the new Node-based runtime.
