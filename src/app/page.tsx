"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

// ─── Constants ──────────────────────────────────────────────────────────────
const GRAVITY = 0.6;
const JUMP_FORCE = -12;
const GROUND_Y = 75; // percentage from top
const GAME_SPEED = 3;
const WORLD_WIDTH = 6000;

interface Obstacle {
  x: number;
  label: string;
  width: number;
  height: number;
}

interface Collectible {
  x: number;
  y: number;
  collected: boolean;
  id: number;
}

interface FloatingNote {
  x: number;
  y: number;
  text: string;
}

interface Milestone {
  x: number;
  label: string;
}

// ─── SVG Components ─────────────────────────────────────────────────────────

function MachhapuchhreSilhouette() {
  return (
    <svg viewBox="0 0 1200 400" className="w-full h-full" preserveAspectRatio="xMidYMax slice">
      <defs>
        <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1a1520" />
          <stop offset="100%" stopColor="#2a2035" />
        </linearGradient>
        <linearGradient id="mountainGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4a4060" />
          <stop offset="100%" stopColor="#2a2035" />
        </linearGradient>
        <radialGradient id="moonGlow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#f5e6c8" stopOpacity="0.3" />
          <stop offset="100%" stopColor="transparent" />
        </radialGradient>
      </defs>
      <rect width="1200" height="400" fill="url(#skyGrad)" />
      {/* Moon */}
      <circle cx="900" cy="80" r="60" fill="url(#moonGlow)" />
      <circle cx="900" cy="80" r="25" fill="#f5e6c8" opacity="0.8" />
      {/* Stars */}
      {[
        [100, 50], [250, 30], [400, 70], [550, 20], [700, 60],
        [800, 40], [1000, 55], [1100, 25], [150, 90], [350, 85],
        [650, 45], [950, 75], [50, 65], [500, 50], [1050, 45],
      ].map(([cx, cy], i) => (
        <circle
          key={i}
          cx={cx}
          cy={cy}
          r={1.5}
          fill="#f5e6c8"
          opacity={0.5}
          style={{
            animation: `star-twinkle ${2 + (i % 3)}s ease-in-out ${i * 0.3}s infinite`,
          }}
        />
      ))}
      {/* Machhapuchhre - the fishtail mountain */}
      <path
        d="M 0 400 L 100 350 L 200 300 L 300 250 L 400 180 L 450 140 L 480 100 L 500 60 L 510 80 L 530 55 L 520 100 L 550 140 L 600 180 L 650 220 L 700 260 L 750 290 L 850 320 L 950 350 L 1050 370 L 1200 400 Z"
        fill="url(#mountainGrad)"
        opacity="0.6"
      />
      {/* Smaller peaks */}
      <path
        d="M 600 400 L 700 340 L 780 300 L 830 260 L 860 230 L 880 260 L 920 290 L 980 330 L 1050 360 L 1200 400 Z"
        fill="#3a3050"
        opacity="0.4"
      />
      {/* Snow caps */}
      <path
        d="M 470 110 L 480 100 L 500 60 L 510 80 L 530 55 L 520 100 L 540 120 L 510 115 Z"
        fill="#f5f0e8"
        opacity="0.3"
      />
    </svg>
  );
}

function PokharaLakeside() {
  return (
    <svg viewBox="0 0 1200 300" className="w-full h-full" preserveAspectRatio="xMidYMax slice">
      <defs>
        <linearGradient id="lakeGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a3545" />
          <stop offset="100%" stopColor="#1a2535" />
        </linearGradient>
      </defs>
      {/* Lake */}
      <rect y="200" width="1200" height="100" fill="url(#lakeGrad)" opacity="0.4" />
      {/* Ripples */}
      {[200, 500, 800].map((x, i) => (
        <ellipse key={i} cx={x} cy={240} rx={60} ry={3} fill="#f5e6c8" opacity="0.1" />
      ))}
      {/* Trees silhouette */}
      {[50, 150, 280, 380, 520, 670, 820, 950, 1050, 1150].map((x, i) => (
        <g key={i} opacity={0.3 + (i % 3) * 0.1}>
          <rect x={x - 3} y={160 - (i % 2) * 20} width={6} height={40 + (i % 2) * 20} fill="#2a3040" />
          <ellipse cx={x} cy={150 - (i % 2) * 20} rx={15 + (i % 3) * 5} ry={20 + (i % 3) * 5} fill="#2a3540" />
        </g>
      ))}
      {/* Boats on lake */}
      <path d="M 300 230 Q 310 220 320 230 Z" fill="#3a3050" opacity="0.3" />
      <line x1="310" y1="220" x2="310" y2="210" stroke="#3a3050" strokeWidth="1" opacity="0.3" />
      <path d="M 700 235 Q 710 225 720 235 Z" fill="#3a3050" opacity="0.2" />
    </svg>
  );
}

function SujitAvatar({ isJumping }: { isJumping: boolean }) {
  return (
    <svg viewBox="0 0 50 70" width="50" height="70">
      {/* Body */}
      <rect x="15" y="30" width="20" height="25" rx="3" fill="#2a2a3a" />
      {/* Head */}
      <circle cx="25" cy="20" r="12" fill="#d4a574" />
      {/* Hair */}
      <path d="M 13 18 Q 15 8 25 8 Q 35 8 37 18" fill="#1a1a2a" />
      {/* Eyes */}
      <circle cx="21" cy="19" r="2" fill="#1a1a2a" />
      <circle cx="29" cy="19" r="2" fill="#1a1a2a" />
      {/* Smile */}
      <path d="M 21 24 Q 25 28 29 24" fill="none" stroke="#1a1a2a" strokeWidth="1.5" strokeLinecap="round" />
      {/* Tie / accent */}
      <rect x="23" y="30" width="4" height="8" rx="1" fill="#d4a574" />
      {/* Legs */}
      <rect x="17" y="55" width="7" height="12" rx="2" fill="#1a1a2a"
        style={{ transform: isJumping ? "rotate(-10deg)" : "rotate(0deg)", transformOrigin: "20px 55px" }} />
      <rect x="26" y="55" width="7" height="12" rx="2" fill="#1a1a2a"
        style={{ transform: isJumping ? "rotate(10deg)" : "rotate(0deg)", transformOrigin: "29px 55px" }} />
      {/* Arms */}
      <rect x="5" y="32" width="10" height="5" rx="2" fill="#d4a574"
        style={{ transform: isJumping ? "rotate(-20deg)" : "rotate(0deg)", transformOrigin: "15px 34px" }} />
      <rect x="35" y="32" width="10" height="5" rx="2" fill="#d4a574"
        style={{ transform: isJumping ? "rotate(20deg)" : "rotate(0deg)", transformOrigin: "35px 34px" }} />
      {/* Heart on chest */}
      <text x="22" y="45" fontSize="10" fill="#c4788a">&#9829;</text>
    </svg>
  );
}

function WifeAvatar() {
  return (
    <svg viewBox="0 0 50 70" width="50" height="70">
      {/* Dress */}
      <path d="M 15 30 L 10 55 L 40 55 L 35 30 Z" fill="#c4788a" />
      {/* Head */}
      <circle cx="25" cy="20" r="12" fill="#d4a574" />
      {/* Hair */}
      <path d="M 11 22 Q 10 8 25 6 Q 40 8 39 22" fill="#2a1a10" />
      <path d="M 11 22 Q 8 30 10 35" fill="#2a1a10" />
      <path d="M 39 22 Q 42 30 40 35" fill="#2a1a10" />
      {/* Eyes */}
      <circle cx="21" cy="19" r="2" fill="#1a1a2a" />
      <circle cx="29" cy="19" r="2" fill="#1a1a2a" />
      {/* Eyelashes */}
      <line x1="19" y1="17" x2="18" y2="15" stroke="#1a1a2a" strokeWidth="0.8" />
      <line x1="31" y1="17" x2="32" y2="15" stroke="#1a1a2a" strokeWidth="0.8" />
      {/* Smile */}
      <path d="M 21 24 Q 25 28 29 24" fill="none" stroke="#c4788a" strokeWidth="1.5" strokeLinecap="round" />
      {/* Necklace */}
      <path d="M 18 30 Q 25 35 32 30" fill="none" stroke="#d4a574" strokeWidth="1" />
      <circle cx="25" cy="33" r="2" fill="#d4a574" />
      {/* Legs */}
      <rect x="18" y="55" width="6" height="12" rx="2" fill="#d4a574" />
      <rect x="26" y="55" width="6" height="12" rx="2" fill="#d4a574" />
      {/* Small crown/tiara */}
      <path d="M 18 9 L 20 5 L 22 8 L 25 3 L 28 8 L 30 5 L 32 9" fill="none" stroke="#d4a574" strokeWidth="1.2" />
    </svg>
  );
}

function HeartCoin({ sparkle }: { sparkle: boolean }) {
  return (
    <svg viewBox="0 0 30 30" width="30" height="30"
      style={sparkle ? { animation: "sparkle 0.6s ease-in-out" } : {}}>
      <defs>
        <radialGradient id="heartGlow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#ff6b8a" />
          <stop offset="100%" stopColor="#c4788a" />
        </radialGradient>
      </defs>
      {sparkle && <circle cx="15" cy="15" r="14" fill="#d4a574" opacity="0.3" />}
      <text x="7" y="22" fontSize="18" fill="url(#heartGlow)" style={{ animation: "float 2s ease-in-out infinite" }}>
        &#9829;
      </text>
      {sparkle && (
        <>
          <line x1="15" y1="0" x2="15" y2="5" stroke="#d4a574" strokeWidth="1" opacity="0.8" />
          <line x1="15" y1="25" x2="15" y2="30" stroke="#d4a574" strokeWidth="1" opacity="0.8" />
          <line x1="0" y1="15" x2="5" y2="15" stroke="#d4a574" strokeWidth="1" opacity="0.8" />
          <line x1="25" y1="15" x2="30" y2="15" stroke="#d4a574" strokeWidth="1" opacity="0.8" />
        </>
      )}
    </svg>
  );
}

// ─── Level Data ─────────────────────────────────────────────────────────────

const OBSTACLES: Obstacle[] = [
  { x: 800, label: "Work Stress", width: 130, height: 45 },
  { x: 1500, label: "Server Bugs", width: 130, height: 45 },
  { x: 2200, label: "Deadlines", width: 120, height: 45 },
  { x: 3000, label: "Work Stress", width: 130, height: 45 },
  { x: 3800, label: "Server Bugs", width: 130, height: 45 },
  { x: 4500, label: "Deadlines", width: 120, height: 45 },
];

const INITIAL_COLLECTIBLES: Collectible[] = [
  { x: 500, y: 55, collected: false, id: 1 },
  { x: 1100, y: 50, collected: false, id: 2 },
  { x: 1800, y: 55, collected: false, id: 3 },
  { x: 2500, y: 48, collected: false, id: 4 },
  { x: 3300, y: 55, collected: false, id: 5 },
  { x: 4000, y: 50, collected: false, id: 6 },
  { x: 4800, y: 55, collected: false, id: 7 },
  { x: 5200, y: 48, collected: false, id: 8 },
];

const FLOATING_NOTES: FloatingNote[] = [
  { x: 600, y: 30, text: "First Meeting" },
  { x: 1700, y: 25, text: "Building Thoplo" },
  { x: 2800, y: 30, text: "Late Night Talks" },
  { x: 3900, y: 25, text: "Growing Together" },
  { x: 5000, y: 30, text: "Our Future" },
];

const MILESTONES: Milestone[] = [
  { x: 100, label: "2025" },
  { x: 5400, label: "2026" },
];

const WIFE_X = 5600;

// ─── Main Game Component ────────────────────────────────────────────────────

export default function ValentineGame() {
  const [gameState, setGameState] = useState<"start" | "playing" | "finale">("start");
  const [playerY, setPlayerY] = useState(GROUND_Y);
  const [velocityY, setVelocityY] = useState(0);
  const [isJumping, setIsJumping] = useState(false);
  const [worldOffset, setWorldOffset] = useState(0);
  const [hearts, setHearts] = useState(0);
  const [collectibles, setCollectibles] = useState<Collectible[]>(
    INITIAL_COLLECTIBLES.map((c) => ({ ...c }))
  );
  const [sparklingHearts, setSparklingHearts] = useState<Set<number>>(new Set());
  const [bouncing, setBouncing] = useState(false);
  const [showTypewriter, setShowTypewriter] = useState(false);
  const [typewriterText, setTypewriterText] = useState("");
  const [noButtonPos, setNoButtonPos] = useState({ x: 0, y: 0 });
  const [showButtons, setShowButtons] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);

  const gameLoopRef = useRef<number | null>(null);
  const playerYRef = useRef(GROUND_Y);
  const velocityYRef = useRef(0);
  const worldOffsetRef = useRef(0);
  const isJumpingRef = useRef(false);
  const collectiblesRef = useRef(collectibles);
  const heartsRef = useRef(0);
  const gameStateRef = useRef(gameState);
  const containerRef = useRef<HTMLDivElement>(null);

  // Sync refs
  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);
  useEffect(() => {
    collectiblesRef.current = collectibles;
  }, [collectibles]);

  const fullMessage =
    "I've been chasing goals for a long time, but meeting you in 2025 changed the finish line. You're the only trophy I ever wanted to win. Will you be my Valentine?";

  // Typewriter effect
  useEffect(() => {
    if (!showTypewriter) return;
    let i = 0;
    const interval = setInterval(() => {
      if (i <= fullMessage.length) {
        setTypewriterText(fullMessage.slice(0, i));
        i++;
      } else {
        clearInterval(interval);
        setShowButtons(true);
      }
    }, 50);
    return () => clearInterval(interval);
  }, [showTypewriter]);

  // Jump handler
  const jump = useCallback(() => {
    if (gameStateRef.current !== "playing") return;
    if (isJumpingRef.current) return;
    velocityYRef.current = JUMP_FORCE;
    isJumpingRef.current = true;
    setIsJumping(true);
  }, []);

  // Input handlers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        if (gameState === "start") {
          setGameState("playing");
        } else {
          jump();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [gameState, jump]);

  // Touch handler
  const handleTap = useCallback(() => {
    if (gameState === "start") {
      setGameState("playing");
    } else if (gameState === "playing") {
      jump();
    }
  }, [gameState, jump]);

  // Game loop
  useEffect(() => {
    if (gameState !== "playing") return;

    const loop = () => {
      // Move world
      worldOffsetRef.current += GAME_SPEED;

      // Apply gravity
      velocityYRef.current += GRAVITY;
      playerYRef.current += velocityYRef.current;

      // Ground collision
      if (playerYRef.current >= GROUND_Y) {
        playerYRef.current = GROUND_Y;
        velocityYRef.current = 0;
        if (isJumpingRef.current) {
          isJumpingRef.current = false;
          setIsJumping(false);
        }
      }

      const playerScreenX = 100;
      const playerWorldX = worldOffsetRef.current + playerScreenX;

      // Check obstacle collisions (non-lethal bounce)
      for (const obs of OBSTACLES) {
        const obsScreenX = obs.x - worldOffsetRef.current;
        if (
          obsScreenX > playerScreenX - 30 &&
          obsScreenX < playerScreenX + 30 &&
          playerYRef.current > GROUND_Y - 15
        ) {
          velocityYRef.current = JUMP_FORCE * 0.5;
          isJumpingRef.current = true;
          setIsJumping(true);
          setBouncing(true);
          setTimeout(() => setBouncing(false), 300);
        }
      }

      // Check collectible pickups
      let changed = false;
      const updated = collectiblesRef.current.map((c) => {
        if (c.collected) return c;
        const cScreenX = c.x - worldOffsetRef.current;
        if (
          Math.abs(cScreenX - playerScreenX) < 35 &&
          Math.abs(c.y - playerYRef.current) < 15
        ) {
          changed = true;
          heartsRef.current += 1;
          setHearts(heartsRef.current);
          setSparklingHearts((prev) => new Set(prev).add(c.id));
          setTimeout(() => {
            setSparklingHearts((prev) => {
              const next = new Set(prev);
              next.delete(c.id);
              return next;
            });
          }, 600);
          return { ...c, collected: true };
        }
        return c;
      });

      if (changed) {
        setCollectibles(updated);
        collectiblesRef.current = updated;
      }

      // Check if reached wife
      if (playerWorldX >= WIFE_X) {
        setGameState("finale");
        setTimeout(() => setShowTypewriter(true), 1500);
        return;
      }

      setPlayerY(playerYRef.current);
      setWorldOffset(worldOffsetRef.current);

      gameLoopRef.current = requestAnimationFrame(loop);
    };

    gameLoopRef.current = requestAnimationFrame(loop);
    return () => {
      if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
    };
  }, [gameState]);

  // "NO" button dodge
  const handleNoHover = () => {
    const x = (Math.random() - 0.5) * 300;
    const y = (Math.random() - 0.5) * 200;
    setNoButtonPos({ x, y });
  };

  const handleYes = () => {
    setAccepted(true);
    setShowCelebration(true);
  };

  const progress = Math.min((worldOffset / (WORLD_WIDTH - 200)) * 100, 100);

  // ─── Celebration Screen ─────────────────────────────────────────────
  if (showCelebration) {
    return (
      <div
        className="fixed inset-0 flex items-center justify-center overflow-hidden"
        style={{
          background:
            "linear-gradient(135deg, #1a1520 0%, #2a1525 50%, #1a1520 100%)",
        }}
      >
        {/* Floating hearts background */}
        {Array.from({ length: 30 }).map((_, i) => (
          <motion.div
            key={i}
            className="absolute text-2xl sm:text-4xl"
            initial={{
              x: Math.random() * (typeof window !== "undefined" ? window.innerWidth : 800),
              y: (typeof window !== "undefined" ? window.innerHeight : 600) + 50,
              opacity: 0,
            }}
            animate={{
              y: -100,
              opacity: [0, 1, 1, 0],
              rotate: [0, 20, -20, 0],
            }}
            transition={{
              duration: 4 + Math.random() * 3,
              repeat: Infinity,
              delay: Math.random() * 3,
              ease: "easeOut",
            }}
            style={{
              color: ["#c4788a", "#d4a574", "#f5e6c8", "#ff6b8a"][i % 4],
            }}
          >
            &#9829;
          </motion.div>
        ))}

        <motion.div
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.8, type: "spring" }}
          className="text-center z-10 px-6"
        >
          <motion.div
            className="text-6xl sm:text-8xl mb-6"
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          >
            &#10084;&#65039;
          </motion.div>
          <h1
            className="text-3xl sm:text-5xl font-bold mb-4"
            style={{ color: "#d4a574", fontFamily: "Georgia, serif" }}
          >
            She Said Yes!
          </h1>
          <p className="text-lg sm:text-xl mb-2" style={{ color: "#f5e6c8" }}>
            Happy Valentine&#39;s Day, my love.
          </p>
          <p className="text-sm sm:text-base" style={{ color: "#c4788a" }}>
            Here&#39;s to forever, starting now.
          </p>
          <motion.div
            className="mt-8 text-base sm:text-lg"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 2 }}
            style={{ color: "#d4a574" }}
          >
            Hearts collected: {hearts} &#9829;
          </motion.div>
        </motion.div>
      </div>
    );
  }

  // ─── Start Screen ───────────────────────────────────────────────────
  if (gameState === "start") {
    return (
      <div
        className="fixed inset-0 flex flex-col items-center justify-center cursor-pointer select-none"
        style={{
          background: "linear-gradient(180deg, #1a1520 0%, #2a2035 100%)",
        }}
        onClick={handleTap}
      >
        {/* Background mountain */}
        <div className="absolute inset-0 opacity-40">
          <MachhapuchhreSilhouette />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1 }}
          className="z-10 text-center px-6"
        >
          <motion.h1
            className="text-3xl sm:text-5xl md:text-6xl font-bold mb-4"
            style={{ color: "#d4a574", fontFamily: "Georgia, serif" }}
            animate={{ opacity: [0.8, 1, 0.8] }}
            transition={{ duration: 3, repeat: Infinity }}
          >
            Our Fast-Track to Forever
          </motion.h1>

          <p className="text-base sm:text-lg mb-8" style={{ color: "#f5e6c8" }}>
            A journey from 2025 to forever
          </p>

          <div className="flex items-center justify-center gap-4 mb-8">
            <div className="transform scale-75 sm:scale-100">
              <SujitAvatar isJumping={false} />
            </div>
            <motion.span
              className="text-3xl sm:text-4xl"
              animate={{ scale: [1, 1.3, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }}
              style={{ color: "#c4788a" }}
            >
              &#9829;
            </motion.span>
            <div className="transform scale-75 sm:scale-100">
              <WifeAvatar />
            </div>
          </div>

          <motion.p
            className="text-sm sm:text-base"
            style={{ color: "#c4788a" }}
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            Press SPACE or Tap to Start
          </motion.p>
        </motion.div>
      </div>
    );
  }

  // ─── Finale Screen ──────────────────────────────────────────────────
  if (gameState === "finale") {
    return (
      <div
        className="fixed inset-0 flex items-center justify-center"
        style={{
          background: "linear-gradient(180deg, #1a1520 0%, #2a2035 100%)",
        }}
      >
        {/* Blurred background scene */}
        <div
          className="absolute inset-0 opacity-20"
          style={{ filter: "blur(8px)" }}
        >
          <MachhapuchhreSilhouette />
        </div>

        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.5 }}
            className="z-10 text-center max-w-xl mx-auto px-6"
          >
            {/* Characters together */}
            <motion.div
              className="flex items-center justify-center gap-2 mb-8"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.5, type: "spring" }}
            >
              <SujitAvatar isJumping={false} />
              <motion.span
                className="text-3xl sm:text-4xl mx-2"
                animate={{ scale: [1, 1.4, 1] }}
                transition={{ duration: 1, repeat: Infinity }}
                style={{ color: "#c4788a" }}
              >
                &#9829;
              </motion.span>
              <WifeAvatar />
            </motion.div>

            {/* Hearts collected */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1 }}
              className="mb-6 text-sm"
              style={{ color: "#d4a574" }}
            >
              &#9829; {hearts} hearts collected along the way
            </motion.div>

            {/* Typewriter message */}
            {showTypewriter && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="mb-8"
              >
                <p
                  className="text-base sm:text-lg leading-relaxed"
                  style={{
                    color: "#f5e6c8",
                    fontFamily: "Georgia, serif",
                    minHeight: "100px",
                  }}
                >
                  {typewriterText}
                  <span
                    style={{
                      borderRight: "2px solid #d4a574",
                      animation: "blink 1s infinite",
                      marginLeft: "2px",
                    }}
                  />
                </p>
              </motion.div>
            )}

            {/* Buttons */}
            {showButtons && !accepted && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center justify-center gap-8 relative"
              >
                <motion.button
                  onClick={handleYes}
                  className="px-8 py-3 sm:px-12 sm:py-4 rounded-full text-lg sm:text-xl font-bold cursor-pointer"
                  style={{
                    background: "linear-gradient(135deg, #c4788a, #d4a574)",
                    color: "#1a1520",
                    animation: "pulse-glow 2s infinite",
                  }}
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.95 }}
                >
                  YES &#9829;
                </motion.button>

                <motion.button
                  className="px-6 py-2 sm:px-8 sm:py-3 rounded-full text-sm border cursor-pointer"
                  style={{
                    borderColor: "#4a4060",
                    color: "#4a4060",
                    position: "relative",
                    transform: `translate(${noButtonPos.x}px, ${noButtonPos.y}px)`,
                    transition: "transform 0.3s ease-out",
                  }}
                  onMouseEnter={handleNoHover}
                  onTouchStart={handleNoHover}
                >
                  No
                </motion.button>
              </motion.div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    );
  }

  // ─── Playing State ──────────────────────────────────────────────────
  return (
    <div
      ref={containerRef}
      className="fixed inset-0 overflow-hidden select-none cursor-pointer"
      style={{
        background:
          "linear-gradient(180deg, #1a1520 0%, #2a2035 60%, #1a2535 100%)",
      }}
      onClick={handleTap}
    >
      {/* ─── Parallax Background Layer 1: Mountains (slowest) ─── */}
      <div
        className="absolute inset-0"
        style={{
          transform: `translateX(${-worldOffset * 0.1}px)`,
          width: "200%",
        }}
      >
        <div className="absolute inset-0 opacity-50">
          <MachhapuchhreSilhouette />
        </div>
        <div
          className="absolute inset-0 opacity-50"
          style={{ left: "100%" }}
        >
          <MachhapuchhreSilhouette />
        </div>
      </div>

      {/* ─── Parallax Background Layer 2: Lakeside (medium) ─── */}
      <div
        className="absolute bottom-0 left-0 right-0 h-[60%]"
        style={{
          transform: `translateX(${-worldOffset * 0.3}px)`,
          width: "300%",
        }}
      >
        <div className="absolute inset-0 opacity-40">
          <PokharaLakeside />
        </div>
        <div
          className="absolute inset-0 opacity-40"
          style={{ left: "100%" }}
        >
          <PokharaLakeside />
        </div>
      </div>

      {/* ─── Ground ─── */}
      <div
        className="absolute left-0 right-0"
        style={{
          top: `${GROUND_Y + 8}%`,
          height: `${100 - GROUND_Y - 8}%`,
          background: "linear-gradient(180deg, #2a2535 0%, #1a1a25 100%)",
        }}
      >
        {/* Ground line */}
        <div
          className="absolute top-0 left-0 right-0 h-[2px]"
          style={{
            background:
              "linear-gradient(90deg, transparent, #d4a574, transparent)",
          }}
        />
        {/* Ground details */}
        <div
          className="absolute top-0 left-0 right-0 h-full opacity-20"
          style={{ transform: `translateX(${-worldOffset * 0.8}px)` }}
        >
          {Array.from({ length: 40 }).map((_, i) => (
            <div
              key={i}
              className="absolute rounded-full"
              style={{
                left: `${i * 150}px`,
                top: `${5 + (i % 3) * 8}px`,
                width: `${20 + (i % 4) * 10}px`,
                height: "2px",
                background: "#d4a574",
              }}
            />
          ))}
        </div>
      </div>

      {/* ─── Milestones ─── */}
      {MILESTONES.map((ms, i) => {
        const screenX = ms.x - worldOffset;
        if (screenX < -200 || screenX > 2000) return null;
        return (
          <motion.div
            key={i}
            className="absolute text-3xl sm:text-5xl font-bold"
            style={{
              left: `${screenX}px`,
              top: `${GROUND_Y - 5}%`,
              color: "#d4a574",
              fontFamily: "Georgia, serif",
              opacity: 0.7,
              textShadow: "0 0 20px rgba(212,165,116,0.5)",
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.7 }}
          >
            {ms.label}
          </motion.div>
        );
      })}

      {/* ─── Floating Notes ─── */}
      {FLOATING_NOTES.map((note, i) => {
        const screenX = note.x - worldOffset;
        if (screenX < -300 || screenX > 2000) return null;
        return (
          <motion.div
            key={i}
            className="absolute text-xs sm:text-sm italic pointer-events-none"
            style={{
              left: `${screenX}px`,
              top: `${note.y}%`,
              color: "#c4788a",
              fontFamily: "Georgia, serif",
              animation: "float 3s ease-in-out infinite",
              animationDelay: `${i * 0.5}s`,
              opacity: 0.8,
            }}
          >
            &ldquo;{note.text}&rdquo;
          </motion.div>
        );
      })}

      {/* ─── Obstacles ─── */}
      {OBSTACLES.map((obs, i) => {
        const screenX = obs.x - worldOffset;
        if (screenX < -200 || screenX > 2000) return null;
        return (
          <motion.div
            key={i}
            className="absolute flex items-center justify-center rounded-lg text-xs sm:text-sm font-bold"
            style={{
              left: `${screenX}px`,
              top: `${GROUND_Y - 3}%`,
              width: `${obs.width}px`,
              height: `${obs.height}px`,
              background: "rgba(196, 120, 138, 0.15)",
              border: "1px solid rgba(196, 120, 138, 0.4)",
              color: "#c4788a",
              backdropFilter: "blur(4px)",
              animation: "float 2.5s ease-in-out infinite",
              animationDelay: `${i * 0.3}s`,
            }}
          >
            {obs.label}
          </motion.div>
        );
      })}

      {/* ─── Collectibles (Heart Coins) ─── */}
      {collectibles.map((c) => {
        if (c.collected) return null;
        const screenX = c.x - worldOffset;
        if (screenX < -100 || screenX > 2000) return null;
        return (
          <div
            key={c.id}
            className="absolute"
            style={{
              left: `${screenX}px`,
              top: `${c.y}%`,
              animation: "float 2s ease-in-out infinite",
              animationDelay: `${c.id * 0.2}s`,
            }}
          >
            <HeartCoin sparkle={sparklingHearts.has(c.id)} />
          </div>
        );
      })}

      {/* ─── Wife (goal) ─── */}
      {(() => {
        const wifeScreenX = WIFE_X - worldOffset;
        if (wifeScreenX < -100 || wifeScreenX > 2000) return null;
        return (
          <motion.div
            className="absolute"
            style={{
              left: `${wifeScreenX}px`,
              top: `${GROUND_Y - 2}%`,
            }}
            animate={{ y: [0, -5, 0] }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            <WifeAvatar />
            <motion.div
              className="absolute -top-6 left-1/2 -translate-x-1/2 text-lg"
              animate={{
                scale: [1, 1.3, 1],
                opacity: [0.6, 1, 0.6],
              }}
              transition={{ duration: 1.5, repeat: Infinity }}
              style={{ color: "#c4788a" }}
            >
              &#9829;
            </motion.div>
          </motion.div>
        );
      })()}

      {/* ─── Player (Sujit) ─── */}
      <motion.div
        className="absolute"
        style={{
          left: "100px",
          top: `${playerY}%`,
          zIndex: 10,
        }}
        animate={
          bouncing
            ? { x: [-5, 5, -3, 3, 0], rotate: [-5, 5, -3, 3, 0] }
            : {}
        }
        transition={{ duration: 0.3 }}
      >
        <SujitAvatar isJumping={isJumping} />
      </motion.div>

      {/* ─── HUD: Hearts Counter ─── */}
      <div
        className="absolute top-4 left-4 sm:top-6 sm:left-6 flex items-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full"
        style={{
          background: "rgba(26, 21, 32, 0.8)",
          border: "1px solid rgba(212, 165, 116, 0.3)",
        }}
      >
        <span style={{ color: "#c4788a" }} className="text-base sm:text-lg">
          &#9829;
        </span>
        <span
          style={{ color: "#d4a574" }}
          className="text-sm sm:text-base font-bold"
        >
          {hearts}
        </span>
      </div>

      {/* ─── HUD: Progress Bar ─── */}
      <div
        className="absolute top-4 right-4 sm:top-6 sm:right-6 w-32 sm:w-48 h-2 rounded-full overflow-hidden"
        style={{
          background: "rgba(26, 21, 32, 0.8)",
          border: "1px solid rgba(212, 165, 116, 0.3)",
        }}
      >
        <motion.div
          className="h-full rounded-full"
          style={{
            width: `${progress}%`,
            background: "linear-gradient(90deg, #c4788a, #d4a574)",
          }}
          layout
        />
      </div>

      {/* ─── Mobile Jump Hint ─── */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 sm:hidden">
        <p className="text-xs" style={{ color: "rgba(212,165,116,0.5)" }}>
          Tap anywhere to jump
        </p>
      </div>

      {/* ─── Desktop Jump Hint ─── */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 hidden sm:block">
        <p className="text-xs" style={{ color: "rgba(212,165,116,0.5)" }}>
          Press SPACE to jump
        </p>
      </div>
    </div>
  );
}
