import { useState, useEffect, useCallback, useRef, type DragEvent } from 'react';
import { Chess } from 'chess.js';
import { socket } from '../socket';
import { translations, type Lang } from '../i18n';
import {
  CLOCK_INIT, BOARD_THEMES, getStoredBoardTheme, getStoredPieceTheme,
  type View, type GameMode, type LobbyTab, type AiConfig,
  type OnlineRoom, type RoomSummary, type BoardThemeId, type PieceThemeId,
} from '../types';

export function useGameSession(langRef: React.MutableRefObject<Lang>) {
  const [view, setView] = useState<View>('home');
  const [gameMode, setGameMode] = useState<GameMode>('pve');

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

  const [isAiThinkingExternal, setIsAiThinkingExternal] = useState<{ w: boolean; b: boolean }>({ w: false, b: false });

  const [nickname, setNickname] = useState(() => localStorage.getItem('chess_nickname') || '');
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoom | null>(null);
  const [myColor, setMyColor] = useState<'w' | 'b' | null>(null);
  const [isSpectating, setIsSpectating] = useState(false);
  const [spectatorCount, setSpectatorCount] = useState(0);
  const [publicRooms, setPublicRooms] = useState<RoomSummary[]>([]);
  const [onlineError, setOnlineError] = useState('');
  const [onlineResult, setOnlineResult] = useState<{ reason: string; winner: string | null } | null>(null);
  const [lobbyTab, setLobbyTab] = useState<LobbyTab>('list');
  const [createForm, setCreateForm] = useState({ name: '', password: '', isPublic: true });
  const [joinRoomId, setJoinRoomId] = useState('');
  const [joinPassword, setJoinPassword] = useState('');
  const [copied, setCopied] = useState(false);
  const [opponentDisconnected, setOpponentDisconnected] = useState(false);

  const gameRef = useRef(game);
  const moveHistoryRef = useRef(moveHistory);
  useEffect(() => { gameRef.current = game; }, [game]);
  useEffect(() => { moveHistoryRef.current = moveHistory; }, [moveHistory]);

  // ── Clock ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (view !== 'game' || gameMode === 'online' || game.isGameOver()) return;
    const side = game.turn() as 'w' | 'b';
    const id = setInterval(() => {
      setClocks(c => ({ ...c, [side]: Math.max(0, c[side] - 1) }));
    }, 1000);
    return () => clearInterval(id);
  }, [view, game, gameMode]);

  // ── Socket ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    socket.on('connect', () => {
      setOnlineError('');
      socket.emit('get_rooms');
    });

    socket.on('connect_error', () => {
      setOnlineError(translations[langRef.current!].server_unavailable);
    });

    socket.on('disconnect', (reason) => {
      if (reason !== 'io client disconnect') {
        setOnlineError(translations[langRef.current!].server_disconnected);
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

    socket.on('player_disconnected', () => setOpponentDisconnected(true));
    socket.on('player_reconnected', () => setOpponentDisconnected(false));

    socket.on('watch_joined', ({ room, spectatorCount: count }: { room: OnlineRoom; spectatorCount: number }) => {
      setOnlineRoom({ ...room, spectatorCount: count });
      setMyColor(null);
      setIsSpectating(true);
      setSpectatorCount(count);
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

    socket.on('spectator_count', ({ count }: { count: number }) => {
      setSpectatorCount(count);
      setOnlineRoom(prev => prev ? { ...prev, spectatorCount: count } : prev);
    });

    socket.on('rooms_list', ({ rooms }: { rooms: RoomSummary[] }) => {
      setPublicRooms(rooms);
    });

    socket.on('error', ({ message }: { message: string }) => {
      setOnlineError(message);
    });

    return () => {
      socket.off('connect'); socket.off('connect_error'); socket.off('disconnect');
      socket.off('room_joined'); socket.off('room_rejoined'); socket.off('game_started');
      socket.off('move_made'); socket.off('clock_tick'); socket.off('game_over');
      socket.off('player_disconnected'); socket.off('player_reconnected');
      socket.off('watch_joined'); socket.off('spectator_count');
      socket.off('rooms_list'); socket.off('error');
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Core move helpers ──────────────────────────────────────────────────────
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
    [game],
  );

  // Called by useAi to commit a SAN move that was already applied to gameRef.current
  const commitAiMove = useCallback((prevFen: string, san: string, from: string, to: string) => {
    setGame(new Chess(gameRef.current.fen()));
    setFenHistory(h => [...h, prevFen]);
    setMoveHistory(h => [...h, san]);
    setLastMove({ from, to });
    setSelectedSquare(null);
    setOptionSquares([]);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const getMoveOptions = (square: string) => {
    const moves = game.moves({ square: square as any, verbose: true }) as any[];
    setOptionSquares(moves.map(m => m.to));
    return moves.length > 0;
  };

  const canMovePieceFrom = (square: string, isAiThinking: { w: boolean; b: boolean }) => {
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
      if (!legal.find(m => m.to === to)) return false;
      socket.emit('make_move', { from, to, promotion: 'q' });
      setSelectedSquare(null);
      setOptionSquares([]);
      return true;
    }
    return applyMove({ from, to, promotion: 'q' });
  };

  const onSquareClick = (square: string, isAiThinking: { w: boolean; b: boolean }) => {
    if (selectedSquare === square) {
      setSelectedSquare(null);
      setOptionSquares([]);
      return;
    }
    if (selectedSquare) {
      if (tryMove(selectedSquare, square)) return;
    }
    if (canMovePieceFrom(square, isAiThinking)) {
      setSelectedSquare(square);
      getMoveOptions(square);
    } else {
      setSelectedSquare(null);
      setOptionSquares([]);
    }
  };

  const handlePieceDragStart = (event: DragEvent<HTMLSpanElement>, square: string, isAiThinking: { w: boolean; b: boolean }) => {
    if (!canMovePieceFrom(square, isAiThinking)) {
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

  // ── Game lifecycle ─────────────────────────────────────────────────────────
  const undoMove = (steps: number) => {
    const count = Math.min(steps, fenHistory.length);
    if (count === 0) return;
    const targetFen = fenHistory[fenHistory.length - count];
    setGame(new Chess(targetFen));
    setFenHistory(h => h.slice(0, h.length - count));
    setMoveHistory(h => h.slice(0, h.length - count));
    setLastMove(null);
    setSelectedSquare(null);
    setOptionSquares([]);
  };

  const startGame = (mode: GameMode) => {
    setGameMode(mode);
    setGame(new Chess());
    setMoveHistory([]);
    setLastMove(null);
    setFenHistory([]);
    setClocks({ w: CLOCK_INIT, b: CLOCK_INIT });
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
    setSelectedSquare(null);
    setOptionSquares([]);
  };

  // ── Online actions ─────────────────────────────────────────────────────────
  const requestPublicRooms = () => {
    setOnlineError('');
    if (socket.connected) { socket.emit('get_rooms'); return; }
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
    const L = translations[langRef.current!];
    if (!nickname.trim()) return setOnlineError(L.enter_nickname_first);
    if (!socket.connected) {
      setOnlineError(L.connecting_retry);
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
    const L = translations[langRef.current!];
    if (!nickname.trim()) return setOnlineError(L.enter_nickname_first);
    if (!socket.connected) {
      setOnlineError(L.connecting_retry);
      socket.connect();
      return;
    }
    setOnlineError('');
    socket.emit('join_room', { roomId, password, nickname: nickname.trim() });
  };

  const handleResign = () => socket.emit('resign');

  const watchRoom = (roomId: string, password = '') => {
    if (!socket.connected) {
      setOnlineError(translations[langRef.current!].connecting_retry);
      socket.connect();
      return;
    }
    setOnlineError('');
    socket.emit('watch_room', { roomId, password });
  };

  const leaveOnlineGame = () => {
    if (!isSpectating) socket.emit('leave_room');
    socket.disconnect();
    setOnlineRoom(null);
    setMyColor(null);
    setIsSpectating(false);
    setSpectatorCount(0);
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

  // ── Theme helpers ──────────────────────────────────────────────────────────
  const changeBoardTheme = (themeId: BoardThemeId) => {
    setBoardThemeId(themeId);
    localStorage.setItem('chess_board_theme', themeId);
  };

  const changePieceTheme = (themeId: PieceThemeId) => {
    setPieceThemeId(themeId);
    localStorage.setItem('chess_piece_theme', themeId);
  };

  const boardTheme = BOARD_THEMES.find(t => t.id === boardThemeId) ?? BOARD_THEMES[0];

  return {
    // Navigation
    view, setView, gameMode, setGameMode,
    // Game state
    game, setGame, gameRef, moveHistory, setMoveHistory, moveHistoryRef,
    selectedSquare, optionSquares, lastMove, fenHistory, setFenHistory,
    clocks, draggedSquare,
    // Theme
    boardThemeId, pieceThemeId, boardTheme, changeBoardTheme, changePieceTheme,
    // Online state
    nickname, onlineRoom, myColor, isSpectating, spectatorCount, publicRooms, onlineError, onlineResult,
    lobbyTab, setLobbyTab, createForm, setCreateForm,
    joinRoomId, setJoinRoomId, joinPassword, setJoinPassword,
    copied, opponentDisconnected,
    // Actions
    applyMove, commitAiMove, tryMove,
    onSquareClick, handlePieceDragStart, handleSquareDragOver, handleSquareDrop, handlePieceDragEnd,
    canMovePieceFrom,
    startGame, resetGame, undoMove,
    requestPublicRooms, goOnlineLobby, saveNickname,
    handleCreateRoom, handleJoinRoom, handleResign, watchRoom, leaveOnlineGame, copyRoomId,
  };
}
