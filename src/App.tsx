/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { RotateCcw, Undo2, ChevronLeft, ChevronRight, Trophy, User, LogIn } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useCatnipsAuth, CatnipsSDKProvider } from 'catnips-sdk-react';

// --- 类型定义 ---
interface Character {
  id: string;
  x: number;
  y: number;
  angle: number; // 角度 (0-360)
  state: 'idle' | 'moving' | 'shaking' | 'exited';
  color: string;
}

interface LevelData {
  characters: Omit<Character, 'state' | 'id'>[];
}

// --- 关卡数据 ---
const LEVELS: LevelData[] = [
  // Level 1: 简单，无重叠
  {
    characters: [
      { x: 0.3, y: 0.5, angle: 180, color: '#1e293b' },
      { x: 0.7, y: 0.5, angle: 0, color: '#1e293b' },
      { x: 0.5, y: 0.3, angle: 270, color: '#1e293b' },
    ]
  },
  // Level 2: 轻微重叠
  {
    characters: [
      { x: 0.45, y: 0.45, angle: 0, color: '#1e293b' },
      { x: 0.55, y: 0.45, angle: 180, color: '#1e293b' },
      { x: 0.5, y: 0.55, angle: 90, color: '#1e293b' },
      { x: 0.5, y: 0.35, angle: 270, color: '#1e293b' },
    ]
  },
  // Level 3: 复杂闭环
  {
    characters: [
      { x: 0.4, y: 0.4, angle: 0, color: '#1e293b' },    // 挡住右边
      { x: 0.6, y: 0.4, angle: 90, color: '#1e293b' },   // 挡住下边
      { x: 0.6, y: 0.6, angle: 180, color: '#1e293b' },  // 挡住左边
      { x: 0.4, y: 0.6, angle: 270, color: '#1e293b' },  // 挡住上边
      { x: 0.5, y: 0.5, angle: 45, color: '#334155' },   // 中心斜向
      { x: 0.3, y: 0.3, angle: 135, color: '#334155' },
      { x: 0.7, y: 0.7, angle: 315, color: '#334155' },
    ]
  }
];

const CHAR_RADIUS = 25;
const MOVE_SPEED = 12;

function GameContent() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [levelIndex, setLevelIndex] = useState(0);
  const [moves, setMoves] = useState(0);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [history, setHistory] = useState<Character[][]>([]);
  const [gameWon, setGameWon] = useState(false);
  const { user, loading, isLoggedIn, login } = useCatnipsAuth();
  
  // 初始化关卡
  const initLevel = useCallback((index: number) => {
    const level = LEVELS[index];
    const newChars: Character[] = level.characters.map((c, i) => ({
      ...c,
      id: `char-${i}`,
      state: 'idle'
    }));
    setCharacters(newChars);
    setMoves(0);
    setHistory([]);
    setGameWon(false);
  }, []);

  useEffect(() => {
    initLevel(levelIndex);
  }, [levelIndex, initLevel]);

  // 游戏循环
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const render = () => {
      const width = canvas.width;
      const height = canvas.height;

      // 1. 清空背景
      ctx.fillStyle = '#8CD639';
      ctx.fillRect(0, 0, width, height);

      // 2. 绘制装饰草皮
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 10; i++) {
        ctx.beginPath();
        ctx.arc(width * (i / 10), height * ((i * 7) % 10 / 10), 40, 0, Math.PI / 2);
        ctx.stroke();
      }

      // 3. 更新与绘制角色
      let allExited = true;
      const updatedChars = characters.map(char => {
        if (char.state !== 'exited') allExited = false;

        if (char.state === 'moving') {
          const rad = (char.angle * Math.PI) / 180;
          char.x += (Math.cos(rad) * MOVE_SPEED) / width;
          char.y += (Math.sin(rad) * MOVE_SPEED) / height;

          // 移出屏幕检测
          if (
            char.x < -0.1 || char.x > 1.1 ||
            char.y < -0.1 || char.y > 1.1
          ) {
            char.state = 'exited';
          }
        }

        if (char.state !== 'exited') {
          drawCharacter(ctx, char, width, height);
        }
        return char;
      });

      if (allExited && characters.length > 0 && !gameWon) {
        setGameWon(true);
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animationFrameId);
  }, [characters, gameWon]);

  // 绘制单个角色
  const drawCharacter = (ctx: CanvasRenderingContext2D, char: Character, width: number, height: number) => {
    const x = char.x * width;
    const y = char.y * height;
    const rad = (char.angle * Math.PI) / 180;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rad);

    // 阴影
    ctx.fillStyle = 'rgba(0,0,0,0.1)';
    ctx.beginPath();
    ctx.ellipse(2, 4, CHAR_RADIUS, CHAR_RADIUS * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();

    // 身体 (西装)
    ctx.fillStyle = char.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, CHAR_RADIUS, CHAR_RADIUS * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();

    // 手臂
    ctx.strokeStyle = char.color;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-CHAR_RADIUS * 0.5, -CHAR_RADIUS * 0.8);
    ctx.lineTo(CHAR_RADIUS * 0.2, -CHAR_RADIUS * 0.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-CHAR_RADIUS * 0.5, CHAR_RADIUS * 0.8);
    ctx.lineTo(CHAR_RADIUS * 0.2, CHAR_RADIUS * 0.8);
    ctx.stroke();

    // 头部 (黄色)
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(CHAR_RADIUS * 0.4, 0, CHAR_RADIUS * 0.45, 0, Math.PI * 2);
    ctx.fill();
    
    // 眼睛 (简单点缀)
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(CHAR_RADIUS * 0.6, -CHAR_RADIUS * 0.15, 2, 0, Math.PI * 2);
    ctx.arc(CHAR_RADIUS * 0.6, CHAR_RADIUS * 0.15, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  // 碰撞检测逻辑
  const checkCollision = (activeChar: Character, allChars: Character[]) => {
    const rad = (activeChar.angle * Math.PI) / 180;
    const dirX = Math.cos(rad);
    const dirY = Math.sin(rad);

    for (const other of allChars) {
      if (other.id === activeChar.id || other.state === 'exited') continue;

      // 向量计算：检查 other 是否在 activeChar 的前进路径上
      const dx = (other.x - activeChar.x);
      const dy = (other.y - activeChar.y);
      
      // 投影长度 (dot product)
      const projection = dx * dirX + dy * dirY;
      
      // 如果在身后，忽略
      if (projection < 0) continue;

      // 垂直距离 (cross product magnitude)
      const distanceSq = (dx * dx + dy * dy) - (projection * projection);
      const threshold = (CHAR_RADIUS * 2) / Math.min(window.innerWidth, window.innerHeight);
      
      // 如果垂直距离小于阈值，说明在路径上
      if (distanceSq < threshold * threshold) {
        return true;
      }
    }
    return false;
  };

  // 处理点击
  const handleCanvasClick = (e: React.MouseEvent | React.TouchEvent) => {
    if (gameWon) return;
    
    // 检查登录状态
    if (!isLoggedIn) {
      login();
      return;
    }
    
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    
    const clickX = (clientX - rect.left) / canvas.width;
    const clickY = (clientY - rect.top) / canvas.height;

    // 查找被点击的角色
    const clickedChar = characters.find(char => {
      if (char.state !== 'idle') return false;
      const dx = char.x - clickX;
      const dy = char.y - clickY;
      const dist = Math.sqrt(dx * dx * canvas.width * canvas.width + dy * dy * canvas.height * canvas.height);
      return dist < CHAR_RADIUS;
    });

    if (clickedChar) {
      const isBlocked = checkCollision(clickedChar, characters);
      
      if (isBlocked) {
        // 震动反馈 (简单实现：改变状态触发重新渲染)
        setCharacters(prev => prev.map(c => 
          c.id === clickedChar.id ? { ...c, state: 'shaking' } : c
        ));
        setTimeout(() => {
          setCharacters(prev => prev.map(c => 
            c.id === clickedChar.id ? { ...c, state: 'idle' } : c
          ));
        }, 200);
      } else {
        // 记录历史用于撤销
        setHistory(prev => [...prev, JSON.parse(JSON.stringify(characters))]);
        // 开始移动
        setCharacters(prev => prev.map(c => 
          c.id === clickedChar.id ? { ...c, state: 'moving' } : c
        ));
        setMoves(m => m + 1);
      }
    }
  };

  // 撤销
  const handleUndo = () => {
    if (history.length === 0) return;
    const lastState = history[history.length - 1];
    setCharacters(lastState);
    setHistory(prev => prev.slice(0, -1));
    setMoves(m => Math.max(0, m - 1));
    setGameWon(false);
  };

  // 响应式 Canvas
  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // 加载状态
  if (loading) {
    return (
      <div className="flex items-center justify-center w-full h-screen bg-[#8CD639]">
        <div className="text-2xl font-bold text-emerald-900">Loading...</div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-screen bg-[#8CD639] select-none overflow-hidden font-sans">
      {/* 顶部栏 */}
      <div className="absolute top-0 left-0 w-full p-6 flex justify-between items-start z-10 pointer-events-none">
        <div className="bg-white/90 backdrop-blur-sm px-4 py-2 rounded-2xl shadow-lg border border-white/20 pointer-events-auto">
          <p className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Level</p>
          <p className="text-2xl font-black text-emerald-950">{levelIndex + 1} <span className="text-sm font-medium opacity-50">/ {LEVELS.length}</span></p>
        </div>
        
        <div className="bg-white/90 backdrop-blur-sm px-4 py-2 rounded-2xl shadow-lg border border-white/20 pointer-events-auto text-right">
          <p className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Moves</p>
          <p className="text-2xl font-black text-emerald-950">{moves}</p>
        </div>
        
        <div className="flex items-center gap-4 pointer-events-auto">
          {/* 用户信息 */}
          <div className="bg-white/90 backdrop-blur-sm px-4 py-2 rounded-2xl shadow-lg border border-white/20 flex items-center gap-2">
            {isLoggedIn ? (
              <div className="flex items-center gap-2">
                <User size={16} className="text-emerald-700" />
                <span className="text-sm font-medium text-emerald-900">{user?.email || 'User'}</span>
              </div>
            ) : (
              <button 
                onClick={login}
                className="flex items-center gap-2 text-sm font-medium text-emerald-700 hover:text-emerald-900 transition-colors"
              >
                <LogIn size={16} />
                <span>Login</span>
              </button>
            )}
          </div>
          
          {/* Logo */}
          <a href="https://catnips.ai" target="_blank" rel="noopener noreferrer" className="bg-white/90 backdrop-blur-sm p-2 rounded-xl shadow-lg border border-white/20 hover:bg-white transition-all">
            <svg width="40" height="40" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="50" cy="50" r="50" fill="#FAFF02"/>
              <path d="M65.6387 19C70.1164 19.0001 72.3588 22.9174 73.041 27.8311C79.2198 29.2407 80.9199 32.0396 80.9199 36.458C80.9199 40.3785 77.873 42.9313 72.9395 45.6846L72.666 60.3096C76.5511 60.5419 80.9998 62.3121 81 67.2324C81 71.8159 76.8955 74.0565 71.8193 74.6797C70.5037 79.6744 67.6603 82 64.3145 82C61.15 82 58.4101 79.6916 55.0479 74.5469L40.2529 74.2705C40.0962 78.8712 38.0115 82 33.5996 82C28.3417 81.9999 26.3494 78.7863 25.5938 73.4824C20.4107 72.1996 18.0002 69.3153 18 65.9092C18 62.8114 20.2121 60.1198 25.1318 56.8535V41.8164C20.8601 41.5036 18.0001 39.4123 18 35.1943C18 30.0504 21.0753 28.0301 26.1748 27.2373C27.5635 20.8313 30.3795 19.0802 34.8633 19.0801C38.6947 19.0801 41.2215 21.9895 43.9043 26.7266H58.7637C59.1392 22.9999 60.9728 19 65.6387 19ZM38.9473 62.999C38.6523 63.1468 38.3756 63.2892 38.1162 63.4258L38.8447 65.6729C39.1632 66.6629 39.4272 67.6365 39.6406 68.584C40.6718 68.3549 41.8789 68.0015 43.3271 67.5488L49.7666 65.5654L46.1934 59.3252L38.9473 62.999ZM57.5986 53.5449L61.4043 61.0527C61.5463 61.3362 61.6837 61.6029 61.8154 61.8535L62.2031 61.7354C64.1499 61.132 65.7254 60.778 67.0352 60.5703C66.8093 59.4934 66.438 58.221 65.9541 56.6729L63.9922 50.3037L57.5986 53.5449ZM34.3271 40.4395C33.1771 40.8094 32.0497 41.1082 30.959 41.3359L34.2422 51.4707L40.1387 48.0938C39.0616 45.4432 38.1817 42.4006 37.8682 39.291L34.3271 40.4395ZM48.6094 35.8105L51.6621 41.832C54.354 40.7158 57.4686 39.7959 60.6553 39.4678L60.1406 37.7969C59.46 35.6009 59.0971 33.8774 58.9033 32.4746L48.6094 35.8105ZM73.2686 31.7266C73.2587 32.4732 73.2228 33.2252 73.1582 33.9736L73.0459 39.9648C75.2052 39.4709 76.3006 37.9862 76.3008 36.332C76.3008 34.2515 75.1441 32.6739 73.2686 31.7266ZM34.7373 23.6992C32.6099 23.6992 31.0089 24.9087 30.0693 26.8594C32.3184 26.7383 34.8186 26.7266 37.5137 26.7266H38.3145C37.7707 24.7177 36.3325 23.6992 34.7373 23.6992Z" fill="black"/>
            </svg>
          </a>
        </div>
      </div>

      {/* 游戏画布 */}
      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        onTouchStart={handleCanvasClick}
        className="block w-full h-full cursor-pointer"
      />

      {/* 底部操作栏 */}
      <div className="absolute bottom-8 left-0 w-full flex justify-center gap-4 z-10">
        <button
          onClick={() => initLevel(levelIndex)}
          className="w-14 h-14 bg-white rounded-full shadow-xl flex items-center justify-center text-emerald-700 hover:bg-emerald-50 active:scale-90 transition-all border-2 border-emerald-100"
          title="Restart"
        >
          <RotateCcw size={24} />
        </button>
        
        <button
          onClick={handleUndo}
          disabled={history.length === 0}
          className="w-14 h-14 bg-white rounded-full shadow-xl flex items-center justify-center text-emerald-700 hover:bg-emerald-50 active:scale-90 disabled:opacity-50 disabled:scale-100 transition-all border-2 border-emerald-100"
          title="Undo"
        >
          <Undo2 size={24} />
        </button>

        <div className="flex bg-white rounded-full shadow-xl border-2 border-emerald-100 overflow-hidden">
           <button
            onClick={() => setLevelIndex(prev => Math.max(0, prev - 1))}
            disabled={levelIndex === 0}
            className="px-4 h-14 flex items-center justify-center text-emerald-700 hover:bg-emerald-50 disabled:opacity-30 transition-colors"
          >
            <ChevronLeft size={24} />
          </button>
          <div className="w-[1px] h-8 bg-emerald-100 self-center" />
          <button
            onClick={() => setLevelIndex(prev => Math.min(LEVELS.length - 1, prev + 1))}
            disabled={levelIndex === LEVELS.length - 1}
            className="px-4 h-14 flex items-center justify-center text-emerald-700 hover:bg-emerald-50 disabled:opacity-30 transition-colors"
          >
            <ChevronRight size={24} />
          </button>
        </div>
      </div>

      {/* 胜利弹窗 */}
      <AnimatePresence>
        {gameWon && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-emerald-950/40 backdrop-blur-md z-50 flex items-center justify-center p-6"
          >
            <motion.div
              initial={{ scale: 0.8, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-white rounded-[2.5rem] p-10 shadow-2xl max-w-sm w-full text-center border-4 border-emerald-100"
            >
              <div className="w-20 h-20 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <Trophy className="text-yellow-600" size={40} />
              </div>
              <h2 className="text-3xl font-black text-emerald-950 mb-2">Level Complete!</h2>
              <p className="text-emerald-700 mb-8 font-medium">You untangled the crowd in <span className="font-bold text-emerald-900">{moves}</span> moves.</p>
              
              <div className="space-y-3">
                {levelIndex < LEVELS.length - 1 ? (
                  <button
                    onClick={() => setLevelIndex(prev => prev + 1)}
                    className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-bold text-lg shadow-lg shadow-emerald-200 hover:bg-emerald-700 active:scale-95 transition-all"
                  >
                    Next Level
                  </button>
                ) : (
                  <button
                    onClick={() => initLevel(0)}
                    className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-bold text-lg shadow-lg shadow-emerald-200 hover:bg-emerald-700 active:scale-95 transition-all"
                  >
                    Play Again
                  </button>
                )}
                <button
                  onClick={() => setGameWon(false)}
                  className="w-full py-4 bg-white text-emerald-600 rounded-2xl font-bold text-lg border-2 border-emerald-100 hover:bg-emerald-50 transition-all"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 提示 */}
      <div className="absolute top-24 left-1/2 -translate-x-1/2 pointer-events-none opacity-40">
        <p className="text-emerald-900 font-bold text-sm tracking-widest uppercase">Tap characters to move them out</p>
      </div>
      
      {/* 登录提示 */}
      {!isLoggedIn && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white/95 backdrop-blur-md rounded-2xl p-8 shadow-xl border-2 border-emerald-100 max-w-sm w-full text-center"
        >
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <User className="text-emerald-600" size={32} />
          </div>
          <h3 className="text-xl font-bold text-emerald-950 mb-2">Login Required</h3>
          <p className="text-emerald-700 mb-6">Please login to start playing the game</p>
          <button
            onClick={login}
            className="w-full py-3 bg-emerald-600 text-white rounded-xl font-bold text-lg shadow-lg shadow-emerald-200 hover:bg-emerald-700 active:scale-95 transition-all"
          >
            Login
          </button>
        </motion.div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <CatnipsSDKProvider>
      <GameContent />
    </CatnipsSDKProvider>
  );
}
