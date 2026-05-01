import { Room, Player, RoomSummary } from './types';

const CLOCK_INIT = 10 * 60;
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function genId(len: number): string {
  let s = '';
  for (let i = 0; i < len; i++) s += CHARS[Math.floor(Math.random() * CHARS.length)];
  return s;
}

export class RoomManager {
  private rooms = new Map<string, Room>();

  create(name: string, password: string, isPublic: boolean, creator: Player): Room {
    let roomId = genId(6);
    while (this.rooms.has(roomId)) roomId = genId(6);

    const room: Room = {
      roomId, name, password, isPublic,
      status: 'waiting',
      white: creator,
      black: null,
      spectators: [],
      fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      history: [],
      lastMove: null,
      clocks: { w: CLOCK_INIT, b: CLOCK_INIT },
      createdAt: Date.now(),
    };
    this.rooms.set(roomId, room);

    // Auto-expire waiting rooms after 10 minutes
    setTimeout(() => {
      const r = this.rooms.get(roomId);
      if (r && r.status === 'waiting') this.rooms.delete(roomId);
    }, 10 * 60 * 1000);

    return room;
  }

  get(roomId: string): Room | undefined {
    return this.rooms.get(roomId);
  }

  delete(roomId: string): void {
    const room = this.rooms.get(roomId);
    if (room?.clockInterval) clearInterval(room.clockInterval);
    this.rooms.delete(roomId);
  }

  publicList(): RoomSummary[] {
    return Array.from(this.rooms.values())
      .filter(r => r.isPublic && r.status !== 'finished')
      .map(r => ({
        roomId: r.roomId,
        name: r.name,
        hasPassword: !!r.password,
        status: r.status,
        playerCount: (r.white ? 1 : 0) + (r.black ? 1 : 0),
        spectatorCount: r.spectators.length,
      }))
      .sort((a, b) => b.playerCount - a.playerCount);
  }

  findBySocket(socketId: string): Room | undefined {
    for (const room of this.rooms.values()) {
      if (room.white?.socketId === socketId || room.black?.socketId === socketId) return room;
    }
  }

  findBySpectator(socketId: string): Room | undefined {
    for (const room of this.rooms.values()) {
      if (room.spectators.includes(socketId)) return room;
    }
  }

  findByToken(token: string): { room: Room; color: 'w' | 'b' } | undefined {
    for (const room of this.rooms.values()) {
      if (room.white?.token === token) return { room, color: 'w' };
      if (room.black?.token === token) return { room, color: 'b' };
    }
  }
}
