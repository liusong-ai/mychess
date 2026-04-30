import { io } from 'socket.io-client';

// Single shared socket instance, connected lazily
export const socket = io({
  autoConnect: false,
  reconnectionAttempts: 3,
  reconnectionDelay: 500,
  timeout: 3000,
});
