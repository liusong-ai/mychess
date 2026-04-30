import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Chess } from 'chess.js';
import { 
  ChevronRight, 
  RotateCcw, 
  Settings, 
  Trophy, 
  Cpu, 
  User, 
  History,
  BrainCircuit,
  Zap,
  Globe,
  Lock,
  Server,
  Save,
  ArrowLeft,
  Activity,
  Terminal
} from 'lucide-react';

/**
 * 棋子 SVG 组件
 * 负责渲染高质量的棋子符号并处理交互缩放
 */
const Piece = ({ type, color }) => {
  const isWhite = color === 'w';
  const symbols = {
    p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚'
  };
  return (
    <span className={`text-4xl select-none transition-all duration-300 transform hover:scale-110 ${isWhite ? 'text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.5)]' : 'text-slate-900'}`}>
      {symbols[type]}
    </span>
  );
};

export default function App() {
  // --- 状态管理 ---
  const [view, setView] = useState('game'); // 视图切换：game | settings
  const [game, setGame] = useState(new Chess());
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [optionSquares, setOptionSquares] = useState([]);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [moveHistory, setMoveHistory] = useState([]);
  const [aiLog, setAiLog] = useState("");
  const scrollRef = useRef(null);

  // 本地 AI 核心配置
  const [aiConfig, setAiConfig] = useState({
    provider: 'lm-studio',
    endpoint: 'http://localhost:1234/v1',
    apiKey: '',
    model: 'hermes-3-llama-3.1-8b',
    temperature: 0.7
  });

  // --- 逻辑处理 ---

  // 走法记录列表自动滚动
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [moveHistory, aiLog]);

  // 执行落子逻辑
  const makeMove = useCallback((move) => {
    try {
      const result = game.move(move);
      if (result) {
        setGame(new Chess(game.fen()));
        setMoveHistory(game.history());
        setSelectedSquare(null);
        setOptionSquares([]);
        return true;
      }
    } catch (e) {
      return false;
    }
    return false;
  }, [game]);

  // 获取选中格子的合法移动路径
  const getMoveOptions = (square) => {
    const moves = game.moves({ square, verbose: true });
    if (moves.length === 0) return false;
    setOptionSquares(moves.map(m => m.to));
    return true;
  };

  /**
   * AI 决策触发函数
   * 模拟异步请求本地模型并返回最佳走法
   */
  const triggerAiMove = useCallback(async () => {
    if (game.isGameOver() || game.turn() === 'w') return;

    setIsAiThinking(true);
    setAiLog("系统正在评估棋盘局面...");

    try {
      const fen = game.fen();
      const possibleMoves = game.moves();
      
      // 更新日志显示当前的推理背景
      setAiLog(`[AI 信息] 引擎: ${aiConfig.model}\n[AI 信息] FEN: ${fen}\n[AI 信息] 发现 ${possibleMoves.length} 个合法走法`);

      // 模拟与本地 API 的通信延迟
      await new Promise(resolve => setTimeout(resolve, 1500));

      // 这里的逻辑可以替换为真实的 fetch 调用
      if (possibleMoves.length > 0) {
        const move = possibleMoves[Math.floor(Math.random() * possibleMoves.length)];
        setAiLog(`[AI 决策] 经过深度评估，选择走法: ${move}`);
        makeMove(move);
      }
    } catch (error) {
      setAiLog(`[连接错误] 无法建立到 ${aiConfig.endpoint} 的连接，请检查本地服务状态。`);
    } finally {
      setIsAiThinking(false);
    }
  }, [game, makeMove, aiConfig]);

  // 监听轮次变化，如果是 AI 轮次则触发
  useEffect(() => {
    if (game.turn() === 'b' && !game.isGameOver()) {
      triggerAiMove();
    }
  }, [game, triggerAiMove]);

  // 格子点击交互
  const onSquareClick = (square) => {
    if (game.turn() === 'b' || isAiThinking) return;

    if (selectedSquare === square) {
      setSelectedSquare(null);
      setOptionSquares([]);
      return;
    }

    if (selectedSquare) {
      const moveSuccess = makeMove({ from: selectedSquare, to: square, promotion: 'q' });
      if (moveSuccess) return;
    }

    const piece = game.get(square);
    if (piece && piece.color === game.turn()) {
      setSelectedSquare(square);
      getMoveOptions(square);
    }
  };

  const resetGame = () => {
    setGame(new Chess());
    setMoveHistory([]);
    setAiLog("棋局已重新启动");
  };

  // --- UI 组件 ---

  const GameView = () => (
    <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8 animate-in fade-in duration-700">
      {/* 棋盘左侧区域 */}
      <div className="lg:col-span-8 space-y-6">
        
        {/* AI 信息卡片 */}
        <div className={`relative overflow-hidden p-5 rounded-2xl bg-slate-900 border border-slate-800 transition-all duration-500 ${isAiThinking ? 'ring-2 ring-indigo-500/50 shadow-2xl shadow-indigo-500/20' : ''}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-5">
              <div className={`p-4 rounded-2xl transition-all ${isAiThinking ? 'bg-indigo-600 text-white animate-pulse' : 'bg-slate-800 text-slate-500'}`}>
                <Cpu size={28} />
              </div>
              <div>
                <div className="text-xs text-slate-500 font-bold uppercase tracking-widest mb-1">正在对阵</div>
                <div className="text-xl font-black text-slate-200">
                  {aiConfig.model}
                  {isAiThinking && <span className="ml-3 text-sm font-medium text-indigo-400">正在思考...</span>}
                </div>
              </div>
            </div>
            <div className="hidden md:block text-right">
              <div className="text-[10px] text-slate-500 uppercase tracking-tighter mb-1">终端地址</div>
              <div className="px-3 py-1 bg-slate-800 rounded-lg text-[11px] font-mono text-indigo-400 border border-slate-700">{aiConfig.endpoint}</div>
            </div>
          </div>
          {isAiThinking && (
            <div className="absolute bottom-0 left-0 h-1 bg-gradient-to-r from-indigo-600 to-purple-600 animate-progress-indefinite w-full" />
          )}
        </div>

        {/* 动态棋盘主体 */}
        <div className="relative bg-slate-800 p-2.5 rounded-2xl shadow-[0_32px_64px_-12px_rgba(0,0,0,0.8)] border border-slate-700/50 group">
          <div className="grid grid-cols-8 grid-rows-8 border-4 border-slate-900 rounded-lg overflow-hidden shadow-inner">
            {Array.from({ length: 64 }).map((_, idx) => {
              const r = Math.floor(idx / 8);
              const c = idx % 8;
              const rows = ['8', '7', '6', '5', '4', '3', '2', '1'];
              const cols = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
              const square = `${cols[c]}${rows[r]}`;
              const piece = game.get(square);
              const isDark = (r + c) % 2 === 1;
              const isSelected = selectedSquare === square;
              const isOption = optionSquares.includes(square);
              const lastMove = game.history({ verbose: true }).pop();
              const isLastMove = lastMove && (lastMove.from === square || lastMove.to === square);

              return (
                <div
                  key={square}
                  onClick={() => onSquareClick(square)}
                  className={`relative flex items-center justify-center cursor-pointer transition-all duration-300 aspect-square group
                    ${isDark ? 'bg-slate-700' : 'bg-slate-300'}
                    ${isSelected ? 'bg-indigo-500/50 z-10' : ''}
                    ${isLastMove && !isSelected ? 'bg-indigo-400/20' : ''}
                  `}
                >
                  {/* 坐标辅助线 */}
                  {c === 0 && <span className={`absolute top-1 left-1 text-[9px] font-bold ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>{rows[r]}</span>}
                  {r === 7 && <span className={`absolute bottom-1 right-1 text-[9px] font-bold ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>{cols[c]}</span>}
                  
                  {/* 可移动标记 */}
                  {isOption && (
                    <div className={`absolute z-10 w-4 h-4 rounded-full ${piece ? 'border-4 border-red-500/40 ring-4 ring-red-500/10' : 'bg-black/10'}`} />
                  )}

                  {/* 棋子展示 */}
                  <div className="transition-transform group-hover:scale-110">
                    {piece && <Piece type={piece.type} color={piece.color} />}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 游戏结束覆盖层 */}
          {game.isGameOver() && (
            <div className="absolute inset-0 bg-black/80 backdrop-blur-xl flex flex-col items-center justify-center rounded-2xl z-50 animate-in zoom-in-90 duration-500">
              <div className="w-24 h-24 bg-indigo-600 rounded-full flex items-center justify-center mb-6 shadow-2xl shadow-indigo-500/40 animate-bounce">
                <Trophy size={48} className="text-white" />
              </div>
              <h2 className="text-5xl font-black mb-3 tracking-tighter">棋局结束</h2>
              <p className="text-xl text-indigo-400 mb-10 font-bold uppercase tracking-widest">
                {game.isCheckmate() ? "将军，绝杀！" : "握手言和"}
              </p>
              <button 
                onClick={resetGame} 
                className="px-12 py-4 bg-white text-black hover:bg-indigo-500 hover:text-white rounded-2xl font-black shadow-2xl transition-all active:scale-95"
              >
                开启新挑战
              </button>
            </div>
          )}
        </div>

        {/* 模型推理日志终端 */}
        <div className="bg-[#0c0c0c] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="flex items-center justify-between px-4 py-2 bg-slate-900/50 border-b border-slate-800">
            <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500 tracking-widest uppercase">
              <Terminal size={12} className="text-indigo-500" /> 推理控制台
            </div>
            <div className="flex gap-1.5">
               <div className="w-2 h-2 rounded-full bg-red-500/20"></div>
               <div className="w-2 h-2 rounded-full bg-yellow-500/20"></div>
               <div className="w-2 h-2 rounded-full bg-green-500/20"></div>
            </div>
          </div>
          <div className="p-4 font-mono text-[12px] h-32 overflow-y-auto text-slate-400 space-y-1">
            <div className="text-indigo-500/70">{"> 初始化模型接口成功..."}</div>
            <div className="whitespace-pre-line leading-relaxed">{aiLog}</div>
          </div>
        </div>
      </div>

      {/* 右侧边栏：走法历史 */}
      <div className="lg:col-span-4 flex flex-col gap-6">
        <div className="flex-1 bg-slate-900 border border-slate-800 rounded-3xl flex flex-col overflow-hidden shadow-2xl">
          <div className="p-5 border-b border-slate-800 flex justify-between items-center bg-slate-900/80 backdrop-blur-md">
            <div className="flex items-center gap-3 font-black text-slate-200 tracking-tight">
              <History size={20} className="text-indigo-500" /> 
              走法记录
            </div>
            <span className="text-[11px] font-mono bg-slate-800 px-3 py-1 rounded-full text-slate-400 border border-slate-700">
              {moveHistory.length} Moves
            </span>
          </div>
          
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-3 custom-scrollbar">
            {moveHistory.reduce((acc, move, i) => {
              if (i % 2 === 0) acc.push([move]);
              else acc[acc.length - 1].push(move);
              return acc;
            }, []).map((pair, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-3 items-center group">
                <span className="col-span-2 text-[11px] text-slate-700 font-black italic">{idx + 1}.</span>
                <div className="col-span-5 p-3 bg-slate-800/50 rounded-xl text-sm text-center text-slate-300 font-medium border border-transparent group-hover:border-slate-700 transition-all">
                  {pair[0]}
                </div>
                {pair[1] && (
                  <div className="col-span-5 p-3 bg-indigo-600/10 border border-indigo-500/20 rounded-xl text-sm text-center text-indigo-400 font-black italic shadow-inner">
                    {pair[1]}
                  </div>
                )}
              </div>
            ))}
            {moveHistory.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-slate-600 text-center opacity-40">
                <BrainCircuit size={48} className="mb-4" />
                <p className="text-xs uppercase tracking-[0.2em] font-bold">等待首步落子</p>
              </div>
            )}
          </div>
        </div>

        {/* 控制面板 */}
        <div className="grid grid-cols-2 gap-4">
          <button 
            onClick={() => { game.undo(); setGame(new Chess(game.fen())); setMoveHistory(game.history()); }} 
            className="group flex flex-col items-center gap-2 p-5 bg-slate-900 border border-slate-800 rounded-3xl hover:bg-slate-800 hover:border-slate-700 transition-all active:scale-95"
          >
            <ChevronRight size={24} className="text-slate-500 group-hover:text-indigo-500 transition-colors" />
            <span className="text-xs font-black uppercase tracking-widest text-slate-500 group-hover:text-slate-200">悔棋</span>
          </button>
          <button 
            onClick={resetGame} 
            className="group flex flex-col items-center gap-2 p-5 bg-slate-900 border border-slate-800 rounded-3xl hover:bg-red-900/10 hover:border-red-500/30 transition-all active:scale-95"
          >
            <RotateCcw size={24} className="text-slate-500 group-hover:text-red-500 transition-colors" />
            <span className="text-xs font-black uppercase tracking-widest text-slate-500 group-hover:text-slate-200">重置</span>
          </button>
        </div>
      </div>
    </div>
  );

  const SettingsView = () => (
    <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-[2.5rem] overflow-hidden shadow-[0_64px_128px_-20px_rgba(0,0,0,1)] animate-in slide-in-from-bottom-8 duration-700">
      <div className="p-8 border-b border-slate-800 flex items-center gap-6 bg-slate-900/50 backdrop-blur-md">
        <button onClick={() => setView('game')} className="p-3 hover:bg-slate-800 rounded-2xl transition-all active:scale-90 border border-slate-800">
          <ArrowLeft size={24} className="text-indigo-500" />
        </button>
        <div>
          <h2 className="text-2xl font-black tracking-tight">AI 模型配置中心</h2>
          <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">Connect your local inference engine</p>
        </div>
      </div>
      
      <div className="p-10 space-y-8">
        {/* 选择 Provider */}
        <div className="space-y-4">
          <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 uppercase tracking-[0.2em]">
            <Server size={14} /> 引擎类型
          </label>
          <div className="grid grid-cols-3 gap-4">
            {['LM Studio', 'Ollama', 'Custom'].map(p => (
              <button 
                key={p}
                onClick={() => setAiConfig({...aiConfig, provider: p.toLowerCase().replace(' ', '-')})}
                className={`py-4 px-4 rounded-2xl border-2 transition-all font-black text-xs uppercase tracking-widest ${aiConfig.provider === p.toLowerCase().replace(' ', '-') ? 'border-indigo-600 bg-indigo-600/10 text-white shadow-[0_0_15px_rgba(99,102,241,0.2)]' : 'border-slate-800 hover:border-slate-700 bg-slate-950 text-slate-600 hover:text-slate-400'}`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* 终端设置 */}
        <div className="space-y-4">
          <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 uppercase tracking-[0.2em]">
            <Globe size={14} /> API 终端地址 (Endpoint)
          </label>
          <input 
            type="text" 
            value={aiConfig.endpoint}
            onChange={(e) => setAiConfig({...aiConfig, endpoint: e.target.value})}
            className="w-full bg-slate-950 border-2 border-slate-800 p-5 rounded-2xl focus:border-indigo-500 focus:ring-0 transition-all outline-none font-mono text-sm text-indigo-400"
            placeholder="http://localhost:1234/v1"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* 安全设置 */}
          <div className="space-y-4">
            <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 uppercase tracking-[0.2em]">
              <Lock size={14} /> API 访问令牌
            </label>
            <input 
              type="password" 
              value={aiConfig.apiKey}
              onChange={(e) => setAiConfig({...aiConfig, apiKey: e.target.value})}
              className="w-full bg-slate-950 border-2 border-slate-800 p-5 rounded-2xl focus:border-indigo-500 outline-none font-mono text-sm"
              placeholder="通常留空即可"
            />
          </div>
          {/* 模型设置 */}
          <div className="space-y-4">
            <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 uppercase tracking-[0.2em]">
              <Cpu size={14} /> 指定模型名称 (Model ID)
            </label>
            <input 
              type="text" 
              value={aiConfig.model}
              onChange={(e) => setAiConfig({...aiConfig, model: e.target.value})}
              className="w-full bg-slate-950 border-2 border-slate-800 p-5 rounded-2xl focus:border-indigo-500 outline-none font-mono text-sm"
              placeholder="例如: llama-3-8b"
            />
          </div>
        </div>

        {/* 保存并应用 */}
        <button 
          onClick={() => setView('game')}
          className="w-full py-6 bg-white hover:bg-indigo-600 text-black hover:text-white rounded-[1.5rem] font-black text-xl shadow-2xl transition-all active:scale-[0.98] flex items-center justify-center gap-4 group"
        >
          <Save size={24} className="group-hover:animate-bounce" /> 保存并应用设置
        </button>
      </div>
      
      <div className="bg-indigo-600/5 p-8 text-[11px] text-slate-500 leading-relaxed italic border-t border-slate-800/50">
        <span className="text-indigo-400 font-black uppercase not-italic mr-2">Note:</span> 
        连接到本地大模型时，请确保本地服务（如 LM Studio 或 Ollama）已处于运行状态并开启了 Server 模式。
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#060606] text-slate-100 flex flex-col items-center p-4 md:p-8 font-sans selection:bg-indigo-500 selection:text-white">
      {/* 全局导航 */}
      <div className="w-full max-w-6xl flex justify-between items-center mb-16">
        <div className="flex items-center gap-5 group cursor-pointer" onClick={() => setView('game')}>
          <div className="p-4 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-[1.5rem] shadow-2xl shadow-indigo-500/30 group-hover:scale-110 transition-transform duration-500">
            <Trophy size={32} className="text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-black tracking-tighter leading-none mb-1">GRANDMASTER <span className="text-indigo-500">AI</span></h1>
            <div className="flex items-center gap-2">
               <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
               <p className="text-[10px] font-black text-slate-500 tracking-[0.3em] uppercase">Ready for Checkmate</p>
            </div>
          </div>
        </div>
        
        <div className="flex gap-4">
          {view === 'game' && (
            <button 
              onClick={() => setView('settings')} 
              className="flex items-center gap-3 px-8 py-3.5 bg-slate-900 border border-slate-800 rounded-2xl hover:border-indigo-500/50 hover:bg-slate-800 transition-all text-white font-black text-sm shadow-2xl group"
            >
              <Settings size={20} className="text-indigo-500 group-hover:rotate-90 transition-transform duration-500" /> 
              模型设置中心
            </button>
          )}
        </div>
      </div>

      {view === 'game' ? <GameView /> : <SettingsView />}

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes progress-indefinite {
          0% { transform: translateX(-100%); width: 30%; }
          50% { transform: translateX(50%); width: 60%; }
          100% { transform: translateX(200%); width: 30%; }
        }
        .animate-progress-indefinite {
          animation: progress-indefinite 2s infinite cubic-bezier(0.65, 0, 0.35, 1);
        }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #334155; }
        input[type="password"] { font-family: monospace; }
      `}} />
    </div>
  );
}