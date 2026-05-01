import { useState, useEffect, useCallback, useRef, type DragEvent } from 'react';
import { version as APP_VERSION } from '../package.json';
import {
  RotateCcw, Settings, Trophy, Cpu, History, BrainCircuit,
  Lock, Save, ArrowLeft, Terminal, ChevronLeft, ChevronDown,
  Gauge, Clock, Users, Zap, Bot, Wifi, Copy, Check, LogOut,
} from 'lucide-react';
import { translations, getStoredLang, type Lang, type TKey } from './i18n';
import { useGameSession } from './hooks/useGameSession';
import { useAi } from './hooks/useAi';
import { ModelSelector } from './components/ModelSelector';
import { BOARD_THEMES, PIECE_THEMES, type Difficulty } from './types';

// Re-export TKey from types isn't needed — we use i18n's TKey throughout JSX

export default function App() {
  // ── Language ───────────────────────────────────────────────────────────────
  const [lang, setLang] = useState<Lang>(getStoredLang);
  const langRef = useRef<Lang>(lang);
  useEffect(() => { langRef.current = lang; }, [lang]);
  const t = useCallback((key: TKey) => translations[lang][key], [lang]);
  const toggleLang = () => {
    const next: Lang = lang === 'zh' ? 'en' : 'zh';
    setLang(next);
    localStorage.setItem('chess_lang', next);
  };

  // ── Session (game + online) ────────────────────────────────────────────────
  const session = useGameSession(langRef);

  // ── AI ─────────────────────────────────────────────────────────────────────
  const ai = useAi({
    game: session.game,
    gameRef: session.gameRef,
    moveHistoryRef: session.moveHistoryRef,
    gameMode: session.gameMode,
    view: session.view,
    applyMove: session.applyMove,
    commitAiMove: session.commitAiMove,
    langRef,
  });

  // ── Scroll refs ────────────────────────────────────────────────────────────
  const scrollRef = useRef<HTMLDivElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [session.moveHistory]);
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [ai.aiLogs]);

  // ── Piece dropdown ─────────────────────────────────────────────────────────
  const [pieceDropdownOpen, setPieceDropdownOpen] = useState(false);
  const pieceDropdownRef = useRef<HTMLDivElement>(null);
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

  // ── Orchestrated actions ───────────────────────────────────────────────────
  const startGame = (mode: typeof session.gameMode) => {
    session.startGame(mode);
    ai.clearLogs();
  };

  const resetGame = () => {
    session.resetGame();
    ai.clearLogs(lang === 'zh' ? '棋局已重置，等待落子...' : 'Board reset — awaiting first move...');
  };

  // ── Derived display values ─────────────────────────────────────────────────
  const { game, gameMode, view, boardTheme, boardThemeId, pieceThemeId, isSpectating, spectatorCount } = session;
  const { isAiThinking, aiLogs, difficulty, aiConfigB, aiConfigW, warmupB, warmupW } = ai;

  const boardFlipped = gameMode === 'online' && session.myColor === 'b';
  const ROWS = boardFlipped ? ['1','2','3','4','5','6','7','8'] : ['8','7','6','5','4','3','2','1'];
  const COLS = boardFlipped ? ['h','g','f','e','d','c','b','a'] : ['a','b','c','d','e','f','g','h'];

  const lastMoveOwner = session.moveHistory.length === 0 ? null : (session.moveHistory.length % 2 === 1 ? 'w' : 'b');
  const isOpponentLastMove = gameMode === 'online'
    ? !!session.myColor && !!lastMoveOwner && lastMoveOwner !== session.myColor
    : gameMode === 'pve' ? lastMoveOwner === 'b' : !!lastMoveOwner;

  const getPieceAsset = (themeId: typeof pieceThemeId, color: 'w' | 'b', type: string) =>
    `/pieces/${themeId}/${color}${type.toUpperCase()}.svg`;

  const fmt = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  const thinkingAny = isAiThinking.w || isAiThinking.b;
  const gameModeLabel = { pvp: t('label_pvp'), pve: t('label_pve'), eve: t('label_eve'), online: t('label_online') }[gameMode];
  const difficultyLabel = { easy: t('difficulty_easy'), medium: t('difficulty_medium'), hard: t('difficulty_hard') }[difficulty];
  const difficultyColor = { easy: 'text-green-400 border-green-500/30 bg-green-500/10', medium: 'text-yellow-400 border-yellow-500/30 bg-yellow-500/10', hard: 'text-red-400 border-red-500/30 bg-red-500/10' }[difficulty];
  const onlineTurn = gameMode === 'online' ? game.turn() as 'w' | 'b' : null;
  const isMyTurn = gameMode === 'online' && onlineTurn === session.myColor;

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#060606] text-slate-100 flex flex-col items-center p-4 md:p-8 font-sans selection:bg-indigo-500 selection:text-white">

      {/* ── Header ── */}
      <div className="w-full max-w-6xl flex justify-between items-center mb-10">
        <div className="flex items-center gap-3 sm:gap-5 group cursor-pointer" onClick={() => {
          if (gameMode === 'online') session.leaveOnlineGame(); else session.setView('home');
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
              onClick={() => { if (gameMode === 'online') session.leaveOnlineGame(); else session.setView('home'); }}
              className="flex items-center gap-2 px-3 sm:px-5 py-3 bg-slate-900 border border-slate-800 rounded-2xl hover:border-slate-700 transition-all text-slate-400 font-bold text-sm"
            >
              <ArrowLeft size={16} />
              <span className="hidden sm:inline">{t('nav_home')}</span>
            </button>
          )}
          {gameMode !== 'online' && (
            <button
              onClick={() => session.setView('settings')}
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
            <button onClick={() => session.setGameMode('pvp')}
              className={`relative flex flex-col items-center gap-4 p-8 rounded-3xl border-2 transition-all text-left ${gameMode === 'pvp' ? 'border-indigo-500 bg-indigo-500/10 shadow-[0_0_30px_rgba(99,102,241,0.2)]' : 'border-slate-800 bg-slate-900 hover:border-slate-700'}`}>
              <div className={`p-4 rounded-2xl ${gameMode === 'pvp' ? 'bg-indigo-600' : 'bg-slate-800'}`}><Users size={32} className="text-white" /></div>
              <div><div className="font-black text-xl mb-2">{t('mode_pvp')}</div><div className="text-slate-500 text-sm leading-relaxed">{t('mode_pvp_desc')}</div></div>
              {gameMode === 'pvp' && <div className="absolute top-4 right-4 w-3 h-3 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.8)]" />}
            </button>

            <button onClick={() => session.setGameMode('pve')}
              className={`relative flex flex-col items-center gap-4 p-8 rounded-3xl border-2 transition-all text-left ${gameMode === 'pve' ? 'border-purple-500 bg-purple-500/10 shadow-[0_0_30px_rgba(168,85,247,0.2)]' : 'border-slate-800 bg-slate-900 hover:border-slate-700'}`}>
              <div className={`p-4 rounded-2xl ${gameMode === 'pve' ? 'bg-purple-600' : 'bg-slate-800'}`}><Bot size={32} className="text-white" /></div>
              <div><div className="font-black text-xl mb-2">{t('mode_pve')}</div><div className="text-slate-500 text-sm leading-relaxed">{t('mode_pve_desc')}</div></div>
              {gameMode === 'pve' && <div className="absolute top-4 right-4 w-3 h-3 rounded-full bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.8)]" />}
            </button>

            <button onClick={() => session.setGameMode('eve')}
              className={`relative flex flex-col items-center gap-4 p-8 rounded-3xl border-2 transition-all text-left ${gameMode === 'eve' ? 'border-amber-500 bg-amber-500/10 shadow-[0_0_30px_rgba(245,158,11,0.2)]' : 'border-slate-800 bg-slate-900 hover:border-slate-700'}`}>
              <div className={`p-4 rounded-2xl ${gameMode === 'eve' ? 'bg-amber-600' : 'bg-slate-800'}`}><Zap size={32} className="text-white" /></div>
              <div><div className="font-black text-xl mb-2">{t('mode_eve')}</div><div className="text-slate-500 text-sm leading-relaxed">{t('mode_eve_desc')}</div></div>
              {gameMode === 'eve' && <div className="absolute top-4 right-4 w-3 h-3 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.8)]" />}
            </button>

            <button onClick={session.goOnlineLobby}
              className="relative flex flex-col items-center gap-4 p-8 rounded-3xl border-2 transition-all text-left border-slate-800 bg-slate-900 hover:border-emerald-500/50 hover:bg-emerald-500/5 group">
              <div className="p-4 rounded-2xl bg-slate-800 group-hover:bg-emerald-700 transition-colors"><Wifi size={32} className="text-white" /></div>
              <div><div className="font-black text-xl mb-2">{t('mode_online')}</div><div className="text-slate-500 text-sm leading-relaxed">{t('mode_online_desc')}</div></div>
            </button>
          </div>

          <div className="w-full bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="text-[11px] font-black text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
              <Gauge size={13} /> {t('ai_difficulty')}
            </div>
            <div className="grid grid-cols-3 gap-3">
              {(['easy', 'medium', 'hard'] as Difficulty[]).map(d => {
                const label = { easy: t('difficulty_easy'), medium: t('difficulty_medium'), hard: t('difficulty_hard') }[d];
                const active = difficulty === d;
                const activeStyle = { easy: 'border-green-500 bg-green-500/10 text-green-400', medium: 'border-yellow-500 bg-yellow-500/10 text-yellow-400', hard: 'border-red-500 bg-red-500/10 text-red-400' }[d];
                return (
                  <button key={d} onClick={() => ai.setDifficulty(d)}
                    className={`py-3 rounded-xl text-sm font-black uppercase tracking-wide transition-all border-2 ${active ? activeStyle : 'border-slate-800 bg-slate-950 text-slate-600 hover:text-slate-400 hover:border-slate-700'}`}>{label}</button>
                );
              })}
            </div>
          </div>

          <button onClick={() => startGame(gameMode)}
            className="w-full py-6 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-[1.5rem] font-black text-2xl shadow-2xl shadow-indigo-500/30 transition-all active:scale-[0.98] tracking-tight"
          >{t('start_game')}</button>
        </div>
      )}

      {/* ══════════════════════════════════════════════
          ONLINE LOBBY
      ══════════════════════════════════════════════ */}
      {view === 'online_lobby' && (
        <div className="w-full max-w-2xl flex flex-col gap-6 animate-in fade-in duration-300">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
              <Users size={12} /> {t('your_nickname')}
            </label>
            <input type="text" value={session.nickname} maxLength={16}
              onChange={e => session.saveNickname(e.target.value)}
              className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none text-base font-bold transition-colors"
              placeholder={t('nickname_placeholder')}
            />
          </div>

          {session.onlineError && (
            <div className="px-4 py-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm font-bold">
              {session.onlineError}
            </div>
          )}

          <div className="flex gap-2">
            {(['list', 'create', 'join'] as const).map(tab => {
              const labels = { list: t('tab_list'), create: t('tab_create'), join: t('tab_join') };
              return (
                <button key={tab} onClick={() => { session.setLobbyTab(tab); if (tab === 'list') session.requestPublicRooms(); }}
                  className={`flex-1 py-3 rounded-xl font-black text-sm uppercase tracking-wide transition-all ${session.lobbyTab === tab ? 'bg-indigo-600 text-white' : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'}`}>{labels[tab]}</button>
              );
            })}
          </div>

          {session.lobbyTab === 'list' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800 flex justify-between items-center">
                <span className="font-black text-slate-300">{t('waiting_rooms')}</span>
                <button onClick={session.requestPublicRooms} className="text-xs text-indigo-400 font-bold hover:text-indigo-300">{t('refresh')}</button>
              </div>
              <div className="divide-y divide-slate-800/60">
                {session.publicRooms.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-slate-600">
                    <Wifi size={36} className="mb-3 opacity-40" />
                    <p className="text-sm">{t('no_rooms')}</p>
                  </div>
                ) : session.publicRooms.map(r => (
                  <div key={r.roomId} className="flex items-center justify-between px-5 py-4 hover:bg-slate-800/40 transition-colors">
                    <div>
                      <div className="font-bold text-slate-200">{r.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                        <span className="font-mono">{r.roomId}</span>
                        {r.hasPassword && <span className="flex items-center gap-1"><Lock size={10} /> {t('needs_password')}</span>}
                        {r.status === 'playing' && r.spectatorCount > 0 && (
                          <span className="flex items-center gap-1 text-slate-600">
                            <Wifi size={9} /> {r.spectatorCount}
                          </span>
                        )}
                      </div>
                    </div>
                    {r.status === 'waiting' ? (
                      <button
                        onClick={() => {
                          if (r.hasPassword) {
                            const pwd = prompt(t('enter_password_prompt')) || '';
                            session.handleJoinRoom(r.roomId, pwd);
                          } else {
                            session.handleJoinRoom(r.roomId);
                          }
                        }}
                        className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-black text-sm transition-all active:scale-95"
                      >{t('join_btn')}</button>
                    ) : (
                      <button
                        onClick={() => {
                          if (r.hasPassword) {
                            const pwd = prompt(t('enter_password_prompt')) || '';
                            session.watchRoom(r.roomId, pwd);
                          } else {
                            session.watchRoom(r.roomId);
                          }
                        }}
                        className="px-5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl font-black text-sm transition-all active:scale-95"
                      >{t('watch_btn')}</button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {session.lobbyTab === 'create' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest">{t('room_name_label')}</label>
                <input type="text" value={session.createForm.name} maxLength={30}
                  onChange={e => session.setCreateForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none text-sm font-bold transition-colors"
                  placeholder={`${session.nickname || (lang === 'zh' ? '玩家' : 'Player')}${t('room_name_placeholder_suffix')}`}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1"><Lock size={11} /> {t('password_optional')}</label>
                <input type="text" value={session.createForm.password} maxLength={20}
                  onChange={e => session.setCreateForm(f => ({ ...f, password: e.target.value }))}
                  className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none text-sm font-mono transition-colors"
                  placeholder={t('password_empty_placeholder')}
                />
              </div>
              <div className="flex items-center justify-between p-4 bg-slate-800/40 rounded-xl">
                <span className="text-sm font-bold text-slate-300">{t('public_room_label')}</span>
                <button onClick={() => session.setCreateForm(f => ({ ...f, isPublic: !f.isPublic }))}
                  className={`w-12 h-6 rounded-full transition-all ${session.createForm.isPublic ? 'bg-indigo-600' : 'bg-slate-700'}`}>
                  <div className={`w-5 h-5 bg-white rounded-full mx-0.5 transition-transform ${session.createForm.isPublic ? 'translate-x-6' : 'translate-x-0'}`} />
                </button>
              </div>
              <button onClick={session.handleCreateRoom}
                className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-2xl font-black text-lg transition-all active:scale-[0.98]"
              >{t('create_and_enter')}</button>
            </div>
          )}

          {session.lobbyTab === 'join' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest">{t('room_id_label')}</label>
                <input type="text" value={session.joinRoomId} maxLength={6}
                  onChange={e => session.setJoinRoomId(e.target.value.toUpperCase())}
                  className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none text-xl font-mono font-black text-center tracking-[0.3em] transition-colors"
                  placeholder="A3F7K2"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1"><Lock size={11} /> {t('password_if_any')}</label>
                <input type="text" value={session.joinPassword}
                  onChange={e => session.setJoinPassword(e.target.value)}
                  className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none text-sm font-mono transition-colors"
                  placeholder={t('password_leave_empty')}
                />
              </div>
              <button onClick={() => session.handleJoinRoom(session.joinRoomId, session.joinPassword)}
                disabled={session.joinRoomId.length !== 6}
                className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-2xl font-black text-lg transition-all active:scale-[0.98]"
              >{t('join_room_btn')}</button>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════
          GAME VIEW
      ══════════════════════════════════════════════ */}
      {view === 'game' && (
        <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left column */}
          <div className="lg:col-span-8 space-y-5">
            {/* Status bar */}
            <div className={`relative overflow-hidden p-4 rounded-2xl bg-slate-900 border border-slate-800 transition-all duration-500 ${thinkingAny ? 'ring-2 ring-purple-600/50 shadow-2xl shadow-purple-600/20' : ''}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className={`p-3 rounded-xl transition-all ${gameMode === 'online' ? (isMyTurn ? 'bg-emerald-600' : 'bg-slate-800 text-slate-500') : (thinkingAny ? 'bg-purple-600 animate-pulse' : 'bg-slate-800 text-slate-500')}`}>
                    {gameMode === 'online' ? <Wifi size={22} /> : <Cpu size={22} />}
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-0.5">
                      {gameModeLabel}
                      {isSpectating && (
                        <span className="ml-2 text-emerald-400 normal-case tracking-normal">· {t('spectating')}</span>
                      )}
                    </div>
                    <div className="font-black text-slate-200 text-base leading-none">
                      {gameMode === 'online'
                        ? isSpectating
                          ? (game.turn() === 'w' ? t('status_white_move') : t('status_black_move'))
                          : (session.onlineRoom?.status === 'waiting' ? t('status_waiting') : isMyTurn ? t('status_your_turn') : t('status_opponent_thinking'))
                        : gameMode === 'pvp'
                        ? (game.turn() === 'w' ? t('status_white_move') : t('status_black_move'))
                        : gameMode === 'pve'
                        ? (game.turn() === 'w' ? t('status_your_round') : t('status_ai_thinking'))
                        : (game.turn() === 'w' ? t('status_white_ai_thinking') : t('status_black_ai_thinking'))}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-5">
                  {gameMode === 'online' && session.onlineRoom && !isSpectating && (
                    <div className="text-xs text-slate-500 font-mono hidden sm:block">
                      {session.myColor === 'w' ? t('side_white') : t('side_black')}
                    </div>
                  )}
                  {isSpectating && spectatorCount > 0 && (
                    <div className="text-xs text-emerald-600 font-mono hidden sm:block">
                      👁 {spectatorCount}
                    </div>
                  )}
                  <div className="text-center">
                    <div className="text-[9px] text-slate-500 uppercase tracking-widest mb-1 flex items-center gap-1 justify-center">
                      <Clock size={9} />
                      {gameMode === 'online' ? (session.onlineRoom?.black?.nickname || t('clock_waiting')) : gameMode === 'eve' ? t('clock_white_ai') : gameMode === 'pve' ? t('clock_ai') : t('clock_black')}
                    </div>
                    <div className={`font-mono font-black text-xl tabular-nums ${game.turn() === 'b' && !game.isGameOver() && !session.onlineResult ? 'text-purple-400' : 'text-slate-500'}`}>
                      {fmt(session.clocks.b)}
                    </div>
                  </div>
                  <div className="text-slate-700 font-black">vs</div>
                  <div className="text-center">
                    <div className="text-[9px] text-slate-500 uppercase tracking-widest mb-1 flex items-center gap-1 justify-center">
                      <Clock size={9} />
                      {gameMode === 'online' ? (session.onlineRoom?.white?.nickname || '—') : gameMode === 'eve' ? t('clock_black_ai') : gameMode === 'pve' ? t('clock_you') : t('clock_white')}
                    </div>
                    <div className={`font-mono font-black text-xl tabular-nums ${game.turn() === 'w' && !game.isGameOver() && !session.onlineResult ? 'text-emerald-400' : 'text-slate-500'}`}>
                      {fmt(session.clocks.w)}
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

            {session.opponentDisconnected && (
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
                  const isSelected = session.selectedSquare === sq;
                  const isOption = session.optionSquares.includes(sq);
                  const isLast = session.lastMove && (session.lastMove.from === sq || session.lastMove.to === sq);
                  const squareColor = isDark ? boardTheme.dark : boardTheme.light;
                  const coordColor = isDark ? boardTheme.coordinateDark : boardTheme.coordinateLight;
                  const canDrag = !!piece && session.canMovePieceFrom(sq, isAiThinking);

                  return (
                    <div key={sq}
                      onClick={() => session.onSquareClick(sq, isAiThinking)}
                      onDragOver={session.handleSquareDragOver}
                      onDrop={(e: DragEvent<HTMLDivElement>) => session.handleSquareDrop(e, sq)}
                      className="relative flex items-center justify-center cursor-pointer transition-colors duration-150 aspect-square"
                      style={{ backgroundColor: squareColor }}
                    >
                      {isLast && (
                        <div className="absolute inset-0 z-10 pointer-events-none" style={{
                          backgroundColor: isOpponentLastMove ? boardTheme.opponentLastMove : boardTheme.lastMove,
                          boxShadow: isOpponentLastMove ? `inset 0 0 0 3px ${boardTheme.opponentRing}` : undefined,
                        }} />
                      )}
                      {isSelected && (
                        <div className="absolute inset-0 z-20 pointer-events-none" style={{
                          backgroundColor: boardTheme.selected,
                          boxShadow: 'inset 0 0 0 3px rgba(168, 85, 247, 0.95)',
                        }} />
                      )}
                      {c === 0 && (
                        <span className="absolute top-0.5 left-1 text-[9px] font-bold pointer-events-none z-30" style={{ color: coordColor }}>{ROWS[r]}</span>
                      )}
                      {r === 7 && (
                        <span className="absolute bottom-0.5 right-1 text-[9px] font-bold pointer-events-none z-30" style={{ color: coordColor }}>{COLS[c]}</span>
                      )}
                      {isOption && !piece && (
                        <div className="absolute z-30 w-[30%] h-[30%] rounded-full pointer-events-none" style={{ backgroundColor: boardTheme.option }} />
                      )}
                      {isOption && piece && (
                        <div className="absolute inset-0 z-30 rounded-sm pointer-events-none" style={{ boxShadow: `inset 0 0 0 4px ${boardTheme.capture}` }} />
                      )}
                      {piece && (
                        <span
                          draggable={canDrag}
                          onDragStart={(e: DragEvent<HTMLSpanElement>) => session.handlePieceDragStart(e, sq, isAiThinking)}
                          onDragEnd={session.handlePieceDragEnd}
                          className={`relative z-40 flex h-[79%] w-[79%] select-none items-center justify-center transition-transform duration-150 hover:scale-110 ${canDrag ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'}`}
                        >
                          <img src={getPieceAsset(pieceThemeId, piece.color as 'w' | 'b', piece.type)}
                            alt="" draggable={false}
                            className="h-full w-full pointer-events-none select-none object-contain drop-shadow-[0_4px_5px_rgba(0,0,0,0.5)]"
                          />
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Waiting overlay */}
              {gameMode === 'online' && session.onlineRoom?.status === 'waiting' && (
                <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center rounded-2xl z-50 gap-5">
                  <div className="w-16 h-16 bg-indigo-600 rounded-full flex items-center justify-center animate-pulse">
                    <Wifi size={32} className="text-white" />
                  </div>
                  <div className="text-center">
                    <div className="font-black text-xl mb-1">{t('overlay_waiting_title')}</div>
                    <div className="text-slate-400 text-sm">{t('overlay_waiting_sub')}</div>
                  </div>
                  <div className="flex items-center gap-3 bg-slate-900 border border-slate-700 px-6 py-3 rounded-2xl">
                    <span className="font-mono font-black text-3xl tracking-[0.3em] text-indigo-400">{session.onlineRoom.roomId}</span>
                    <button onClick={session.copyRoomId} className="p-2 hover:bg-slate-700 rounded-xl transition-colors">
                      {session.copied ? <Check size={18} className="text-emerald-400" /> : <Copy size={18} className="text-slate-400" />}
                    </button>
                  </div>
                </div>
              )}

              {/* Game over overlay */}
              {(game.isGameOver() || session.onlineResult) && (
                <div className="absolute inset-0 bg-black/80 backdrop-blur-xl flex flex-col items-center justify-center rounded-2xl z-50">
                  <div className="w-24 h-24 bg-indigo-600 rounded-full flex items-center justify-center mb-6 shadow-2xl shadow-indigo-500/40 animate-bounce">
                    <Trophy size={48} className="text-white" />
                  </div>
                  <h2 className="text-5xl font-black mb-3 tracking-tighter">{t('game_over_title')}</h2>
                  <p className="text-xl text-indigo-400 mb-10 font-bold uppercase tracking-widest">
                    {session.onlineResult
                      ? (() => {
                          const w = session.onlineResult.winner === 'white' ? t('winner_white') : t('winner_black');
                          if (session.onlineResult.reason === 'resign') return `${w}${t('result_resign_suffix')}`;
                          if (session.onlineResult.reason === 'timeout') return `${w}${t('result_timeout_suffix')}`;
                          if (session.onlineResult.reason === 'disconnect') return `${w}${t('result_disconnect_suffix')}`;
                          if (session.onlineResult.reason === 'checkmate') return `${w}${t('result_checkmate_suffix')}`;
                          return t('result_draw');
                        })()
                      : game.isCheckmate()
                      ? (game.turn() === 'w' ? t('result_black_checkmate') : t('result_white_checkmate'))
                      : game.isDraw() ? t('result_draw') : t('result_game_end')}
                  </p>
                  <div className="flex gap-4">
                    {gameMode === 'online' ? (
                      <button onClick={session.leaveOnlineGame}
                        className="flex items-center gap-2 px-8 py-4 bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700 rounded-2xl font-black transition-all active:scale-95">
                        <LogOut size={18} /> {t('btn_return_home')}
                      </button>
                    ) : (
                      <>
                        <button onClick={resetGame} className="px-8 py-4 bg-white text-black hover:bg-indigo-500 hover:text-white rounded-2xl font-black shadow-2xl transition-all active:scale-95">
                          {t('btn_play_again')}
                        </button>
                        <button onClick={() => session.setView('home')} className="px-8 py-4 bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700 rounded-2xl font-black transition-all active:scale-95">
                          {t('btn_return_home')}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* AI log */}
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
                      : log.startsWith('[思考]') || log.startsWith('[Thinking]') ? 'text-yellow-400'
                      : 'text-slate-400'
                    }`}>{log}</div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right sidebar */}
          <div className="lg:col-span-4 flex flex-col gap-5">
            {gameMode === 'online' && session.onlineRoom && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-slate-500 uppercase tracking-widest mb-1">{t('room_id_label')}</div>
                  <div className="font-mono font-black text-xl tracking-widest text-indigo-400">{session.onlineRoom.roomId}</div>
                </div>
                <div className="flex gap-2">
                  <button onClick={session.copyRoomId} className="p-2.5 bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors">
                    {session.copied ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} className="text-slate-400" />}
                  </button>
                  <button onClick={session.leaveOnlineGame} className="p-2.5 bg-slate-800 hover:bg-red-900/30 hover:border-red-500/30 border border-slate-700 rounded-xl transition-colors">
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
                    <button key={theme.id} onClick={() => session.changeBoardTheme(theme.id)}
                      className={`flex items-center gap-3 px-3 py-2 rounded-xl border transition-all text-left ${active ? 'border-indigo-500 bg-indigo-500/10 text-white' : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700 hover:text-white'}`}>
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
                <button onClick={() => setPieceDropdownOpen(v => !v)}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl border border-amber-400 bg-amber-400/10 text-white transition-all hover:bg-amber-400/15">
                  <span className="grid h-9 w-11 shrink-0 grid-cols-2 overflow-hidden rounded-md border border-black/20">
                    <span className="flex items-center justify-center bg-slate-200">
                      <img src={getPieceAsset(pieceThemeId, 'w', 'k')} alt="" className="h-8 w-8 object-contain" />
                    </span>
                    <span className="flex items-center justify-center bg-slate-500">
                      <img src={getPieceAsset(pieceThemeId, 'b', 'q')} alt="" className="h-8 w-8 object-contain" />
                    </span>
                  </span>
                  <span className="text-xs font-black flex-1 text-left">
                    {PIECE_THEMES.find(p => p.id === pieceThemeId)?.name}
                  </span>
                  <ChevronDown size={15} className={`text-amber-400 transition-transform duration-200 ${pieceDropdownOpen ? 'rotate-180' : ''}`} />
                </button>
                {pieceDropdownOpen && (
                  <div className="absolute z-50 mt-1 w-full bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
                    <div className="max-h-64 overflow-y-auto custom-scrollbar">
                      {PIECE_THEMES.map(theme => {
                        const active = pieceThemeId === theme.id;
                        return (
                          <button key={theme.id}
                            onClick={() => { session.changePieceTheme(theme.id); setPieceDropdownOpen(false); }}
                            className={`w-full flex items-center gap-3 px-3 py-2 transition-all text-left ${active ? 'bg-amber-400/10 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}>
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
                  {session.moveHistory.length} Moves
                </span>
              </div>
              <div ref={scrollRef} className="overflow-y-auto p-4 space-y-2 custom-scrollbar" style={{ maxHeight: 280 }}>
                {session.moveHistory.length === 0 ? (
                  <div className="h-28 flex flex-col items-center justify-center text-slate-600 opacity-40">
                    <BrainCircuit size={36} className="mb-3" />
                    <p className="text-xs uppercase tracking-[0.2em] font-bold">{t('no_moves_yet')}</p>
                  </div>
                ) : (
                  session.moveHistory.reduce((acc: string[][], mv, i) => {
                    if (i % 2 === 0) acc.push([mv]); else acc[acc.length - 1].push(mv);
                    return acc;
                  }, []).map((pair, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center group">
                      <span className="col-span-2 text-[11px] text-slate-600 font-black italic">{idx + 1}.</span>
                      <div className="col-span-5 p-2 bg-slate-800/50 rounded-lg text-sm text-center text-slate-300 font-mono border border-transparent group-hover:border-slate-700 transition-all">{pair[0]}</div>
                      {pair[1] && (
                        <div className="col-span-5 p-2 bg-indigo-600/10 border border-indigo-500/20 rounded-lg text-sm text-center text-indigo-400 font-mono">{pair[1]}</div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Controls */}
            {isSpectating ? (
              <div className="w-full flex flex-col items-center gap-2 p-4 bg-slate-900 border border-slate-800 rounded-2xl text-center">
                <Wifi size={22} className="text-emerald-500" />
                <span className="text-xs font-black uppercase tracking-widest text-emerald-500">{t('spectating')}</span>
                {spectatorCount > 0 && (
                  <span className="text-[11px] text-slate-500">
                    👁 {spectatorCount} {t('spectator_count')}
                  </span>
                )}
              </div>
            ) : gameMode === 'online' ? (
              <button onClick={session.handleResign}
                disabled={!!(session.onlineRoom?.status !== 'playing' || session.onlineResult)}
                className="w-full flex flex-col items-center gap-2 p-4 bg-slate-900 border border-slate-800 rounded-2xl hover:bg-red-900/10 hover:border-red-500/30 transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed">
                <LogOut size={22} className="text-slate-500" />
                <span className="text-xs font-black uppercase tracking-widest text-slate-500">{t('btn_resign')}</span>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => session.undoMove(gameMode === 'pvp' ? 1 : 2)}
                  className="group flex flex-col items-center gap-2 p-4 bg-slate-900 border border-slate-800 rounded-2xl hover:bg-slate-800 hover:border-slate-700 transition-all active:scale-95">
                  <ChevronLeft size={22} className="text-slate-500 group-hover:text-indigo-500 transition-colors" />
                  <span className="text-xs font-black uppercase tracking-widest text-slate-500 group-hover:text-slate-200">{t('btn_undo')}</span>
                </button>
                <button onClick={resetGame}
                  className="group flex flex-col items-center gap-2 p-4 bg-slate-900 border border-slate-800 rounded-2xl hover:bg-red-900/10 hover:border-red-500/30 transition-all active:scale-95">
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
                config={aiConfigB} onChange={ai.setAiConfigB}
                models={ai.modelsB} modelsError={ai.modelsErrorB} loadingModels={ai.loadingModelsB}
                onRefresh={ai.refreshModelsB} warmupStatus={warmupB} lang={lang}
              />
              {gameMode === 'eve' && (
                <div className="border-t border-slate-800 pt-8">
                  <ModelSelector
                    label={t('settings_white_eve')}
                    config={aiConfigW} onChange={ai.setAiConfigW}
                    models={ai.modelsW} modelsError={ai.modelsErrorW} loadingModels={ai.loadingModelsW}
                    onRefresh={ai.refreshModelsW} warmupStatus={warmupW} lang={lang}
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
                  ai.warmUpModel(aiConfigB, ai.setWarmupB);
                  if (gameMode === 'eve') ai.warmUpModel(aiConfigW, ai.setWarmupW);
                  session.setView(view === 'settings' ? 'home' : 'game');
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
