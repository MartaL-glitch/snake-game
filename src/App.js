import React, { useCallback, useEffect, useRef, useState } from "react";

const CELL_SIZE = 20;
const COLS = 24;
const ROWS = 24;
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

function randCell() {
  return { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
}
function eq(a, b) { return a.x === b.x && a.y === b.y; }
function contains(cells, target) { return cells.some((c) => eq(c, target)); }

export default function App() {
  const canvasRef = useRef(null);
  const [snake, setSnake] = useState([{ x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2) }]);
  const [dir, setDir] = useState({ x: 1, y: 0 });
  const lastDirRef = useRef(dir);
  const [food, setFood] = useState(() => {
    let f = randCell();
    while (contains(snake, f)) f = randCell();
    return f;
  });
  const [running, setRunning] = useState(false);
  const [score, setScore] = useState(0);
  const [tick, setTick] = useState(0);

  const requestDirection = useCallback((next) => {
    const cur = lastDirRef.current;
    if (cur.x + next.x === 0 && cur.y + next.y === 0) return;
    setDir(next);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (DIRS[e.key]) { e.preventDefault(); requestDirection(DIRS[e.key]); }
      else if (e.key === " ") { setRunning((r) => !r); }
      else if (e.key === "Enter") { restart(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [requestDirection]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setTick((t) => t + 1), 160);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (!running) return;
    setSnake((prev) => {
      const head = prev[0];
      const newHead = { x: head.x + dir.x, y: head.y + dir.y };
      if (newHead.x < 0 || newHead.y < 0 || newHead.x >= COLS || newHead.y >= ROWS || contains(prev, newHead)) {
        setRunning(false);
        return prev;
      }
      const ate = eq(newHead, food);
      const nextSnake = ate ? [newHead, ...prev] : [newHead, ...prev.slice(0, -1)];
      if (ate) { setFood(randCell()); setScore((s) => s + 1); }
      lastDirRef.current = dir;
      return nextSnake;
    });
  }, [tick]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    canvas.width = COLS * CELL_SIZE;
    canvas.height = ROWS * CELL_SIZE;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "red";
    ctx.fillRect(food.x * CELL_SIZE, food.y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
    ctx.fillStyle = "lime";
    snake.forEach((c) => {
      ctx.fillRect(c.x * CELL_SIZE, c.y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
    });
  }, [snake, food]);

  const restart = () => {
    setSnake([{ x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2) }]);
    setDir({ x: 1, y: 0 });
    setFood(randCell());
    setScore(0);
    setRunning(true);
  };

  return (
    <div style={{ textAlign: "center", color: "white", background: "#111", height: "100vh", paddingTop: "20px" }}>
      <h1>Snake Game</h1>
      <p>Score: {score}</p>
      <canvas ref={canvasRef} style={{ border: "1px solid white" }} />
      <div style={{ marginTop: "10px" }}>
        <button onClick={() => setRunning((r) => !r)}>{running ? "Pause" : "Start"}</button>
        <button onClick={restart} style={{ marginLeft: "10px" }}>Restart</button>
      </div>
    </div>
  );
}