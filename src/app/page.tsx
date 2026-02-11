"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

// ─── Constants ──────────────────────────────────────────────────────────────
const GRAVITY = 0.6;
const JUMP_FORCE = -12;
const GROUND_Y = 75;
const BASE_GAME_SPEED = 3;
const WORLD_WIDTH = 6000;
const MAX_JUMPS = 2; // double jump
const INVINCIBLE_DURATION = 3000;
const SPEED_RAMP_FACTOR = 0.0003; // gradual speed increase

// ─── Types ──────────────────────────────────────────────────────────────────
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

interface PowerUp {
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

interface Particle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface RosePetal {
  id: number;
  x: number;
  y: number;
  rotation: number;
  speed: number;
  sway: number;
  size: number;
  opacity: number;
}

interface Cloud {
  id: number;
  x: number;
  y: number;
  width: number;
  speed: number;
  opacity: number;
}

interface Firefly {
  id: number;
  x: number;
  y: number;
  phase: number;
  speed: number;
}

interface ConfettiPiece {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  rotationSpeed: number;
  color: string;
  size: number;
  life: number;
}

interface FireworkShell {
  id: number;
  x: number;
  y: number;
  targetY: number;
  exploded: boolean;
  particles: FireworkParticle[];
  color: string;
}

interface FireworkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

// ─── Audio Engine (Web Audio API) ───────────────────────────────────────────
class AudioEngine {
  private ctx: AudioContext | null = null;
  private bgGain: GainNode | null = null;
  private bgOscillators: OscillatorNode[] = [];
  private isPlaying = false;

  private getCtx(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    return this.ctx;
  }

  playJump() {
    const ctx = this.getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(400, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(800, ctx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.15);
  }

  playCollect() {
    const ctx = this.getCtx();
    const notes = [523, 659, 784]; // C5, E5, G5
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.06);
      gain.gain.setValueAtTime(0.1, ctx.currentTime + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.06 + 0.2);
      osc.start(ctx.currentTime + i * 0.06);
      osc.stop(ctx.currentTime + i * 0.06 + 0.2);
    });
  }

  playBounce() {
    const ctx = this.getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "triangle";
    osc.frequency.setValueAtTime(200, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.2);
  }

  playPowerUp() {
    const ctx = this.getCtx();
    const notes = [440, 554, 659, 880]; // A4, C#5, E5, A5
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.08);
      gain.gain.setValueAtTime(0.1, ctx.currentTime + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.08 + 0.3);
      osc.start(ctx.currentTime + i * 0.08);
      osc.stop(ctx.currentTime + i * 0.08 + 0.3);
    });
  }

  playTypewriterClick() {
    const ctx = this.getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "square";
    osc.frequency.setValueAtTime(800 + Math.random() * 400, ctx.currentTime);
    gain.gain.setValueAtTime(0.03, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.03);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.03);
  }

  startBgMusic() {
    if (this.isPlaying) return;
    const ctx = this.getCtx();
    this.bgGain = ctx.createGain();
    this.bgGain.gain.setValueAtTime(0.04, ctx.currentTime);
    this.bgGain.connect(ctx.destination);

    // Ambient pad: stacked soft oscillators
    const chords = [
      [261.63, 329.63, 392.00], // C major
      [293.66, 369.99, 440.00], // D major
      [329.63, 415.30, 493.88], // E major
      [349.23, 440.00, 523.25], // F major
    ];
    const chord = chords[0];
    chord.forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      const oscGain = ctx.createGain();
      oscGain.gain.setValueAtTime(0.3, ctx.currentTime);
      osc.connect(oscGain);
      oscGain.connect(this.bgGain!);
      osc.start(ctx.currentTime);
      this.bgOscillators.push(osc);
    });

    // Slow LFO for movement
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(0.2, ctx.currentTime);
    lfoGain.gain.setValueAtTime(0.01, ctx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(this.bgGain!.gain);
    lfo.start(ctx.currentTime);
    this.bgOscillators.push(lfo);

    this.isPlaying = true;
  }

  softenBgMusic() {
    if (this.bgGain) {
      const ctx = this.getCtx();
      this.bgGain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 2);
    }
  }

  stopBgMusic() {
    this.bgOscillators.forEach((osc) => {
      try { osc.stop(); } catch { /* already stopped */ }
    });
    this.bgOscillators = [];
    this.isPlaying = false;
  }

  playFirework() {
    const ctx = this.getCtx();
    const bufferSize = ctx.sampleRate * 0.3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1000 + Math.random() * 2000, ctx.currentTime);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(ctx.currentTime);
  }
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
      <circle cx="900" cy="80" r="60" fill="url(#moonGlow)" />
      <circle cx="900" cy="80" r="25" fill="#f5e6c8" opacity="0.8" />
      {[[100,50],[250,30],[400,70],[550,20],[700,60],[800,40],[1000,55],[1100,25],[150,90],[350,85],[650,45],[950,75],[50,65],[500,50],[1050,45]].map(([cx,cy],i)=>(
        <circle key={i} cx={cx} cy={cy} r={1.5} fill="#f5e6c8" opacity={0.5}
          style={{animation:`star-twinkle ${2+(i%3)}s ease-in-out ${i*0.3}s infinite`}} />
      ))}
      <path d="M 0 400 L 100 350 L 200 300 L 300 250 L 400 180 L 450 140 L 480 100 L 500 60 L 510 80 L 530 55 L 520 100 L 550 140 L 600 180 L 650 220 L 700 260 L 750 290 L 850 320 L 950 350 L 1050 370 L 1200 400 Z"
        fill="url(#mountainGrad)" opacity="0.6" />
      <path d="M 600 400 L 700 340 L 780 300 L 830 260 L 860 230 L 880 260 L 920 290 L 980 330 L 1050 360 L 1200 400 Z"
        fill="#3a3050" opacity="0.4" />
      <path d="M 470 110 L 480 100 L 500 60 L 510 80 L 530 55 L 520 100 L 540 120 L 510 115 Z"
        fill="#f5f0e8" opacity="0.3" />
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
      <rect y="200" width="1200" height="100" fill="url(#lakeGrad)" opacity="0.4" />
      {[200,500,800].map((x,i)=>(
        <ellipse key={i} cx={x} cy={240} rx={60} ry={3} fill="#f5e6c8" opacity="0.1" />
      ))}
      {[50,150,280,380,520,670,820,950,1050,1150].map((x,i)=>(
        <g key={i} opacity={0.3+(i%3)*0.1}>
          <rect x={x-3} y={160-(i%2)*20} width={6} height={40+(i%2)*20} fill="#2a3040" />
          <ellipse cx={x} cy={150-(i%2)*20} rx={15+(i%3)*5} ry={20+(i%3)*5} fill="#2a3540" />
        </g>
      ))}
      {/* Bridge over Phewa Lake */}
      <rect x="400" y="195" width="200" height="4" rx="2" fill="#3a3050" opacity="0.5" />
      {[420,460,500,540,580].map((x,i)=>(
        <line key={i} x1={x} y1="195" x2={x} y2="210" stroke="#3a3050" strokeWidth="2" opacity="0.4" />
      ))}
      <path d="M 420 195 Q 500 180 580 195" fill="none" stroke="#4a4060" strokeWidth="1.5" opacity="0.4" />
      <path d="M 300 230 Q 310 220 320 230 Z" fill="#3a3050" opacity="0.3" />
      <line x1="310" y1="220" x2="310" y2="210" stroke="#3a3050" strokeWidth="1" opacity="0.3" />
      <path d="M 700 235 Q 710 225 720 235 Z" fill="#3a3050" opacity="0.2" />
    </svg>
  );
}

function SujitAvatar({ isJumping, runFrame, invincible }: { isJumping: boolean; runFrame: number; invincible: boolean }) {
  const legAngle = isJumping ? 15 : Math.sin(runFrame * 0.3) * 20;
  const armAngle = isJumping ? 25 : Math.sin(runFrame * 0.3 + Math.PI) * 15;
  return (
    <svg viewBox="0 0 50 70" width="50" height="70">
      {invincible && (
        <circle cx="25" cy="35" r="32" fill="none" stroke="#d4a574" strokeWidth="2" opacity="0.5"
          style={{animation:"pulse-glow-ring 0.8s ease-in-out infinite"}} />
      )}
      <rect x="15" y="30" width="20" height="25" rx="3" fill="#2a2a3a" />
      <circle cx="25" cy="20" r="12" fill="#d4a574" />
      <path d="M 13 18 Q 15 8 25 8 Q 35 8 37 18" fill="#1a1a2a" />
      <circle cx="21" cy="19" r="2" fill="#1a1a2a" />
      <circle cx="29" cy="19" r="2" fill="#1a1a2a" />
      <path d="M 21 24 Q 25 28 29 24" fill="none" stroke="#1a1a2a" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="23" y="30" width="4" height="8" rx="1" fill="#d4a574" />
      {/* Animated legs */}
      <rect x="17" y="55" width="7" height="12" rx="2" fill="#1a1a2a"
        style={{transform:`rotate(${-legAngle}deg)`,transformOrigin:"20px 55px",transition:"transform 0.05s"}} />
      <rect x="26" y="55" width="7" height="12" rx="2" fill="#1a1a2a"
        style={{transform:`rotate(${legAngle}deg)`,transformOrigin:"29px 55px",transition:"transform 0.05s"}} />
      {/* Animated arms */}
      <rect x="5" y="32" width="10" height="5" rx="2" fill="#d4a574"
        style={{transform:`rotate(${-armAngle}deg)`,transformOrigin:"15px 34px",transition:"transform 0.05s"}} />
      <rect x="35" y="32" width="10" height="5" rx="2" fill="#d4a574"
        style={{transform:`rotate(${armAngle}deg)`,transformOrigin:"35px 34px",transition:"transform 0.05s"}} />
      <text x="22" y="45" fontSize="10" fill="#c4788a">&#9829;</text>
    </svg>
  );
}

function WifeAvatar() {
  return (
    <svg viewBox="0 0 50 70" width="50" height="70">
      <path d="M 15 30 L 10 55 L 40 55 L 35 30 Z" fill="#c4788a" />
      <circle cx="25" cy="20" r="12" fill="#d4a574" />
      <path d="M 11 22 Q 10 8 25 6 Q 40 8 39 22" fill="#2a1a10" />
      <path d="M 11 22 Q 8 30 10 35" fill="#2a1a10" />
      <path d="M 39 22 Q 42 30 40 35" fill="#2a1a10" />
      <circle cx="21" cy="19" r="2" fill="#1a1a2a" />
      <circle cx="29" cy="19" r="2" fill="#1a1a2a" />
      <line x1="19" y1="17" x2="18" y2="15" stroke="#1a1a2a" strokeWidth="0.8" />
      <line x1="31" y1="17" x2="32" y2="15" stroke="#1a1a2a" strokeWidth="0.8" />
      <path d="M 21 24 Q 25 28 29 24" fill="none" stroke="#c4788a" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M 18 30 Q 25 35 32 30" fill="none" stroke="#d4a574" strokeWidth="1" />
      <circle cx="25" cy="33" r="2" fill="#d4a574" />
      <rect x="18" y="55" width="6" height="12" rx="2" fill="#d4a574" />
      <rect x="26" y="55" width="6" height="12" rx="2" fill="#d4a574" />
      <path d="M 18 9 L 20 5 L 22 8 L 25 3 L 28 8 L 30 5 L 32 9" fill="none" stroke="#d4a574" strokeWidth="1.2" />
    </svg>
  );
}

function HeartCoin({ sparkle }: { sparkle: boolean }) {
  return (
    <svg viewBox="0 0 30 30" width="30" height="30"
      style={sparkle ? {animation:"sparkle 0.6s ease-in-out"} : {}}>
      <defs>
        <radialGradient id="heartGlow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#ff6b8a" />
          <stop offset="100%" stopColor="#c4788a" />
        </radialGradient>
      </defs>
      {sparkle && <circle cx="15" cy="15" r="14" fill="#d4a574" opacity="0.3" />}
      <text x="7" y="22" fontSize="18" fill="url(#heartGlow)" style={{animation:"float 2s ease-in-out infinite"}}>&#9829;</text>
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

function GoldenRing() {
  return (
    <svg viewBox="0 0 30 30" width="30" height="30" style={{animation:"float 1.5s ease-in-out infinite"}}>
      <defs>
        <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffd700" />
          <stop offset="50%" stopColor="#d4a574" />
          <stop offset="100%" stopColor="#ffd700" />
        </linearGradient>
      </defs>
      <circle cx="15" cy="15" r="10" fill="none" stroke="url(#ringGrad)" strokeWidth="3" />
      <circle cx="15" cy="15" r="13" fill="none" stroke="#ffd700" strokeWidth="0.5" opacity="0.5"
        style={{animation:"pulse-glow-ring 1s ease-in-out infinite"}} />
      <circle cx="12" cy="12" r="2" fill="#fff" opacity="0.6" />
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
  { x: 5100, label: "Long Distance", width: 140, height: 45 },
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
  { x: 700, y: 45, collected: false, id: 9 },
  { x: 2000, y: 52, collected: false, id: 10 },
  { x: 3600, y: 45, collected: false, id: 11 },
  { x: 4400, y: 52, collected: false, id: 12 },
];

const INITIAL_POWERUPS: PowerUp[] = [
  { x: 1300, y: 45, collected: false, id: 1 },
  { x: 3500, y: 42, collected: false, id: 2 },
];

const FLOATING_NOTES: FloatingNote[] = [
  { x: 400, y: 28, text: "First Meeting" },
  { x: 1200, y: 22, text: "Late Night Talks" },
  { x: 1900, y: 28, text: "Building Thoplo" },
  { x: 2600, y: 22, text: "First Trip Together" },
  { x: 3400, y: 28, text: "Inside Jokes" },
  { x: 4200, y: 22, text: "Growing Together" },
  { x: 5000, y: 28, text: "Our Future" },
];

const MILESTONES: Milestone[] = [
  { x: 100, label: "2025" },
  { x: 5400, label: "2026" },
];

const WIFE_X = 5600;

// Terrain height offsets (slight hills)
function getTerrainOffset(worldX: number): number {
  return Math.sin(worldX * 0.002) * 3 + Math.sin(worldX * 0.005) * 1.5;
}

// ─── Main Game Component ────────────────────────────────────────────────────

export default function ValentineGame() {
  // Game states
  const [gameState, setGameState] = useState<"loading" | "start" | "playing" | "finale">("loading");
  const [playerY, setPlayerY] = useState(GROUND_Y);
  const [isJumping, setIsJumping] = useState(false);
  const [worldOffset, setWorldOffset] = useState(0);
  const [hearts, setHearts] = useState(0);
  const [collectibles, setCollectibles] = useState<Collectible[]>(INITIAL_COLLECTIBLES.map(c => ({...c})));
  const [powerUps, setPowerUps] = useState<PowerUp[]>(INITIAL_POWERUPS.map(p => ({...p})));
  const [sparklingHearts, setSparklingHearts] = useState<Set<number>>(new Set());
  const [bouncing, setBouncing] = useState(false);
  const [showTypewriter, setShowTypewriter] = useState(false);
  const [typewriterText, setTypewriterText] = useState("");
  const [noButtonPos, setNoButtonPos] = useState({ x: 0, y: 0 });
  const [showButtons, setShowButtons] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [runFrame, setRunFrame] = useState(0);
  const [combo, setCombo] = useState(0);
  const [showCombo, setShowCombo] = useState(false);
  const [invincible, setInvincible] = useState(false);
  const [cameraShake, setCameraShake] = useState({ x: 0, y: 0 });
  const [particles, setParticles] = useState<Particle[]>([]);
  const [rosePetals, setRosePetals] = useState<RosePetal[]>([]);
  const [clouds, setClouds] = useState<Cloud[]>([]);
  const [fireflies, setFireflies] = useState<Firefly[]>([]);
  const [highScore, setHighScore] = useState(0);
  const [confetti, setConfetti] = useState<ConfettiPiece[]>([]);
  const [fireworks, setFireworks] = useState<FireworkShell[]>([]);
  const [loadProgress, setLoadProgress] = useState(0);
  const [scoreMultiplier, setScoreMultiplier] = useState(1);

  // Refs for game loop
  const gameLoopRef = useRef<number | null>(null);
  const playerYRef = useRef(GROUND_Y);
  const velocityYRef = useRef(0);
  const worldOffsetRef = useRef(0);
  const jumpCountRef = useRef(0);
  const collectiblesRef = useRef(collectibles);
  const powerUpsRef = useRef(powerUps);
  const heartsRef = useRef(0);
  const gameStateRef = useRef(gameState);
  const comboRef = useRef(0);
  const comboTimerRef = useRef<NodeJS.Timeout | null>(null);
  const invincibleRef = useRef(false);
  const invincibleTimerRef = useRef<NodeJS.Timeout | null>(null);
  const particleIdRef = useRef(0);
  const lastTimeRef = useRef(0);
  const runFrameRef = useRef(0);
  const audioRef = useRef<AudioEngine | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const scoreMultiplierRef = useRef(1);

  // Sync refs
  useEffect(() => { gameStateRef.current = gameState; }, [gameState]);
  useEffect(() => { collectiblesRef.current = collectibles; }, [collectibles]);
  useEffect(() => { powerUpsRef.current = powerUps; }, [powerUps]);

  // Init audio
  useEffect(() => {
    audioRef.current = new AudioEngine();
    return () => { audioRef.current?.stopBgMusic(); };
  }, []);

  // Load high score
  useEffect(() => {
    try {
      const saved = localStorage.getItem("valentine-highscore");
      if (saved) setHighScore(parseInt(saved, 10));
    } catch { /* localStorage unavailable */ }
  }, []);

  // Preloader
  useEffect(() => {
    if (gameState !== "loading") return;
    let p = 0;
    const interval = setInterval(() => {
      p += Math.random() * 15 + 5;
      if (p >= 100) {
        p = 100;
        clearInterval(interval);
        setTimeout(() => setGameState("start"), 400);
      }
      setLoadProgress(Math.min(p, 100));
    }, 150);
    return () => clearInterval(interval);
  }, [gameState]);

  // Initialize clouds, rose petals, fireflies
  useEffect(() => {
    const newClouds: Cloud[] = Array.from({length: 6}, (_, i) => ({
      id: i,
      x: Math.random() * 2000,
      y: 5 + Math.random() * 25,
      width: 80 + Math.random() * 120,
      speed: 0.2 + Math.random() * 0.3,
      opacity: 0.05 + Math.random() * 0.1,
    }));
    setClouds(newClouds);

    const newPetals: RosePetal[] = Array.from({length: 15}, (_, i) => ({
      id: i,
      x: Math.random() * (typeof window !== "undefined" ? window.innerWidth : 1200),
      y: -20 - Math.random() * 200,
      rotation: Math.random() * 360,
      speed: 0.5 + Math.random() * 1,
      sway: Math.random() * 2,
      size: 6 + Math.random() * 8,
      opacity: 0.3 + Math.random() * 0.4,
    }));
    setRosePetals(newPetals);

    const newFireflies: Firefly[] = Array.from({length: 20}, (_, i) => ({
      id: i,
      x: Math.random() * WORLD_WIDTH,
      y: 50 + Math.random() * 30,
      phase: Math.random() * Math.PI * 2,
      speed: 0.3 + Math.random() * 0.5,
    }));
    setFireflies(newFireflies);
  }, []);

  const fullMessage = "I've been chasing goals for a long time, but meeting you in 2025 changed the finish line. You're the only trophy I ever wanted to win. Will you be my Valentine?";

  // Typewriter effect with click sounds
  useEffect(() => {
    if (!showTypewriter) return;
    let i = 0;
    const interval = setInterval(() => {
      if (i <= fullMessage.length) {
        setTypewriterText(fullMessage.slice(0, i));
        if (i > 0 && fullMessage[i-1] !== " ") {
          audioRef.current?.playTypewriterClick();
        }
        i++;
      } else {
        clearInterval(interval);
        setShowButtons(true);
      }
    }, 50);
    return () => clearInterval(interval);
  }, [showTypewriter]);

  // Spawn trail particles
  const spawnTrailParticles = useCallback((px: number, py: number) => {
    const newParticles: Particle[] = [];
    for (let i = 0; i < 2; i++) {
      newParticles.push({
        id: particleIdRef.current++,
        x: px + Math.random() * 10 - 5,
        y: py + Math.random() * 5,
        vx: -1 - Math.random() * 2,
        vy: (Math.random() - 0.5) * 2,
        life: 1,
        maxLife: 1,
        color: ["#d4a574", "#c4788a", "#f5e6c8"][Math.floor(Math.random() * 3)],
        size: 2 + Math.random() * 3,
      });
    }
    return newParticles;
  }, []);

  // Jump handler (double jump)
  const jump = useCallback(() => {
    if (gameStateRef.current !== "playing") return;
    if (jumpCountRef.current >= MAX_JUMPS) return;
    velocityYRef.current = jumpCountRef.current === 0 ? JUMP_FORCE : JUMP_FORCE * 0.8;
    jumpCountRef.current += 1;
    setIsJumping(true);
    audioRef.current?.playJump();
  }, []);

  // Input handlers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        if (gameState === "start") {
          setGameState("playing");
          audioRef.current?.startBgMusic();
        } else {
          jump();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [gameState, jump]);

  const handleTap = useCallback(() => {
    if (gameState === "start") {
      setGameState("playing");
      audioRef.current?.startBgMusic();
    } else if (gameState === "playing") {
      jump();
    }
  }, [gameState, jump]);

  // ─── Main Game Loop ───────────────────────────────────────────────────
  useEffect(() => {
    if (gameState !== "playing") return;
    lastTimeRef.current = performance.now();

    const loop = (now: number) => {
      const rawDelta = now - lastTimeRef.current;
      const delta = Math.min(rawDelta, 33); // cap at ~30fps minimum
      lastTimeRef.current = now;
      const dtFactor = delta / 16.67; // normalize to 60fps

      // Speed ramp
      const currentSpeed = (BASE_GAME_SPEED + worldOffsetRef.current * SPEED_RAMP_FACTOR) * dtFactor;
      worldOffsetRef.current += currentSpeed;

      // Running animation frame
      runFrameRef.current += dtFactor;
      if (Math.floor(runFrameRef.current) % 3 === 0) {
        setRunFrame(runFrameRef.current);
      }

      // Gravity with delta-time
      velocityYRef.current += GRAVITY * dtFactor;
      playerYRef.current += velocityYRef.current * dtFactor;

      // Terrain offset
      const terrainOffset = getTerrainOffset(worldOffsetRef.current + 100);
      const effectiveGround = GROUND_Y + terrainOffset;

      // Ground collision
      if (playerYRef.current >= effectiveGround) {
        playerYRef.current = effectiveGround;
        velocityYRef.current = 0;
        jumpCountRef.current = 0;
        setIsJumping(false);
      }

      const playerScreenX = 100;
      const playerWorldX = worldOffsetRef.current + playerScreenX;

      // Trail particles
      const trail = spawnTrailParticles(playerScreenX - 10, playerYRef.current);

      // Check obstacle collisions
      if (!invincibleRef.current) {
        for (const obs of OBSTACLES) {
          const obsScreenX = obs.x - worldOffsetRef.current;
          if (
            obsScreenX > playerScreenX - 30 && obsScreenX < playerScreenX + 30 &&
            playerYRef.current > effectiveGround - 15
          ) {
            velocityYRef.current = JUMP_FORCE * 0.5;
            jumpCountRef.current = 1;
            setIsJumping(true);
            setBouncing(true);
            // Camera shake
            setCameraShake({ x: (Math.random()-0.5)*8, y: (Math.random()-0.5)*6 });
            setTimeout(() => { setBouncing(false); setCameraShake({x:0,y:0}); }, 300);
            // Reset combo
            comboRef.current = 0;
            setCombo(0);
            setScoreMultiplier(1);
            scoreMultiplierRef.current = 1;
            audioRef.current?.playBounce();
          }
        }
      }

      // Check collectible pickups
      let collectChanged = false;
      const updatedC = collectiblesRef.current.map(c => {
        if (c.collected) return c;
        const cScreenX = c.x - worldOffsetRef.current;
        if (Math.abs(cScreenX - playerScreenX) < 35 && Math.abs(c.y - playerYRef.current) < 15) {
          collectChanged = true;
          const points = Math.ceil(scoreMultiplierRef.current);
          heartsRef.current += points;
          setHearts(heartsRef.current);
          // Combo
          comboRef.current += 1;
          setCombo(comboRef.current);
          setShowCombo(true);
          if (comboTimerRef.current) clearTimeout(comboTimerRef.current);
          comboTimerRef.current = setTimeout(() => {
            comboRef.current = 0;
            setCombo(0);
            setShowCombo(false);
            setScoreMultiplier(1);
            scoreMultiplierRef.current = 1;
          }, 2000);
          // Score multiplier based on combo
          const newMult = 1 + comboRef.current * 0.5;
          setScoreMultiplier(newMult);
          scoreMultiplierRef.current = newMult;
          setSparklingHearts(prev => new Set(prev).add(c.id));
          setTimeout(() => {
            setSparklingHearts(prev => { const n = new Set(prev); n.delete(c.id); return n; });
          }, 600);
          audioRef.current?.playCollect();
          return {...c, collected: true};
        }
        return c;
      });
      if (collectChanged) {
        setCollectibles(updatedC);
        collectiblesRef.current = updatedC;
      }

      // Check power-up pickups
      let powerChanged = false;
      const updatedP = powerUpsRef.current.map(p => {
        if (p.collected) return p;
        const pScreenX = p.x - worldOffsetRef.current;
        if (Math.abs(pScreenX - playerScreenX) < 35 && Math.abs(p.y - playerYRef.current) < 15) {
          powerChanged = true;
          invincibleRef.current = true;
          setInvincible(true);
          if (invincibleTimerRef.current) clearTimeout(invincibleTimerRef.current);
          invincibleTimerRef.current = setTimeout(() => {
            invincibleRef.current = false;
            setInvincible(false);
          }, INVINCIBLE_DURATION);
          audioRef.current?.playPowerUp();
          return {...p, collected: true};
        }
        return p;
      });
      if (powerChanged) {
        setPowerUps(updatedP);
        powerUpsRef.current = updatedP;
      }

      // Update particles
      setParticles(prev => {
        const updated = [...prev, ...trail]
          .map(p => ({
            ...p,
            x: p.x + p.vx * dtFactor,
            y: p.y + p.vy * dtFactor,
            life: p.life - 0.03 * dtFactor,
          }))
          .filter(p => p.life > 0);
        return updated.slice(-60); // cap particle count
      });

      // Check finish
      if (playerWorldX >= WIFE_X) {
        audioRef.current?.softenBgMusic();
        // Save high score
        try {
          const prev = parseInt(localStorage.getItem("valentine-highscore") || "0", 10);
          if (heartsRef.current > prev) {
            localStorage.setItem("valentine-highscore", String(heartsRef.current));
            setHighScore(heartsRef.current);
          }
        } catch { /* */ }
        setGameState("finale");
        setTimeout(() => setShowTypewriter(true), 1500);
        return;
      }

      setPlayerY(playerYRef.current);
      setWorldOffset(worldOffsetRef.current);
      gameLoopRef.current = requestAnimationFrame(loop);
    };

    gameLoopRef.current = requestAnimationFrame(loop);
    return () => { if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current); };
  }, [gameState, spawnTrailParticles]);

  // Rose petal animation
  useEffect(() => {
    if (gameState !== "playing" && gameState !== "start") return;
    const interval = setInterval(() => {
      setRosePetals(prev => prev.map(p => {
        let newY = p.y + p.speed;
        let newX = p.x + Math.sin(p.y * 0.02) * p.sway;
        const newRot = p.rotation + 1;
        const h = typeof window !== "undefined" ? window.innerHeight : 800;
        const w = typeof window !== "undefined" ? window.innerWidth : 1200;
        if (newY > h + 20) {
          newY = -20;
          newX = Math.random() * w;
        }
        return {...p, x: newX, y: newY, rotation: newRot};
      }));
    }, 50);
    return () => clearInterval(interval);
  }, [gameState]);

  // Confetti + fireworks in celebration
  useEffect(() => {
    if (!showCelebration) return;

    // Spawn confetti
    const newConfetti: ConfettiPiece[] = Array.from({length: 80}, (_, i) => ({
      id: i,
      x: (typeof window !== "undefined" ? window.innerWidth : 800) / 2 + (Math.random() - 0.5) * 200,
      y: (typeof window !== "undefined" ? window.innerHeight : 600) / 2,
      vx: (Math.random() - 0.5) * 15,
      vy: -5 - Math.random() * 10,
      rotation: Math.random() * 360,
      rotationSpeed: (Math.random() - 0.5) * 10,
      color: ["#c4788a","#d4a574","#f5e6c8","#ff6b8a","#ffd700"][Math.floor(Math.random()*5)],
      size: 4 + Math.random() * 6,
      life: 1,
    }));
    setConfetti(newConfetti);

    // Spawn fireworks periodically
    let fwId = 0;
    const fwInterval = setInterval(() => {
      const w = typeof window !== "undefined" ? window.innerWidth : 800;
      const h = typeof window !== "undefined" ? window.innerHeight : 600;
      const shell: FireworkShell = {
        id: fwId++,
        x: Math.random() * w,
        y: h,
        targetY: 50 + Math.random() * (h * 0.4),
        exploded: false,
        particles: [],
        color: ["#c4788a","#d4a574","#f5e6c8","#ff6b8a","#ffd700"][Math.floor(Math.random()*5)],
      };
      setFireworks(prev => [...prev.slice(-5), shell]);
      audioRef.current?.playFirework();
    }, 1500);

    // Animate confetti
    const confettiInterval = setInterval(() => {
      setConfetti(prev => prev
        .map(c => ({
          ...c,
          x: c.x + c.vx,
          y: c.y + c.vy,
          vy: c.vy + 0.3,
          rotation: c.rotation + c.rotationSpeed,
          life: c.life - 0.008,
        }))
        .filter(c => c.life > 0)
      );
    }, 30);

    // Animate fireworks
    const fwAnimInterval = setInterval(() => {
      setFireworks(prev => prev.map(fw => {
        if (!fw.exploded) {
          const newY = fw.y - 5;
          if (newY <= fw.targetY) {
            // Explode
            const newParticles: FireworkParticle[] = Array.from({length: 20}, () => {
              const angle = Math.random() * Math.PI * 2;
              const speed = 1 + Math.random() * 3;
              return {
                x: fw.x, y: fw.targetY,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 1,
                color: fw.color,
              };
            });
            return {...fw, y: fw.targetY, exploded: true, particles: newParticles};
          }
          return {...fw, y: newY};
        }
        // Update particles
        const updatedP = fw.particles
          .map(p => ({
            ...p,
            x: p.x + p.vx,
            y: p.y + p.vy,
            vy: p.vy + 0.05,
            life: p.life - 0.02,
          }))
          .filter(p => p.life > 0);
        return {...fw, particles: updatedP};
      }).filter(fw => !fw.exploded || fw.particles.length > 0));
    }, 30);

    return () => {
      clearInterval(fwInterval);
      clearInterval(confettiInterval);
      clearInterval(fwAnimInterval);
    };
  }, [showCelebration]);

  // Replay handler
  const handleReplay = useCallback(() => {
    audioRef.current?.stopBgMusic();
    setGameState("start");
    setPlayerY(GROUND_Y);
    setWorldOffset(0);
    setHearts(0);
    setCombo(0);
    setShowCombo(false);
    setInvincible(false);
    setBouncing(false);
    setIsJumping(false);
    setShowTypewriter(false);
    setTypewriterText("");
    setShowButtons(false);
    setAccepted(false);
    setShowCelebration(false);
    setRunFrame(0);
    setScoreMultiplier(1);
    setParticles([]);
    setConfetti([]);
    setFireworks([]);
    setCollectibles(INITIAL_COLLECTIBLES.map(c => ({...c})));
    setPowerUps(INITIAL_POWERUPS.map(p => ({...p})));
    playerYRef.current = GROUND_Y;
    velocityYRef.current = 0;
    worldOffsetRef.current = 0;
    jumpCountRef.current = 0;
    heartsRef.current = 0;
    comboRef.current = 0;
    runFrameRef.current = 0;
    scoreMultiplierRef.current = 1;
    invincibleRef.current = false;
  }, []);

  // Share / download screenshot
  const handleShare = useCallback(async () => {
    if (!containerRef.current) return;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 800;
      canvas.height = 400;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      // Draw celebration card
      const grad = ctx.createLinearGradient(0, 0, 800, 400);
      grad.addColorStop(0, "#1a1520");
      grad.addColorStop(0.5, "#2a1525");
      grad.addColorStop(1, "#1a1520");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 800, 400);
      ctx.font = "bold 48px Georgia";
      ctx.fillStyle = "#d4a574";
      ctx.textAlign = "center";
      ctx.fillText("She Said Yes!", 400, 150);
      ctx.font = "24px Georgia";
      ctx.fillStyle = "#f5e6c8";
      ctx.fillText("Happy Valentine's Day", 400, 200);
      ctx.font = "18px Georgia";
      ctx.fillStyle = "#c4788a";
      ctx.fillText(`Hearts collected: ${hearts}`, 400, 250);
      ctx.fillText("Our Fast-Track to Forever", 400, 290);
      // Hearts decoration
      ctx.font = "36px serif";
      ctx.fillStyle = "#c4788a";
      ctx.fillText("\u2665  \u2665  \u2665", 400, 350);

      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "valentine-forever.png";
      a.click();
      URL.revokeObjectURL(url);
    } catch { /* fallback: do nothing */ }
  }, [hearts]);

  const handleNoHover = () => {
    setNoButtonPos({ x: (Math.random()-0.5)*300, y: (Math.random()-0.5)*200 });
  };

  const handleYes = () => {
    setAccepted(true);
    setShowCelebration(true);
    audioRef.current?.stopBgMusic();
  };

  const progress = Math.min((worldOffset / (WORLD_WIDTH - 200)) * 100, 100);

  // Valentine countdown
  const getValentineCountdown = () => {
    const now = new Date();
    const valentine = new Date(now.getFullYear(), 1, 14);
    if (now > valentine) valentine.setFullYear(valentine.getFullYear() + 1);
    const diff = valentine.getTime() - now.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  // ─── Preloader Screen ──────────────────────────────────────────────
  if (gameState === "loading") {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center"
        style={{background:"linear-gradient(180deg, #1a1520 0%, #2a2035 100%)"}}>
        <motion.div
          className="text-5xl sm:text-7xl mb-8"
          animate={{scale:[1,1.3,1]}}
          transition={{duration:1.2,repeat:Infinity}}
          style={{color:"#c4788a"}}
        >
          &#9829;
        </motion.div>
        <div className="w-48 h-2 rounded-full overflow-hidden mb-4"
          style={{background:"rgba(212,165,116,0.2)",border:"1px solid rgba(212,165,116,0.3)"}}>
          <motion.div
            className="h-full rounded-full"
            style={{width:`${loadProgress}%`,background:"linear-gradient(90deg, #c4788a, #d4a574)"}}
          />
        </div>
        <p className="text-xs" style={{color:"#d4a574",opacity:0.7}}>Loading love...</p>
      </div>
    );
  }

  // ─── Celebration Screen ─────────────────────────────────────────────
  if (showCelebration) {
    return (
      <div ref={containerRef}
        className="fixed inset-0 flex items-center justify-center overflow-hidden"
        style={{background:"linear-gradient(135deg, #1a1520 0%, #2a1525 50%, #1a1520 100%)"}}>

        {/* Fireworks */}
        {fireworks.map(fw => (
          <div key={fw.id}>
            {!fw.exploded && (
              <div className="absolute w-2 h-2 rounded-full" style={{left:fw.x,top:fw.y,background:fw.color}} />
            )}
            {fw.particles.map((p,i) => (
              <div key={i} className="absolute w-1.5 h-1.5 rounded-full"
                style={{left:p.x,top:p.y,background:p.color,opacity:p.life}} />
            ))}
          </div>
        ))}

        {/* Confetti */}
        {confetti.map(c => (
          <div key={c.id} className="absolute"
            style={{
              left:c.x,top:c.y,width:c.size,height:c.size*1.5,
              background:c.color,opacity:c.life,borderRadius:"2px",
              transform:`rotate(${c.rotation}deg)`,
            }} />
        ))}

        {/* Floating hearts */}
        {Array.from({length:30}).map((_,i)=>(
          <motion.div key={i} className="absolute text-2xl sm:text-4xl"
            initial={{
              x:Math.random()*(typeof window!=="undefined"?window.innerWidth:800),
              y:(typeof window!=="undefined"?window.innerHeight:600)+50,opacity:0,
            }}
            animate={{y:-100,opacity:[0,1,1,0],rotate:[0,20,-20,0]}}
            transition={{duration:4+Math.random()*3,repeat:Infinity,delay:Math.random()*3,ease:"easeOut"}}
            style={{color:["#c4788a","#d4a574","#f5e6c8","#ff6b8a"][i%4]}}>
            &#9829;
          </motion.div>
        ))}

        <motion.div initial={{scale:0,opacity:0}} animate={{scale:1,opacity:1}}
          transition={{duration:0.8,type:"spring"}} className="text-center z-10 px-6">
          <motion.div className="text-6xl sm:text-8xl mb-6"
            animate={{scale:[1,1.2,1]}} transition={{duration:1.5,repeat:Infinity}}>
            &#10084;&#65039;
          </motion.div>
          <h1 className="text-3xl sm:text-5xl font-bold mb-4"
            style={{color:"#d4a574",fontFamily:"Georgia, serif"}}>
            She Said Yes!
          </h1>
          <p className="text-lg sm:text-xl mb-2" style={{color:"#f5e6c8"}}>
            Happy Valentine&#39;s Day, my love.
          </p>
          <p className="text-sm sm:text-base mb-1" style={{color:"#c4788a"}}>
            Here&#39;s to forever, starting now.
          </p>
          <motion.p className="text-xs mb-4" initial={{opacity:0}} animate={{opacity:0.7}}
            transition={{delay:1}} style={{color:"#d4a574"}}>
            {getValentineCountdown()} days until next Valentine&#39;s Day
          </motion.p>
          <motion.div className="text-base sm:text-lg mb-2"
            initial={{opacity:0}} animate={{opacity:1}} transition={{delay:1.5}}
            style={{color:"#d4a574"}}>
            Hearts collected: {hearts} &#9829;
            {hearts > highScore && hearts > 0 && (
              <span className="ml-2 text-sm" style={{color:"#ffd700"}}>New High Score!</span>
            )}
          </motion.div>
          {highScore > 0 && hearts <= highScore && (
            <motion.p className="text-xs mb-4" initial={{opacity:0}} animate={{opacity:0.6}}
              transition={{delay:2}} style={{color:"#d4a574"}}>
              Best: {highScore}
            </motion.p>
          )}
          <motion.div className="flex items-center justify-center gap-4 mt-6"
            initial={{opacity:0,y:20}} animate={{opacity:1,y:0}} transition={{delay:2.5}}>
            <button onClick={handleReplay}
              className="px-6 py-2 rounded-full text-sm font-bold cursor-pointer"
              style={{background:"rgba(212,165,116,0.2)",border:"1px solid #d4a574",color:"#d4a574"}}>
              Play Again
            </button>
            <button onClick={handleShare}
              className="px-6 py-2 rounded-full text-sm font-bold cursor-pointer"
              style={{background:"rgba(196,120,138,0.2)",border:"1px solid #c4788a",color:"#c4788a"}}>
              Save Card
            </button>
          </motion.div>
        </motion.div>
      </div>
    );
  }

  // ─── Start Screen ───────────────────────────────────────────────────
  if (gameState === "start") {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center cursor-pointer select-none"
        style={{background:"linear-gradient(180deg, #1a1520 0%, #2a2035 100%)"}}
        onClick={handleTap}>

        <div className="absolute inset-0 opacity-40"><MachhapuchhreSilhouette /></div>

        {/* Rose petals on start screen */}
        {rosePetals.map(p => (
          <div key={p.id} className="absolute pointer-events-none"
            style={{
              left:p.x,top:p.y,width:p.size,height:p.size,
              background:"#c4788a",borderRadius:"50% 0 50% 50%",opacity:p.opacity,
              transform:`rotate(${p.rotation}deg)`,
            }} />
        ))}

        <motion.div initial={{opacity:0,y:30}} animate={{opacity:1,y:0}}
          transition={{duration:1}} className="z-10 text-center px-6">
          <motion.h1 className="text-3xl sm:text-5xl md:text-6xl font-bold mb-4"
            style={{color:"#d4a574",fontFamily:"Georgia, serif"}}
            animate={{opacity:[0.8,1,0.8]}} transition={{duration:3,repeat:Infinity}}>
            Our Fast-Track to Forever
          </motion.h1>
          <p className="text-base sm:text-lg mb-8" style={{color:"#f5e6c8"}}>
            A journey from 2025 to forever
          </p>
          <div className="flex items-center justify-center gap-4 mb-8">
            <div className="transform scale-75 sm:scale-100">
              <SujitAvatar isJumping={false} runFrame={0} invincible={false} />
            </div>
            <motion.span className="text-3xl sm:text-4xl"
              animate={{scale:[1,1.3,1]}} transition={{duration:1.5,repeat:Infinity}}
              style={{color:"#c4788a"}}>&#9829;</motion.span>
            <div className="transform scale-75 sm:scale-100"><WifeAvatar /></div>
          </div>
          {highScore > 0 && (
            <p className="text-xs mb-4" style={{color:"#d4a574",opacity:0.6}}>
              Best Score: {highScore} &#9829;
            </p>
          )}
          <motion.p className="text-sm sm:text-base"
            style={{color:"#c4788a"}}
            animate={{opacity:[0.5,1,0.5]}} transition={{duration:2,repeat:Infinity}}>
            Press SPACE or Tap to Start
          </motion.p>
          <p className="text-xs mt-2" style={{color:"#4a4060"}}>
            Double-tap to double jump!
          </p>
        </motion.div>

        {/* Vignette overlay */}
        <div className="absolute inset-0 pointer-events-none"
          style={{boxShadow:"inset 0 0 150px 50px rgba(0,0,0,0.6)"}} />
      </div>
    );
  }

  // ─── Finale Screen ──────────────────────────────────────────────────
  if (gameState === "finale") {
    return (
      <div className="fixed inset-0 flex items-center justify-center"
        style={{background:"linear-gradient(180deg, #1a1520 0%, #2a2035 100%)"}}>
        <div className="absolute inset-0 opacity-20" style={{filter:"blur(8px)"}}>
          <MachhapuchhreSilhouette />
        </div>

        {/* Rose petals */}
        {rosePetals.map(p => (
          <div key={p.id} className="absolute pointer-events-none"
            style={{
              left:p.x,top:p.y,width:p.size,height:p.size,
              background:"#c4788a",borderRadius:"50% 0 50% 50%",opacity:p.opacity*0.5,
              transform:`rotate(${p.rotation}deg)`,
            }} />
        ))}

        <AnimatePresence>
          <motion.div initial={{opacity:0}} animate={{opacity:1}} transition={{duration:1.5}}
            className="z-10 text-center max-w-xl mx-auto px-6">
            <motion.div className="flex items-center justify-center gap-2 mb-8"
              initial={{scale:0}} animate={{scale:1}} transition={{delay:0.5,type:"spring"}}>
              <SujitAvatar isJumping={false} runFrame={0} invincible={false} />
              <motion.span className="text-3xl sm:text-4xl mx-2"
                animate={{scale:[1,1.4,1]}} transition={{duration:1,repeat:Infinity}}
                style={{color:"#c4788a"}}>&#9829;</motion.span>
              <WifeAvatar />
            </motion.div>
            <motion.div initial={{opacity:0}} animate={{opacity:1}} transition={{delay:1}}
              className="mb-6 text-sm" style={{color:"#d4a574"}}>
              &#9829; {hearts} hearts collected along the way
              {scoreMultiplier > 1 && (
                <span className="ml-2 text-xs" style={{color:"#ffd700"}}>
                  (Best combo: x{scoreMultiplier.toFixed(1)})
                </span>
              )}
            </motion.div>
            {showTypewriter && (
              <motion.div initial={{opacity:0}} animate={{opacity:1}} className="mb-8">
                <p className="text-base sm:text-lg leading-relaxed"
                  style={{color:"#f5e6c8",fontFamily:"Georgia, serif",minHeight:"100px"}}>
                  {typewriterText}
                  <span style={{borderRight:"2px solid #d4a574",animation:"blink 1s infinite",marginLeft:"2px"}} />
                </p>
              </motion.div>
            )}
            {showButtons && !accepted && (
              <motion.div initial={{opacity:0,y:20}} animate={{opacity:1,y:0}}
                className="flex items-center justify-center gap-8 relative">
                <motion.button onClick={handleYes}
                  className="px-8 py-3 sm:px-12 sm:py-4 rounded-full text-lg sm:text-xl font-bold cursor-pointer"
                  style={{
                    background:"linear-gradient(135deg, #c4788a, #d4a574)",color:"#1a1520",
                    animation:"pulse-glow 2s infinite",
                  }}
                  whileHover={{scale:1.1}} whileTap={{scale:0.95}}>
                  YES &#9829;
                </motion.button>
                <motion.button
                  className="px-6 py-2 sm:px-8 sm:py-3 rounded-full text-sm border cursor-pointer"
                  style={{
                    borderColor:"#4a4060",color:"#4a4060",position:"relative",
                    transform:`translate(${noButtonPos.x}px, ${noButtonPos.y}px)`,
                    transition:"transform 0.3s ease-out",
                  }}
                  onMouseEnter={handleNoHover} onTouchStart={handleNoHover}>
                  No
                </motion.button>
              </motion.div>
            )}
          </motion.div>
        </AnimatePresence>
        <div className="absolute inset-0 pointer-events-none"
          style={{boxShadow:"inset 0 0 150px 50px rgba(0,0,0,0.6)"}} />
      </div>
    );
  }

  // ─── Playing State ──────────────────────────────────────────────────
  return (
    <div ref={containerRef}
      className="fixed inset-0 overflow-hidden select-none cursor-pointer"
      style={{
        background:"linear-gradient(180deg, #1a1520 0%, #2a2035 60%, #1a2535 100%)",
        transform:`translate(${cameraShake.x}px, ${cameraShake.y}px)`,
      }}
      onClick={handleTap}>

      {/* Parallax Layer 1: Mountains */}
      <div className="absolute inset-0"
        style={{transform:`translateX(${-worldOffset*0.1}px)`,width:"200%"}}>
        <div className="absolute inset-0 opacity-50"><MachhapuchhreSilhouette /></div>
        <div className="absolute inset-0 opacity-50" style={{left:"100%"}}><MachhapuchhreSilhouette /></div>
      </div>

      {/* Clouds layer */}
      {clouds.map(c => {
        const cx = c.x - worldOffset * c.speed * 0.15;
        const wrappedX = ((cx % 2000) + 2000) % 2000 - 200;
        return (
          <div key={c.id} className="absolute rounded-full"
            style={{
              left:`${wrappedX}px`,top:`${c.y}%`,width:`${c.width}px`,height:`${c.width*0.4}px`,
              background:"radial-gradient(ellipse, rgba(245,230,200,0.08), transparent 70%)",
              opacity:c.opacity,
            }} />
        );
      })}

      {/* Parallax Layer 2: Lakeside */}
      <div className="absolute bottom-0 left-0 right-0 h-[60%]"
        style={{transform:`translateX(${-worldOffset*0.3}px)`,width:"300%"}}>
        <div className="absolute inset-0 opacity-40"><PokharaLakeside /></div>
        <div className="absolute inset-0 opacity-40" style={{left:"100%"}}><PokharaLakeside /></div>
      </div>

      {/* Fireflies */}
      {fireflies.map(ff => {
        const screenX = ff.x - worldOffset * 0.5;
        if (screenX < -50 || screenX > 2000) return null;
        const brightness = 0.3 + 0.7 * Math.abs(Math.sin(Date.now() * 0.002 + ff.phase));
        return (
          <div key={ff.id} className="absolute rounded-full"
            style={{
              left:`${screenX}px`,top:`${ff.y + Math.sin(Date.now()*0.001+ff.phase)*5}%`,
              width:"4px",height:"4px",
              background:`rgba(212,165,116,${brightness})`,
              boxShadow:`0 0 6px rgba(212,165,116,${brightness*0.5})`,
            }} />
        );
      })}

      {/* Rose petals */}
      {rosePetals.map(p => (
        <div key={p.id} className="absolute pointer-events-none"
          style={{
            left:p.x,top:p.y,width:p.size,height:p.size,
            background:"#c4788a",borderRadius:"50% 0 50% 50%",opacity:p.opacity*0.4,
            transform:`rotate(${p.rotation}deg)`,
          }} />
      ))}

      {/* Ground with terrain */}
      <div className="absolute left-0 right-0"
        style={{
          top:`${GROUND_Y+8}%`,height:`${100-GROUND_Y-8}%`,
          background:"linear-gradient(180deg, #2a2535 0%, #1a1a25 100%)",
        }}>
        <div className="absolute top-0 left-0 right-0 h-[2px]"
          style={{background:"linear-gradient(90deg, transparent, #d4a574, transparent)"}} />
        <div className="absolute top-0 left-0 right-0 h-full opacity-20"
          style={{transform:`translateX(${-worldOffset*0.8}px)`}}>
          {Array.from({length:40}).map((_,i)=>(
            <div key={i} className="absolute rounded-full"
              style={{
                left:`${i*150}px`,top:`${5+(i%3)*8}px`,
                width:`${20+(i%4)*10}px`,height:"2px",background:"#d4a574",
              }} />
          ))}
        </div>
      </div>

      {/* Trail particles */}
      {particles.map(p => (
        <div key={p.id} className="absolute rounded-full"
          style={{
            left:`${p.x}px`,top:`${p.y}%`,width:`${p.size}px`,height:`${p.size}px`,
            background:p.color,opacity:p.life,
          }} />
      ))}

      {/* Milestones */}
      {MILESTONES.map((ms,i) => {
        const screenX = ms.x - worldOffset;
        if (screenX < -200 || screenX > 2000) return null;
        return (
          <motion.div key={i} className="absolute text-3xl sm:text-5xl font-bold"
            style={{
              left:`${screenX}px`,top:`${GROUND_Y-5}%`,color:"#d4a574",
              fontFamily:"Georgia, serif",opacity:0.7,
              textShadow:"0 0 20px rgba(212,165,116,0.5)",
            }}
            initial={{opacity:0}} animate={{opacity:0.7}}>
            {ms.label}
          </motion.div>
        );
      })}

      {/* Floating Notes */}
      {FLOATING_NOTES.map((note,i) => {
        const screenX = note.x - worldOffset;
        if (screenX < -300 || screenX > 2000) return null;
        return (
          <motion.div key={i}
            className="absolute text-xs sm:text-sm italic pointer-events-none"
            style={{
              left:`${screenX}px`,top:`${note.y}%`,color:"#c4788a",
              fontFamily:"Georgia, serif",animation:"float 3s ease-in-out infinite",
              animationDelay:`${i*0.5}s`,opacity:0.8,
            }}>
            &ldquo;{note.text}&rdquo;
          </motion.div>
        );
      })}

      {/* Obstacles */}
      {OBSTACLES.map((obs,i) => {
        const screenX = obs.x - worldOffset;
        if (screenX < -200 || screenX > 2000) return null;
        return (
          <motion.div key={i}
            className="absolute flex items-center justify-center rounded-lg text-xs sm:text-sm font-bold"
            style={{
              left:`${screenX}px`,top:`${GROUND_Y-3}%`,width:`${obs.width}px`,height:`${obs.height}px`,
              background:"rgba(196, 120, 138, 0.15)",border:"1px solid rgba(196, 120, 138, 0.4)",
              color:"#c4788a",backdropFilter:"blur(4px)",
              animation:"float 2.5s ease-in-out infinite",animationDelay:`${i*0.3}s`,
            }}>
            {obs.label}
          </motion.div>
        );
      })}

      {/* Collectibles */}
      {collectibles.map(c => {
        if (c.collected) return null;
        const screenX = c.x - worldOffset;
        if (screenX < -100 || screenX > 2000) return null;
        return (
          <div key={c.id} className="absolute"
            style={{left:`${screenX}px`,top:`${c.y}%`,animation:"float 2s ease-in-out infinite",animationDelay:`${c.id*0.2}s`}}>
            <HeartCoin sparkle={sparklingHearts.has(c.id)} />
          </div>
        );
      })}

      {/* Power-ups (Golden Rings) */}
      {powerUps.map(p => {
        if (p.collected) return null;
        const screenX = p.x - worldOffset;
        if (screenX < -100 || screenX > 2000) return null;
        return (
          <div key={`pu-${p.id}`} className="absolute" style={{left:`${screenX}px`,top:`${p.y}%`}}>
            <GoldenRing />
          </div>
        );
      })}

      {/* Wife (goal) */}
      {(() => {
        const wifeScreenX = WIFE_X - worldOffset;
        if (wifeScreenX < -100 || wifeScreenX > 2000) return null;
        return (
          <motion.div className="absolute"
            style={{left:`${wifeScreenX}px`,top:`${GROUND_Y-2}%`}}
            animate={{y:[0,-5,0]}} transition={{duration:2,repeat:Infinity}}>
            <WifeAvatar />
            <motion.div className="absolute -top-6 left-1/2 -translate-x-1/2 text-lg"
              animate={{scale:[1,1.3,1],opacity:[0.6,1,0.6]}}
              transition={{duration:1.5,repeat:Infinity}} style={{color:"#c4788a"}}>&#9829;</motion.div>
          </motion.div>
        );
      })()}

      {/* Player (Sujit) */}
      <motion.div className="absolute" style={{left:"100px",top:`${playerY}%`,zIndex:10}}
        animate={bouncing ? {x:[-5,5,-3,3,0],rotate:[-5,5,-3,3,0]} : {}}
        transition={{duration:0.3}}>
        <SujitAvatar isJumping={isJumping} runFrame={runFrame} invincible={invincible} />
      </motion.div>

      {/* HUD: Hearts + Combo */}
      <div className="absolute top-4 left-4 sm:top-6 sm:left-6 flex items-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full"
        style={{background:"rgba(26, 21, 32, 0.8)",border:"1px solid rgba(212, 165, 116, 0.3)"}}>
        <span style={{color:"#c4788a"}} className="text-base sm:text-lg">&#9829;</span>
        <span style={{color:"#d4a574"}} className="text-sm sm:text-base font-bold">{hearts}</span>
        {showCombo && combo > 1 && (
          <motion.span initial={{scale:0}} animate={{scale:1}}
            className="text-xs font-bold ml-1" style={{color:"#ffd700"}}>
            x{scoreMultiplier.toFixed(1)}
          </motion.span>
        )}
      </div>

      {/* HUD: Combo counter */}
      {showCombo && combo > 1 && (
        <motion.div
          key={combo}
          initial={{scale:0,opacity:0}} animate={{scale:1,opacity:1}} exit={{opacity:0}}
          className="absolute top-12 left-4 sm:top-16 sm:left-6 text-xs font-bold"
          style={{color:"#ffd700"}}>
          {combo} Hit Combo!
        </motion.div>
      )}

      {/* HUD: Invincible indicator */}
      {invincible && (
        <motion.div
          initial={{opacity:0}} animate={{opacity:[0.5,1,0.5]}}
          transition={{duration:0.5,repeat:Infinity}}
          className="absolute top-4 left-1/2 -translate-x-1/2 text-xs font-bold px-3 py-1 rounded-full"
          style={{background:"rgba(255,215,0,0.2)",border:"1px solid #ffd700",color:"#ffd700"}}>
          Invincible!
        </motion.div>
      )}

      {/* HUD: Progress Bar */}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 w-32 sm:w-48 h-2 rounded-full overflow-hidden"
        style={{background:"rgba(26, 21, 32, 0.8)",border:"1px solid rgba(212, 165, 116, 0.3)"}}>
        <motion.div className="h-full rounded-full"
          style={{width:`${progress}%`,background:"linear-gradient(90deg, #c4788a, #d4a574)"}} layout />
      </div>

      {/* Jump hints */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 sm:hidden">
        <p className="text-xs" style={{color:"rgba(212,165,116,0.5)"}}>Tap to jump, double-tap for double jump</p>
      </div>
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 hidden sm:block">
        <p className="text-xs" style={{color:"rgba(212,165,116,0.5)"}}>SPACE to jump (press twice for double jump)</p>
      </div>

      {/* Vignette overlay */}
      <div className="absolute inset-0 pointer-events-none"
        style={{boxShadow:"inset 0 0 120px 40px rgba(0,0,0,0.5)"}} />
    </div>
  );
}
