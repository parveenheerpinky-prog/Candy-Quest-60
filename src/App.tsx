import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Heart, 
  Trophy, 
  RotateCcw, 
  Play, 
  Star, 
  Zap, 
  Target,
  AlertCircle,
  Maximize2,
  Minimize2,
  Rocket,
  Lock,
  ChevronRight,
  Volume2,
  VolumeX,
  Pause,
  Music,
  Candy as CandyIcon
} from 'lucide-react';
import confetti from 'canvas-confetti';

// Constants
const GRID_SIZE = 8;
const SOUNDS = {
  SWAP: 'https://assets.mixkit.co/active_storage/sfx/2571/2571-preview.mp3',
  MATCH: 'https://assets.mixkit.co/active_storage/sfx/2020/2020-preview.mp3',
  WIN: 'https://assets.mixkit.co/active_storage/sfx/1435/1435-preview.mp3',
  LOSE: 'https://assets.mixkit.co/active_storage/sfx/2572/2572-preview.mp3',
};

let isMutedGlobal = false;

const playSound = (url: string) => {
  if (isMutedGlobal) return;
  
  const audio = new Audio(url);
  audio.volume = 0.5;
  const playPromise = audio.play();
  
  if (playPromise !== undefined) {
    playPromise.catch(() => {
      // Autoplay was prevented
    });
  }
  
  if (url === SOUNDS.MATCH) {
    // Fade out and stop after 4 seconds for a "clearer" ending
    setTimeout(() => {
      const fadeOut = setInterval(() => {
        if (audio.volume > 0.05) {
          audio.volume -= 0.05;
        } else {
          audio.pause();
          audio.currentTime = 0;
          clearInterval(fadeOut);
        }
      }, 50);
    }, 3500);
  }
};

const CANDY_TYPES = [
  { id: 'red', color: 'bg-red-500', shadow: 'shadow-red-500/50', icon: '🍎' },
  { id: 'blue', color: 'bg-blue-500', shadow: 'shadow-blue-500/50', icon: '💎' },
  { id: 'green', color: 'bg-emerald-500', shadow: 'shadow-emerald-500/50', icon: '🍏' },
  { id: 'yellow', color: 'bg-yellow-400', shadow: 'shadow-yellow-400/50', icon: '🍋' },
  { id: 'purple', color: 'bg-purple-500', shadow: 'shadow-purple-500/50', icon: '🍇' },
  { id: 'orange', color: 'bg-orange-500', shadow: 'shadow-orange-500/50', icon: '🍊' },
];

type Candy = {
  id: string;
  type: typeof CANDY_TYPES[number];
  x: number;
  y: number;
  special?: 'rocket' | 'colorBall';
  rocketDirection?: 'up' | 'down' | 'left' | 'right';
  isEmpty?: boolean;
};

type Challenge = {
  id: number;
  title: string;
  description: string;
  targetScore: number;
  isCompleted: boolean;
};

type LeaderboardEntry = {
  name: string;
  score: number;
  rank: number;
};

export default function App() {
  const [grid, setGrid] = useState<Candy[][]>([]);
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(60);
  const [selectedCandy, setSelectedCandy] = useState<{ x: number; y: number } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [gameState, setGameState] = useState<'start' | 'levelSelect' | 'playing' | 'won' | 'lost' | 'levelComplete'>('start');
  const [gameMode, setGameMode] = useState<'classic' | 'daily'>('classic');
  const [currentChallengeIndex, setCurrentChallengeIndex] = useState(0);
  const [playerName, setPlayerName] = useState(() => {
    const saved = localStorage.getItem('candy_quest_player_name');
    if (saved) return saved;
    const playersCount = localStorage.getItem('candy_quest_players_count') || '0';
    const newCount = parseInt(playersCount) + 1;
    localStorage.setItem('candy_quest_players_count', newCount.toString());
    return `Player${newCount}`;
  });
  const [isEditingName, setIsEditingName] = useState(false);
  const [lastMoveTime, setLastMoveTime] = useState(Date.now());
  const [isShaking, setIsShaking] = useState(false);
  const [floatingScores, setFloatingScores] = useState<{id: number, x: number, y: number, score: number}[]>([]);
  const [showTutorial, setShowTutorial] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  
  const [musicTrack, setMusicTrack] = useState(0);
  const musicTracks = [
    { name: "Sugar Rush (Original)", url: "https://cdn.pixabay.com/audio/2022/01/21/audio_31743c589f.mp3" },
    { name: "Sweet Melody", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3" },
    { name: "Candy Pop", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3" }
  ];

  const generateLevel = useCallback((index: number): Challenge => {
    const levelNum = index + 1;
    let targetScore = 500;
    if (index === 1) targetScore = 700;
    else if (index === 2) targetScore = 1000;
    else if (index > 2) targetScore = 1000 + (index - 2) * 500;
    
    const titles = [
      "Sweet Start", "Sugar Rush", "Candy Crush", "Berry Blast", 
      "Choco Mania", "Minty Fresh", "Caramel Cloud", "Toffee Tower",
      "Lollipop Lane", "Gummy Garden", "Jelly Journey", "Donut Desert"
    ];
    const title = titles[index % titles.length] + (levelNum > titles.length ? ` ${Math.floor(levelNum / titles.length) + 1}` : "");
    
    return {
      id: levelNum,
      title,
      description: `Reach ${targetScore.toLocaleString()} points`,
      targetScore,
      isCompleted: false
    };
  }, []);

  const [challenges, setChallenges] = useState<Challenge[]>(() => {
    return Array.from({ length: 15 }, (_, i) => {
      let targetScore = 500;
      if (i === 1) targetScore = 700;
      else if (i === 2) targetScore = 1000;
      else if (i > 2) targetScore = 1000 + (i - 2) * 500;
      
      return {
        id: i + 1,
        title: i === 0 ? "Sweet Start" : i === 1 ? "Blue Rush" : i === 2 ? "Grand Finale" : `Level ${i + 1}`,
        description: `Reach ${targetScore.toLocaleString()} points`,
        targetScore,
        isCompleted: false
      };
    });
  });

  const [leaderboard] = useState<LeaderboardEntry[]>([
    { rank: 1, name: "sl_vardan_yt", score: 999999 },
    { rank: 2, name: "CandyKing", score: 12500 },
    { rank: 3, name: "SugarRush", score: 10200 },
    { rank: 4, name: "SweetTooth", score: 8900 },
    { rank: 5, name: "ChocoLover", score: 7500 },
  ]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    isMutedGlobal = isMuted;
  }, [isMuted]);

  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen();
    }
  };

  // Initialize Grid
  const createGrid = useCallback(() => {
    const newGrid: Candy[][] = [];
    for (let y = 0; y < GRID_SIZE; y++) {
      const row: Candy[] = [];
      for (let x = 0; x < GRID_SIZE; x++) {
        const randomType = CANDY_TYPES[Math.floor(Math.random() * CANDY_TYPES.length)];
        row.push({
          id: `${Math.random()}-${Date.now()}`,
          type: randomType,
          x,
          y
        });
      }
      newGrid.push(row);
    }
    setGrid(newGrid);
  }, []);

  useEffect(() => {
    createGrid();
  }, [createGrid]);

  // Match Detection
  const checkMatches = useCallback((currentGrid: Candy[][]) => {
    const matches: { x: number; y: number; length: number; type: 'horizontal' | 'vertical' }[] = [];

    // Horizontal
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE - 2; x++) {
        const candy1 = currentGrid[y][x];
        const candy2 = currentGrid[y][x + 1];
        const candy3 = currentGrid[y][x + 2];
        if (!candy1.isEmpty && candy1.type.id === candy2.type.id && candy1.type.id === candy3.type.id) {
          let length = 3;
          while (x + length < GRID_SIZE && currentGrid[y][x + length].type.id === candy1.type.id) {
            length++;
          }
          matches.push({ x, y, length, type: 'horizontal' });
          x += length - 1;
        }
      }
    }

    // Vertical
    for (let x = 0; x < GRID_SIZE; x++) {
      for (let y = 0; y < GRID_SIZE - 2; y++) {
        const candy1 = currentGrid[y][x];
        const candy2 = currentGrid[y + 1][x];
        const candy3 = currentGrid[y + 2][x];
        if (!candy1.isEmpty && candy1.type.id === candy2.type.id && candy1.type.id === candy3.type.id) {
          let length = 3;
          while (y + length < GRID_SIZE && currentGrid[y + length][x].type.id === candy1.type.id) {
            length++;
          }
          matches.push({ x, y, length, type: 'vertical' });
          y += length - 1;
        }
      }
    }

    return matches;
  }, []);

  // Process Matches and Refill
  const processGrid = useCallback(async (initialGrid: Candy[][]) => {
    let currentGrid = [...initialGrid.map(row => [...row])];
    let hasMatches = true;
    let totalScoreGain = 0;

    while (hasMatches) {
      const matchGroups = checkMatches(currentGrid);
      if (matchGroups.length === 0) {
        hasMatches = false;
        break;
      }

      setIsProcessing(true);
      playSound(SOUNDS.MATCH);
      setIsShaking(true);
      setTimeout(() => setIsShaking(false), 300);
      
      const specialItemsToCreate: Candy[] = [];
      const allMatchedCoords = new Set<string>();

      matchGroups.forEach(group => {
        // Confetti burst for each match
        confetti({
          particleCount: 15,
          spread: 40,
          origin: { 
            x: (group.x * (100 / GRID_SIZE) + 5) / 100, 
            y: (group.y * (100 / GRID_SIZE) + 5) / 100 
          },
          colors: [currentGrid[group.y][group.x].type.color.includes('red') ? '#ef4444' : '#3b82f6'],
          disableForReducedMotion: true
        });

        // Add floating score
        const newFloatingScore = {
          id: Date.now() + Math.random(),
          x: group.x,
          y: group.y,
          score: group.length * 10
        };
        setFloatingScores(prev => [...prev, newFloatingScore]);
        setTimeout(() => {
          setFloatingScores(prev => prev.filter(f => f.id !== newFloatingScore.id));
        }, 1000);

        for (let i = 0; i < group.length; i++) {
          const mx = group.type === 'horizontal' ? group.x + i : group.x;
          const my = group.type === 'horizontal' ? group.y : group.y + i;
          allMatchedCoords.add(`${mx},${my}`);
        }

        // Create special items
        if (group.length === 4) {
          const directions: ('up' | 'down' | 'left' | 'right')[] = ['up', 'down', 'left', 'right'];
          specialItemsToCreate.push({
            ...currentGrid[group.y][group.x],
            special: 'rocket',
            rocketDirection: directions[Math.floor(Math.random() * directions.length)]
          });
        } else if (group.length >= 5) {
          specialItemsToCreate.push({
            ...currentGrid[group.y][group.x],
            special: 'colorBall'
          });
        }
      });

      totalScoreGain += allMatchedCoords.size * 10;

      // Remove matches
      allMatchedCoords.forEach(coord => {
        const [x, y] = coord.split(',').map(Number);
        currentGrid[y][x] = { ...currentGrid[y][x], id: `empty-${Math.random()}-${Date.now()}`, isEmpty: true };
      });

      // Place special items
      specialItemsToCreate.forEach(item => {
        currentGrid[item.y][item.x] = { ...item, id: `${Math.random()}-${Date.now()}` };
      });

      setGrid([...currentGrid]);
      await new Promise(resolve => setTimeout(resolve, 300));

      // Drop candies
      for (let x = 0; x < GRID_SIZE; x++) {
        for (let y = GRID_SIZE - 1; y >= 0; y--) {
          if (currentGrid[y][x].isEmpty) {
            for (let k = y - 1; k >= 0; k--) {
              if (!currentGrid[k][x].isEmpty) {
                currentGrid[y][x] = { ...currentGrid[k][x], x, y };
                currentGrid[k][x] = { ...currentGrid[k][x], id: `empty-${Math.random()}-${Date.now()}`, isEmpty: true };
                break;
              }
            }
          }
        }
      }

      // Refill top
      for (let x = 0; x < GRID_SIZE; x++) {
        for (let y = 0; y < GRID_SIZE; y++) {
          if (currentGrid[y][x].isEmpty) {
            const randomType = CANDY_TYPES[Math.floor(Math.random() * CANDY_TYPES.length)];
            currentGrid[y][x] = {
              id: `${Math.random()}-${Date.now()}`,
              type: randomType,
              x,
              y,
              isEmpty: false
            };
          }
        }
      }

      setGrid([...currentGrid]);
      await new Promise(resolve => setTimeout(resolve, 300));
    }

    setScore(prev => prev + totalScoreGain);
    setIsProcessing(false);
  }, [checkMatches]);

  // Handle Swap
  const handleCandyClick = async (x: number, y: number) => {
    if (isProcessing || gameState !== 'playing' || isPaused) return;

    const clickedCandy = grid[y][x];

    // Handle Special Items
    if (clickedCandy.special) {
      setIsProcessing(true);
      setLastMoveTime(Date.now());
      const newGrid = [...grid.map(row => [...row])];
      const affectedCoords: { x: number; y: number }[] = [];

      if (clickedCandy.special === 'rocket') {
        playSound(SOUNDS.MATCH);
        const dir = clickedCandy.rocketDirection;
        if (dir === 'up') {
          for (let i = y; i >= 0; i--) affectedCoords.push({ x, y: i });
        } else if (dir === 'down') {
          for (let i = y; i < GRID_SIZE; i++) affectedCoords.push({ x, y: i });
        } else if (dir === 'left') {
          for (let i = x; i >= 0; i--) affectedCoords.push({ x: i, y });
        } else if (dir === 'right') {
          for (let i = x; i < GRID_SIZE; i++) affectedCoords.push({ x: i, y });
        }
      } else if (clickedCandy.special === 'colorBall') {
        playSound(SOUNDS.MATCH);
        // 3x3 blast
        for (let i = -1; i <= 1; i++) {
          for (let j = -1; j <= 1; j++) {
            const nx = x + i;
            const ny = y + j;
            if (nx >= 0 && nx < GRID_SIZE && ny >= 0 && ny < GRID_SIZE) {
              affectedCoords.push({ x: nx, y: ny });
            }
          }
        }
      }

      affectedCoords.forEach(coord => {
        newGrid[coord.y][coord.x] = { ...newGrid[coord.y][coord.x], id: `empty-${Math.random()}-${Date.now()}`, isEmpty: true };
      });

      setGrid(newGrid);
      setScore(prev => prev + affectedCoords.length * 20);
      await new Promise(resolve => setTimeout(resolve, 300));
      await processGrid(newGrid);
      setIsProcessing(false);
      return;
    }

    if (!selectedCandy) {
      setSelectedCandy({ x, y });
      return;
    }

    const dx = Math.abs(selectedCandy.x - x);
    const dy = Math.abs(selectedCandy.y - y);

    if ((dx === 1 && dy === 0) || (dx === 0 && dy === 1)) {
      setMoves(prev => prev - 1);
      setLastMoveTime(Date.now());
      const newGrid = [...grid.map(row => [...row])];
      
      // Swap types and specials
      const tempCandy = { ...newGrid[y][x] };
      
      newGrid[y][x].type = newGrid[selectedCandy.y][selectedCandy.x].type;
      newGrid[y][x].special = newGrid[selectedCandy.y][selectedCandy.x].special;
      newGrid[y][x].rocketDirection = newGrid[selectedCandy.y][selectedCandy.x].rocketDirection;

      newGrid[selectedCandy.y][selectedCandy.x].type = tempCandy.type;
      newGrid[selectedCandy.y][selectedCandy.x].special = tempCandy.special;
      newGrid[selectedCandy.y][selectedCandy.x].rocketDirection = tempCandy.rocketDirection;

      setGrid(newGrid);
      setSelectedCandy(null);

      const matchGroups = checkMatches(newGrid);
      if (matchGroups.length > 0) {
        await processGrid(newGrid);
      } else {
        await new Promise(resolve => setTimeout(resolve, 300));
        // Swap back
        const revertGrid = [...newGrid.map(row => [...row])];
        const revertTemp = { ...revertGrid[y][x] };
        
        revertGrid[y][x].type = revertGrid[selectedCandy.y][selectedCandy.x].type;
        revertGrid[y][x].special = revertGrid[selectedCandy.y][selectedCandy.x].special;
        revertGrid[y][x].rocketDirection = revertGrid[selectedCandy.y][selectedCandy.x].rocketDirection;

        revertGrid[selectedCandy.y][selectedCandy.x].type = revertTemp.type;
        revertGrid[selectedCandy.y][selectedCandy.x].special = revertTemp.special;
        revertGrid[selectedCandy.y][selectedCandy.x].rocketDirection = revertTemp.rocketDirection;
        
        setGrid(revertGrid);
      }
    } else {
      setSelectedCandy({ x, y });
      setLastMoveTime(Date.now());
    }
  };

  // Game Logic
  useEffect(() => {
    if (gameState !== 'playing') return;

    const currentChallenge = challenges[currentChallengeIndex];
    if (score >= currentChallenge.targetScore && !currentChallenge.isCompleted) {
      const updatedChallenges = [...challenges];
      updatedChallenges[currentChallengeIndex].isCompleted = true;
      
      // If we're at the end of the current list, add more levels
      if (currentChallengeIndex === challenges.length - 1) {
        for (let i = 1; i <= 5; i++) {
          updatedChallenges.push(generateLevel(challenges.length + i - 1));
        }
      }
      
      setChallenges(updatedChallenges);
      
      const duration = 3 * 1000;
      const animationEnd = Date.now() + duration;
      const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 0 };

      const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;

      const interval: any = setInterval(function() {
        const timeLeft = animationEnd - Date.now();

        if (timeLeft <= 0) {
          return clearInterval(interval);
        }

        const particleCount = 50 * (timeLeft / duration);
        confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } });
        confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } });
      }, 250);

      setGameState('levelComplete');
    }

    if (moves <= 0 && gameState === 'playing') {
      setGameState('lost');
    }
  }, [score, moves, gameState, currentChallengeIndex, challenges]);

  const startGame = (mode: 'classic' | 'daily' = 'classic') => {
    // Try to play audio on first interaction
    const audioEl = document.querySelector('audio');
    if (audioEl && !isMuted) {
      audioEl.play().catch(() => {});
    }
    
    setGameMode(mode);
    setScore(0);
    const randomMoves = Math.floor(Math.random() * (120 - 70 + 1)) + 70;
    setMoves(randomMoves);
    
    if (mode === 'daily') {
      // Harder challenges for daily mode
      const today = new Date().getDate();
      const multiplier = 1 + (today % 5) * 0.2; // Varies by day
      setChallenges([
        { id: 1, title: "Daily Warmup", description: `Reach ${Math.floor(1500 * multiplier)} points`, targetScore: Math.floor(1500 * multiplier), isCompleted: false },
        { id: 2, title: "Daily Sprint", description: `Reach ${Math.floor(3500 * multiplier)} points`, targetScore: Math.floor(3500 * multiplier), isCompleted: false },
        { id: 3, title: "Daily Master", description: `Reach ${Math.floor(7000 * multiplier)} points`, targetScore: Math.floor(7000 * multiplier), isCompleted: false },
      ]);
      setCurrentChallengeIndex(0);
      setGameState('playing');
    } else {
      // Reset classic levels if needed or just keep progress
      setGameState('levelSelect');
    }
    
    createGrid();
  };

  const startLevel = (index: number) => {
    setScore(0);
    const randomMoves = Math.floor(Math.random() * (120 - 70 + 1)) + 70;
    setMoves(randomMoves);
    setCurrentChallengeIndex(index);
    setGameState('playing');
    createGrid();
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-white font-sans selection:bg-purple-500/30">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-purple-600/20 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-600/20 blur-[120px] rounded-full" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 py-8 min-h-screen flex flex-col">
        <header className="flex justify-between items-center mb-8">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center shadow-lg shadow-purple-500/20">
                <CandyIcon className="w-7 h-7 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  {isEditingName ? (
                    <input 
                      autoFocus
                      className="bg-slate-800 border border-purple-500/50 rounded px-2 py-0.5 text-sm font-bold outline-none"
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      onBlur={() => {
                        setIsEditingName(false);
                        localStorage.setItem('candy_quest_player_name', playerName);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          setIsEditingName(false);
                          localStorage.setItem('candy_quest_player_name', playerName);
                        }
                      }}
                    />
                  ) : (
                    <h1 
                      className="text-2xl font-bold tracking-tight cursor-pointer hover:text-purple-400 transition-colors flex items-center gap-2"
                      onClick={() => setIsEditingName(true)}
                    >
                      {playerName}
                      <span className="text-[10px] bg-purple-500/20 text-purple-400 px-1.5 py-0.5 rounded uppercase">Edit</span>
                    </h1>
                  )}
                </div>
                <p className="text-xs text-slate-400 uppercase tracking-widest font-semibold">
                  {gameMode === 'daily' ? '📅 Daily Challenge' : 'Strategic Moves • 3 Challenges'}
                </p>
              </div>
            </div>
          </div>

        </header>

        <motion.main 
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ 
            scale: gameState === 'playing' ? 1 : 0.95,
            opacity: 1 
          }}
          transition={{ 
            type: "spring",
            stiffness: 100,
            damping: 20,
            duration: 0.6
          }}
          className="flex-1 flex flex-col lg:flex-row gap-8 items-start justify-center py-4"
        >
          {/* Left Sidebar: Challenges & Mode */}
          <div className="w-full lg:w-72 space-y-4 shrink-0">
            <div className="bg-slate-800/40 backdrop-blur-xl border border-white/5 p-6 rounded-3xl shadow-2xl">
              <div className="flex items-center gap-2 mb-4">
                <Target className="w-5 h-5 text-purple-400" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
                  {gameMode === 'daily' ? 'Daily Goals' : 'Challenges'}
                </h2>
              </div>
              
              <div className="space-y-3">
                {challenges.map((challenge, idx) => (
                  <div 
                    key={challenge.id}
                    className={`p-3 rounded-2xl border transition-all duration-300 ${
                      idx === currentChallengeIndex 
                        ? 'bg-purple-500/10 border-purple-500/30 ring-1 ring-purple-500/20' 
                        : challenge.isCompleted 
                          ? 'bg-emerald-500/5 border-emerald-500/20 opacity-60' 
                          : 'bg-slate-900/40 border-white/5 opacity-40'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-slate-400">0{challenge.id}</span>
                      {challenge.isCompleted && <Star className="w-3 h-3 text-emerald-400 fill-emerald-400" />}
                    </div>
                    <h3 className={`text-sm font-bold ${idx === currentChallengeIndex ? 'text-white' : 'text-slate-400'}`}>
                      {challenge.title}
                    </h3>
                    <p className="text-[10px] text-slate-500 mt-0.5">{challenge.description}</p>
                    
                    {idx === currentChallengeIndex && (
                      <div className="mt-3 h-1 bg-slate-700 rounded-full overflow-hidden">
                        <motion.div 
                          className="h-full bg-purple-500"
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, (score / challenge.targetScore) * 100)}%` }}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <button 
              onClick={() => startGame(gameMode)}
              className="w-full py-4 bg-slate-800/50 hover:bg-slate-700/50 border border-white/5 rounded-2xl flex items-center justify-center gap-2 transition-all group"
            >
              <RotateCcw className="w-4 h-4 text-slate-400 group-hover:rotate-180 transition-transform duration-500" />
              <span className="text-xs font-bold uppercase tracking-widest text-slate-300">Reset {gameMode === 'daily' ? 'Daily' : 'Game'}</span>
            </button>
          </div>

          {/* Center Column: Game Board & Help Boxes */}
          <div className="flex flex-col gap-6 items-center">
            <motion.div 
              animate={{ 
                scale: gameState === 'playing' ? 1 : 0.9,
                y: gameState === 'playing' ? 0 : 20,
                x: isShaking ? [0, -5, 5, -5, 5, 0] : 0
              }}
              transition={{ 
                type: "spring", 
                stiffness: 100, 
                damping: 15,
                x: isShaking ? { duration: 0.4, repeat: 0 } : {}
              }}
              className="relative p-4 bg-slate-900/60 backdrop-blur-2xl rounded-[2.5rem] border border-white/10 shadow-2xl shrink-0"
            >
            <div className="flex flex-wrap justify-center gap-3 mb-4 px-2">
              <div className="flex items-center gap-2 bg-slate-800/80 backdrop-blur-md border border-white/10 rounded-xl px-3 py-1.5 shadow-lg">
                <Music className="w-4 h-4 text-purple-400" />
                <select 
                  className="bg-transparent text-xs font-bold outline-none cursor-pointer text-white"
                  value={musicTrack}
                  onChange={(e) => setMusicTrack(parseInt(e.target.value))}
                >
                  {musicTracks.map((track, i) => (
                    <option key={i} value={i} className="bg-slate-900">{track.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={() => setIsMuted(!isMuted)}
                  className="p-2 bg-slate-800/80 backdrop-blur-md hover:bg-slate-700/80 border border-white/10 rounded-xl transition-all text-slate-400 hover:text-white shadow-lg"
                  title={isMuted ? "Unmute" : "Mute"}
                >
                  {isMuted ? <VolumeX className="w-5 h-5 text-red-400" /> : <Volume2 className="w-5 h-5 text-emerald-400" />}
                </button>
                {gameState === 'playing' && (
                  <button 
                    onClick={() => setIsPaused(!isPaused)}
                    className="p-2 bg-slate-800/80 backdrop-blur-md hover:bg-slate-700/80 border border-white/10 rounded-xl transition-all text-slate-400 hover:text-white shadow-lg"
                    title={isPaused ? "Resume" : "Pause"}
                  >
                    {isPaused ? <Play className="w-5 h-5 text-emerald-400" /> : <Pause className="w-5 h-5 text-blue-400" />}
                  </button>
                )}
                <button 
                  onClick={toggleFullScreen}
                  className="p-2 bg-slate-800/80 backdrop-blur-md hover:bg-slate-700/80 border border-white/10 rounded-xl transition-all text-slate-400 hover:text-white shadow-lg"
                  title={isFullscreen ? "Exit Full Screen" : "Enter Full Screen"}
                >
                  {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <div className="flex justify-between gap-4 mb-4 px-2">
              <div className="bg-slate-800/80 backdrop-blur-md border border-white/10 px-6 py-3 rounded-2xl flex flex-col items-center flex-1 shadow-lg">
                <span className="text-[10px] uppercase text-slate-400 font-black tracking-widest mb-1">Score</span>
                <span className="text-2xl font-mono font-black text-emerald-400 leading-none">{score.toLocaleString()}</span>
              </div>
              <div className="bg-slate-800/80 backdrop-blur-md border border-white/10 px-6 py-3 rounded-2xl flex flex-col items-center flex-1 shadow-lg">
                <span className="text-[10px] uppercase text-slate-400 font-black tracking-widest mb-1">Moves</span>
                <span className={`text-2xl font-mono font-black leading-none ${moves < 10 ? 'text-red-400 animate-pulse' : 'text-blue-400'}`}>{moves}</span>
              </div>
            </div>

            <div 
              ref={gridRef}
              className="grid grid-cols-8 gap-2 w-[320px] h-[320px] sm:w-[480px] sm:h-[480px]"
            >
              {grid.map((row, y) => (
                row.map((candy, x) => (
                  <motion.div
                    key={candy.id}
                    layout
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => handleCandyClick(x, y)}
                    className={`
                      relative cursor-pointer rounded-xl sm:rounded-2xl flex items-center justify-center text-xl sm:text-3xl
                      transition-all duration-200
                      ${candy.special === 'colorBall' ? 'bg-gradient-to-tr from-red-500 via-yellow-500 via-green-500 via-blue-500 to-purple-500 shadow-xl ring-2 ring-white/50' : candy.type.color} 
                      ${candy.special === 'colorBall' ? 'shadow-white/20' : candy.type.shadow} shadow-lg
                      ${selectedCandy?.x === x && selectedCandy?.y === y ? 'ring-4 ring-white ring-offset-4 ring-offset-[#0f172a] z-20' : ''}
                      ${candy.isEmpty ? 'opacity-0 scale-0 pointer-events-none' : 'opacity-100 scale-100'}
                    `}
                  >
                    {candy.special === 'rocket' ? (
                      <motion.div
                        animate={{ rotate: candy.rocketDirection === 'up' ? 0 : candy.rocketDirection === 'right' ? 90 : candy.rocketDirection === 'down' ? 180 : 270 }}
                        className="text-white drop-shadow-md"
                      >
                        <Rocket className="w-6 h-6 sm:w-10 h-10 fill-white" />
                      </motion.div>
                    ) : candy.special === 'colorBall' ? (
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ repeat: Infinity, duration: 4, ease: "linear" }}
                      >
                        <Zap className="w-6 h-6 sm:w-10 h-10 text-white fill-white drop-shadow-lg" />
                      </motion.div>
                    ) : (
                      <span className="drop-shadow-md select-none">{candy.type.icon}</span>
                    )}
                    
                    {candy.special && (
                      <div className="absolute inset-0 rounded-xl sm:rounded-2xl bg-white/10 animate-pulse" />
                    )}
                  </motion.div>
                ))
              ))}

              {/* Floating Scores */}
              <AnimatePresence>
                {floatingScores.map(f => (
                  <motion.div
                    key={f.id}
                    initial={{ opacity: 0, y: 20, scale: 0.5 }}
                    animate={{ 
                      opacity: [0, 1, 1, 0], 
                      y: -120, 
                      scale: [0.5, 1.2, 1.2, 1],
                      rotate: [0, -10, 10, 0]
                    }}
                    transition={{ duration: 1, ease: "easeOut" }}
                    className="absolute z-50 pointer-events-none font-black text-yellow-400 drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)] text-3xl sm:text-4xl italic"
                    style={{ 
                      left: `${f.x * (100 / GRID_SIZE) + 5}%`, 
                      top: `${f.y * (100 / GRID_SIZE) + 5}%`,
                      transform: 'translate(-50%, -50%)'
                    }}
                  >
                    +{f.score}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            <AnimatePresence>
              {gameState === 'start' && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm rounded-[2.5rem]"
                >
                  <div className="text-center p-8 w-full max-w-sm">
                    <div className="w-20 h-20 bg-gradient-to-br from-purple-500 to-pink-500 rounded-3xl mx-auto mb-6 flex items-center justify-center shadow-2xl shadow-purple-500/40">
                      <CandyIcon className="w-10 h-10 text-white" />
                    </div>
                    <h2 className="text-3xl font-black mb-2 tracking-tight">READY TO QUEST?</h2>
                    
                    <div className="bg-slate-800/50 p-4 rounded-2xl border border-white/5 mb-6">
                      <p className="text-[10px] uppercase font-black text-slate-500 mb-2 tracking-widest">Current Player</p>
                      <div className="flex items-center justify-center gap-2">
                        <span className="text-xl font-black text-white">{playerName}</span>
                        <button 
                          onClick={() => setIsEditingName(true)}
                          className="text-[10px] bg-purple-500/20 text-purple-400 px-2 py-1 rounded uppercase font-bold hover:bg-purple-500/30 transition-colors"
                        >
                          Change
                        </button>
                      </div>
                    </div>

                      <div className="flex flex-col gap-3">
                        <button 
                          onClick={() => {
                            startGame('classic');
                            if (!isFullscreen) toggleFullScreen();
                          }}
                          className="px-10 py-4 bg-white text-slate-950 font-black rounded-2xl hover:bg-purple-400 hover:text-white transition-all shadow-xl active:scale-95"
                        >
                          CLASSIC MODE
                        </button>
                        <button 
                          onClick={() => {
                            startGame('daily');
                            if (!isFullscreen) toggleFullScreen();
                          }}
                          className="px-10 py-4 bg-emerald-500 text-white font-black rounded-2xl hover:bg-emerald-400 transition-all shadow-xl active:scale-95"
                        >
                          DAILY CHALLENGE
                        </button>
                        <button 
                          onClick={() => {
                            setShowTutorial(true);
                            setTutorialStep(0);
                          }}
                          className="px-10 py-3 bg-slate-800/50 text-slate-400 font-bold rounded-2xl hover:bg-white/10 hover:text-white transition-all border border-white/5"
                        >
                          HOW TO PLAY
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}

              {gameState === 'levelSelect' && (
                <motion.div 
                  initial={{ opacity: 0, x: 50 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -50 }}
                  className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-md rounded-[2.5rem] p-8"
                >
                  <div className="w-full max-w-sm">
                    <div className="flex items-center justify-between mb-8">
                      <h2 className="text-2xl font-black tracking-tight">SELECT LEVEL</h2>
                      <button 
                        onClick={() => setGameState('start')}
                        className="p-2 hover:bg-white/10 rounded-full transition-colors"
                      >
                        <RotateCcw className="w-5 h-5 text-slate-400" />
                      </button>
                    </div>
                    
                    <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-purple-500 scrollbar-track-slate-900">
                      {challenges.map((challenge, idx) => {
                        const isLocked = idx > 0 && !challenges[idx - 1].isCompleted;
                        return (
                          <button
                            key={challenge.id}
                            disabled={isLocked}
                            onClick={() => startLevel(idx)}
                            className={`w-full p-5 rounded-3xl border flex items-center gap-4 transition-all group ${
                              isLocked 
                                ? 'bg-slate-900/40 border-white/5 opacity-50 cursor-not-allowed' 
                                : 'bg-slate-800/40 border-white/10 hover:border-purple-500/50 hover:bg-purple-500/10 active:scale-95'
                            }`}
                          >
                            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                              isLocked ? 'bg-slate-800 text-slate-600' : 'bg-gradient-to-br from-purple-500 to-pink-500 text-white shadow-lg shadow-purple-500/20'
                            }`}>
                              {isLocked ? <Lock className="w-5 h-5" /> : <span className="font-black text-lg">{idx + 1}</span>}
                            </div>
                            
                            <div className="text-left flex-1">
                              <h3 className={`font-bold ${isLocked ? 'text-slate-500' : 'text-white'}`}>{challenge.title}</h3>
                              <p className="text-xs text-slate-500">{challenge.description}</p>
                            </div>
                            
                            {!isLocked && <ChevronRight className="w-5 h-5 text-slate-600 group-hover:text-purple-400 transition-colors" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}

              {isPaused && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md rounded-[2.5rem]"
                >
                  <div className="text-center p-8">
                    <div className="w-20 h-20 bg-blue-500/20 rounded-3xl mx-auto mb-6 flex items-center justify-center border border-blue-500/30">
                      <Pause className="w-10 h-10 text-blue-400 fill-blue-400" />
                    </div>
                    <h2 className="text-3xl font-black mb-2 tracking-tight">GAME PAUSED</h2>
                    <p className="text-slate-400 text-sm mb-8">Take a break, the candies aren't going anywhere!</p>
                    <div className="flex flex-col gap-3">
                      <button 
                        onClick={() => setIsPaused(false)}
                        className="px-10 py-4 bg-white text-slate-950 font-black rounded-2xl hover:bg-blue-400 hover:text-white transition-all shadow-xl active:scale-95"
                      >
                        RESUME GAME
                      </button>
                      <button 
                        onClick={() => {
                          setIsPaused(false);
                          setGameState('start');
                        }}
                        className="px-10 py-3 bg-slate-800/50 text-slate-400 font-bold rounded-2xl hover:bg-red-500/10 hover:text-red-400 transition-all border border-white/5"
                      >
                        QUIT TO MENU
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}

              {gameState === 'levelComplete' && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="absolute inset-0 z-50 flex items-center justify-center bg-purple-600/90 backdrop-blur-md rounded-[2.5rem]"
                >
                  <div className="text-center p-8">
                    <Star className="w-24 h-24 text-yellow-400 mx-auto mb-6 drop-shadow-2xl fill-yellow-400" />
                    <h2 className="text-4xl font-black mb-2 tracking-tight text-white">LEVEL COMPLETE!</h2>
                    <p className="text-white/80 text-lg mb-8 font-bold">You've mastered this challenge!</p>
                    <div className="bg-white/20 backdrop-blur-md rounded-2xl p-4 mb-8">
                      <p className="text-xs uppercase font-bold text-white/60">Score Reached</p>
                      <p className="text-3xl font-black text-white">{score.toLocaleString()}</p>
                    </div>
                    <div className="flex flex-col gap-3">
                      <button 
                        onClick={() => startLevel(currentChallengeIndex + 1)}
                        className="px-10 py-4 bg-white text-purple-600 font-black rounded-2xl hover:bg-slate-950 hover:text-white transition-all shadow-xl active:scale-95"
                      >
                        NEXT LEVEL
                      </button>
                      <button 
                        onClick={() => setGameState('levelSelect')}
                        className="px-10 py-3 bg-white/10 text-white font-bold rounded-2xl hover:bg-white/20 transition-all border border-white/10"
                      >
                        LEVEL SELECT
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}

              {gameState === 'won' && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="absolute inset-0 z-50 flex items-center justify-center bg-emerald-500/90 backdrop-blur-md rounded-[2.5rem]"
                >
                  <div className="text-center p-8">
                    <Trophy className="w-24 h-24 text-white mx-auto mb-6 drop-shadow-2xl" />
                    <h2 className="text-4xl font-black mb-2 tracking-tight">VICTORY!</h2>
                    <p className="text-white/80 text-lg mb-8 font-bold">All challenges completed!</p>
                    <div className="bg-white/20 backdrop-blur-md rounded-2xl p-4 mb-8">
                      <p className="text-xs uppercase font-bold text-white/60">Final Score</p>
                      <p className="text-3xl font-black text-white">{score.toLocaleString()}</p>
                    </div>
                    <button 
                      onClick={startGame}
                      className="px-10 py-4 bg-white text-emerald-600 font-black rounded-2xl hover:bg-slate-950 hover:text-white transition-all shadow-xl"
                    >
                      PLAY AGAIN
                    </button>
                  </div>
                </motion.div>
              )}

              {gameState === 'lost' && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="absolute inset-0 z-50 flex items-center justify-center bg-red-500/90 backdrop-blur-md rounded-[2.5rem]"
                >
                  <div className="text-center p-8">
                    <AlertCircle className="w-24 h-24 text-white mx-auto mb-6 drop-shadow-2xl" />
                    <h2 className="text-4xl font-black mb-2 tracking-tight">OUT OF MOVES</h2>
                    <p className="text-white/80 text-lg mb-8 font-bold">You were so close!</p>
                    <button 
                      onClick={startGame}
                      className="px-10 py-4 bg-white text-red-600 font-black rounded-2xl hover:bg-slate-950 hover:text-white transition-all shadow-xl"
                    >
                      TRY AGAIN
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>

        {/* Tutorial Overlay */}
        <AnimatePresence>
          {showTutorial && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
            >
              <motion.div
                key={tutorialStep}
                initial={{ scale: 0.9, y: 20, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={{ scale: 0.9, y: -20, opacity: 0 }}
                className="bg-slate-900 border border-white/10 p-8 rounded-[2.5rem] shadow-2xl max-w-md w-full relative overflow-hidden"
              >
                {/* Decorative background */}
                <div className="absolute -top-24 -right-24 w-48 h-48 bg-purple-500/10 rounded-full blur-3xl" />
                <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-pink-500/10 rounded-full blur-3xl" />

                <div className="relative z-10">
                  <div className="flex justify-between items-center mb-6">
                    <div className="flex gap-1">
                      {[0, 1, 2, 3, 4].map((s) => (
                        <div 
                          key={s} 
                          className={`h-1 rounded-full transition-all duration-300 ${s === tutorialStep ? 'w-8 bg-purple-500' : 'w-2 bg-slate-700'}`} 
                        />
                      ))}
                    </div>
                    <button 
                      onClick={() => setShowTutorial(false)}
                      className="text-slate-500 hover:text-white transition-colors"
                    >
                      Skip
                    </button>
                  </div>

                  {tutorialStep === 0 && (
                    <div className="text-center">
                      <div className="w-16 h-16 bg-gradient-to-br from-purple-500 to-pink-500 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-purple-500/20">
                        <CandyIcon className="w-8 h-8 text-white" />
                      </div>
                      <h3 className="text-2xl font-black mb-3 tracking-tight">WELCOME TO CANDY QUEST!</h3>
                      <p className="text-slate-400 leading-relaxed">
                        Embark on a sweet journey where strategy meets sugar. Let's learn the basics of your 60-chance adventure!
                      </p>
                    </div>
                  )}

                  {tutorialStep === 1 && (
                    <div>
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 bg-blue-500/20 rounded-xl flex items-center justify-center text-blue-400">
                          <RotateCcw className="w-5 h-5" />
                        </div>
                        <h3 className="text-xl font-black tracking-tight">MATCHING CANDIES</h3>
                      </div>
                      <p className="text-slate-400 leading-relaxed mb-6">
                        Swap adjacent candies to create a line of <span className="text-white font-bold">3 or more</span> identical items. 
                        Matching 4 or 5 candies creates <span className="text-purple-400 font-bold">Special Candies</span> like Rockets and Color Balls!
                      </p>
                      <div className="grid grid-cols-3 gap-2 bg-slate-800/50 p-4 rounded-2xl border border-white/5">
                        <div className="aspect-square bg-red-500 rounded-lg flex items-center justify-center text-xl">🍎</div>
                        <div className="aspect-square bg-red-500 rounded-lg flex items-center justify-center text-xl">🍎</div>
                        <div className="aspect-square bg-red-500 rounded-lg flex items-center justify-center text-xl animate-bounce">🍎</div>
                      </div>
                    </div>
                  )}

                  {tutorialStep === 2 && (
                    <div>
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 bg-emerald-500/20 rounded-xl flex items-center justify-center text-emerald-400">
                          <Target className="w-5 h-5" />
                        </div>
                        <h3 className="text-xl font-black tracking-tight">MOVES & SCORE</h3>
                      </div>
                      <p className="text-slate-400 leading-relaxed mb-4">
                        You have <span className="text-white font-bold">60 moves</span> to reach the target score. Keep an eye on the top bar!
                      </p>
                      <div className="flex gap-3">
                        <div className="flex-1 bg-slate-800/80 p-3 rounded-xl border border-white/5 text-center">
                          <p className="text-[8px] uppercase font-black text-slate-500 mb-1">Score</p>
                          <p className="text-lg font-mono font-black text-emerald-400">1,250</p>
                        </div>
                        <div className="flex-1 bg-slate-800/80 p-3 rounded-xl border border-white/5 text-center">
                          <p className="text-[8px] uppercase font-black text-slate-500 mb-1">Moves</p>
                          <p className="text-lg font-mono font-black text-blue-400">45</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {tutorialStep === 3 && (
                    <div>
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 bg-purple-500/20 rounded-xl flex items-center justify-center text-purple-400">
                          <Star className="w-5 h-5" />
                        </div>
                        <h3 className="text-xl font-black tracking-tight">CHALLENGES</h3>
                      </div>
                      <p className="text-slate-400 leading-relaxed mb-4">
                        Each level has a specific <span className="text-white font-bold">Challenge</span>. Complete them to unlock new levels and climb the leaderboard!
                      </p>
                      <div className="bg-purple-500/10 border border-purple-500/30 p-4 rounded-2xl">
                        <h4 className="text-sm font-bold text-white mb-1">Sugar Rush</h4>
                        <p className="text-[10px] text-slate-400">Reach 700 points to complete this level.</p>
                      </div>
                    </div>
                  )}

                  {tutorialStep === 4 && (
                    <div className="text-center">
                      <div className="w-16 h-16 bg-emerald-500/20 rounded-2xl flex items-center justify-center mx-auto mb-6">
                        <Trophy className="w-8 h-8 text-emerald-400" />
                      </div>
                      <h3 className="text-2xl font-black mb-3 tracking-tight">YOU'RE READY!</h3>
                      <p className="text-slate-400 leading-relaxed mb-8">
                        The leaderboard is waiting for a new champion. Good luck on your quest, {playerName}!
                      </p>
                    </div>
                  )}

                  <div className="mt-8 flex gap-3">
                    {tutorialStep > 0 && (
                      <button 
                        onClick={() => setTutorialStep(prev => prev - 1)}
                        className="flex-1 py-4 bg-slate-800 text-white font-bold rounded-2xl hover:bg-slate-700 transition-all active:scale-95"
                      >
                        BACK
                      </button>
                    )}
                    <button 
                      onClick={() => {
                        if (tutorialStep < 4) {
                          setTutorialStep(prev => prev + 1);
                        } else {
                          setShowTutorial(false);
                        }
                      }}
                      className="flex-[2] py-4 bg-gradient-to-r from-purple-500 to-pink-500 text-white font-black rounded-2xl hover:shadow-lg hover:shadow-purple-500/20 transition-all active:scale-95"
                    >
                      {tutorialStep === 4 ? 'START QUEST' : 'NEXT'}
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

          {/* Right Sidebar: Leaderboard & Mode Toggle */}
          <div className="w-full lg:w-72 space-y-4 shrink-0">
            <div className="bg-slate-800/40 backdrop-blur-xl border border-white/5 p-6 rounded-3xl shadow-2xl">
              <div className="flex items-center gap-2 mb-4">
                <Trophy className="w-5 h-5 text-yellow-400" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">Leaderboard</h2>
              </div>
              
              <div className="space-y-2">
                {leaderboard.map((entry) => (
                  <div key={entry.rank} className="flex items-center justify-between p-2 rounded-xl bg-slate-900/40 border border-white/5">
                    <div className="flex items-center gap-3">
                      <span className={`text-[10px] font-black w-5 h-5 flex items-center justify-center rounded-full ${
                        entry.rank === 1 ? 'bg-yellow-500 text-black' : 
                        entry.rank === 2 ? 'bg-slate-300 text-black' : 
                        entry.rank === 3 ? 'bg-orange-500 text-black' : 'bg-slate-700 text-slate-400'
                      }`}>
                        {entry.rank}
                      </span>
                      <span className="text-xs font-bold text-slate-300">{entry.name}</span>
                    </div>
                    <span className="text-xs font-mono font-bold text-emerald-400">{entry.score.toLocaleString()}</span>
                  </div>
                ))}
              </div>
              
              <div className="mt-6 pt-6 border-t border-white/5">
                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-3">Your Daily Rank</p>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">#42</span>
                  <span className="text-xs font-mono font-bold text-purple-400">{score.toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button 
                onClick={() => startGame('classic')}
                className={`py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all border ${
                  gameMode === 'classic' ? 'bg-purple-500 border-purple-400 text-white shadow-lg shadow-purple-500/20' : 'bg-slate-800/50 border-white/5 text-slate-400 hover:bg-slate-700/50'
                }`}
              >
                Classic
              </button>
              <button 
                onClick={() => startGame('daily')}
                className={`py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all border ${
                  gameMode === 'daily' ? 'bg-emerald-500 border-emerald-400 text-white shadow-lg shadow-emerald-500/20' : 'bg-slate-800/50 border-white/5 text-slate-400 hover:bg-slate-700/50'
                }`}
              >
                Daily
              </button>
            </div>
          </div>
        </motion.main>

        <footer className="mt-8 py-4 border-t border-white/5 flex justify-between items-center">
          <div className="flex gap-6">
            <div className="flex items-center gap-2">
              <Heart className="w-4 h-4 text-pink-500 fill-pink-500" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Infinite Lives</span>
            </div>
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-yellow-500" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Daily Ranking</span>
            </div>
          </div>
          <p className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">v1.0.4 • Made with Magic</p>
        </footer>
      </div>

      <audio 
        autoPlay 
        loop 
        muted={isMuted}
        src={musicTracks[musicTrack].url}
      />
    </div>
  );
}
