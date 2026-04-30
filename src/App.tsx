import { useState, useEffect, useCallback, useRef, type DragEvent } from 'react';
import { version as APP_VERSION } from '../package.json';
import { Chess } from 'chess.js';
import type { ModelInfo } from './api/lsStudio';
import {
  RotateCcw, Settings, Trophy, Cpu, History, BrainCircuit,
  Globe, Lock, Server, Save, ArrowLeft, Terminal, ChevronLeft, ChevronDown,
  Gauge, Clock, Users, Zap, Bot, Wifi, Copy, Check, LogOut,
} from 'lucide-react';
import { socket } from './socket';

// ─── Types ───────────────────────────────────────────────────────────────────
type View = 'home' | 'game' | 'settings' | 'online_lobby';
type GameMode = 'pvp' | 'pve' | 'eve' | 'online';
type Difficulty = 'easy' | 'medium' | 'hard';
type LobbyTab = 'list' | 'create' | 'join';

interface AiConfig {
  endpoint: string;
  model: string;
  provider: string;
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
}

interface RoomSummary {
  roomId: string;
  name: string;
  hasPassword: boolean;
  status: 'waiting' | 'playing' | 'finished';
  playerCount: number;
}

const DEFAULT_CONFIG: AiConfig = {
  endpoint: 'http://192.168.50.62:1234/v1',
  model: '',
  provider: 'lm-studio',
  apiKey: '',
};

const CLOCK_INIT = 10 * 60;
const ONLINE_SERVER_UNAVAILABLE = '无法连接线上对战服务。开发模式请运行 npm run dev，或另开终端运行 npm run dev:server。';
const BOARD_THEMES = [
  {
    id: 'classic',
    name: '经典绿',
    light: '#eeeed2',
    dark: '#769656',
    coordinateLight: '#5f7f45',
    coordinateDark: '#f3f4d8',
    selected: 'rgba(124, 58, 237, 0.42)',
    lastMove: 'rgba(59, 130, 246, 0.28)',
    opponentLastMove: 'rgba(245, 158, 11, 0.55)',
    opponentRing: 'rgba(251, 191, 36, 0.9)',
    option: 'rgba(16, 185, 129, 0.62)',
    capture: 'rgba(16, 185, 129, 0.82)',
  },
  {
    id: 'walnut',
    name: '胡桃木',
    light: '#f0d9b5',
    dark: '#b58863',
    coordinateLight: '#8a5d3a',
    coordinateDark: '#f8ead8',
    selected: 'rgba(124, 58, 237, 0.42)',
    lastMove: 'rgba(37, 99, 235, 0.28)',
    opponentLastMove: 'rgba(234, 88, 12, 0.5)',
    opponentRing: 'rgba(251, 146, 60, 0.9)',
    option: 'rgba(5, 150, 105, 0.62)',
    capture: 'rgba(5, 150, 105, 0.82)',
  },
  {
    id: 'paper',
    name: '纸墨灰',
    light: '#f8fafc',
    dark: '#94a3b8',
    coordinateLight: '#64748b',
    coordinateDark: '#f8fafc',
    selected: 'rgba(124, 58, 237, 0.38)',
    lastMove: 'rgba(37, 99, 235, 0.24)',
    opponentLastMove: 'rgba(217, 119, 6, 0.46)',
    opponentRing: 'rgba(245, 158, 11, 0.95)',
    option: 'rgba(5, 150, 105, 0.62)',
    capture: 'rgba(5, 150, 105, 0.82)',
  },
  {
    id: 'blue',
    name: '海雾蓝',
    light: '#dbeafe',
    dark: '#3b82f6',
    coordinateLight: '#2563eb',
    coordinateDark: '#eff6ff',
    selected: 'rgba(124, 58, 237, 0.42)',
    lastMove: 'rgba(15, 23, 42, 0.22)',
    opponentLastMove: 'rgba(250, 204, 21, 0.5)',
    opponentRing: 'rgba(254, 240, 138, 0.95)',
    option: 'rgba(16, 185, 129, 0.65)',
    capture: 'rgba(16, 185, 129, 0.85)',
  },
  {
    id: 'midnight',
    name: '午夜黑',
    light: '#4a4a5a',
    dark: '#1e1e2e',
    coordinateLight: '#6b6b80',
    coordinateDark: '#3a3a4a',
    selected: 'rgba(139, 92, 246, 0.55)',
    lastMove: 'rgba(99, 102, 241, 0.38)',
    opponentLastMove: 'rgba(245, 158, 11, 0.55)',
    opponentRing: 'rgba(251, 191, 36, 0.9)',
    option: 'rgba(52, 211, 153, 0.65)',
    capture: 'rgba(52, 211, 153, 0.85)',
  },
  {
    id: 'purple',
    name: '皇家紫',
    light: '#e8d5f5',
    dark: '#7c3aed',
    coordinateLight: '#5b21b6',
    coordinateDark: '#f3e8ff',
    selected: 'rgba(16, 185, 129, 0.48)',
    lastMove: 'rgba(37, 99, 235, 0.3)',
    opponentLastMove: 'rgba(234, 88, 12, 0.5)',
    opponentRing: 'rgba(251, 146, 60, 0.9)',
    option: 'rgba(16, 185, 129, 0.65)',
    capture: 'rgba(16, 185, 129, 0.85)',
  },
  {
    id: 'forest',
    name: '松林绿',
    light: '#d4e8c2',
    dark: '#4a7a3a',
    coordinateLight: '#3a5e2c',
    coordinateDark: '#eaf5e0',
    selected: 'rgba(124, 58, 237, 0.42)',
    lastMove: 'rgba(37, 99, 235, 0.28)',
    opponentLastMove: 'rgba(220, 38, 38, 0.5)',
    opponentRing: 'rgba(248, 113, 113, 0.9)',
    option: 'rgba(234, 179, 8, 0.65)',
    capture: 'rgba(234, 179, 8, 0.85)',
  },
  {
    id: 'coral',
    name: '珊瑚红',
    light: '#fde8e0',
    dark: '#c0614a',
    coordinateLight: '#943d2c',
    coordinateDark: '#fff0eb',
    selected: 'rgba(124, 58, 237, 0.42)',
    lastMove: 'rgba(37, 99, 235, 0.28)',
    opponentLastMove: 'rgba(5, 150, 105, 0.5)',
    opponentRing: 'rgba(52, 211, 153, 0.9)',
    option: 'rgba(16, 185, 129, 0.65)',
    capture: 'rgba(16, 185, 129, 0.85)',
  },
  {
    id: 'marble',
    name: '大理石',
    light: '#f2ede8',
    dark: '#8c7b6e',
    coordinateLight: '#6b5c52',
    coordinateDark: '#faf8f5',
    selected: 'rgba(124, 58, 237, 0.42)',
    lastMove: 'rgba(37, 99, 235, 0.28)',
    opponentLastMove: 'rgba(217, 119, 6, 0.46)',
    opponentRing: 'rgba(245, 158, 11, 0.95)',
    option: 'rgba(5, 150, 105, 0.62)',
    capture: 'rgba(5, 150, 105, 0.82)',
  },
] as const;

type BoardThemeId = typeof BOARD_THEMES[number]['id'];

const PIECE_THEMES = [
  { id: 'cburnett',    name: 'Cburnett' },
  { id: 'merida',      name: 'Merida' },
  { id: 'alpha',       name: 'Alpha' },
  { id: 'staunty',     name: 'Staunty' },
  { id: 'maestro',     name: 'Maestro' },
  { id: 'tatiana',     name: 'Tatiana' },
  { id: 'companion',   name: 'Companion' },
  { id: 'chess7',      name: 'Chess7' },
  { id: 'horsey',      name: 'Horsey' },
  { id: 'pixel',       name: 'Pixel' },
  { id: 'mpchess',     name: 'MPChess' },
  { id: 'letter',      name: 'Letter' },
  { id: 'dubrovny',    name: 'Dubrovny' },
  { id: 'kosal',       name: 'Kosal' },
  { id: 'pirouetti',   name: 'Pirouetti' },
  { id: 'fresca',      name: 'Fresca' },
  { id: 'governor',    name: 'Governor' },
  { id: 'fantasy',     name: 'Fantasy' },
  { id: 'icpieces',    name: 'IC Pieces' },
  { id: 'shapes',      name: 'Shapes' },
  { id: 'spatial',     name: 'Spatial' },
  { id: 'reillycraig', name: 'Reilly Craig' },
  { id: 'riohacha',    name: 'Riohacha' },
] as const;

type PieceThemeId = typeof PIECE_THEMES[number]['id'];

function getStoredBoardTheme(): BoardThemeId {
  const stored = localStorage.getItem('chess_board_theme');
  return BOARD_THEMES.some(theme => theme.id === stored) ? stored as BoardThemeId : 'classic';
}

function getStoredPieceTheme(): PieceThemeId {
  const stored = localStorage.getItem('chess_piece_theme');
  return PIECE_THEMES.some(theme => theme.id === stored) ? stored as PieceThemeId : 'cburnett';
}

// ─── App ─────────────────────────────────────────────────────────────────────
export default function App() {
  // Navigation
  const [view, setView] = useState<View>('home');
  const [gameMode, setGameMode] = useState<GameMode>('pve');

  // Game state
  const [game, setGame] = useState(() => new Chess());
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [optionSquares, setOptionSquares] = useState<string[]>([]);
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [fenHistory, setFenHistory] = useState<string[]>([]);
  const [clocks, setClocks] = useState({ w: CLOCK_INIT, b: CLOCK_INIT });
  const [boardThemeId, setBoardThemeId] = useState<BoardThemeId>(getStoredBoardTheme);
  const [pieceThemeId, setPieceThemeId] = useState<PieceThemeId>(getStoredPieceTheme);
  const [draggedSquare, setDraggedSquare] = useState<string | null>(null);

  // AI state
  const [isAiThinking, setIsAiThinking] = useState<{ w: boolean; b: boolean }>({ w: false, b: false });
  const [aiLogs, setAiLogs] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [aiConfigB, setAiConfigB] = useState<AiConfig>({ ...DEFAULT_CONFIG });
  const [aiConfigW, setAiConfigW] = useState<AiConfig>({ ...DEFAULT_CONFIG });

  // Model list — separate state per AI side to avoid EVE mode cross-contamination
  const [modelsB, setModelsB] = useState<ModelInfo[]>([]);
  const [modelsErrorB, setModelsErrorB] = useState<string | null>(null);
  const [loadingModelsB, setLoadingModelsB] = useState(false);
  const [modelsW, setModelsW] = useState<ModelInfo[]>([]);
  const [modelsErrorW, setModelsErrorW] = useState<string | null>(null);
  const [loadingModelsW, setLoadingModelsW] = useState(false);

  // ── Online state ───────────────────────────────────────────────────────────
  const [nickname, setNickname] = useState(() => localStorage.getItem('chess_nickname') || '');
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoom | null>(null);
  const [myColor, setMyColor] = useState<'w' | 'b' | null>(null);
  const [publicRooms, setPublicRooms] = useState<RoomSummary[]>([]);
  const [onlineError, setOnlineError] = useState('');
  const [onlineResult, setOnlineResult] = useState<{ reason: string; winner: string | null } | null>(null);
  const [lobbyTab, setLobbyTab] = useState<LobbyTab>('list');
  const [createForm, setCreateForm] = useState({ name: '', password: '', isPublic: true });
  const [joinRoomId, setJoinRoomId] = useState('');
  const [joinPassword, setJoinPassword] = useState('');
  const [copied, setCopied] = useState(false);
  const [opponentDisconnected, setOpponentDisconnected] = useState(false);

  // UI state
  const [pieceDropdownOpen, setPieceDropdownOpen] = useState(false);

  // Refs
  const scrollRef = useRef<HTMLDivElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef(game);
  const pieceDropdownRef = useRef<HTMLDivElement>(null);
  useEffect(() => { gameRef.current = game; }, [game]);

  // ── Scroll effects ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [moveHistory]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [aiLogs]);

  // ── Close piece dropdown on outside click ──────────────────────────────────
  useEffect(() => {
    if (!pieceDropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (pieceDropdownRef.current && !pieceDropdownRef.current.contains(e.target as Node)) {
        setPieceDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [pieceDropdownOpen]);

  // ── Clock — only ticks for local modes ─────────────────────────────────────
  useEffect(() => {
    if (view !== 'game' || gameMode === 'online' || game.isGameOver()) return;
    const side = game.turn() as 'w' | 'b';
    const id = setInterval(() => {
      setClocks(c => ({ ...c, [side]: Math.max(0, c[side] - 1) }));
    }, 1000);
    return () => clearInterval(id);
  }, [view, game, gameMode]);

  // ── Socket event handlers ───────────────────────────────────────────────────
  useEffect(() => {
    socket.on('connect', () => {
      setOnlineError('');
      socket.emit('get_rooms');
    });

    socket.on('connect_error', () => {
      setOnlineError(ONLINE_SERVER_UNAVAILABLE);
    });

    socket.on('disconnect', (reason) => {
      if (reason !== 'io client disconnect') {
        setOnlineError('线上对战服务连接已断开');
      }
    });

    socket.on('room_joined', ({ room, color, token }: { room: OnlineRoom; color: 'w' | 'b'; token: string }) => {
      setOnlineRoom(room);
      setMyColor(color);
      localStorage.setItem('chess_token', token);
      localStorage.setItem('chess_roomId', room.roomId);
      setGame(new Chess(room.fen));
      setMoveHistory(room.history);
      setClocks(room.clocks);
      setLastMove(room.lastMove);
      setOnlineError('');
      setOnlineResult(null);
      setOpponentDisconnected(false);
      setGameMode('online');
      setView('game');
    });

    socket.on('room_rejoined', ({ room, color, token }: { room: OnlineRoom; color: 'w' | 'b'; token: string }) => {
      setOnlineRoom(room);
      setMyColor(color);
      localStorage.setItem('chess_token', token);
      setGame(new Chess(room.fen));
      setMoveHistory(room.history);
      setClocks(room.clocks);
      setLastMove(room.lastMove);
      setOpponentDisconnected(false);
      setGameMode('online');
      setView('game');
    });

    socket.on('game_started', ({ room }: { room: OnlineRoom }) => {
      setOnlineRoom(room);
      setGame(new Chess(room.fen));
      setClocks(room.clocks);
      setOpponentDisconnected(false);
    });

    socket.on('move_made', ({ fen, history, lastMove: lm, clocks: c }: {
      fen: string; history: string[]; lastMove: { from: string; to: string }; clocks: { w: number; b: number };
    }) => {
      setGame(new Chess(fen));
      setMoveHistory(history);
      setLastMove(lm);
      setClocks(c);
      setOnlineRoom(prev => prev ? { ...prev, fen, history, lastMove: lm, clocks: c } : prev);
    });

    socket.on('clock_tick', ({ clocks: c }: { clocks: { w: number; b: number } }) => {
      setClocks(c);
    });

    socket.on('game_over', ({ reason, winner }: { reason: string; winner: string | null }) => {
      setOnlineResult({ reason, winner });
      setOnlineRoom(prev => prev ? { ...prev, status: 'finished' } : prev);
    });

    socket.on('player_disconnected', () => {
      setOpponentDisconnected(true);
    });

    socket.on('player_reconnected', () => {
      setOpponentDisconnected(false);
    });

    socket.on('rooms_list', ({ rooms }: { rooms: RoomSummary[] }) => {
      setPublicRooms(rooms);
    });

    socket.on('error', ({ message }: { message: string }) => {
      setOnlineError(message);
    });

    return () => {
      socket.off('connect');
      socket.off('connect_error');
      socket.off('disconnect');
      socket.off('room_joined');
      socket.off('room_rejoined');
      socket.off('game_started');
      socket.off('move_made');
      socket.off('clock_tick');
      socket.off('game_over');
      socket.off('player_disconnected');
      socket.off('player_reconnected');
      socket.off('rooms_list');
      socket.off('error');
    };
  }, []);

  // ── Model loading ───────────────────────────────────────────────────────────
  type ModelSetters = {
    setModels: React.Dispatch<React.SetStateAction<ModelInfo[]>>;
    setError: React.Dispatch<React.SetStateAction<string | null>>;
    setLoading: React.Dispatch<React.SetStateAction<boolean>>;
  };

  const loadModels = useCallback(async (
    endpoint: string, apiKey: string, setters: ModelSetters,
  ) => {
    setters.setLoading(true);
    setters.setError(null);
    try {
      const base = endpoint.replace(/\/v1\/?$/, '');
      const resp = await fetch(`${base}/v1/models`, {
        headers: { Authorization: `Bearer ${apiKey || 'lmstudio'}` },
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      const list: ModelInfo[] = (Array.isArray(json?.data) ? json.data : []).map(
        (m: any) => ({ id: m.id, name: m.id })
      );
      setters.setModels(list);
    } catch (e: any) {
      setters.setError(e.message);
    } finally {
      setters.setLoading(false);
    }
  }, []);

  const settersB = { setModels: setModelsB, setError: setModelsErrorB, setLoading: setLoadingModelsB };
  const settersW = { setModels: setModelsW, setError: setModelsErrorW, setLoading: setLoadingModelsW };

  useEffect(() => {
    if (view === 'settings') loadModels(aiConfigB.endpoint, aiConfigB.apiKey, settersB);
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Core move helper (local modes) ──────────────────────────────────────────
  const applyMove = useCallback(
    (move: { from: string; to: string; promotion?: string }) => {
      try {
        const prevFen = game.fen();
        const result = game.move(move);
        if (result) {
          setGame(new Chess(game.fen()));
          setFenHistory(h => [...h, prevFen]);
          setMoveHistory(h => [...h, result.san]);
          setLastMove({ from: result.from, to: result.to });
          setSelectedSquare(null);
          setOptionSquares([]);
          return true;
        }
      } catch {}
      return false;
    },
    [game]
  );

  const getMoveOptions = (square: string) => {
    const moves = game.moves({ square: square as any, verbose: true }) as any[];
    setOptionSquares(moves.map(m => m.to));
    return moves.length > 0;
  };

  const canMovePieceFrom = (square: string) => {
    const piece = game.get(square as any);
    if (!piece) return false;

    const turn = game.turn() as 'w' | 'b';
    if (gameMode === 'online') {
      return !!myColor && turn === myColor && piece.color === myColor && onlineRoom?.status === 'playing';
    }

    if (isAiThinking[turn]) return false;
    if (gameMode === 'pve' && turn === 'b') return false;
    if (gameMode === 'eve') return false;
    return piece.color === turn;
  };

  const tryMove = (from: string, to: string) => {
    if (from === to) return false;

    if (gameMode === 'online') {
      if (!myColor || game.turn() !== myColor || onlineRoom?.status !== 'playing') return false;
      const legal = game.moves({ square: from as any, verbose: true }) as any[];
      const mv = legal.find(m => m.to === to);
      if (!mv) return false;
      socket.emit('make_move', { from, to, promotion: 'q' });
      setSelectedSquare(null);
      setOptionSquares([]);
      return true;
    }

    return applyMove({ from, to, promotion: 'q' });
  };

  const onSquareClick = (square: string) => {
    if (selectedSquare === square) {
      setSelectedSquare(null);
      setOptionSquares([]);
      return;
    }
    if (selectedSquare) {
      if (tryMove(selectedSquare, square)) return;
    }
    if (canMovePieceFrom(square)) {
      setSelectedSquare(square);
      getMoveOptions(square);
    } else {
      setSelectedSquare(null);
      setOptionSquares([]);
    }
  };

  const handlePieceDragStart = (event: DragEvent<HTMLSpanElement>, square: string) => {
    if (!canMovePieceFrom(square)) {
      event.preventDefault();
      return;
    }
    setDraggedSquare(square);
    setSelectedSquare(square);
    getMoveOptions(square);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', square);
  };

  const handleSquareDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  };

  const handleSquareDrop = (event: DragEvent<HTMLDivElement>, square: string) => {
    event.preventDefault();
    const from = draggedSquare || event.dataTransfer.getData('text/plain');
    if (!from || !tryMove(from, square)) {
      setSelectedSquare(null);
      setOptionSquares([]);
    }
    setDraggedSquare(null);
  };

  const handlePieceDragEnd = () => {
    setDraggedSquare(null);
    setSelectedSquare(null);
    setOptionSquares([]);
  };

  // ── AI turn logic ───────────────────────────────────────────────────────────
  const addLog = useCallback((msg: string) => setAiLogs(prev => [...prev, msg]), []);

  const runAiMove = useCallback(async (side: 'w' | 'b', config: AiConfig) => {
    if (gameRef.current.isGameOver()) return;
    if (gameRef.current.turn() !== side) return;

    setIsAiThinking(t => ({ ...t, [side]: true }));
    setAiLogs([]);

    const current = gameRef.current;
    const legalMoves = current.moves({ verbose: true }) as any[];
    addLog(`[${side === 'w' ? '白方 AI' : '黑方 AI'}] 检测到 ${legalMoves.length} 个合法走法`);

    try {
      if (difficulty === 'easy' || !config.model) {
        if (!config.model) addLog('[提示] 未配置模型，使用随机走法');
        else addLog('[策略] 简单模式 — 随机走法');
        await new Promise(r => setTimeout(r, 500 + Math.random() * 500));
        const mv = legalMoves[Math.floor(Math.random() * legalMoves.length)];
        addLog(`[决策] 执行: ${mv.san}`);
        applyMove({ from: mv.from, to: mv.to, promotion: mv.promotion });
        return;
      }

      const temp = difficulty === 'hard' ? 0.1 : 0.5;
      const fen = current.fen();
      const sanList = legalMoves.map(m => m.san).join(', ');

      addLog(`[模型] ${config.model}`);
      addLog(`[FEN ] ${fen}`);
      addLog(`[参数] temperature=${temp}  难度=${difficulty === 'medium' ? '中等' : '困难'}`);
      addLog(`[走法] ${legalMoves.length} 个候选: ${sanList.slice(0, 80)}${sanList.length > 80 ? '...' : ''}`);

      const sideLabel = side === 'w' ? 'White' : 'Black';
      const systemPrompt = difficulty === 'hard'
        ? `You are a grandmaster chess engine. Choose the single BEST move for ${sideLabel}. Return ONLY valid JSON.`
        : `You are a chess player. Choose a reasonable move for ${sideLabel}. Return ONLY valid JSON.`;
      const userPrompt =
        `It is ${sideLabel} to move.\nFEN: ${fen}\nLegal moves (SAN): ${sanList}\n\n` +
        `Return ONLY: {"move": "<SAN move>"}`;

      addLog('[网络] 发送请求到本地模型...');
      const url = `${config.endpoint}/chat/completions`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey || 'lmstudio'}`,
        },
        body: JSON.stringify({
          model: config.model,
          temperature: temp,
          max_tokens: 64,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });

      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      const content: string = data?.choices?.[0]?.message?.content ?? '';
      addLog(`[响应] ${content.trim()}`);

      const cleaned = content.replace(/```json/g, '').replace(/```/g, '').trim();
      let parsed: any = null;
      try { parsed = JSON.parse(cleaned); }
      catch { const m = cleaned.match(/\{[\s\S]*?\}/); if (m) parsed = JSON.parse(m[0]); }

      if (!parsed?.move) throw new Error('无法解析模型响应');

      const cur = gameRef.current;
      const prevFen = cur.fen();
      const sanResult = cur.move(parsed.move);
      if (sanResult) {
        addLog(`[决策] 执行走法: ${sanResult.san}`);
        setGame(new Chess(cur.fen()));
        setFenHistory(h => [...h, prevFen]);
        setMoveHistory(h => [...h, sanResult.san]);
        setLastMove({ from: sanResult.from, to: sanResult.to });
        setSelectedSquare(null);
        setOptionSquares([]);
      } else {
        const coords = (parsed.move as string).match(/([a-h][1-8])/g);
        if (coords && coords.length >= 2) {
          applyMove({ from: coords[0], to: coords[1], promotion: 'q' });
          addLog(`[决策] 备用坐标: ${coords[0]}-${coords[1]}`);
        } else throw new Error(`无效走法: ${parsed.move}`);
      }
    } catch (e: any) {
      addLog(`[错误] ${e.message}`);
      if (legalMoves.length > 0) {
        const mv = legalMoves[Math.floor(Math.random() * legalMoves.length)];
        applyMove({ from: mv.from, to: mv.to, promotion: mv.promotion });
        addLog(`[备用] 随机走法: ${mv.san}`);
      }
    } finally {
      setIsAiThinking(t => ({ ...t, [side]: false }));
    }
  }, [difficulty, applyMove, addLog]);

  useEffect(() => {
    if (view !== 'game' || gameMode === 'online' || game.isGameOver()) return;
    const turn = game.turn() as 'w' | 'b';
    if (gameMode === 'pvp') return;
    if (gameMode === 'pve' && turn === 'b') {
      runAiMove('b', aiConfigB);
    } else if (gameMode === 'eve') {
      const t = setTimeout(() => runAiMove(turn, turn === 'w' ? aiConfigW : aiConfigB), 300);
      return () => clearTimeout(t);
    }
  }, [game, view]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Local game reset / start ────────────────────────────────────────────────
  const startGame = (mode: GameMode) => {
    setGameMode(mode);
    setGame(new Chess());
    setMoveHistory([]);
    setLastMove(null);
    setFenHistory([]);
    setClocks({ w: CLOCK_INIT, b: CLOCK_INIT });
    setAiLogs([]);
    setSelectedSquare(null);
    setOptionSquares([]);
    setOnlineResult(null);
    setView('game');
  };

  const resetGame = () => {
    setGame(new Chess());
    setMoveHistory([]);
    setLastMove(null);
    setFenHistory([]);
    setClocks({ w: CLOCK_INIT, b: CLOCK_INIT });
    setAiLogs(['棋局已重置，等待落子...']);
    setSelectedSquare(null);
    setOptionSquares([]);
  };

  // ── Online actions ──────────────────────────────────────────────────────────
  const requestPublicRooms = () => {
    setOnlineError('');
    if (socket.connected) {
      socket.emit('get_rooms');
      return;
    }
    socket.connect();
  };

  const goOnlineLobby = () => {
    setPublicRooms([]);
    setOnlineError('');
    setLobbyTab('list');
    setView('online_lobby');
    requestPublicRooms();
  };

  const saveNickname = (n: string) => {
    setNickname(n);
    localStorage.setItem('chess_nickname', n);
  };

  const handleCreateRoom = () => {
    if (!nickname.trim()) return setOnlineError('请先输入昵称');
    if (!socket.connected) {
      setOnlineError('正在连接线上对战服务，请稍后再试');
      socket.connect();
      return;
    }
    setOnlineError('');
    socket.emit('create_room', {
      name: createForm.name,
      password: createForm.password,
      isPublic: createForm.isPublic,
      nickname: nickname.trim(),
    });
  };

  const handleJoinRoom = (roomId: string, password = '') => {
    if (!nickname.trim()) return setOnlineError('请先输入昵称');
    if (!socket.connected) {
      setOnlineError('正在连接线上对战服务，请稍后再试');
      socket.connect();
      return;
    }
    setOnlineError('');
    socket.emit('join_room', { roomId, password, nickname: nickname.trim() });
  };

  const handleResign = () => {
    socket.emit('resign');
  };

  const leaveOnlineGame = () => {
    socket.disconnect();
    setOnlineRoom(null);
    setMyColor(null);
    setOnlineResult(null);
    setOpponentDisconnected(false);
    setView('home');
    setGameMode('pve');
  };

  const copyRoomId = () => {
    if (!onlineRoom) return;
    navigator.clipboard.writeText(onlineRoom.roomId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // ── Helpers ─────────────────────────────────────────────────────────────────
  const boardFlipped = gameMode === 'online' && myColor === 'b';
  const ROWS = boardFlipped ? ['1', '2', '3', '4', '5', '6', '7', '8'] : ['8', '7', '6', '5', '4', '3', '2', '1'];
  const COLS = boardFlipped ? ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'] : ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const boardTheme = BOARD_THEMES.find(theme => theme.id === boardThemeId) ?? BOARD_THEMES[0];
  const lastMoveOwner = moveHistory.length === 0 ? null : (moveHistory.length % 2 === 1 ? 'w' : 'b');
  const isOpponentLastMove = gameMode === 'online'
    ? !!myColor && !!lastMoveOwner && lastMoveOwner !== myColor
    : gameMode === 'pve'
    ? lastMoveOwner === 'b'
    : !!lastMoveOwner;

  const changeBoardTheme = (themeId: BoardThemeId) => {
    setBoardThemeId(themeId);
    localStorage.setItem('chess_board_theme', themeId);
  };

  const changePieceTheme = (themeId: PieceThemeId) => {
    setPieceThemeId(themeId);
    localStorage.setItem('chess_piece_theme', themeId);
  };

  const getPieceAsset = (themeId: PieceThemeId, color: 'w' | 'b', type: string) =>
    `/pieces/${themeId}/${color}${type.toUpperCase()}.svg`;

  const fmt = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  const difficultyLabel = { easy: '简单', medium: '中等', hard: '困难' }[difficulty];
  const difficultyColor = {
    easy: 'text-green-400 border-green-500/30 bg-green-500/10',
    medium: 'text-yellow-400 border-yellow-500/30 bg-yellow-500/10',
    hard: 'text-red-400 border-red-500/30 bg-red-500/10',
  }[difficulty];

  const thinkingAny = isAiThinking.w || isAiThinking.b;
  const gameModeLabel = { pvp: '双人对战', pve: '人机对战', eve: 'AI 对战', online: '线上对战' }[gameMode];

  const onlineTurn = gameMode === 'online' ? game.turn() as 'w' | 'b' : null;
  const isMyTurn = gameMode === 'online' && onlineTurn === myColor;

  // ── Model selector ──────────────────────────────────────────────────────────
  const ModelSelector = ({
    label, config, onChange, models, modelsError, loadingModels, onRefresh,
  }: {
    label: string;
    config: AiConfig;
    onChange: (c: AiConfig) => void;
    models: ModelInfo[];
    modelsError: string | null;
    loadingModels: boolean;
    onRefresh: () => void;
  }) => (
    <div className="space-y-6">
      <div className="text-sm font-black text-slate-300 uppercase tracking-widest border-b border-slate-800 pb-3">
        {label}
      </div>
      <div className="space-y-3">
        <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 uppercase tracking-[0.2em]">
          <Server size={12} /> 引擎类型
        </label>
        <div className="grid grid-cols-3 gap-3">
          {['LM Studio', 'Ollama', 'Custom'].map(p => {
            const key = p.toLowerCase().replace(' ', '-');
            return (
              <button key={p} onClick={() => onChange({ ...config, provider: key })}
                className={`py-3 rounded-xl border-2 font-black text-xs uppercase tracking-widest transition-all ${
                  config.provider === key
                    ? 'border-indigo-600 bg-indigo-600/10 text-white'
                    : 'border-slate-800 bg-slate-950 text-slate-600 hover:text-slate-400 hover:border-slate-700'
                }`}>{p}</button>
            );
          })}
        </div>
      </div>
      <div className="space-y-2">
        <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 uppercase tracking-[0.2em]">
          <Globe size={12} /> 终端地址（含 /v1）
        </label>
        <input type="text" value={config.endpoint}
          onChange={e => onChange({ ...config, endpoint: e.target.value })}
          className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none font-mono text-sm text-indigo-400 transition-colors"
          placeholder="http://localhost:1234/v1"
        />
      </div>
      <div className="space-y-2">
        <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 uppercase tracking-[0.2em]">
          <Lock size={12} /> API 令牌
        </label>
        <input type="password" value={config.apiKey}
          onChange={e => onChange({ ...config, apiKey: e.target.value })}
          className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none font-mono text-sm transition-colors"
          placeholder="通常留空"
        />
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 uppercase tracking-[0.2em]">
            <Cpu size={12} /> 选择模型
          </label>
          <button onClick={onRefresh} disabled={loadingModels}
            className="text-[11px] text-indigo-400 hover:text-indigo-300 font-bold uppercase tracking-wider disabled:opacity-40"
          >{loadingModels ? '加载中...' : '↺ 刷新'}</button>
        </div>
        {modelsError ? (
          <div className="text-red-400 text-xs p-3 bg-red-500/10 border border-red-500/20 rounded-xl">
            连接失败：{modelsError}
            <input type="text" value={config.model}
              onChange={e => onChange({ ...config, model: e.target.value })}
              className="mt-2 w-full bg-slate-950 border border-slate-800 px-3 py-2 rounded-lg outline-none font-mono text-sm text-indigo-400"
              placeholder="手动输入模型名"
            />
          </div>
        ) : models.length > 0 ? (
          <select value={config.model} onChange={e => onChange({ ...config, model: e.target.value })}
            className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none font-mono text-sm text-indigo-400 cursor-pointer"
          >
            <option value="" disabled>选择模型...</option>
            {models.map((m: ModelInfo) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        ) : (
          <input type="text" value={config.model}
            onChange={e => onChange({ ...config, model: e.target.value })}
            className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none font-mono text-sm text-indigo-400"
            placeholder="点击「刷新」或手动输入模型名"
          />
        )}
      </div>
    </div>
  );

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#060606] text-slate-100 flex flex-col items-center p-4 md:p-8 font-sans selection:bg-indigo-500 selection:text-white">

      {/* ── Global header ── */}
      <div className="w-full max-w-6xl flex justify-between items-center mb-10">
        <div className="flex items-center gap-5 group cursor-pointer" onClick={() => {
          if (gameMode === 'online') leaveOnlineGame(); else setView('home');
        }}>
          <div className="p-4 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-[1.5rem] shadow-2xl shadow-indigo-500/30 group-hover:scale-110 transition-transform duration-500">
            <Trophy size={32} className="text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-black tracking-tighter leading-none mb-1">
              GRANDMASTER <span className="text-indigo-500">AI</span>
            </h1>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <p className="text-[10px] font-black text-slate-500 tracking-[0.3em] uppercase">Ready for Checkmate</p>
            </div>
          </div>
        </div>
        <div className="flex gap-3">
          {view !== 'home' && (
            <button
              onClick={() => { if (gameMode === 'online') leaveOnlineGame(); else setView('home'); }}
              className="flex items-center gap-2 px-5 py-3 bg-slate-900 border border-slate-800 rounded-2xl hover:border-slate-700 transition-all text-slate-400 font-bold text-sm"
            >
              <ArrowLeft size={16} /> 主页
            </button>
          )}
          {gameMode !== 'online' && (
            <button
              onClick={() => setView('settings')}
              className="flex items-center gap-3 px-6 py-3 bg-slate-900 border border-slate-800 rounded-2xl hover:border-indigo-500/50 hover:bg-slate-800 transition-all text-white font-black text-sm shadow-2xl group"
            >
              <Settings size={18} className="text-indigo-500 group-hover:rotate-90 transition-transform duration-500" />
              模型设置
            </button>
          )}
        </div>
      </div>

      {/* ══════════════════════════════════════════════
          HOME VIEW
      ══════════════════════════════════════════════ */}
      {view === 'home' && (
        <div className="w-full max-w-3xl flex flex-col items-center gap-10 animate-in fade-in duration-500">
          <div className="text-center">
            <h2 className="text-5xl font-black tracking-tighter mb-3">选择对战模式</h2>
            <p className="text-slate-500 text-sm">选择模式后点击开始，计时器将随游戏启动</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 w-full">
            {/* PVP */}
            <button onClick={() => setGameMode('pvp')}
              className={`relative flex flex-col items-center gap-4 p-8 rounded-3xl border-2 transition-all text-left ${
                gameMode === 'pvp' ? 'border-indigo-500 bg-indigo-500/10 shadow-[0_0_30px_rgba(99,102,241,0.2)]' : 'border-slate-800 bg-slate-900 hover:border-slate-700'
              }`}>
              <div className={`p-4 rounded-2xl ${gameMode === 'pvp' ? 'bg-indigo-600' : 'bg-slate-800'}`}><Users size={32} className="text-white" /></div>
              <div><div className="font-black text-xl mb-2">双人对战</div><div className="text-slate-500 text-sm leading-relaxed">两名玩家在同一设备上轮流落子</div></div>
              {gameMode === 'pvp' && <div className="absolute top-4 right-4 w-3 h-3 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.8)]" />}
            </button>

            {/* PVE */}
            <button onClick={() => setGameMode('pve')}
              className={`relative flex flex-col items-center gap-4 p-8 rounded-3xl border-2 transition-all text-left ${
                gameMode === 'pve' ? 'border-purple-500 bg-purple-500/10 shadow-[0_0_30px_rgba(168,85,247,0.2)]' : 'border-slate-800 bg-slate-900 hover:border-slate-700'
              }`}>
              <div className={`p-4 rounded-2xl ${gameMode === 'pve' ? 'bg-purple-600' : 'bg-slate-800'}`}><Bot size={32} className="text-white" /></div>
              <div><div className="font-black text-xl mb-2">人机对战</div><div className="text-slate-500 text-sm leading-relaxed">白方（你）对阵 AI 黑方</div></div>
              {gameMode === 'pve' && <div className="absolute top-4 right-4 w-3 h-3 rounded-full bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.8)]" />}
            </button>

            {/* EVE */}
            <button onClick={() => setGameMode('eve')}
              className={`relative flex flex-col items-center gap-4 p-8 rounded-3xl border-2 transition-all text-left ${
                gameMode === 'eve' ? 'border-amber-500 bg-amber-500/10 shadow-[0_0_30px_rgba(245,158,11,0.2)]' : 'border-slate-800 bg-slate-900 hover:border-slate-700'
              }`}>
              <div className={`p-4 rounded-2xl ${gameMode === 'eve' ? 'bg-amber-600' : 'bg-slate-800'}`}><Zap size={32} className="text-white" /></div>
              <div><div className="font-black text-xl mb-2">AI 对战</div><div className="text-slate-500 text-sm leading-relaxed">两个 AI 模型自动对弈</div></div>
              {gameMode === 'eve' && <div className="absolute top-4 right-4 w-3 h-3 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.8)]" />}
            </button>

            {/* Online */}
            <button onClick={goOnlineLobby}
              className="relative flex flex-col items-center gap-4 p-8 rounded-3xl border-2 transition-all text-left border-slate-800 bg-slate-900 hover:border-emerald-500/50 hover:bg-emerald-500/5 group">
              <div className="p-4 rounded-2xl bg-slate-800 group-hover:bg-emerald-700 transition-colors"><Wifi size={32} className="text-white" /></div>
              <div><div className="font-black text-xl mb-2">线上对战</div><div className="text-slate-500 text-sm leading-relaxed">创建或加入房间，与他人实时对弈</div></div>
            </button>
          </div>

          {/* Difficulty */}
          <div className="w-full bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="text-[11px] font-black text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
              <Gauge size={13} /> AI 难度（适用于人机 / AI对战）
            </div>
            <div className="grid grid-cols-3 gap-3">
              {(['easy', 'medium', 'hard'] as Difficulty[]).map(d => {
                const label = { easy: '简单', medium: '中等', hard: '困难' }[d];
                const active = difficulty === d;
                const activeStyle = {
                  easy: 'border-green-500 bg-green-500/10 text-green-400',
                  medium: 'border-yellow-500 bg-yellow-500/10 text-yellow-400',
                  hard: 'border-red-500 bg-red-500/10 text-red-400',
                }[d];
                return (
                  <button key={d} onClick={() => setDifficulty(d)}
                    className={`py-3 rounded-xl text-sm font-black uppercase tracking-wide transition-all border-2 ${
                      active ? activeStyle : 'border-slate-800 bg-slate-950 text-slate-600 hover:text-slate-400 hover:border-slate-700'
                    }`}>{label}</button>
                );
              })}
            </div>
          </div>

          <button
            onClick={() => startGame(gameMode)}
            className="w-full py-6 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-[1.5rem] font-black text-2xl shadow-2xl shadow-indigo-500/30 transition-all active:scale-[0.98] tracking-tight"
          >开始游戏</button>
        </div>
      )}

      {/* ══════════════════════════════════════════════
          ONLINE LOBBY
      ══════════════════════════════════════════════ */}
      {view === 'online_lobby' && (
        <div className="w-full max-w-2xl flex flex-col gap-6 animate-in fade-in duration-300">
          {/* Nickname */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
              <Users size={12} /> 你的昵称
            </label>
            <input
              type="text" value={nickname} maxLength={16}
              onChange={e => saveNickname(e.target.value)}
              className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none text-base font-bold transition-colors"
              placeholder="输入昵称（最多16字）"
            />
          </div>

          {/* Error */}
          {onlineError && (
            <div className="px-4 py-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm font-bold">
              {onlineError}
            </div>
          )}

          {/* Tabs */}
          <div className="flex gap-2">
            {(['list', 'create', 'join'] as LobbyTab[]).map(t => {
              const labels = { list: '公开房间', create: '创建房间', join: '加入房间' };
              return (
                <button key={t} onClick={() => { setLobbyTab(t); if (t === 'list') requestPublicRooms(); }}
                  className={`flex-1 py-3 rounded-xl font-black text-sm uppercase tracking-wide transition-all ${
                    lobbyTab === t ? 'bg-indigo-600 text-white' : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
                  }`}>{labels[t]}</button>
              );
            })}
          </div>

          {/* Public room list */}
          {lobbyTab === 'list' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800 flex justify-between items-center">
                <span className="font-black text-slate-300">等待中的房间</span>
                <button onClick={requestPublicRooms} className="text-xs text-indigo-400 font-bold hover:text-indigo-300">↺ 刷新</button>
              </div>
              <div className="divide-y divide-slate-800/60">
                {publicRooms.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-slate-600">
                    <Wifi size={36} className="mb-3 opacity-40" />
                    <p className="text-sm">暂无公开房间，去创建一个吧</p>
                  </div>
                ) : publicRooms.map(r => (
                  <div key={r.roomId} className="flex items-center justify-between px-5 py-4 hover:bg-slate-800/40 transition-colors">
                    <div>
                      <div className="font-bold text-slate-200">{r.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                        <span className="font-mono">{r.roomId}</span>
                        {r.hasPassword && <span className="flex items-center gap-1"><Lock size={10} /> 需要密码</span>}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        if (r.hasPassword) {
                          const pwd = prompt('请输入房间密码') || '';
                          handleJoinRoom(r.roomId, pwd);
                        } else {
                          handleJoinRoom(r.roomId);
                        }
                      }}
                      className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-black text-sm transition-all active:scale-95"
                    >加入</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Create room */}
          {lobbyTab === 'create' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest">房间名称</label>
                <input
                  type="text" value={createForm.name} maxLength={30}
                  onChange={e => setCreateForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none text-sm font-bold transition-colors"
                  placeholder={`${nickname || '玩家'} 的房间`}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1"><Lock size={11} /> 密码（可选）</label>
                <input
                  type="text" value={createForm.password} maxLength={20}
                  onChange={e => setCreateForm(f => ({ ...f, password: e.target.value }))}
                  className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none text-sm font-mono transition-colors"
                  placeholder="留空则无密码"
                />
              </div>
              <div className="flex items-center justify-between p-4 bg-slate-800/40 rounded-xl">
                <span className="text-sm font-bold text-slate-300">公开房间（显示在列表中）</span>
                <button
                  onClick={() => setCreateForm(f => ({ ...f, isPublic: !f.isPublic }))}
                  className={`w-12 h-6 rounded-full transition-all ${createForm.isPublic ? 'bg-indigo-600' : 'bg-slate-700'}`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full mx-0.5 transition-transform ${createForm.isPublic ? 'translate-x-6' : 'translate-x-0'}`} />
                </button>
              </div>
              <button
                onClick={handleCreateRoom}
                className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-2xl font-black text-lg transition-all active:scale-[0.98]"
              >创建并进入房间</button>
            </div>
          )}

          {/* Join by ID */}
          {lobbyTab === 'join' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest">房间号</label>
                <input
                  type="text" value={joinRoomId} maxLength={6}
                  onChange={e => setJoinRoomId(e.target.value.toUpperCase())}
                  className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none text-xl font-mono font-black text-center tracking-[0.3em] transition-colors"
                  placeholder="A3F7K2"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1"><Lock size={11} /> 密码（如有）</label>
                <input
                  type="text" value={joinPassword}
                  onChange={e => setJoinPassword(e.target.value)}
                  className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none text-sm font-mono transition-colors"
                  placeholder="无密码留空"
                />
              </div>
              <button
                onClick={() => handleJoinRoom(joinRoomId, joinPassword)}
                disabled={joinRoomId.length !== 6}
                className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-2xl font-black text-lg transition-all active:scale-[0.98]"
              >加入房间</button>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════
          GAME VIEW  (local + online)
      ══════════════════════════════════════════════ */}
      {view === 'game' && (
        <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left column */}
          <div className="lg:col-span-8 space-y-5">
            {/* Status bar */}
            <div className={`relative overflow-hidden p-4 rounded-2xl bg-slate-900 border border-slate-800 transition-all duration-500 ${
              thinkingAny ? 'ring-2 ring-purple-600/50 shadow-2xl shadow-purple-600/20' : ''
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className={`p-3 rounded-xl transition-all ${
                    gameMode === 'online'
                      ? (isMyTurn ? 'bg-emerald-600' : 'bg-slate-800 text-slate-500')
                      : (thinkingAny ? 'bg-purple-600 animate-pulse' : 'bg-slate-800 text-slate-500')
                  }`}>
                    {gameMode === 'online' ? <Wifi size={22} /> : <Cpu size={22} />}
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-0.5">{gameModeLabel}</div>
                    <div className="font-black text-slate-200 text-base leading-none">
                      {gameMode === 'online'
                        ? (onlineRoom?.status === 'waiting'
                          ? '等待对手加入...'
                          : isMyTurn ? '轮到你了' : '对手思考中...')
                        : gameMode === 'pvp'
                        ? (game.turn() === 'w' ? '白方落子' : '黑方落子')
                        : gameMode === 'pve'
                        ? (game.turn() === 'w' ? '你的回合' : 'AI 思考中…')
                        : (game.turn() === 'w' ? '白方 AI 思考中…' : '黑方 AI 思考中…')}
                    </div>
                  </div>
                </div>

                {/* Clocks */}
                <div className="flex items-center gap-5">
                  {gameMode === 'online' && onlineRoom && (
                    <div className="text-xs text-slate-500 font-mono hidden sm:block">
                      {myColor === 'w' ? '⬜ 白方' : '⬛ 黑方'}
                    </div>
                  )}
                  <div className="text-center">
                    <div className="text-[9px] text-slate-500 uppercase tracking-widest mb-1 flex items-center gap-1 justify-center">
                      <Clock size={9} />
                      {gameMode === 'online'
                        ? (onlineRoom?.black?.nickname || '等待对手')
                        : gameMode === 'eve' ? '白方 AI' : gameMode === 'pve' ? 'AI' : '黑方'}
                    </div>
                    <div className={`font-mono font-black text-xl tabular-nums ${game.turn() === 'b' && !game.isGameOver() && !onlineResult ? 'text-purple-400' : 'text-slate-500'}`}>
                      {fmt(clocks.b)}
                    </div>
                  </div>
                  <div className="text-slate-700 font-black">vs</div>
                  <div className="text-center">
                    <div className="text-[9px] text-slate-500 uppercase tracking-widest mb-1 flex items-center gap-1 justify-center">
                      <Clock size={9} />
                      {gameMode === 'online'
                        ? (onlineRoom?.white?.nickname || '—')
                        : gameMode === 'eve' ? '黑方 AI' : gameMode === 'pve' ? '你' : '白方'}
                    </div>
                    <div className={`font-mono font-black text-xl tabular-nums ${game.turn() === 'w' && !game.isGameOver() && !onlineResult ? 'text-emerald-400' : 'text-slate-500'}`}>
                      {fmt(clocks.w)}
                    </div>
                  </div>
                  {gameMode !== 'online' && (
                    <div className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold border ${difficultyColor}`}>
                      {difficultyLabel}
                    </div>
                  )}
                </div>
              </div>
              {thinkingAny && (
                <div className="absolute bottom-0 left-0 h-0.5 bg-gradient-to-r from-purple-600 to-indigo-600 animate-progress-indefinite w-full" />
              )}
            </div>

            {/* Opponent disconnected banner */}
            {opponentDisconnected && (
              <div className="p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl text-yellow-400 text-sm font-bold text-center animate-pulse">
                对手已断线，等待重连（30秒）...
              </div>
            )}

            {/* Chess board */}
            <div className="relative bg-slate-800 p-2.5 rounded-2xl shadow-[0_32px_64px_-12px_rgba(0,0,0,0.8)] border border-slate-700/50">
              <div className="grid grid-cols-8 border-4 border-slate-900 rounded-lg overflow-hidden shadow-inner">
                {Array.from({ length: 64 }).map((_, idx) => {
                  const r = Math.floor(idx / 8);
                  const c = idx % 8;
                  const sq = `${COLS[c]}${ROWS[r]}`;
                  const piece = game.get(sq as any) as any;
                  const isDark = (r + c) % 2 === 1;
                  const isSelected = selectedSquare === sq;
                  const isOption = optionSquares.includes(sq);
                  const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq);
                  const squareColor = isDark ? boardTheme.dark : boardTheme.light;
                  const coordColor = isDark ? boardTheme.coordinateDark : boardTheme.coordinateLight;
                  const canDragPiece = !!piece && canMovePieceFrom(sq);

                  return (
                    <div
                      key={sq}
                      onClick={() => onSquareClick(sq)}
                      onDragOver={handleSquareDragOver}
                      onDrop={event => handleSquareDrop(event, sq)}
                      className="relative flex items-center justify-center cursor-pointer transition-colors duration-150 aspect-square"
                      style={{ backgroundColor: squareColor }}
                    >
                      {isLast && (
                        <div
                          className="absolute inset-0 z-10 pointer-events-none"
                          style={{
                            backgroundColor: isOpponentLastMove ? boardTheme.opponentLastMove : boardTheme.lastMove,
                            boxShadow: isOpponentLastMove ? `inset 0 0 0 3px ${boardTheme.opponentRing}` : undefined,
                          }}
                        />
                      )}
                      {isSelected && (
                        <div
                          className="absolute inset-0 z-20 pointer-events-none"
                          style={{
                            backgroundColor: boardTheme.selected,
                            boxShadow: 'inset 0 0 0 3px rgba(168, 85, 247, 0.95)',
                          }}
                        />
                      )}
                      {c === 0 && (
                        <span className="absolute top-0.5 left-1 text-[9px] font-bold pointer-events-none z-30" style={{ color: coordColor }}>
                          {ROWS[r]}
                        </span>
                      )}
                      {r === 7 && (
                        <span className="absolute bottom-0.5 right-1 text-[9px] font-bold pointer-events-none z-30" style={{ color: coordColor }}>
                          {COLS[c]}
                        </span>
                      )}
                      {isOption && !piece && (
                        <div className="absolute z-30 w-[30%] h-[30%] rounded-full pointer-events-none" style={{ backgroundColor: boardTheme.option }} />
                      )}
                      {isOption && piece && (
                        <div className="absolute inset-0 z-30 rounded-sm pointer-events-none" style={{ boxShadow: `inset 0 0 0 4px ${boardTheme.capture}` }} />
                      )}
                      {piece && (
                        <span
                          draggable={canDragPiece}
                          onDragStart={event => handlePieceDragStart(event, sq)}
                          onDragEnd={handlePieceDragEnd}
                          className={`relative z-40 flex h-[79%] w-[79%] select-none items-center justify-center transition-transform duration-150 hover:scale-110 ${canDragPiece ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'}`}
                        >
                          <img
                            src={getPieceAsset(pieceThemeId, piece.color as 'w' | 'b', piece.type)}
                            alt=""
                            draggable={false}
                            className="h-full w-full pointer-events-none select-none object-contain drop-shadow-[0_4px_5px_rgba(0,0,0,0.5)]"
                          />
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Waiting for opponent overlay */}
              {gameMode === 'online' && onlineRoom?.status === 'waiting' && (
                <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center rounded-2xl z-50 gap-5">
                  <div className="w-16 h-16 bg-indigo-600 rounded-full flex items-center justify-center animate-pulse">
                    <Wifi size={32} className="text-white" />
                  </div>
                  <div className="text-center">
                    <div className="font-black text-xl mb-1">等待对手加入</div>
                    <div className="text-slate-400 text-sm">将房间号分享给对手</div>
                  </div>
                  <div className="flex items-center gap-3 bg-slate-900 border border-slate-700 px-6 py-3 rounded-2xl">
                    <span className="font-mono font-black text-3xl tracking-[0.3em] text-indigo-400">{onlineRoom.roomId}</span>
                    <button onClick={copyRoomId} className="p-2 hover:bg-slate-700 rounded-xl transition-colors">
                      {copied ? <Check size={18} className="text-emerald-400" /> : <Copy size={18} className="text-slate-400" />}
                    </button>
                  </div>
                </div>
              )}

              {/* Game over overlay */}
              {(game.isGameOver() || onlineResult) && (
                <div className="absolute inset-0 bg-black/80 backdrop-blur-xl flex flex-col items-center justify-center rounded-2xl z-50">
                  <div className="w-24 h-24 bg-indigo-600 rounded-full flex items-center justify-center mb-6 shadow-2xl shadow-indigo-500/40 animate-bounce">
                    <Trophy size={48} className="text-white" />
                  </div>
                  <h2 className="text-5xl font-black mb-3 tracking-tighter">棋局结束</h2>
                  <p className="text-xl text-indigo-400 mb-10 font-bold uppercase tracking-widest">
                    {onlineResult
                      ? (onlineResult.reason === 'resign' ? `${onlineResult.winner === 'white' ? '白方' : '黑方'}胜利（对手认输）`
                        : onlineResult.reason === 'timeout' ? `${onlineResult.winner === 'white' ? '白方' : '黑方'}胜利（超时）`
                        : onlineResult.reason === 'disconnect' ? `${onlineResult.winner === 'white' ? '白方' : '黑方'}胜利（对手断线）`
                        : onlineResult.reason === 'checkmate' ? `${onlineResult.winner === 'white' ? '白方' : '黑方'}胜利（将死）`
                        : '和局')
                      : game.isCheckmate()
                      ? (game.turn() === 'w' ? '黑方胜利！将死！' : '白方胜利！将死！')
                      : game.isDraw() ? '和局' : '游戏结束'}
                  </p>
                  <div className="flex gap-4">
                    {gameMode === 'online' ? (
                      <button onClick={leaveOnlineGame}
                        className="flex items-center gap-2 px-8 py-4 bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700 rounded-2xl font-black transition-all active:scale-95">
                        <LogOut size={18} /> 返回主页
                      </button>
                    ) : (
                      <>
                        <button onClick={resetGame} className="px-8 py-4 bg-white text-black hover:bg-indigo-500 hover:text-white rounded-2xl font-black shadow-2xl transition-all active:scale-95">
                          再来一局
                        </button>
                        <button onClick={() => setView('home')} className="px-8 py-4 bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700 rounded-2xl font-black transition-all active:scale-95">
                          返回主页
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* AI log console — hidden in online mode */}
            {gameMode !== 'online' && (
              <div className="bg-[#0c0c0c] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
                <div className="flex items-center justify-between px-4 py-2 bg-slate-900/50 border-b border-slate-800">
                  <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500 tracking-widest uppercase">
                    <Terminal size={12} className="text-indigo-500" /> AI 推理过程
                  </div>
                  <div className="flex gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-red-500/40" />
                    <div className="w-2 h-2 rounded-full bg-yellow-500/40" />
                    <div className="w-2 h-2 rounded-full bg-green-500/40" />
                  </div>
                </div>
                <div ref={logRef} className="p-4 font-mono text-[12px] h-36 overflow-y-auto text-slate-400 space-y-0.5 custom-scrollbar">
                  <div className="text-indigo-500/70">{'> 初始化模型接口...'}</div>
                  {aiLogs.map((log, i) => (
                    <div key={i} className={`leading-relaxed whitespace-pre-wrap break-all ${
                      log.startsWith('[错误]') ? 'text-red-400'
                      : log.startsWith('[决策]') || log.startsWith('[备用]') ? 'text-emerald-400'
                      : log.startsWith('[响应]') ? 'text-purple-300'
                      : log.startsWith('[网络]') ? 'text-yellow-400'
                      : 'text-slate-400'
                    }`}>{log}</div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right sidebar */}
          <div className="lg:col-span-4 flex flex-col gap-5">
            {/* Online room info */}
            {gameMode === 'online' && onlineRoom && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-slate-500 uppercase tracking-widest mb-1">房间号</div>
                  <div className="font-mono font-black text-xl tracking-widest text-indigo-400">{onlineRoom.roomId}</div>
                </div>
                <div className="flex gap-2">
                  <button onClick={copyRoomId} className="p-2.5 bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors">
                    {copied ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} className="text-slate-400" />}
                  </button>
                  <button onClick={leaveOnlineGame} className="p-2.5 bg-slate-800 hover:bg-red-900/30 hover:border-red-500/30 border border-slate-700 rounded-xl transition-colors">
                    <LogOut size={16} className="text-slate-400 hover:text-red-400" />
                  </button>
                </div>
              </div>
            )}

            {/* Board theme */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <div className="flex items-center gap-3 font-black text-slate-200 tracking-tight mb-3">
                <Settings size={16} className="text-indigo-500" /> 棋盘样式
              </div>
              <div className="grid grid-cols-2 gap-2">
                {BOARD_THEMES.map(theme => {
                  const active = boardThemeId === theme.id;
                  return (
                    <button
                      key={theme.id}
                      onClick={() => changeBoardTheme(theme.id)}
                      className={`flex items-center gap-3 px-3 py-2 rounded-xl border transition-all text-left ${
                        active
                          ? 'border-indigo-500 bg-indigo-500/10 text-white'
                          : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700 hover:text-white'
                      }`}
                    >
                      <span className="grid grid-cols-2 w-8 h-8 rounded-md overflow-hidden border border-black/20 shrink-0">
                        <span style={{ backgroundColor: theme.light }} />
                        <span style={{ backgroundColor: theme.dark }} />
                        <span style={{ backgroundColor: theme.dark }} />
                        <span style={{ backgroundColor: theme.light }} />
                      </span>
                      <span className="text-xs font-black">{theme.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Piece theme */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <div className="flex items-center gap-3 font-black text-slate-200 tracking-tight mb-3">
                <Trophy size={16} className="text-amber-400" /> 棋子样式
              </div>
              <div className="relative" ref={pieceDropdownRef}>
                <button
                  onClick={() => setPieceDropdownOpen(v => !v)}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl border border-amber-400 bg-amber-400/10 text-white transition-all hover:bg-amber-400/15"
                >
                  <span className="grid h-9 w-11 shrink-0 grid-cols-2 overflow-hidden rounded-md border border-black/20">
                    <span className="flex items-center justify-center bg-slate-200">
                      <img src={getPieceAsset(pieceThemeId, 'w', 'k')} alt="" className="h-8 w-8 object-contain" />
                    </span>
                    <span className="flex items-center justify-center bg-slate-500">
                      <img src={getPieceAsset(pieceThemeId, 'b', 'q')} alt="" className="h-8 w-8 object-contain" />
                    </span>
                  </span>
                  <span className="text-xs font-black flex-1 text-left">
                    {PIECE_THEMES.find(t => t.id === pieceThemeId)?.name}
                  </span>
                  <ChevronDown size={15} className={`text-amber-400 transition-transform duration-200 ${pieceDropdownOpen ? 'rotate-180' : ''}`} />
                </button>
                {pieceDropdownOpen && (
                  <div className="absolute z-50 mt-1 w-full bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
                    <div className="max-h-64 overflow-y-auto custom-scrollbar">
                      {PIECE_THEMES.map(theme => {
                        const active = pieceThemeId === theme.id;
                        return (
                          <button
                            key={theme.id}
                            onClick={() => { changePieceTheme(theme.id); setPieceDropdownOpen(false); }}
                            className={`w-full flex items-center gap-3 px-3 py-2 transition-all text-left ${
                              active ? 'bg-amber-400/10 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                            }`}
                          >
                            <span className="grid h-8 w-10 shrink-0 grid-cols-2 overflow-hidden rounded-md border border-black/20">
                              <span className="flex items-center justify-center bg-slate-200">
                                <img src={getPieceAsset(theme.id, 'w', 'k')} alt="" className="h-7 w-7 object-contain" />
                              </span>
                              <span className="flex items-center justify-center bg-slate-500">
                                <img src={getPieceAsset(theme.id, 'b', 'q')} alt="" className="h-7 w-7 object-contain" />
                              </span>
                            </span>
                            <span className="text-xs font-black flex-1">{theme.name}</span>
                            {active && <Check size={13} className="text-amber-400 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Move history */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl flex flex-col overflow-hidden shadow-2xl">
              <div className="p-4 border-b border-slate-800 flex justify-between items-center">
                <div className="flex items-center gap-3 font-black text-slate-200 tracking-tight">
                  <History size={18} className="text-indigo-500" /> 走法记录
                </div>
                <span className="text-[11px] font-mono bg-slate-800 px-3 py-1 rounded-full text-slate-400 border border-slate-700">
                  {moveHistory.length} Moves
                </span>
              </div>
              <div ref={scrollRef} className="overflow-y-auto p-4 space-y-2 custom-scrollbar" style={{ maxHeight: 280 }}>
                {moveHistory.length === 0 ? (
                  <div className="h-28 flex flex-col items-center justify-center text-slate-600 opacity-40">
                    <BrainCircuit size={36} className="mb-3" />
                    <p className="text-xs uppercase tracking-[0.2em] font-bold">等待首步落子</p>
                  </div>
                ) : (
                  moveHistory.reduce((acc: string[][], mv, i) => {
                    if (i % 2 === 0) acc.push([mv]);
                    else acc[acc.length - 1].push(mv);
                    return acc;
                  }, []).map((pair, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center group">
                      <span className="col-span-2 text-[11px] text-slate-600 font-black italic">{idx + 1}.</span>
                      <div className="col-span-5 p-2 bg-slate-800/50 rounded-lg text-sm text-center text-slate-300 font-mono border border-transparent group-hover:border-slate-700 transition-all">
                        {pair[0]}
                      </div>
                      {pair[1] && (
                        <div className="col-span-5 p-2 bg-indigo-600/10 border border-indigo-500/20 rounded-lg text-sm text-center text-indigo-400 font-mono">
                          {pair[1]}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Controls */}
            {gameMode === 'online' ? (
              <button
                onClick={handleResign}
                disabled={!!(onlineRoom?.status !== 'playing' || onlineResult)}
                className="w-full flex flex-col items-center gap-2 p-4 bg-slate-900 border border-slate-800 rounded-2xl hover:bg-red-900/10 hover:border-red-500/30 transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <LogOut size={22} className="text-slate-500" />
                <span className="text-xs font-black uppercase tracking-widest text-slate-500">认输</span>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => {
                    const steps = Math.min(gameMode === 'pvp' ? 1 : 2, fenHistory.length);
                    if (steps === 0) return;
                    const targetFen = fenHistory[fenHistory.length - steps];
                    setGame(new Chess(targetFen));
                    setFenHistory(h => h.slice(0, h.length - steps));
                    setMoveHistory(h => h.slice(0, h.length - steps));
                    setLastMove(null);
                    setSelectedSquare(null);
                    setOptionSquares([]);
                  }}
                  className="group flex flex-col items-center gap-2 p-4 bg-slate-900 border border-slate-800 rounded-2xl hover:bg-slate-800 hover:border-slate-700 transition-all active:scale-95"
                >
                  <ChevronLeft size={22} className="text-slate-500 group-hover:text-indigo-500 transition-colors" />
                  <span className="text-xs font-black uppercase tracking-widest text-slate-500 group-hover:text-slate-200">悔棋</span>
                </button>
                <button
                  onClick={resetGame}
                  className="group flex flex-col items-center gap-2 p-4 bg-slate-900 border border-slate-800 rounded-2xl hover:bg-red-900/10 hover:border-red-500/30 transition-all active:scale-95"
                >
                  <RotateCcw size={22} className="text-slate-500 group-hover:text-red-500 transition-colors" />
                  <span className="text-xs font-black uppercase tracking-widest text-slate-500 group-hover:text-slate-200">重置</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════
          SETTINGS VIEW
      ══════════════════════════════════════════════ */}
      {view === 'settings' && (
        <div className="w-full max-w-2xl space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-[2.5rem] overflow-hidden shadow-[0_64px_128px_-20px_rgba(0,0,0,1)]">
            <div className="p-8 border-b border-slate-800">
              <h2 className="text-2xl font-black tracking-tight mb-1">AI 模型配置中心</h2>
              <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">Connect your local inference engine</p>
            </div>
            <div className="p-8 space-y-10">
              <ModelSelector
                label={gameMode === 'eve' ? '⬛ 黑方 AI（自动对弈黑方）' : '⬛ AI 模型（黑方）'}
                config={aiConfigB}
                onChange={setAiConfigB}
                models={modelsB}
                modelsError={modelsErrorB}
                loadingModels={loadingModelsB}
                onRefresh={() => loadModels(aiConfigB.endpoint, aiConfigB.apiKey, settersB)}
              />
              {gameMode === 'eve' && (
                <div className="border-t border-slate-800 pt-8">
                  <ModelSelector
                    label="⬜ 白方 AI（自动对弈白方）"
                    config={aiConfigW}
                    onChange={setAiConfigW}
                    models={modelsW}
                    modelsError={modelsErrorW}
                    loadingModels={loadingModelsW}
                    onRefresh={() => loadModels(aiConfigW.endpoint, aiConfigW.apiKey, settersW)}
                  />
                </div>
              )}
              {gameMode !== 'eve' && (
                <div className="p-4 bg-slate-800/30 border border-slate-800 rounded-2xl text-[12px] text-slate-500 leading-relaxed">
                  <span className="text-amber-400 font-bold">提示：</span>切换到「AI 对战」模式后，可分别配置白方和黑方的模型。
                </div>
              )}
              <button
                onClick={() => setView(view === 'settings' ? 'home' : 'game')}
                className="w-full py-5 bg-white hover:bg-indigo-600 text-black hover:text-white rounded-[1.5rem] font-black text-xl shadow-2xl transition-all active:scale-[0.98] flex items-center justify-center gap-4 group"
              >
                <Save size={22} className="group-hover:animate-bounce" />保存并返回
              </button>
            </div>
            <div className="bg-indigo-600/5 p-6 text-[11px] text-slate-500 leading-relaxed italic border-t border-slate-800/50">
              <span className="text-indigo-400 font-black uppercase not-italic mr-2">Note:</span>
              确保服务已开启 Server 模式，端点格式：<span className="font-mono text-slate-400 not-italic"> http://host:port/v1</span>
            </div>
          </div>
        </div>
      )}

      <footer className="text-center text-[10px] text-slate-700 py-3 select-none shrink-0">
        Grandmaster Chess &nbsp;v{APP_VERSION}
      </footer>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes progress-indefinite {
          0%   { transform: translateX(-100%); width: 30%; }
          50%  { transform: translateX(50%);   width: 60%; }
          100% { transform: translateX(200%);  width: 30%; }
        }
        .animate-progress-indefinite { animation: progress-indefinite 2s infinite cubic-bezier(0.65,0,0.35,1); }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #334155; }
      ` }} />
    </div>
  );
}
