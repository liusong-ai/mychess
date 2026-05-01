import { useState, useEffect, useCallback } from 'react';
import { Chess } from 'chess.js';
import { translations, type Lang } from '../i18n';
import type { ModelInfo } from '../api/lsStudio';
import {
  DEFAULT_CONFIG,
  type AiConfig, type Difficulty, type WarmupStatus, type GameMode, type View,
} from '../types';

interface UseAiOptions {
  game: Chess;
  gameRef: React.MutableRefObject<Chess>;
  moveHistoryRef: React.MutableRefObject<string[]>;
  gameMode: GameMode;
  view: View;
  applyMove: (move: { from: string; to: string; promotion?: string }) => boolean;
  commitAiMove: (prevFen: string, san: string, from: string, to: string) => void;
  langRef: React.MutableRefObject<Lang>;
}

type ModelSetters = {
  setModels: React.Dispatch<React.SetStateAction<ModelInfo[]>>;
  setError: React.Dispatch<React.SetStateAction<string | null>>;
  setLoading: React.Dispatch<React.SetStateAction<boolean>>;
};

function getMaterial(fen: string): string {
  const board = fen.split(' ')[0];
  const c: Record<string, number> = { P:0,N:0,B:0,R:0,Q:0,p:0,n:0,b:0,r:0,q:0 };
  for (const ch of board) if (ch in c) c[ch]++;
  const wv = c.Q*9+c.R*5+c.B*3+c.N*3+c.P;
  const bv = c.q*9+c.r*5+c.b*3+c.n*3+c.p;
  const diff = wv - bv;
  const adv = diff > 0 ? ` (+${diff} White)` : diff < 0 ? ` (+${Math.abs(diff)} Black)` : ' (equal)';
  return `White: ${c.Q}Q ${c.R}R ${c.B}B ${c.N}N ${c.P}P | Black: ${c.q}Q ${c.r}R ${c.b}B ${c.n}N ${c.p}P${adv}`;
}

function toPgn(history: string[]): string {
  return history.reduce((pgn, mv, i) => pgn + (i % 2 === 0 ? `${Math.floor(i/2)+1}. ` : '') + mv + ' ', '').trim();
}

export function useAi({ game, gameRef, moveHistoryRef, gameMode, view, applyMove, commitAiMove, langRef }: UseAiOptions) {
  const [isAiThinking, setIsAiThinking] = useState<{ w: boolean; b: boolean }>({ w: false, b: false });
  const [aiLogs, setAiLogs] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [aiConfigB, setAiConfigB] = useState<AiConfig>({ ...DEFAULT_CONFIG });
  const [aiConfigW, setAiConfigW] = useState<AiConfig>({ ...DEFAULT_CONFIG });
  const [warmupB, setWarmupB] = useState<WarmupStatus>('idle');
  const [warmupW, setWarmupW] = useState<WarmupStatus>('idle');

  const [modelsB, setModelsB] = useState<ModelInfo[]>([]);
  const [modelsErrorB, setModelsErrorB] = useState<string | null>(null);
  const [loadingModelsB, setLoadingModelsB] = useState(false);
  const [modelsW, setModelsW] = useState<ModelInfo[]>([]);
  const [modelsErrorW, setModelsErrorW] = useState<string | null>(null);
  const [loadingModelsW, setLoadingModelsW] = useState(false);

  useEffect(() => { setWarmupB('idle'); }, [aiConfigB.model, aiConfigB.endpoint]);
  useEffect(() => { setWarmupW('idle'); }, [aiConfigW.model, aiConfigW.endpoint]);

  const addLog = useCallback((msg: string) => setAiLogs(prev => [...prev, msg]), []);

  const clearLogs = useCallback((msg?: string) => {
    setAiLogs(msg ? [msg] : []);
  }, []);

  // ── Model loading ──────────────────────────────────────────────────────────
  const loadModels = useCallback(async (endpoint: string, apiKey: string, setters: ModelSetters) => {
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
        (m: any) => ({ id: m.id, name: m.id }),
      );
      setters.setModels(list);
    } catch (e: any) {
      setters.setError(e.message);
    } finally {
      setters.setLoading(false);
    }
  }, []);

  const settersB: ModelSetters = { setModels: setModelsB, setError: setModelsErrorB, setLoading: setLoadingModelsB };
  const settersW: ModelSetters = { setModels: setModelsW, setError: setModelsErrorW, setLoading: setLoadingModelsW };

  const refreshModelsB = useCallback(() => loadModels(aiConfigB.endpoint, aiConfigB.apiKey, settersB), [aiConfigB.endpoint, aiConfigB.apiKey, loadModels]); // eslint-disable-line react-hooks/exhaustive-deps
  const refreshModelsW = useCallback(() => loadModels(aiConfigW.endpoint, aiConfigW.apiKey, settersW), [aiConfigW.endpoint, aiConfigW.apiKey, loadModels]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (view === 'settings') refreshModelsB();
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Warmup ─────────────────────────────────────────────────────────────────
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

  // ── AI move ────────────────────────────────────────────────────────────────
  const runAiMove = useCallback(async (side: 'w' | 'b', config: AiConfig) => {
    if (gameRef.current.isGameOver()) return;
    if (gameRef.current.turn() !== side) return;

    setIsAiThinking(prev => ({ ...prev, [side]: true }));
    setAiLogs([]);

    const current = gameRef.current;
    const legalMoves = current.moves({ verbose: true }) as any[];
    const L = translations[langRef.current!];
    const isZh = langRef.current === 'zh';
    const sideLabel = side === 'w' ? 'White' : 'Black';
    addLog(`[${side === 'w' ? L.clock_white_ai : L.clock_black_ai}] ${isZh ? `检测到 ${legalMoves.length} 个合法走法` : `Found ${legalMoves.length} legal moves`}`);

    try {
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
      const pgn = toPgn(moveHistoryRef.current!);
      const material = getMaterial(fen);

      let systemPrompt: string;
      let userPrompt: string;
      let temperature: number;
      let maxTokens: number;

      if (difficulty === 'easy') {
        temperature = 1.0; maxTokens = 64;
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
        temperature = 0.5; maxTokens = 1024;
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
        temperature = 0.1; maxTokens = 4096;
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
        model: config.model, temperature, max_tokens: maxTokens,
        fen, material, legalMoves: legalMoves.length,
        pgn: pgn || '(none)', system: systemPrompt, user: userPrompt,
      });

      addLog(`[${isZh ? '模型' : 'Model'}] ${config.model}  temp=${temperature}`);
      addLog(`[FEN ] ${fen}`);
      if (pgn) addLog(`[PGN ] ${pgn.slice(0, 100)}${pgn.length > 100 ? '...' : ''}`);
      addLog(`[${isZh ? '物质' : 'Material'}] ${material}`);
      addLog(`[${isZh ? '走法' : 'Moves'}] ${legalMoves.length} ${isZh ? '个候选' : 'candidates'}: ${sanList.slice(0, 80)}${sanList.length > 80 ? '...' : ''}`);
      addLog(`${L.ai_log_network} ${isZh ? 'AI 正在思考...' : 'AI is thinking...'}`);

      const url = `${config.endpoint}/chat/completions`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey || 'lmstudio'}` },
        body: JSON.stringify({
          model: config.model, temperature, max_tokens: maxTokens,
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
        finish_reason: finishReason, content: msg.content,
        reasoning_content: msg.reasoning_content, usage: data?.usage,
      });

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
        commitAiMove(prevFen, sanResult.san, sanResult.from, sanResult.to);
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
  }, [difficulty, applyMove, commitAiMove, addLog]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Trigger AI turn ────────────────────────────────────────────────────────
  useEffect(() => {
    if (view !== 'game' || gameMode === 'online' || game.isGameOver()) return;
    const turn = game.turn() as 'w' | 'b';
    if (gameMode === 'pvp') return;
    if (gameMode === 'pve' && turn === 'b') {
      runAiMove('b', aiConfigB);
    } else if (gameMode === 'eve') {
      const id = setTimeout(() => runAiMove(turn, turn === 'w' ? aiConfigW : aiConfigB), 300);
      return () => clearTimeout(id);
    }
  }, [game, view]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    isAiThinking,
    aiLogs, addLog, clearLogs,
    difficulty, setDifficulty,
    aiConfigB, setAiConfigB,
    aiConfigW, setAiConfigW,
    warmupB, setWarmupB, warmupW, setWarmupW,
    warmUpModel, runAiMove,
    modelsB, modelsErrorB, loadingModelsB,
    modelsW, modelsErrorW, loadingModelsW,
    refreshModelsB, refreshModelsW,
  };
}
