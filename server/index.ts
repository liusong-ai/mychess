import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { Chess } from 'chess.js';
import path from 'path';
import crypto from 'crypto';
import { RoomManager } from './RoomManager';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: '*' } });
const manager = new RoomManager();

const PORT = process.env.PORT || 3001;
const distPath = path.join(process.cwd(), 'dist');

// Return only the fields the client OnlineRoom interface expects — never include
// clockInterval (NodeJS.Timeout has circular refs that break JSON.stringify)
function toClientRoom(room: NonNullable<ReturnType<typeof manager.get>>) {
  return {
    roomId: room.roomId,
    name: room.name,
    status: room.status,
    white: room.white ? { nickname: room.white.nickname } : null,
    black: room.black ? { nickname: room.black.nickname } : null,
    fen: room.fen,
    history: room.history,
    lastMove: room.lastMove,
    clocks: room.clocks,
  };
}

app.use(express.static(distPath));
app.get(/.*/, (_req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

io.on('connection', (socket) => {

  // ── Create room ────────────────────────────────────────────────────────────
  socket.on('create_room', ({ name, password = '', isPublic = true, nickname }: {
    name: string; password?: string; isPublic?: boolean; nickname: string;
  }) => {
    const token = crypto.randomUUID();
    const player = { socketId: socket.id, nickname, token };
    const room = manager.create(name.trim() || `${nickname} 的房间`, password, isPublic, player);
    socket.join(room.roomId);
    socket.emit('room_joined', { room: toClientRoom(room), color: 'w', token });
  });

  // ── Get public rooms ───────────────────────────────────────────────────────
  socket.on('get_rooms', () => {
    socket.emit('rooms_list', { rooms: manager.publicList() });
  });

  // ── Join room ──────────────────────────────────────────────────────────────
  socket.on('join_room', ({ roomId, password = '', nickname }: {
    roomId: string; password?: string; nickname: string;
  }) => {
    const room = manager.get(roomId.toUpperCase().trim());
    if (!room) return socket.emit('error', { message: '房间不存在，请检查房间号' });
    if (room.status !== 'waiting') return socket.emit('error', { message: '对局已开始，无法加入' });
    if (room.black) return socket.emit('error', { message: '房间已满' });
    if (room.password && room.password !== password) return socket.emit('error', { message: '密码错误' });

    const token = crypto.randomUUID();
    room.black = { socketId: socket.id, nickname, token };
    room.status = 'playing';
    socket.join(room.roomId);

    socket.emit('room_joined', { room: toClientRoom(room), color: 'b', token });
    io.to(room.roomId).emit('game_started', { room: toClientRoom(room) });
    startClock(room);
  });

  // ── Watch room ─────────────────────────────────────────────────────────────
  socket.on('watch_room', ({ roomId, password = '' }: { roomId: string; password?: string }) => {
    const room = manager.get(roomId.toUpperCase().trim());
    if (!room) return socket.emit('error', { message: '房间不存在，请检查房间号' });
    if (room.status === 'waiting') return socket.emit('error', { message: '对局尚未开始，无法观战' });
    if (room.password && room.password !== password) return socket.emit('error', { message: '密码错误' });

    room.spectators.push(socket.id);
    socket.join(room.roomId);
    socket.emit('watch_joined', { room: toClientRoom(room), spectatorCount: room.spectators.length });
    io.to(room.roomId).emit('spectator_count', { count: room.spectators.length });
  });

  // ── Reconnect ──────────────────────────────────────────────────────────────
  socket.on('rejoin_room', ({ token }: { token: string }) => {
    const result = manager.findByToken(token);
    if (!result) return socket.emit('error', { message: '无法重连，对局已结束' });

    const { room, color } = result;
    const player = color === 'w' ? room.white! : room.black!;
    player.socketId = socket.id;
    socket.join(room.roomId);
    socket.emit('room_rejoined', { room: toClientRoom(room), color, token });
    socket.to(room.roomId).emit('player_reconnected', { color });
  });

  // ── Make move ──────────────────────────────────────────────────────────────
  socket.on('make_move', ({ from, to, promotion }: { from: string; to: string; promotion?: string }) => {
    const room = manager.findBySocket(socket.id);
    if (!room || room.status !== 'playing') return;

    const isWhite = room.white?.socketId === socket.id;
    const chess = new Chess(room.fen);
    if ((chess.turn() === 'w') !== isWhite) {
      return socket.emit('error', { message: '还没到你的回合' });
    }

    let result;
    try {
      result = chess.move({ from, to, promotion: promotion || 'q' });
    } catch {
      return socket.emit('error', { message: '非法走法' });
    }
    if (!result) return socket.emit('error', { message: '非法走法' });

    room.fen = chess.fen();
    room.history.push(result.san);
    room.lastMove = { from: result.from, to: result.to };

    io.to(room.roomId).emit('move_made', {
      fen: room.fen,
      history: room.history,
      lastMove: room.lastMove,
      clocks: room.clocks,
    });

    if (chess.isGameOver()) {
      room.status = 'finished';
      if (room.clockInterval) clearInterval(room.clockInterval);
      const reason = chess.isCheckmate() ? 'checkmate' : chess.isDraw() ? 'draw' : 'gameover';
      const winner = chess.isCheckmate() ? (chess.turn() === 'w' ? 'black' : 'white') : null;
      io.to(room.roomId).emit('game_over', { reason, winner });
    }
  });

  // ── Resign ─────────────────────────────────────────────────────────────────
  socket.on('resign', () => {
    const room = manager.findBySocket(socket.id);
    if (!room || room.status !== 'playing') return;
    room.status = 'finished';
    if (room.clockInterval) clearInterval(room.clockInterval);
    const isWhite = room.white?.socketId === socket.id;
    io.to(room.roomId).emit('game_over', {
      reason: 'resign',
      winner: isWhite ? 'black' : 'white',
      resignedBy: isWhite ? 'white' : 'black',
    });
  });

  // ── Leave room (intentional, ends game immediately) ────────────────────────
  socket.on('leave_room', () => {
    const room = manager.findBySocket(socket.id);
    if (!room) return;
    if (room.status === 'waiting') {
      manager.delete(room.roomId);
      return;
    }
    if (room.status === 'playing') {
      room.status = 'finished';
      if (room.clockInterval) clearInterval(room.clockInterval);
      const isWhite = room.white?.socketId === socket.id;
      io.to(room.roomId).emit('game_over', {
        reason: 'disconnect',
        winner: isWhite ? 'black' : 'white',
      });
    }
  });

  // ── Disconnect ─────────────────────────────────────────────────────────────
  socket.on('disconnect', () => {
    // Handle spectator disconnect
    const spectatorRoom = manager.findBySpectator(socket.id);
    if (spectatorRoom) {
      spectatorRoom.spectators = spectatorRoom.spectators.filter(id => id !== socket.id);
      io.to(spectatorRoom.roomId).emit('spectator_count', { count: spectatorRoom.spectators.length });
      return;
    }

    const room = manager.findBySocket(socket.id);
    if (!room) return;

    if (room.status === 'waiting') {
      manager.delete(room.roomId);
      return;
    }

    const color = room.white?.socketId === socket.id ? 'w' : 'b';
    io.to(room.roomId).emit('player_disconnected', { color });

    // 30-second reconnection window
    setTimeout(() => {
      const r = manager.get(room.roomId);
      if (!r || r.status === 'finished') return;
      const stillGone = color === 'w'
        ? r.white?.socketId === socket.id
        : r.black?.socketId === socket.id;
      if (!stillGone) return; // reconnected successfully
      r.status = 'finished';
      if (r.clockInterval) clearInterval(r.clockInterval);
      io.to(r.roomId).emit('game_over', {
        reason: 'disconnect',
        winner: color === 'w' ? 'black' : 'white',
      });
    }, 30_000);
  });
});

function startClock(room: NonNullable<ReturnType<typeof manager.get>>) {
  room.clockInterval = setInterval(() => {
    const chess = new Chess(room.fen);
    const turn = chess.turn() as 'w' | 'b';
    room.clocks[turn] = Math.max(0, room.clocks[turn] - 1);
    io.to(room.roomId).emit('clock_tick', { clocks: room.clocks });

    if (room.clocks[turn] === 0) {
      room.status = 'finished';
      clearInterval(room.clockInterval);
      io.to(room.roomId).emit('game_over', {
        reason: 'timeout',
        winner: turn === 'w' ? 'black' : 'white',
      });
    }
  }, 1000);
}

httpServer.listen(PORT, () => {
  console.log(`[mychess] Server running on http://localhost:${PORT}`);
});
