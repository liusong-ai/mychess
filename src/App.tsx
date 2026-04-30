import { useState, useEffect, useCallback, useRef } from 'react';
import { Chess } from 'chess.js';
import type { ModelInfo } from './api/lsStudio';
import {
  RotateCcw, Settings, Trophy, Cpu, History, BrainCircuit,
  Globe, Lock, Server, Save, ArrowLeft, Terminal, ChevronLeft,
  Gauge, Clock, Users, Zap, Bot,
} from 'lucide-react';

// ─── Unicode chess symbols ───────────────────────────────────────────────────
// All pieces use the filled glyph set; ︎ forces text-mode rendering so
// CSS `color` is applied consistently (prevents emoji-mode ignoring the color).
// White pieces use outline Unicode symbols; black pieces use filled symbols.
const PIECE_SYMBOLS: Record<string, { w: string; b: string }> = {
  k: { w: '♔︎', b: '♚︎' },
  q: { w: '♕︎', b: '♛︎' },
  r: { w: '♖︎', b: '♜︎' },
  b: { w: '♗︎', b: '♝︎' },
  n: { w: '♘︎', b: '♞︎' },
  p: { w: '♙︎', b: '♟︎' },
};

// ─── Types ───────────────────────────────────────────────────────────────────
type View = 'home' | 'game' | 'settings';
type GameMode = 'pvp' | 'pve' | 'eve';
type Difficulty = 'easy' | 'medium' | 'hard';

interface AiConfig {
  endpoint: string;
  model: string;
  provider: string;
  apiKey: string;
}

const DEFAULT_CONFIG: AiConfig = {
  endpoint: 'http://192.168.50.62:1234/v1',
  model: '',
  provider: 'lm-studio',
  apiKey: '',
};

const CLOCK_INIT = 10 * 60; // 10 minutes per side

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

  // AI state
  const [isAiThinking, setIsAiThinking] = useState<{ w: boolean; b: boolean }>({ w: false, b: false });
  const [aiLogs, setAiLogs] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [aiConfigB, setAiConfigB] = useState<AiConfig>({ ...DEFAULT_CONFIG }); // black AI
  const [aiConfigW, setAiConfigW] = useState<AiConfig>({ ...DEFAULT_CONFIG }); // white AI (EVE mode)

  // Model list
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [loadingModels, setLoadingModels] = useState(false);

  // Refs
  const scrollRef = useRef<HTMLDivElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef(game);
  useEffect(() => { gameRef.current = game; }, [game]);

  // ── Scroll effects ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [moveHistory]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [aiLogs]);

  // ── Clock — only ticks when actually playing ────────────────────────────────
  useEffect(() => {
    if (view !== 'game' || game.isGameOver()) return;
    const side = game.turn() as 'w' | 'b';
    const id = setInterval(() => {
      setClocks(c => ({ ...c, [side]: Math.max(0, c[side] - 1) }));
    }, 1000);
    return () => clearInterval(id);
  }, [view, game]);

  // ── Model loading ───────────────────────────────────────────────────────────
  const loadModels = useCallback(async (endpoint: string, apiKey: string) => {
    setLoadingModels(true);
    setModelsError(null);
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
      setModels(list);
    } catch (e: any) {
      setModelsError(e.message);
    } finally {
      setLoadingModels(false);
    }
  }, []);

  useEffect(() => {
    if (view === 'settings') loadModels(aiConfigB.endpoint, aiConfigB.apiKey);
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Core move helper ────────────────────────────────────────────────────────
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

  const onSquareClick = (square: string) => {
    const turn = game.turn() as 'w' | 'b';
    // Block clicks when it's an AI's turn
    if (isAiThinking[turn]) return;
    if (gameMode === 'pvp') { /* both sides are human, always allow */ }
    else if (gameMode === 'pve' && turn === 'b') return; // black is AI
    else if (gameMode === 'eve') return; // both are AI

    if (selectedSquare === square) {
      setSelectedSquare(null);
      setOptionSquares([]);
      return;
    }
    if (selectedSquare) {
      const ok = applyMove({ from: selectedSquare, to: square, promotion: 'q' });
      if (ok) return;
    }
    const piece = game.get(square as any);
    if (piece && piece.color === turn) {
      setSelectedSquare(square);
      getMoveOptions(square);
    } else {
      setSelectedSquare(null);
      setOptionSquares([]);
    }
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

  // Trigger AI when game object changes (= after each move)
  useEffect(() => {
    if (view !== 'game' || game.isGameOver()) return;
    const turn = game.turn() as 'w' | 'b';

    if (gameMode === 'pvp') return;
    if (gameMode === 'pve' && turn === 'b') {
      runAiMove('b', aiConfigB);
    } else if (gameMode === 'eve') {
      // Small delay between AI moves for readability
      const t = setTimeout(() => runAiMove(turn, turn === 'w' ? aiConfigW : aiConfigB), 300);
      return () => clearTimeout(t);
    }
  }, [game, view]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Reset / start ───────────────────────────────────────────────────────────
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

  // ── Helpers ─────────────────────────────────────────────────────────────────
  const ROWS = ['8', '7', '6', '5', '4', '3', '2', '1'];
  const COLS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  const fmt = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  const difficultyLabel = { easy: '简单', medium: '中等', hard: '困难' }[difficulty];
  const difficultyColor = {
    easy: 'text-green-400 border-green-500/30 bg-green-500/10',
    medium: 'text-yellow-400 border-yellow-500/30 bg-yellow-500/10',
    hard: 'text-red-400 border-red-500/30 bg-red-500/10',
  }[difficulty];

  const thinkingAny = isAiThinking.w || isAiThinking.b;
  const gameModeLabel = { pvp: '双人对战', pve: '人机对战', eve: 'AI 对战' }[gameMode];

  // ── Model selector sub-component (avoids repetition) ────────────────────────
  const ModelSelector = ({
    label, config, onChange,
  }: {
    label: string;
    config: AiConfig;
    onChange: (c: AiConfig) => void;
  }) => (
    <div className="space-y-6">
      <div className="text-sm font-black text-slate-300 uppercase tracking-widest border-b border-slate-800 pb-3">
        {label}
      </div>

      {/* Provider */}
      <div className="space-y-3">
        <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 uppercase tracking-[0.2em]">
          <Server size={12} /> 引擎类型
        </label>
        <div className="grid grid-cols-3 gap-3">
          {['LM Studio', 'Ollama', 'Custom'].map(p => {
            const key = p.toLowerCase().replace(' ', '-');
            return (
              <button
                key={p}
                onClick={() => onChange({ ...config, provider: key })}
                className={`py-3 rounded-xl border-2 font-black text-xs uppercase tracking-widest transition-all ${
                  config.provider === key
                    ? 'border-indigo-600 bg-indigo-600/10 text-white'
                    : 'border-slate-800 bg-slate-950 text-slate-600 hover:text-slate-400 hover:border-slate-700'
                }`}
              >
                {p}
              </button>
            );
          })}
        </div>
      </div>

      {/* Endpoint */}
      <div className="space-y-2">
        <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 uppercase tracking-[0.2em]">
          <Globe size={12} /> 终端地址（含 /v1）
        </label>
        <input
          type="text"
          value={config.endpoint}
          onChange={e => onChange({ ...config, endpoint: e.target.value })}
          className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none font-mono text-sm text-indigo-400 transition-colors"
          placeholder="http://localhost:1234/v1"
        />
      </div>

      {/* API Key */}
      <div className="space-y-2">
        <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 uppercase tracking-[0.2em]">
          <Lock size={12} /> API 令牌
        </label>
        <input
          type="password"
          value={config.apiKey}
          onChange={e => onChange({ ...config, apiKey: e.target.value })}
          className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none font-mono text-sm transition-colors"
          placeholder="通常留空"
        />
      </div>

      {/* Model */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 uppercase tracking-[0.2em]">
            <Cpu size={12} /> 选择模型
          </label>
          <button
            onClick={() => loadModels(config.endpoint, config.apiKey)}
            disabled={loadingModels}
            className="text-[11px] text-indigo-400 hover:text-indigo-300 font-bold uppercase tracking-wider disabled:opacity-40"
          >
            {loadingModels ? '加载中...' : '↺ 刷新'}
          </button>
        </div>
        {modelsError ? (
          <div className="text-red-400 text-xs p-3 bg-red-500/10 border border-red-500/20 rounded-xl">
            连接失败：{modelsError}
            <input
              type="text"
              value={config.model}
              onChange={e => onChange({ ...config, model: e.target.value })}
              className="mt-2 w-full bg-slate-950 border border-slate-800 px-3 py-2 rounded-lg outline-none font-mono text-sm text-indigo-400"
              placeholder="手动输入模型名"
            />
          </div>
        ) : models.length > 0 ? (
          <select
            value={config.model}
            onChange={e => onChange({ ...config, model: e.target.value })}
            className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none font-mono text-sm text-indigo-400 cursor-pointer"
          >
            <option value="" disabled>选择模型...</option>
            {models.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        ) : (
          <input
            type="text"
            value={config.model}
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
        <div
          className="flex items-center gap-5 group cursor-pointer"
          onClick={() => setView('home')}
        >
          <div className="p-4 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-[1.5rem] shadow-2xl shadow-indigo-500/30 group-hover:scale-110 transition-transform duration-500">
            <Trophy size={32} className="text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-black tracking-tighter leading-none mb-1">
              GRANDMASTER <span className="text-indigo-500">AI</span>
            </h1>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <p className="text-[10px] font-black text-slate-500 tracking-[0.3em] uppercase">
                Ready for Checkmate
              </p>
            </div>
          </div>
        </div>
        <div className="flex gap-3">
          {view !== 'home' && (
            <button
              onClick={() => setView('home')}
              className="flex items-center gap-2 px-5 py-3 bg-slate-900 border border-slate-800 rounded-2xl hover:border-slate-700 transition-all text-slate-400 font-bold text-sm"
            >
              <ArrowLeft size={16} /> 主页
            </button>
          )}
          <button
            onClick={() => setView('settings')}
            className="flex items-center gap-3 px-6 py-3 bg-slate-900 border border-slate-800 rounded-2xl hover:border-indigo-500/50 hover:bg-slate-800 transition-all text-white font-black text-sm shadow-2xl group"
          >
            <Settings size={18} className="text-indigo-500 group-hover:rotate-90 transition-transform duration-500" />
            模型设置
          </button>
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

          {/* Mode cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 w-full">
            {/* PVP */}
            <button
              onClick={() => setGameMode('pvp')}
              className={`relative flex flex-col items-center gap-4 p-8 rounded-3xl border-2 transition-all text-left group ${
                gameMode === 'pvp'
                  ? 'border-indigo-500 bg-indigo-500/10 shadow-[0_0_30px_rgba(99,102,241,0.2)]'
                  : 'border-slate-800 bg-slate-900 hover:border-slate-700'
              }`}
            >
              <div className={`p-4 rounded-2xl transition-all ${gameMode === 'pvp' ? 'bg-indigo-600' : 'bg-slate-800'}`}>
                <Users size={32} className="text-white" />
              </div>
              <div>
                <div className="font-black text-xl mb-2">双人对战</div>
                <div className="text-slate-500 text-sm leading-relaxed">两名玩家在同一设备上轮流落子，无需配置模型</div>
              </div>
              {gameMode === 'pvp' && (
                <div className="absolute top-4 right-4 w-3 h-3 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.8)]" />
              )}
            </button>

            {/* PVE */}
            <button
              onClick={() => setGameMode('pve')}
              className={`relative flex flex-col items-center gap-4 p-8 rounded-3xl border-2 transition-all text-left group ${
                gameMode === 'pve'
                  ? 'border-purple-500 bg-purple-500/10 shadow-[0_0_30px_rgba(168,85,247,0.2)]'
                  : 'border-slate-800 bg-slate-900 hover:border-slate-700'
              }`}
            >
              <div className={`p-4 rounded-2xl transition-all ${gameMode === 'pve' ? 'bg-purple-600' : 'bg-slate-800'}`}>
                <Bot size={32} className="text-white" />
              </div>
              <div>
                <div className="font-black text-xl mb-2">人机对战</div>
                <div className="text-slate-500 text-sm leading-relaxed">白方（你）对阵 AI 黑方，支持难度调节</div>
              </div>
              {gameMode === 'pve' && (
                <div className="absolute top-4 right-4 w-3 h-3 rounded-full bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.8)]" />
              )}
            </button>

            {/* EVE */}
            <button
              onClick={() => setGameMode('eve')}
              className={`relative flex flex-col items-center gap-4 p-8 rounded-3xl border-2 transition-all text-left group ${
                gameMode === 'eve'
                  ? 'border-amber-500 bg-amber-500/10 shadow-[0_0_30px_rgba(245,158,11,0.2)]'
                  : 'border-slate-800 bg-slate-900 hover:border-slate-700'
              }`}
            >
              <div className={`p-4 rounded-2xl transition-all ${gameMode === 'eve' ? 'bg-amber-600' : 'bg-slate-800'}`}>
                <Zap size={32} className="text-white" />
              </div>
              <div>
                <div className="font-black text-xl mb-2">AI 对战</div>
                <div className="text-slate-500 text-sm leading-relaxed">两个 AI 模型自动对弈，分别配置白方与黑方</div>
              </div>
              {gameMode === 'eve' && (
                <div className="absolute top-4 right-4 w-3 h-3 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.8)]" />
              )}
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
                  <button
                    key={d}
                    onClick={() => setDifficulty(d)}
                    className={`py-3 rounded-xl text-sm font-black uppercase tracking-wide transition-all border-2 ${
                      active ? activeStyle : 'border-slate-800 bg-slate-950 text-slate-600 hover:text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Start button */}
          <button
            onClick={() => startGame(gameMode)}
            className="w-full py-6 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-[1.5rem] font-black text-2xl shadow-2xl shadow-indigo-500/30 transition-all active:scale-[0.98] tracking-tight"
          >
            开始游戏
          </button>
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
            <div
              className={`relative overflow-hidden p-4 rounded-2xl bg-slate-900 border border-slate-800 transition-all duration-500 ${
                thinkingAny ? 'ring-2 ring-purple-600/50 shadow-2xl shadow-purple-600/20' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className={`p-3 rounded-xl transition-all ${thinkingAny ? 'bg-purple-600 animate-pulse' : 'bg-slate-800 text-slate-500'}`}>
                    <Cpu size={22} />
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-0.5">{gameModeLabel}</div>
                    <div className="font-black text-slate-200 text-base leading-none">
                      {gameMode === 'pvp'
                        ? (game.turn() === 'w' ? '白方落子' : '黑方落子')
                        : gameMode === 'pve'
                        ? (game.turn() === 'w' ? '你的回合' : `AI 思考中…`)
                        : (game.turn() === 'w' ? `白方 AI 思考中…` : `黑方 AI 思考中…`)}
                    </div>
                  </div>
                </div>

                {/* Clocks */}
                <div className="flex items-center gap-5">
                  <div className="text-center">
                    <div className="text-[9px] text-slate-500 uppercase tracking-widest mb-1 flex items-center gap-1 justify-center">
                      <Clock size={9} /> {gameMode === 'eve' ? '白方 AI' : gameMode === 'pve' ? 'AI' : '黑方'}
                    </div>
                    <div className={`font-mono font-black text-xl tabular-nums ${game.turn() === 'b' && !game.isGameOver() ? 'text-purple-400' : 'text-slate-500'}`}>
                      {fmt(clocks.b)}
                    </div>
                  </div>
                  <div className="text-slate-700 font-black">vs</div>
                  <div className="text-center">
                    <div className="text-[9px] text-slate-500 uppercase tracking-widest mb-1 flex items-center gap-1 justify-center">
                      <Clock size={9} /> {gameMode === 'eve' ? '黑方 AI' : gameMode === 'pve' ? '你' : '白方'}
                    </div>
                    <div className={`font-mono font-black text-xl tabular-nums ${game.turn() === 'w' && !game.isGameOver() ? 'text-emerald-400' : 'text-slate-500'}`}>
                      {fmt(clocks.w)}
                    </div>
                  </div>
                  <div className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold border ${difficultyColor}`}>
                    {difficultyLabel}
                  </div>
                </div>
              </div>
              {thinkingAny && (
                <div className="absolute bottom-0 left-0 h-0.5 bg-gradient-to-r from-purple-600 to-indigo-600 animate-progress-indefinite w-full" />
              )}
            </div>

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

                  let bg = isDark ? 'bg-slate-700' : 'bg-slate-300';
                  if (isSelected) bg = '!bg-purple-500/60';
                  else if (isLast) bg = isDark ? '!bg-indigo-500/30' : '!bg-indigo-300/40';

                  return (
                    <div
                      key={sq}
                      onClick={() => onSquareClick(sq)}
                      className={`relative flex items-center justify-center cursor-pointer transition-colors duration-150 aspect-square ${bg}`}
                    >
                      {c === 0 && (
                        <span className={`absolute top-0.5 left-1 text-[9px] font-bold pointer-events-none z-10 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                          {ROWS[r]}
                        </span>
                      )}
                      {r === 7 && (
                        <span className={`absolute bottom-0.5 right-1 text-[9px] font-bold pointer-events-none z-10 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                          {COLS[c]}
                        </span>
                      )}
                      {isOption && !piece && (
                        <div className="absolute z-20 w-[30%] h-[30%] rounded-full bg-emerald-400/50 pointer-events-none" />
                      )}
                      {isOption && piece && (
                        <div className="absolute inset-0 z-20 rounded-sm ring-[4px] ring-inset ring-emerald-500/60 pointer-events-none" />
                      )}
                      {piece && (
                        <span
                          className="relative z-30 select-none leading-none transition-transform duration-150 hover:scale-110"
                          style={{
                            fontSize: 'clamp(1.4rem, 4.5vw, 2.2rem)',
                            color: piece.color === 'w' ? '#f8fafc' : '#1e293b',
                            filter: piece.color === 'w'
                              ? 'drop-shadow(0 1px 3px rgba(0,0,0,1)) drop-shadow(0 0 3px rgba(0,0,0,0.8))'
                              : 'drop-shadow(0 1px 2px rgba(255,255,255,0.5)) drop-shadow(0 0 2px rgba(255,255,255,0.3))',
                          }}
                        >
                          {PIECE_SYMBOLS[piece.type][piece.color as 'w' | 'b']}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Game over overlay */}
              {game.isGameOver() && (
                <div className="absolute inset-0 bg-black/80 backdrop-blur-xl flex flex-col items-center justify-center rounded-2xl z-50">
                  <div className="w-24 h-24 bg-indigo-600 rounded-full flex items-center justify-center mb-6 shadow-2xl shadow-indigo-500/40 animate-bounce">
                    <Trophy size={48} className="text-white" />
                  </div>
                  <h2 className="text-5xl font-black mb-3 tracking-tighter">棋局结束</h2>
                  <p className="text-xl text-indigo-400 mb-10 font-bold uppercase tracking-widest">
                    {game.isCheckmate()
                      ? (game.turn() === 'w' ? '黑方胜利！将死！' : '白方胜利！将死！')
                      : game.isDraw() ? '和局' : '游戏结束'}
                  </p>
                  <div className="flex gap-4">
                    <button onClick={resetGame} className="px-8 py-4 bg-white text-black hover:bg-indigo-500 hover:text-white rounded-2xl font-black shadow-2xl transition-all active:scale-95">
                      再来一局
                    </button>
                    <button onClick={() => setView('home')} className="px-8 py-4 bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700 rounded-2xl font-black transition-all active:scale-95">
                      返回主页
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* AI log console */}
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
          </div>

          {/* Right sidebar */}
          <div className="lg:col-span-4 flex flex-col gap-5">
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
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════
          SETTINGS VIEW — inline JSX to preserve input focus
      ══════════════════════════════════════════════ */}
      {view === 'settings' && (
        <div className="w-full max-w-2xl space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-[2.5rem] overflow-hidden shadow-[0_64px_128px_-20px_rgba(0,0,0,1)]">
            <div className="p-8 border-b border-slate-800">
              <h2 className="text-2xl font-black tracking-tight mb-1">AI 模型配置中心</h2>
              <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">Connect your local inference engine</p>
            </div>

            <div className="p-8 space-y-10">
              {/* Black AI (used in PVE and EVE) */}
              <ModelSelector
                label={gameMode === 'eve' ? '⬛ 黑方 AI（自动对弈黑方）' : '⬛ AI 模型（黑方）'}
                config={aiConfigB}
                onChange={setAiConfigB}
              />

              {/* White AI (only shown for EVE mode) */}
              {gameMode === 'eve' && (
                <div className="border-t border-slate-800 pt-8">
                  <ModelSelector
                    label="⬜ 白方 AI（自动对弈白方）"
                    config={aiConfigW}
                    onChange={setAiConfigW}
                  />
                </div>
              )}

              {gameMode !== 'eve' && (
                <div className="p-4 bg-slate-800/30 border border-slate-800 rounded-2xl text-[12px] text-slate-500 leading-relaxed">
                  <span className="text-amber-400 font-bold">提示：</span>
                  切换到「AI 对战」模式后，可分别配置白方和黑方的模型。
                </div>
              )}

              <button
                onClick={() => setView(view === 'settings' ? 'home' : 'game')}
                className="w-full py-5 bg-white hover:bg-indigo-600 text-black hover:text-white rounded-[1.5rem] font-black text-xl shadow-2xl transition-all active:scale-[0.98] flex items-center justify-center gap-4 group"
              >
                <Save size={22} className="group-hover:animate-bounce" />
                保存并返回
              </button>
            </div>

            <div className="bg-indigo-600/5 p-6 text-[11px] text-slate-500 leading-relaxed italic border-t border-slate-800/50">
              <span className="text-indigo-400 font-black uppercase not-italic mr-2">Note:</span>
              确保服务已开启 Server 模式，端点格式：
              <span className="font-mono text-slate-400 not-italic"> http://host:port/v1</span>
            </div>
          </div>
        </div>
      )}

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
