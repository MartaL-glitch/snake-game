import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

// Snake Game — single-file React component
// Controls: Arrow keys / WASD. Tap / click buttons on mobile.
// Features: Pause/Resume, Restart, Score & High Score, Increasing speed, Edge wrap toggle.

const CELL_SIZE = 20; // px per cell when drawn
const DEFAULT_COLS = 24;
const DEFAULT_ROWS = 24;

const DIRS = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  w: { x: 0, y: -1 },
  s: { x: 0, y: 1 },
  a: { x: -1, y: 0 },
  d: { x: 1, y: 0 },
};

function randCell(cols: number, rows: number) {
  return { x: Math.floor(Math.random() * cols), y: Math.floor(Math.random() * rows) };
}

function eq(a: {x:number;y:number}, b: {x:number;y:number}) {
  return a.x === b.x && a.y === b.y;
}

function contains(cells: {x:number;y:number}[], target: {x:number;y:number}) {
  return cells.some((c) => eq(c, target));
}

export default function SnakeGame() {
  const [cols, rows] = [DEFAULT_COLS, DEFAULT_ROWS];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [snake, setSnake] = useState<{x:number;y:number}[]>([
    { x: Math.floor(cols / 2), y: Math.floor(rows / 2) },
  ]);
  const [dir, setDir] = useState<{x:number;y:number}>({ x: 1, y: 0 });
  const lastDirRef = useRef(dir);
  const [food, setFood] = useState<{x:number;y:number}>(() => {
    let f = randCell(cols, rows);
    while (contains(snake, f)) f = randCell(cols, rows);
    return f;
  });
  const [running, setRunning] = useState(false);
  const [wrapEdges, setWrapEdges] = useState(false);
  const [speedMs, setSpeedMs] = useState(160); // lower is faster
  const [score, setScore] = useState(0);
  const [high, setHigh] = useState<number>(() => {
    const saved = localStorage.getItem("snake.highscore");
    return saved ? Number(saved) : 0;
  });
  const [tick, setTick] = useState(0);

  // Prevent reversal into self
  const requestDirection = useCallback((next: {x:number;y:number}) => {
    const cur = lastDirRef.current;
    if (cur.x + next.x === 0 && cur.y + next.y === 0) return; // ignore 180° turn
    setDir(next);
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = e.key;
      if (key in DIRS) {
        e.preventDefault();
        requestDirection((DIRS as any)[key]);
      } else if (key === " ") {
        e.preventDefault();
        setRunning((r) => !r);
      } else if (key === "Enter") {
        e.preventDefault();
        restart();
      }
    };
    window.addEventListener("keydown", onKey, { passive: false } as any);
    return () => window.removeEventListener("keydown", onKey as any);
  }, [requestDirection]);

  const nextFood = useCallback((body: {x:number;y:number}[]) => {
    let f = randCell(cols, rows);
    let safety = 0;
    while (contains(body, f) && safety < 1000) {
      f = randCell(cols, rows);
      safety++;
    }
    return f;
  }, [cols, rows]);

  // Game step
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setTick((t) => t + 1), speedMs);
    return () => clearInterval(id);
  }, [running, speedMs]);

  useEffect(() => {
    if (!running) return;

    setSnake((prev) => {
      const head = prev[0];
      let nx = head.x + dir.x;
      let ny = head.y + dir.y;

      if (wrapEdges) {
        nx = (nx + cols) % cols;
        ny = (ny + rows) % rows;
      }

      // wall collision (when not wrapping)
      if (!wrapEdges && (nx < 0 || ny < 0 || nx >= cols || ny >= rows)) {
        gameOver();
        return prev;
      }

      const newHead = { x: nx, y: ny };

      // self collision
      if (contains(prev, newHead)) {
        gameOver();
        return prev;
      }

      const ate = eq(newHead, food);
      const grown = [newHead, ...prev];
      const next = ate ? grown : grown.slice(0, -1);

      if (ate) {
        setFood(nextFood(next));
        setScore((s) => s + 1);
        // increase speed a bit every 3 points
        setSpeedMs((ms) => Math.max(70, ms - (score % 3 === 2 ? 10 : 0)));
      }

      lastDirRef.current = dir; // lock in after move
      return next;
    });
  }, [tick]);

  const gameOver = useCallback(() => {
    setRunning(false);
    setHigh((h) => {
      const best = Math.max(h, score);
      localStorage.setItem("snake.highscore", String(best));
      return best;
    });
  }, [score]);

  const restart = useCallback(() => {
    const start = { x: Math.floor(cols / 2), y: Math.floor(rows / 2) };
    setSnake([start]);
    setDir({ x: 1, y: 0 });
    lastDirRef.current = { x: 1, y: 0 };
    setFood(nextFood([start]));
    setRunning(true);
    setScore(0);
    setSpeedMs(160);
  }, [cols, rows, nextFood]);

  // Draw
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = cols * CELL_SIZE;
    const h = rows * CELL_SIZE;
    canvas.width = w;
    canvas.height = h;

    // background
    ctx.fillStyle = "#0b1220"; // dark bg
    ctx.fillRect(0, 0, w, h);

    // grid (subtle)
    ctx.globalAlpha = 0.15;
    for (let x = 0; x <= cols; x++) {
      ctx.fillRect(x * CELL_SIZE, 0, 1, h);
    }
    for (let y = 0; y <= rows; y++) {
      ctx.fillRect(0, y * CELL_SIZE, w, 1);
    }
    ctx.globalAlpha = 1;

    // draw food
    ctx.fillStyle = "#f97316"; // orange
    ctx.fillRect(food.x * CELL_SIZE, food.y * CELL_SIZE, CELL_SIZE, CELL_SIZE);

    // draw snake
    ctx.fillStyle = "#22c55e"; // green
    snake.forEach((c, i) => {
      const pad = i === 0 ? 2 : 3;
      ctx.fillRect(
        c.x * CELL_SIZE + pad,
        c.y * CELL_SIZE + pad,
        CELL_SIZE - pad * 2,
        CELL_SIZE - pad * 2
      );
    });
  }, [snake, food, cols, rows]);

  const mobileControls = useMemo(() => (
    <div className="grid grid-cols-3 gap-2 w-40 mx-auto select-none">
      <button
        className="btn-soft col-start-2"
        onClick={() => requestDirection(DIRS.ArrowUp)}
      >↑</button>
      <button className="btn-soft" onClick={() => requestDirection(DIRS.ArrowLeft)}>←</button>
      <button className="btn-soft" onClick={() => requestDirection(DIRS.ArrowDown)}>↓</button>
      <button className="btn-soft" onClick={() => requestDirection(DIRS.ArrowRight)}>→</button>
    </div>
  ), [requestDirection]);

  return (
    <div className="min-h-screen w-full bg-slate-900 text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-3xl">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl md:text-3xl font-semibold">Snake</h1>
          <div className="flex items-center gap-3 text-sm">
            <div className="px-3 py-1 rounded-xl bg-slate-800">Score: <span className="font-bold">{score}</span></div>
            <div className="px-3 py-1 rounded-xl bg-slate-800">High: <span className="font-bold">{high}</span></div>
          </div>
        </div>

        <div className="rounded-2xl overflow-hidden shadow-lg ring-1 ring-white/10">
          <canvas ref={canvasRef} className="block w-full" style={{ imageRendering: "pixelated" }} />
        </div>

        <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-2">
          <button
            className="btn"
            onClick={() => setRunning((r) => !r)}
            aria-label={running ? "Pause" : "Start"}
          >{running ? "Pause" : "Start"}</button>
          <button className="btn" onClick={restart}>Restart</button>
          <label className="btn flex items-center justify-between">
            <span className="mr-2">Wrap edges</span>
            <input
              type="checkbox"
              checked={wrapEdges}
              onChange={(e) => setWrapEdges(e.target.checked)}
              className="accent-emerald-400"
            />
          </label>
          <label className="btn flex items-center justify-between">
            <span className="mr-2">Speed</span>
            <select
              className="bg-transparent outline-none"
              value={speedMs}
              onChange={(e) => setSpeedMs(Number(e.target.value))}
            >
              <option value={200}>Chill</option>
              <option value={160}>Normal</option>
              <option value={120}>Spicy</option>
              <option value={90}>Wild</option>
            </select>
          </label>
        </div>

        <div className="mt-6 md:hidden">
          {mobileControls}
        </div>

        <p className="mt-6 text-sm text-slate-300">
          Tip: Use <kbd className="kbd">WASD</kbd> or <kbd className="kbd">Arrow keys</kbd>. Press <kbd className="kbd">Space</kbd> to pause, <kbd className="kbd">Enter</kbd> to restart.
        </p>
      </div>

      {/* Styles for buttons/keys using Tailwind utility classes */}
      <style>{`
        .btn { @apply px-4 py-2 rounded-2xl bg-slate-800 hover:bg-slate-700 active:bg-slate-600 transition shadow-sm text-sm text-slate-100; }
        .btn-soft { @apply px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 active:bg-slate-600/80 transition; }
        .kbd { @apply inline-block px-1.5 py-0.5 rounded border border-slate-600 bg-slate-800 text-slate-100 text-xs; }
      `}</style>
    </div>
  );
