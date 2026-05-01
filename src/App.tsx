import { useState, useEffect, useCallback, useRef, type DragEvent } from 'react';
import { version as APP_VERSION } from '../package.json';
import { Chess } from 'chess.js';
import type { ModelInfo } from './api/lsStudio';
import { translations, getStoredLang, type Lang, type TKey } from './i18n';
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
type WarmupStatus = 'idle' | 'loading' | 'ready' | 'error';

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
  const [warmupB, setWarmupB] = useState<WarmupStatus>('idle');
  const [warmupW, setWarmupW] = useState<WarmupStatus>('idle');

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

  // Language
  const [lang, setLang] = useState<Lang>(getStoredLang);
  const t = useCallback((key: TKey) => translations[lang][key], [lang]);
  const toggleLang = () => {
    const next: Lang = lang === 'zh' ? 'en' : 'zh';
    setLang(next);
    localStorage.setItem('chess_lang', next);
  };

  // UI state
  const [pieceDropdownOpen, setPieceDropdownOpen] = useState(false);

  // Refs
  const scrollRef = useRef<HTMLDivElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef(game);
  const moveHistoryRef = useRef(moveHistory);
  const pieceDropdownRef = useRef<HTMLDivElement>(null);
  const langRef = useRef<Lang>(lang);
  useEffect(() => { gameRef.current = game; }, [game]);
  useEffect(() => { moveHistoryRef.current = moveHistory; }, [moveHistory]);
  useEffect(() => { langRef.current = lang; }, [lang]);

  // ── Scroll effects ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [moveHistory]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [aiLogs]);

  // Reset warmup badge when user changes the model or endpoint
  useEffect(() => { setWarmupB('idle'); }, [aiConfigB.model, aiConfigB.endpoint]);
  useEffect(() => { setWarmupW('idle'); }, [aiConfigW.model, aiConfigW.endpoint]);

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
      setOnlineError(translations[langRef.current].server_unavailable);
    });

    socket.on('disconnect', (reason) => {
      if (reason !== 'io client disconnect') {
        setOnlineError(translations[langRef.current].server_disconnected);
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

  const warmUpModel = useCallback(async (config: AiConfig, setStatus: React.Dispatch<React.SetStateAction<WarmupStatus>>) => {
    if (!config.model || !config.endpoint) return;
    setStatus('loading');
    console.debug(`[Warmup] ⏳ Probing model "${config.model}" at ${config.endpoint}`);
    const t0 = performance.now();
    try {
      const resp = await fetch(`${config.endpoint}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey || 'lmstudio'}` },
        body: JSON.stringify({ model: config.model, max_tokens: 1, messages: [{ role: 'user', content: 'hi' }] }),
      });
      const ms = (performance.now() - t0).toFixed(0);
      if (resp.ok) {
        console.info(`[Warmup] ✓ "${config.model}" ready in ${ms}ms`);
        setStatus('ready');
      } else {
        console.warn(`[Warmup] ✗ "${config.model}" HTTP ${resp.status} after ${ms}ms`);
        setStatus('error');
      }
    } catch (err) {
      const ms = (performance.now() - t0).toFixed(0);
      console.warn(`[Warmup] ✗ "${config.model}" failed after ${ms}ms`, err);
      setStatus('error');
    }
  }, []);

  // Returns material summary string from FEN
  const getMaterial = (fen: string): string => {
    const board = fen.split(' ')[0];
    const c: Record<string, number> = { P:0,N:0,B:0,R:0,Q:0,p:0,n:0,b:0,r:0,q:0 };
    for (const ch of board) if (ch in c) c[ch]++;
    const wv = c.Q*9+c.R*5+c.B*3+c.N*3+c.P;
    const bv = c.q*9+c.r*5+c.b*3+c.n*3+c.p;
    const diff = wv - bv;
    const adv = diff > 0 ? ` (+${diff} White)` : diff < 0 ? ` (+${Math.abs(diff)} Black)` : ' (equal)';
    return `White: ${c.Q}Q ${c.R}R ${c.B}B ${c.N}N ${c.P}P | Black: ${c.q}Q ${c.r}R ${c.b}B ${c.n}N ${c.p}P${adv}`;
  };

  // Formats move history as PGN string
  const toPgn = (history: string[]): string =>
    history.reduce((pgn, mv, i) => pgn + (i % 2 === 0 ? `${Math.floor(i/2)+1}. ` : '') + mv + ' ', '').trim();

  const runAiMove = useCallback(async (side: 'w' | 'b', config: AiConfig) => {
    if (gameRef.current.isGameOver()) return;
    if (gameRef.current.turn() !== side) return;

    setIsAiThinking(prev => ({ ...prev, [side]: true }));
    setAiLogs([]);

    const current = gameRef.current;
    const legalMoves = current.moves({ verbose: true }) as any[];
    const L = translations[langRef.current];
    const isZh = langRef.current === 'zh';
    const sideLabel = side === 'w' ? 'White' : 'Black';
    addLog(`[${side === 'w' ? L.clock_white_ai : L.clock_black_ai}] ${isZh ? `检测到 ${legalMoves.length} 个合法走法` : `Found ${legalMoves.length} legal moves`}`);

    try {
      // ── Easy: LM is called but given weaker guidance and higher temperature
      if (!config.model) {
        console.group(`🤖 AI [${sideLabel}] ${difficulty} · (no model — random)`);
        addLog(isZh ? '[提示] 未配置模型，使用随机走法' : '[Hint] No model configured — random move');
        await new Promise(r => setTimeout(r, 400 + Math.random() * 400));
        const mv = legalMoves[Math.floor(Math.random() * legalMoves.length)];
        console.info(`[Move] ${mv.san} (random fallback — no model set)`);
        addLog(`${L.ai_log_decision} ${isZh ? '执行' : 'Play'}: ${mv.san}`);
        applyMove({ from: mv.from, to: mv.to, promotion: mv.promotion });
        console.groupEnd();
        return;
      }

      const fen = current.fen();
      const sanList = legalMoves.map((m: any) => m.san).join(', ');
      const pgn = toPgn(moveHistoryRef.current);
      const material = getMaterial(fen);

      // ── Build prompts per difficulty ────────────────────────────────────────
      let systemPrompt: string;
      let userPrompt: string;
      let temperature: number;
      let maxTokens: number;

      if (difficulty === 'easy') {
        temperature = 1.0;
        maxTokens = 64;
        systemPrompt =
          `You are a beginner chess player (around 800–1000 Elo). ` +
          `You know the rules but you don't think far ahead. ` +
          `You tend to make simple, straightforward moves without deep calculation. ` +
          `Avoid complex sacrifices or multi-move tactics. Just pick a move that looks okay at a glance.`;
        userPrompt =
          `You are playing as ${sideLabel}.\n` +
          `Position (FEN): ${fen}\n` +
          `Your legal moves: ${sanList}\n\n` +
          `Pick any reasonable-looking move. Return ONLY: {"move": "<SAN>"}`;

      } else if (difficulty === 'medium') {
        temperature = 0.5;
        maxTokens = 1024;
        systemPrompt =
          `You are a club-level chess player (around 1400–1600 Elo). Follow these principles:\n` +
          `- DEVELOPMENT: Get your knights and bishops out early. Don't move the same piece twice in the opening.\n` +
          `- CENTER: Control the center squares (e4, d4, e5, d5) with pawns and pieces.\n` +
          `- KING SAFETY: Castle early. Don't leave your king in the center.\n` +
          `- AVOID HANGING PIECES: Don't leave pieces where they can be captured for free.\n` +
          `- SIMPLE TACTICS: Look for forks, pins, skewers, and free captures before choosing a move.\n` +
          `- TRADES: Only trade pieces when it clearly benefits you.`;
        userPrompt =
          `You are playing as ${sideLabel}.\n` +
          (pgn ? `Game so far (PGN): ${pgn}\n` : '') +
          `Position (FEN): ${fen}\n` +
          `Material: ${material}\n` +
          `Your legal moves: ${sanList}\n\n` +
          `Choose a principled move that follows good chess fundamentals. Return ONLY: {"move": "<SAN>"}`;

      } else {
        // hard
        temperature = 0.1;
        maxTokens = 4096;
        systemPrompt =
          `You are a grandmaster-level chess engine. Use these principles:\n` +
          `1. TACTICS FIRST: Always check for checks, captures, and threats. Forcing moves take priority.\n` +
          `2. MATERIAL: Never sacrifice material without concrete compensation or a decisive attack.\n` +
          `3. KING SAFETY: Keep your king safe. Actively hunt the opponent's exposed king.\n` +
          `4. PIECE ACTIVITY: Place pieces on their most active squares. Rooks on open/semi-open files, bishops on long diagonals, knights in the center.\n` +
          `5. PAWN STRUCTURE: Avoid isolated, doubled, or backward pawns. Create and advance passed pawns.\n` +
          `6. INITIATIVE: Maintain threats that force your opponent to react rather than play their own plan.\n` +
          `7. ENDGAME: Activate the king, centralise rooks, convert material advantages precisely.`;
        userPrompt =
          `You are playing as ${sideLabel}.\n` +
          (pgn ? `Game history (PGN): ${pgn}\n` : '') +
          `Position (FEN): ${fen}\n` +
          `Material: ${material}\n` +
          `Legal moves: ${sanList}\n\n` +
          `Briefly analyse:\n` +
          `- Immediate threats from both sides?\n` +
          `- Tactical shots (checks, captures, forks, pins)?\n` +
          `- Best strategic plan?\n\n` +
          `Then select the strongest move. Return ONLY: {"move": "<SAN>"}`;
      }

      const t0 = performance.now();
      console.group(`🤖 AI [${sideLabel}] ${difficulty} · ${config.model}`);
      console.debug('[Request]', {
        url: `${config.endpoint}/chat/completions`,
        model: config.model,
        temperature,
        max_tokens: maxTokens,
        fen,
        material,
        legalMoves: legalMoves.length,
        pgn: pgn || '(none)',
        system: systemPrompt,
        user: userPrompt,
      });

      addLog(`[${isZh ? '模型' : 'Model'}] ${config.model}  temp=${temperature}`);
      addLog(`[FEN ] ${fen}`);
      if (pgn) addLog(`[PGN ] ${pgn.slice(0, 100)}${pgn.length > 100 ? '...' : ''}`);
      addLog(`[${isZh ? '物质' : 'Material'}] ${material}`);
      addLog(`[${isZh ? '走法' : 'Moves'}] ${legalMoves.length} ${isZh ? '个候选' : 'candidates'}: ${sanList.slice(0, 80)}${sanList.length > 80 ? '...' : ''}`);
      addLog(`${L.ai_log_network} ${isZh ? '发送请求...' : 'Sending request...'}`);

      const url = `${config.endpoint}/chat/completions`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey || 'lmstudio'}`,
        },
        body: JSON.stringify({
          model: config.model,
          temperature,
          max_tokens: maxTokens,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });

      const elapsed = (performance.now() - t0).toFixed(0);
      if (!resp.ok) {
        console.warn(`[Response] HTTP ${resp.status} after ${elapsed}ms`);
        throw new Error(`HTTP ${resp.status}`);
      }
      const data = await resp.json();
      const msg = data?.choices?.[0]?.message ?? {};
      const finishReason = data?.choices?.[0]?.finish_reason;
      console.debug(`[Response] ${resp.status} in ${elapsed}ms`, {
        finish_reason: finishReason,
        content: msg.content,
        reasoning_content: msg.reasoning_content,
        usage: data?.usage,
      });

      // Reasoning models (e.g. Gemma-4, QwQ) put output in reasoning_content when content is empty
      const content: string = (msg.content || msg.reasoning_content || '').trim();
      if (!msg.content && msg.reasoning_content) {
        console.info('[CoT] Reasoning model — output read from reasoning_content');
        addLog(isZh ? '[思维链] 检测到 reasoning 模型' : '[CoT] Reasoning model detected');
      }
      if (finishReason === 'length') {
        console.warn(`[Response] finish_reason=length — max_tokens (${maxTokens}) may be too small`);
      }
      addLog(`${L.ai_log_response} ${content.slice(0, 200)}${content.length > 200 ? '...' : ''}`);

      const cleaned = content.replace(/```json/g, '').replace(/```/g, '').trim();
      let parsed: any = null;
      try { parsed = JSON.parse(cleaned); }
      catch { const m = cleaned.match(/\{[\s\S]*?\}/); if (m) parsed = JSON.parse(m[0]); }

      if (!parsed?.move) throw new Error(isZh ? '无法解析模型响应' : 'Cannot parse model response');

      const cur = gameRef.current;
      const prevFen = cur.fen();
      const sanResult = cur.move(parsed.move);
      if (sanResult) {
        console.info(`[Move] ${sanResult.san}`);
        addLog(`${L.ai_log_decision} ${isZh ? '执行走法' : 'Play'}: ${sanResult.san}`);
        setGame(new Chess(cur.fen()));
        setFenHistory(h => [...h, prevFen]);
        setMoveHistory(h => [...h, sanResult.san]);
        setLastMove({ from: sanResult.from, to: sanResult.to });
        setSelectedSquare(null);
        setOptionSquares([]);
      } else {
        const coords = (parsed.move as string).match(/([a-h][1-8])/g);
        if (coords && coords.length >= 2) {
          console.warn(`[Move] SAN "${parsed.move}" invalid — falling back to coords ${coords[0]}-${coords[1]}`);
          applyMove({ from: coords[0], to: coords[1], promotion: 'q' });
          addLog(`${L.ai_log_fallback} ${isZh ? '备用坐标' : 'Fallback coords'}: ${coords[0]}-${coords[1]}`);
        } else throw new Error(`${isZh ? '无效走法' : 'Invalid move'}: ${parsed.move}`);
      }
    } catch (e: any) {
      console.error('[Error]', e);
      addLog(`${L.ai_log_error} ${e.message}`);
      if (legalMoves.length > 0) {
        const mv = legalMoves[Math.floor(Math.random() * legalMoves.length)];
        console.warn(`[Fallback] random move: ${mv.san}`);
        applyMove({ from: mv.from, to: mv.to, promotion: mv.promotion });
        addLog(`${L.ai_log_fallback} ${isZh ? '随机走法' : 'Random move'}: ${mv.san}`);
      }
    } finally {
      console.groupEnd();
      setIsAiThinking(prev => ({ ...prev, [side]: false }));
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
    setAiLogs([langRef.current === 'zh' ? '棋局已重置，等待落子...' : 'Board reset — awaiting first move...']);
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
    if (!nickname.trim()) return setOnlineError(t('enter_nickname_first'));
    if (!socket.connected) {
      setOnlineError(t('connecting_retry'));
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
    if (!nickname.trim()) return setOnlineError(t('enter_nickname_first'));
    if (!socket.connected) {
      setOnlineError(t('connecting_retry'));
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

  const difficultyLabel = { easy: t('difficulty_easy'), medium: t('difficulty_medium'), hard: t('difficulty_hard') }[difficulty];
  const difficultyColor = {
    easy: 'text-green-400 border-green-500/30 bg-green-500/10',
    medium: 'text-yellow-400 border-yellow-500/30 bg-yellow-500/10',
    hard: 'text-red-400 border-red-500/30 bg-red-500/10',
  }[difficulty];

  const thinkingAny = isAiThinking.w || isAiThinking.b;
  const gameModeLabel = { pvp: t('label_pvp'), pve: t('label_pve'), eve: t('label_eve'), online: t('label_online') }[gameMode];

  const onlineTurn = gameMode === 'online' ? game.turn() as 'w' | 'b' : null;
  const isMyTurn = gameMode === 'online' && onlineTurn === myColor;

  // ── Model selector ──────────────────────────────────────────────────────────
  const ModelSelector = ({
    label, config, onChange, models, modelsError, loadingModels, onRefresh, warmupStatus,
  }: {
    label: string;
    config: AiConfig;
    onChange: (c: AiConfig) => void;
    models: ModelInfo[];
    modelsError: string | null;
    loadingModels: boolean;
    onRefresh: () => void;
    warmupStatus: WarmupStatus;
  }) => (
    <div className="space-y-6">
      <div className="text-sm font-black text-slate-300 uppercase tracking-widest border-b border-slate-800 pb-3 flex items-center justify-between">
        <span>{label}</span>
        {warmupStatus === 'loading' && (
          <span className="text-[11px] font-bold text-yellow-400 animate-pulse normal-case tracking-normal">
            ⏳ {lang === 'zh' ? '模型加载中...' : 'Loading model...'}
          </span>
        )}
        {warmupStatus === 'ready' && (
          <span className="text-[11px] font-bold text-emerald-400 normal-case tracking-normal">
            ✓ {lang === 'zh' ? '模型就绪' : 'Model ready'}
          </span>
        )}
        {warmupStatus === 'error' && (
          <span className="text-[11px] font-bold text-red-400 normal-case tracking-normal">
            ✗ {lang === 'zh' ? '连接失败' : 'Connection failed'}
          </span>
        )}
      </div>
      <div className="space-y-3">
        <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 uppercase tracking-[0.2em]">
          <Server size={12} /> {t('engine_type')}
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
          <Globe size={12} /> {t('endpoint_label')}
        </label>
        <input type="text" value={config.endpoint}
          onChange={e => onChange({ ...config, endpoint: e.target.value })}
          className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none font-mono text-sm text-indigo-400 transition-colors"
          placeholder="http://localhost:1234/v1"
        />
      </div>
      <div className="space-y-2">
        <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 uppercase tracking-[0.2em]">
          <Lock size={12} /> {t('api_token_label')}
        </label>
        <input type="password" value={config.apiKey}
          onChange={e => onChange({ ...config, apiKey: e.target.value })}
          className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none font-mono text-sm transition-colors"
          placeholder={t('api_token_placeholder')}
        />
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 uppercase tracking-[0.2em]">
            <Cpu size={12} /> {t('model_label')}
          </label>
          <button onClick={onRefresh} disabled={loadingModels}
            className="text-[11px] text-indigo-400 hover:text-indigo-300 font-bold uppercase tracking-wider disabled:opacity-40"
          >{loadingModels ? t('loading') : t('refresh_models')}</button>
        </div>
        {modelsError ? (
          <div className="text-red-400 text-xs p-3 bg-red-500/10 border border-red-500/20 rounded-xl">
            {t('connect_failed')}{modelsError}
            <input type="text" value={config.model}
              onChange={e => onChange({ ...config, model: e.target.value })}
              className="mt-2 w-full bg-slate-950 border border-slate-800 px-3 py-2 rounded-lg outline-none font-mono text-sm text-indigo-400"
              placeholder={t('manual_model_placeholder')}
            />
          </div>
        ) : models.length > 0 ? (
          <select value={config.model} onChange={e => onChange({ ...config, model: e.target.value })}
            className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none font-mono text-sm text-indigo-400 cursor-pointer"
          >
            <option value="" disabled>{t('select_model_placeholder')}</option>
            {models.map((m: ModelInfo) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        ) : (
          <input type="text" value={config.model}
            onChange={e => onChange({ ...config, model: e.target.value })}
            className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none font-mono text-sm text-indigo-400"
            placeholder={t('click_refresh_placeholder')}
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
        <div className="flex items-center gap-3 sm:gap-5 group cursor-pointer" onClick={() => {
          if (gameMode === 'online') leaveOnlineGame(); else setView('home');
        }}>
          <div className="p-3 sm:p-4 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-[1.25rem] sm:rounded-[1.5rem] shadow-2xl shadow-indigo-500/30 group-hover:scale-110 transition-transform duration-500">
            <Trophy size={24} className="sm:hidden text-white" />
            <Trophy size={32} className="hidden sm:block text-white" />
          </div>
          <div>
            <h1 className="text-xl sm:text-3xl font-black tracking-tighter leading-none mb-1">
              GRANDMASTER <span className="text-indigo-500">AI</span>
            </h1>
            <div className="hidden sm:flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <p className="text-[10px] font-black text-slate-500 tracking-[0.3em] uppercase">Ready for Checkmate</p>
            </div>
          </div>
        </div>
        <div className="flex gap-2 sm:gap-3">
          {view !== 'home' && (
            <button
              onClick={() => { if (gameMode === 'online') leaveOnlineGame(); else setView('home'); }}
              className="flex items-center gap-2 px-3 sm:px-5 py-3 bg-slate-900 border border-slate-800 rounded-2xl hover:border-slate-700 transition-all text-slate-400 font-bold text-sm"
            >
              <ArrowLeft size={16} />
              <span className="hidden sm:inline">{t('nav_home')}</span>
            </button>
          )}
          {gameMode !== 'online' && (
            <button
              onClick={() => setView('settings')}
              className="flex items-center gap-2 sm:gap-3 px-3 sm:px-6 py-3 bg-slate-900 border border-slate-800 rounded-2xl hover:border-indigo-500/50 hover:bg-slate-800 transition-all text-white font-black text-sm shadow-2xl group"
            >
              <Settings size={18} className="text-indigo-500 group-hover:rotate-90 transition-transform duration-500" />
              <span className="hidden sm:inline">{t('nav_settings')}</span>
            </button>
          )}
          <button
            onClick={toggleLang}
            className="px-3 sm:px-4 py-3 bg-slate-900 border border-slate-800 rounded-2xl hover:border-slate-700 transition-all text-slate-400 hover:text-white font-black text-xs tracking-widest"
          >{lang === 'zh' ? 'EN' : '中'}</button>
        </div>
      </div>

      {/* ══════════════════════════════════════════════
          HOME VIEW
      ══════════════════════════════════════════════ */}
      {view === 'home' && (
        <div className="w-full max-w-3xl flex flex-col items-center gap-10 animate-in fade-in duration-500">
          <div className="text-center">
            <h2 className="text-5xl font-black tracking-tighter mb-3">{t('choose_mode')}</h2>
            <p className="text-slate-500 text-sm">{t('choose_mode_sub')}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 w-full">
            {/* PVP */}
            <button onClick={() => setGameMode('pvp')}
              className={`relative flex flex-col items-center gap-4 p-8 rounded-3xl border-2 transition-all text-left ${
                gameMode === 'pvp' ? 'border-indigo-500 bg-indigo-500/10 shadow-[0_0_30px_rgba(99,102,241,0.2)]' : 'border-slate-800 bg-slate-900 hover:border-slate-700'
              }`}>
              <div className={`p-4 rounded-2xl ${gameMode === 'pvp' ? 'bg-indigo-600' : 'bg-slate-800'}`}><Users size={32} className="text-white" /></div>
              <div><div className="font-black text-xl mb-2">{t('mode_pvp')}</div><div className="text-slate-500 text-sm leading-relaxed">{t('mode_pvp_desc')}</div></div>
              {gameMode === 'pvp' && <div className="absolute top-4 right-4 w-3 h-3 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.8)]" />}
            </button>

            {/* PVE */}
            <button onClick={() => setGameMode('pve')}
              className={`relative flex flex-col items-center gap-4 p-8 rounded-3xl border-2 transition-all text-left ${
                gameMode === 'pve' ? 'border-purple-500 bg-purple-500/10 shadow-[0_0_30px_rgba(168,85,247,0.2)]' : 'border-slate-800 bg-slate-900 hover:border-slate-700'
              }`}>
              <div className={`p-4 rounded-2xl ${gameMode === 'pve' ? 'bg-purple-600' : 'bg-slate-800'}`}><Bot size={32} className="text-white" /></div>
              <div><div className="font-black text-xl mb-2">{t('mode_pve')}</div><div className="text-slate-500 text-sm leading-relaxed">{t('mode_pve_desc')}</div></div>
              {gameMode === 'pve' && <div className="absolute top-4 right-4 w-3 h-3 rounded-full bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.8)]" />}
            </button>

            {/* EVE */}
            <button onClick={() => setGameMode('eve')}
              className={`relative flex flex-col items-center gap-4 p-8 rounded-3xl border-2 transition-all text-left ${
                gameMode === 'eve' ? 'border-amber-500 bg-amber-500/10 shadow-[0_0_30px_rgba(245,158,11,0.2)]' : 'border-slate-800 bg-slate-900 hover:border-slate-700'
              }`}>
              <div className={`p-4 rounded-2xl ${gameMode === 'eve' ? 'bg-amber-600' : 'bg-slate-800'}`}><Zap size={32} className="text-white" /></div>
              <div><div className="font-black text-xl mb-2">{t('mode_eve')}</div><div className="text-slate-500 text-sm leading-relaxed">{t('mode_eve_desc')}</div></div>
              {gameMode === 'eve' && <div className="absolute top-4 right-4 w-3 h-3 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.8)]" />}
            </button>

            {/* Online */}
            <button onClick={goOnlineLobby}
              className="relative flex flex-col items-center gap-4 p-8 rounded-3xl border-2 transition-all text-left border-slate-800 bg-slate-900 hover:border-emerald-500/50 hover:bg-emerald-500/5 group">
              <div className="p-4 rounded-2xl bg-slate-800 group-hover:bg-emerald-700 transition-colors"><Wifi size={32} className="text-white" /></div>
              <div><div className="font-black text-xl mb-2">{t('mode_online')}</div><div className="text-slate-500 text-sm leading-relaxed">{t('mode_online_desc')}</div></div>
            </button>
          </div>

          {/* Difficulty */}
          <div className="w-full bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="text-[11px] font-black text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
              <Gauge size={13} /> {t('ai_difficulty')}
            </div>
            <div className="grid grid-cols-3 gap-3">
              {(['easy', 'medium', 'hard'] as Difficulty[]).map(d => {
                const label = { easy: t('difficulty_easy'), medium: t('difficulty_medium'), hard: t('difficulty_hard') }[d];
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
          >{t('start_game')}</button>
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
              <Users size={12} /> {t('your_nickname')}
            </label>
            <input
              type="text" value={nickname} maxLength={16}
              onChange={e => saveNickname(e.target.value)}
              className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none text-base font-bold transition-colors"
              placeholder={t('nickname_placeholder')}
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
            {(['list', 'create', 'join'] as LobbyTab[]).map(tab => {
              const labels = { list: t('tab_list'), create: t('tab_create'), join: t('tab_join') };
              return (
                <button key={tab} onClick={() => { setLobbyTab(tab); if (tab === 'list') requestPublicRooms(); }}
                  className={`flex-1 py-3 rounded-xl font-black text-sm uppercase tracking-wide transition-all ${
                    lobbyTab === tab ? 'bg-indigo-600 text-white' : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
                  }`}>{labels[tab]}</button>
              );
            })}
          </div>

          {/* Public room list */}
          {lobbyTab === 'list' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800 flex justify-between items-center">
                <span className="font-black text-slate-300">{t('waiting_rooms')}</span>
                <button onClick={requestPublicRooms} className="text-xs text-indigo-400 font-bold hover:text-indigo-300">{t('refresh')}</button>
              </div>
              <div className="divide-y divide-slate-800/60">
                {publicRooms.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-slate-600">
                    <Wifi size={36} className="mb-3 opacity-40" />
                    <p className="text-sm">{t('no_rooms')}</p>
                  </div>
                ) : publicRooms.map(r => (
                  <div key={r.roomId} className="flex items-center justify-between px-5 py-4 hover:bg-slate-800/40 transition-colors">
                    <div>
                      <div className="font-bold text-slate-200">{r.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                        <span className="font-mono">{r.roomId}</span>
                        {r.hasPassword && <span className="flex items-center gap-1"><Lock size={10} /> {t('needs_password')}</span>}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        if (r.hasPassword) {
                          const pwd = prompt(t('enter_password_prompt')) || '';
                          handleJoinRoom(r.roomId, pwd);
                        } else {
                          handleJoinRoom(r.roomId);
                        }
                      }}
                      className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-black text-sm transition-all active:scale-95"
                    >{t('join_btn')}</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Create room */}
          {lobbyTab === 'create' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest">{t('room_name_label')}</label>
                <input
                  type="text" value={createForm.name} maxLength={30}
                  onChange={e => setCreateForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none text-sm font-bold transition-colors"
                  placeholder={`${nickname || (lang === 'zh' ? '玩家' : 'Player')}${t('room_name_placeholder_suffix')}`}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1"><Lock size={11} /> {t('password_optional')}</label>
                <input
                  type="text" value={createForm.password} maxLength={20}
                  onChange={e => setCreateForm(f => ({ ...f, password: e.target.value }))}
                  className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none text-sm font-mono transition-colors"
                  placeholder={t('password_empty_placeholder')}
                />
              </div>
              <div className="flex items-center justify-between p-4 bg-slate-800/40 rounded-xl">
                <span className="text-sm font-bold text-slate-300">{t('public_room_label')}</span>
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
              >{t('create_and_enter')}</button>
            </div>
          )}

          {/* Join by ID */}
          {lobbyTab === 'join' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest">{t('room_id_label')}</label>
                <input
                  type="text" value={joinRoomId} maxLength={6}
                  onChange={e => setJoinRoomId(e.target.value.toUpperCase())}
                  className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none text-xl font-mono font-black text-center tracking-[0.3em] transition-colors"
                  placeholder="A3F7K2"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1"><Lock size={11} /> {t('password_if_any')}</label>
                <input
                  type="text" value={joinPassword}
                  onChange={e => setJoinPassword(e.target.value)}
                  className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none text-sm font-mono transition-colors"
                  placeholder={t('password_leave_empty')}
                />
              </div>
              <button
                onClick={() => handleJoinRoom(joinRoomId, joinPassword)}
                disabled={joinRoomId.length !== 6}
                className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-2xl font-black text-lg transition-all active:scale-[0.98]"
              >{t('join_room_btn')}</button>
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
                          ? t('status_waiting')
                          : isMyTurn ? t('status_your_turn') : t('status_opponent_thinking'))
                        : gameMode === 'pvp'
                        ? (game.turn() === 'w' ? t('status_white_move') : t('status_black_move'))
                        : gameMode === 'pve'
                        ? (game.turn() === 'w' ? t('status_your_round') : t('status_ai_thinking'))
                        : (game.turn() === 'w' ? t('status_white_ai_thinking') : t('status_black_ai_thinking'))}
                    </div>
                  </div>
                </div>

                {/* Clocks */}
                <div className="flex items-center gap-5">
                  {gameMode === 'online' && onlineRoom && (
                    <div className="text-xs text-slate-500 font-mono hidden sm:block">
                      {myColor === 'w' ? t('side_white') : t('side_black')}
                    </div>
                  )}
                  <div className="text-center">
                    <div className="text-[9px] text-slate-500 uppercase tracking-widest mb-1 flex items-center gap-1 justify-center">
                      <Clock size={9} />
                      {gameMode === 'online'
                        ? (onlineRoom?.black?.nickname || t('clock_waiting'))
                        : gameMode === 'eve' ? t('clock_white_ai') : gameMode === 'pve' ? t('clock_ai') : t('clock_black')}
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
                        : gameMode === 'eve' ? t('clock_black_ai') : gameMode === 'pve' ? t('clock_you') : t('clock_white')}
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
                {t('opponent_disconnected')}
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
                    <div className="font-black text-xl mb-1">{t('overlay_waiting_title')}</div>
                    <div className="text-slate-400 text-sm">{t('overlay_waiting_sub')}</div>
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
                  <h2 className="text-5xl font-black mb-3 tracking-tighter">{t('game_over_title')}</h2>
                  <p className="text-xl text-indigo-400 mb-10 font-bold uppercase tracking-widest">
                    {onlineResult
                      ? (() => {
                          const w = onlineResult.winner === 'white' ? t('winner_white') : t('winner_black');
                          if (onlineResult.reason === 'resign') return `${w}${t('result_resign_suffix')}`;
                          if (onlineResult.reason === 'timeout') return `${w}${t('result_timeout_suffix')}`;
                          if (onlineResult.reason === 'disconnect') return `${w}${t('result_disconnect_suffix')}`;
                          if (onlineResult.reason === 'checkmate') return `${w}${t('result_checkmate_suffix')}`;
                          return t('result_draw');
                        })()
                      : game.isCheckmate()
                      ? (game.turn() === 'w' ? t('result_black_checkmate') : t('result_white_checkmate'))
                      : game.isDraw() ? t('result_draw') : t('result_game_end')}
                  </p>
                  <div className="flex gap-4">
                    {gameMode === 'online' ? (
                      <button onClick={leaveOnlineGame}
                        className="flex items-center gap-2 px-8 py-4 bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700 rounded-2xl font-black transition-all active:scale-95">
                        <LogOut size={18} /> {t('btn_return_home')}
                      </button>
                    ) : (
                      <>
                        <button onClick={resetGame} className="px-8 py-4 bg-white text-black hover:bg-indigo-500 hover:text-white rounded-2xl font-black shadow-2xl transition-all active:scale-95">
                          {t('btn_play_again')}
                        </button>
                        <button onClick={() => setView('home')} className="px-8 py-4 bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700 rounded-2xl font-black transition-all active:scale-95">
                          {t('btn_return_home')}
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
                    <Terminal size={12} className="text-indigo-500" /> {t('ai_reasoning')}
                  </div>
                  <div className="flex gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-red-500/40" />
                    <div className="w-2 h-2 rounded-full bg-yellow-500/40" />
                    <div className="w-2 h-2 rounded-full bg-green-500/40" />
                  </div>
                </div>
                <div ref={logRef} className="p-4 font-mono text-[12px] h-36 overflow-y-auto text-slate-400 space-y-0.5 custom-scrollbar">
                  <div className="text-indigo-500/70">{t('ai_init')}</div>
                  {aiLogs.map((log, i) => (
                    <div key={i} className={`leading-relaxed whitespace-pre-wrap break-all ${
                      log.startsWith('[错误]') || log.startsWith('[Error]') ? 'text-red-400'
                      : log.startsWith('[决策]') || log.startsWith('[Move]') || log.startsWith('[备用]') || log.startsWith('[Fallback]') ? 'text-emerald-400'
                      : log.startsWith('[响应]') || log.startsWith('[Response]') ? 'text-purple-300'
                      : log.startsWith('[网络]') || log.startsWith('[Network]') ? 'text-yellow-400'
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
                  <div className="text-[10px] text-slate-500 uppercase tracking-widest mb-1">{t('room_id_label')}</div>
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
                <Settings size={16} className="text-indigo-500" /> {t('board_style')}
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
                      <span className="text-xs font-black">{t(`board_${theme.id}` as TKey)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Piece theme */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <div className="flex items-center gap-3 font-black text-slate-200 tracking-tight mb-3">
                <Trophy size={16} className="text-amber-400" /> {t('piece_style')}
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
                  <History size={18} className="text-indigo-500" /> {t('move_history_title')}
                </div>
                <span className="text-[11px] font-mono bg-slate-800 px-3 py-1 rounded-full text-slate-400 border border-slate-700">
                  {moveHistory.length} Moves
                </span>
              </div>
              <div ref={scrollRef} className="overflow-y-auto p-4 space-y-2 custom-scrollbar" style={{ maxHeight: 280 }}>
                {moveHistory.length === 0 ? (
                  <div className="h-28 flex flex-col items-center justify-center text-slate-600 opacity-40">
                    <BrainCircuit size={36} className="mb-3" />
                    <p className="text-xs uppercase tracking-[0.2em] font-bold">{t('no_moves_yet')}</p>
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
                <span className="text-xs font-black uppercase tracking-widest text-slate-500">{t('btn_resign')}</span>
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
                  <span className="text-xs font-black uppercase tracking-widest text-slate-500 group-hover:text-slate-200">{t('btn_undo')}</span>
                </button>
                <button
                  onClick={resetGame}
                  className="group flex flex-col items-center gap-2 p-4 bg-slate-900 border border-slate-800 rounded-2xl hover:bg-red-900/10 hover:border-red-500/30 transition-all active:scale-95"
                >
                  <RotateCcw size={22} className="text-slate-500 group-hover:text-red-500 transition-colors" />
                  <span className="text-xs font-black uppercase tracking-widest text-slate-500 group-hover:text-slate-200">{t('btn_reset')}</span>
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
              <h2 className="text-2xl font-black tracking-tight mb-1">{t('settings_title')}</h2>
              <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">Connect your local inference engine</p>
            </div>
            <div className="p-8 space-y-10">
              <ModelSelector
                label={gameMode === 'eve' ? t('settings_black_eve') : t('settings_black')}
                config={aiConfigB}
                onChange={setAiConfigB}
                models={modelsB}
                modelsError={modelsErrorB}
                loadingModels={loadingModelsB}
                onRefresh={() => loadModels(aiConfigB.endpoint, aiConfigB.apiKey, settersB)}
                warmupStatus={warmupB}
              />
              {gameMode === 'eve' && (
                <div className="border-t border-slate-800 pt-8">
                  <ModelSelector
                    label={t('settings_white_eve')}
                    config={aiConfigW}
                    onChange={setAiConfigW}
                    models={modelsW}
                    modelsError={modelsErrorW}
                    loadingModels={loadingModelsW}
                    onRefresh={() => loadModels(aiConfigW.endpoint, aiConfigW.apiKey, settersW)}
                    warmupStatus={warmupW}
                  />
                </div>
              )}
              {gameMode !== 'eve' && (
                <div className="p-4 bg-slate-800/30 border border-slate-800 rounded-2xl text-[12px] text-slate-500 leading-relaxed">
                  <span className="text-amber-400 font-bold">{t('settings_hint_label')}</span>{t('settings_eve_hint')}
                </div>
              )}
              <button
                onClick={() => {
                  warmUpModel(aiConfigB, setWarmupB);
                  if (gameMode === 'eve') warmUpModel(aiConfigW, setWarmupW);
                  setView(view === 'settings' ? 'home' : 'game');
                }}
                className="w-full py-5 bg-white hover:bg-indigo-600 text-black hover:text-white rounded-[1.5rem] font-black text-xl shadow-2xl transition-all active:scale-[0.98] flex items-center justify-center gap-4 group"
              >
                <Save size={22} className="group-hover:animate-bounce" />{t('settings_save')}
              </button>
            </div>
            <div className="bg-indigo-600/5 p-6 text-[11px] text-slate-500 leading-relaxed italic border-t border-slate-800/50">
              <span className="text-indigo-400 font-black uppercase not-italic mr-2">Note:</span>
              {t('settings_note')}<span className="font-mono text-slate-400 not-italic"> http://host:port/v1</span>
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
