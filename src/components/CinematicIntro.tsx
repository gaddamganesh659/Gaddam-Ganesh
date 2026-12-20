import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface CinematicIntroProps {
  onComplete: () => void;
  forcePlay?: boolean;
  reducedMotion?: boolean;
}

type IntroPhase = 'headline' | 'follow' | 'merge' | 'drive' | 'wave' | 'reveal' | 'done';

const VIDEO_SRC = '/assets/aistudio/container-truck_4b7a9bee.mp4';

/**
 * Renders the dotted luminous blue globe motif echoing the blue-globe-reveal reference video.
 */
const DottedBlueGlobe: React.FC<{ visible: boolean }> = ({ visible }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 460;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    // Precompute fibonacci sphere points for crisp dotted globe texture
    const points: Array<{ x: number; y: number; z: number; accent: boolean }> = [];
    const total = 1500;
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < total; i++) {
      const y = 1 - (i / (total - 1)) * 2;
      const radius = Math.sqrt(1 - y * y);
      const theta = golden * i;
      const x = Math.cos(theta) * radius;
      const z = Math.sin(theta) * radius;
      // Continental-ish pseudo mask so it reads like a geographic dotted globe
      const mask =
        Math.sin(x * 3.1 + 0.6) * Math.cos(y * 2.8 - 0.3) +
        0.45 * Math.sin(z * 4.2 + y * 1.9);
      if (mask > -0.15) {
        points.push({ x, y, z, accent: mask > 0.72 });
      }
    }

    let rafId = 0;
    let rot = 0.4;

    const render = () => {
      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2;
      const r = size * 0.44;

      // Soft translucent blue atmospheric sphere glow
      const sphereGrad = ctx.createRadialGradient(
        cx - r * 0.25,
        cy - r * 0.25,
        r * 0.08,
        cx,
        cy,
        r
      );
      sphereGrad.addColorStop(0, 'rgba(224, 234, 255, 0.75)');
      sphereGrad.addColorStop(0.65, 'rgba(191, 211, 254, 0.65)');
      sphereGrad.addColorStop(1, 'rgba(147, 179, 253, 0.85)');

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = sphereGrad;
      ctx.fill();

      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);

      for (const p of points) {
        const rx = p.x * cosR - p.z * sinR;
        const rz = p.x * sinR + p.z * cosR;
        if (rz < -0.1) continue;
        const px = cx + rx * r * 0.96;
        const py = cy + p.y * r * 0.96;
        const depth = (rz + 0.1) / 1.1;
        const dotR = p.accent ? 1.55 : 1.05;
        ctx.fillStyle = p.accent
          ? `rgba(37, 99, 235, ${0.32 + depth * 0.58})`
          : `rgba(17, 24, 39, ${0.14 + depth * 0.42})`;
        ctx.beginPath();
        ctx.arc(px, py, dotR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle curved routing arc across the sphere
      ctx.save();
      ctx.strokeStyle = 'rgba(37, 99, 235, 0.45)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.3, cy - r * 0.25);
      ctx.quadraticCurveTo(cx + r * 0.08, cy - r * 0.55, cx + r * 0.32, cy - r * 0.18);
      ctx.stroke();
      ctx.restore();

      rot += 0.0045;
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <motion.div
      aria-hidden="true"
      initial={{ opacity: 0, scale: 0.92, x: 40 }}
      animate={{
        opacity: visible ? 1 : 0,
        scale: visible ? 1 : 0.9,
        x: visible ? 0 : 90,
      }}
      transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
      className="pointer-events-none fixed right-[-90px] top-1/2 -translate-y-1/2 z-10 hidden md:block"
    >
      <canvas ref={canvasRef} className="w-[460px] h-[460px] opacity-90" />
    </motion.div>
  );
};

/**
 * Multi-layered luminous electric-blue liquid wave surging from bottom to top,
 * inspired by the sweeping arc transition in blue-globe-reveal_dbb6b097.mp4.
 */
const LiquidWaveOverlay: React.FC<{ active: boolean; revealing: boolean }> = ({
  active,
  revealing,
}) => {
  const [waveTick, setWaveTick] = useState(0);

  useEffect(() => {
    if (!active && !revealing) return;
    let rafId = 0;
    const start = performance.now();
    const step = (now: number) => {
      setWaveTick((now - start) / 1000);
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [active, revealing]);

  const makeWavePath = (amp: number, freq: number, phase: number, baseY: number) => {
    const pts: string[] = [];
    const steps = 42;
    for (let i = 0; i <= steps; i++) {
      const x = (i / steps) * 1440;
      const y =
        baseY +
        Math.sin((i / steps) * Math.PI * freq + phase) * amp +
        Math.cos((i / steps) * Math.PI * (freq * 0.55) - phase * 0.8) * (amp * 0.45);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return `M0,1100 L${pts.join(' L')} L1440,1100 Z`;
  };

  // Slide from below viewport (108%) -> covering full screen (-8%) -> exit upward (-112%)
  const yTarget = revealing ? '-115%' : active ? '-10%' : '108%';

  return (
    <motion.div
      aria-hidden="true"
      initial={{ y: '108%' }}
      animate={{ y: yTarget }}
      transition={{
        duration: revealing ? 0.92 : 1.18,
        ease: revealing ? [0.65, 0, 0.35, 1] : [0.22, 1, 0.36, 1],
      }}
      className="fixed inset-x-0 top-0 h-[125vh] z-40 pointer-events-none will-change-transform"
    >
      <svg
        viewBox="0 0 1440 1100"
        preserveAspectRatio="none"
        className="w-full h-full block"
      >
        <defs>
          <linearGradient id="cc-wave-deep" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.92" />
            <stop offset="22%" stopColor="#2563EB" stopOpacity="0.98" />
            <stop offset="62%" stopColor="#1D4ED8" stopOpacity="1" />
            <stop offset="100%" stopColor="#0F172A" stopOpacity="1" />
          </linearGradient>
          <linearGradient id="cc-wave-crest" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.4" />
            <stop offset="35%" stopColor="#E0F2FE" stopOpacity="0.92" />
            <stop offset="65%" stopColor="#38BDF8" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id="cc-wave-back" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#93C5FD" stopOpacity="0.55" />
            <stop offset="45%" stopColor="#2563EB" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#1E3A8A" stopOpacity="0.92" />
          </linearGradient>
          <filter id="cc-wave-glow" x="-10%" y="-20%" width="120%" height="140%">
            <feGaussianBlur stdDeviation="14" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Back translucent luminous ripple */}
        <path
          d={makeWavePath(34, 2.4, waveTick * 2.8, 130)}
          fill="url(#cc-wave-back)"
          filter="url(#cc-wave-glow)"
        />
        {/* Mid electric liquid body */}
        <path
          d={makeWavePath(28, 3.1, -waveTick * 3.4 + 1.2, 162)}
          fill="url(#cc-wave-deep)"
        />
        {/* Specular liquid glass crest highlight */}
        <path
          d={makeWavePath(26, 3.1, -waveTick * 3.4 + 1.2, 162).replace(
            'L1440,1100 Z',
            ''
          )}
          fill="none"
          stroke="url(#cc-wave-crest)"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </svg>

      {/* Center brand mark carried briefly on the crest of the blue wave */}
      <motion.div
        animate={{
          opacity: active && !revealing ? 1 : 0,
          scale: active && !revealing ? 1 : 0.94,
          y: active && !revealing ? 0 : -16,
        }}
        transition={{ duration: 0.38, delay: active && !revealing ? 0.32 : 0 }}
        className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"
      >
        <span className="font-condensed text-5xl sm:text-7xl md:text-8xl font-extrabold tracking-tight text-white uppercase select-none">
          CircuitCraft
        </span>
        <span className="mt-3 text-sm sm:text-base font-medium text-blue-100/85 tracking-wide">
          Precision electronics engineering environment
        </span>
      </motion.div>
    </motion.div>
  );
};

export const CinematicIntro: React.FC<CinematicIntroProps> = ({
  onComplete,
  forcePlay = false,
  reducedMotion = false,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const [phase, setPhase] = useState<IntroPhase>('headline');
  const [videoReady, setVideoReady] = useState(false);
  const [videoError, setVideoError] = useState(false);

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    try {
      sessionStorage.setItem('cc_intro_seen', '1');
    } catch {
      // Ignore storage access errors
    }
    onComplete();
  }, [onComplete]);

  // Fast clean fade for reduced motion preference
  useEffect(() => {
    if (reducedMotion && !forcePlay) {
      const t = window.setTimeout(finishIntro, 650);
      return () => window.clearTimeout(t);
    }
  }, [reducedMotion, forcePlay, finishIntro]);

  // Escape key skips immediately
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finishIntro();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finishIntro]);

  // Master choreographed timeline synced alongside the real container-truck video
  useEffect(() => {
    if (reducedMotion && !forcePlay) return;

    const timers: number[] = [];
    timers.push(window.setTimeout(() => setPhase('follow'), 1150));
    timers.push(window.setTimeout(() => setPhase('merge'), 2150));
    timers.push(window.setTimeout(() => setPhase('drive'), 3050));
    timers.push(window.setTimeout(() => setPhase('wave'), 4250));
    timers.push(window.setTimeout(() => setPhase('reveal'), 5400));
    timers.push(window.setTimeout(() => setPhase('done'), 6250));
    timers.push(window.setTimeout(finishIntro, 6350));

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [finishIntro, reducedMotion, forcePlay]);

  // Keep the real container-truck video playing cleanly from 0s
  useEffect(() => {
    const video = videoRef.current;
    if (!video || (reducedMotion && !forcePlay)) return;
    video.currentTime = 0;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Fallback smoothly if browser blocks autoplay
      });
    }
  }, [reducedMotion, forcePlay]);

  const isMerging = phase === 'merge' || phase === 'drive' || phase === 'wave' || phase === 'reveal' || phase === 'done';
  const showWave = phase === 'wave' || phase === 'reveal' || phase === 'done';
  const showReveal = phase === 'reveal' || phase === 'done';

  if (reducedMotion && !forcePlay) {
    return (
      <motion.div
        initial={{ opacity: 1 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 0.5, delay: 0.15 }}
        className="fixed inset-0 z-[100] bg-white flex items-center justify-center"
      >
        <div className="text-center">
          <div className="font-condensed text-5xl font-extrabold uppercase tracking-tight text-neutral-900">
            CircuitCraft
          </div>
          <p className="mt-2 text-sm text-neutral-500">Got something to build?</p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      role="dialog"
      aria-label="CircuitCraft Introduction"
      initial={{ opacity: 1 }}
      animate={{ opacity: phase === 'done' ? 0 : 1 }}
      transition={{ duration: 0.4 }}
      className={`fixed inset-0 z-[100] overflow-hidden select-none ${
        showReveal ? 'bg-transparent pointer-events-none' : 'bg-white'
      }`}
    >
      {/* Underlying white stage with the actual uploaded container-truck video */}
      <motion.div
        animate={{ opacity: showReveal ? 0 : 1 }}
        transition={{ duration: 0.25 }}
        className="absolute inset-0 bg-white flex items-center justify-center overflow-hidden"
      >
        {/* Solid black horizon ground seam matching the bottom bar of container-truck_4b7a9bee.mp4 */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[18vh] bg-[#0b0c0e] z-0"
        />

        {/* Real uploaded reference video: reach-stacker lifts container -> loads truck -> drives forward */}
        {!videoError && (
          <video
            ref={videoRef}
            src={VIDEO_SRC}
            muted
            playsInline
            preload="auto"
            onCanPlay={() => setVideoReady(true)}
            onError={() => setVideoError(true)}
            className={`relative z-[1] w-full h-full object-cover md:object-contain transition-opacity duration-300 ${
              videoReady ? 'opacity-100' : 'opacity-0'
            }`}
            style={{ backgroundColor: '#ffffff' }}
          />
        )}

        {/* Lightweight fallback crane & truck only if video fails to load */}
        {videoError && (
          <div className="relative z-[1] w-full max-w-5xl h-[55vh] flex items-end justify-center overflow-hidden">
            <motion.div
              initial={{ x: '-30%' }}
              animate={{
                x: phase === 'drive' || phase === 'wave' ? '130%' : '0%',
              }}
              transition={{ duration: 1.5, ease: [0.45, 0, 0.2, 1] }}
              className="flex items-end mb-2"
            >
              <div className="w-[360px] h-[110px] bg-neutral-200 border border-neutral-400 rounded-sm flex items-center justify-center shadow-lg">
                <span className="font-condensed text-lg font-bold tracking-widest text-neutral-600 uppercase">
                  CircuitCraft
                </span>
              </div>
              <div className="w-[74px] h-[92px] bg-neutral-900 rounded-tr-xl ml-1" />
            </motion.div>
          </div>
        )}

        {/* Dotted luminous blue globe peeking on the right during headline/follow beat */}
        <DottedBlueGlobe visible={phase === 'headline' || phase === 'follow'} />

        {/* Subtle editorial top-left brand lockup on the white stage */}
        <motion.div
          animate={{ opacity: showWave ? 0 : 1 }}
          transition={{ duration: 0.3 }}
          className="fixed top-7 left-7 sm:left-10 z-20 flex items-center gap-3"
        >
          <span className="font-condensed text-2xl font-extrabold tracking-tight text-neutral-950 uppercase">
            CC
          </span>
          <span className="h-4 w-px bg-neutral-300" aria-hidden="true" />
          <span className="text-xs font-medium text-neutral-500 tracking-wide">
            CircuitCraft Studio
          </span>
        </motion.div>

        {/* CHOREOGRAPHED WORDS:
            1) "GOT SOMETHING TO BUILD?" enters crisply
            2) "FOLLOW ME." follows right underneath
            3) ALL words physically fly, scale down, and MERGE straight into the container as it drops onto the truck! */}
        <div className="fixed inset-0 z-20 pointer-events-none flex flex-col items-start justify-start pt-[14vh] sm:pt-[16vh] pl-7 sm:pl-14 md:pl-[10vw]">
          <AnimatePresence>
            <motion.div
              animate={
                isMerging
                  ? {
                      x: '22vw',
                      y: '28vh',
                      scale: 0.14,
                      opacity: 0,
                      filter: 'blur(4px)',
                    }
                  : {
                      x: 0,
                      y: 0,
                      scale: 1,
                      opacity: 1,
                      filter: 'blur(0px)',
                    }
              }
              transition={
                isMerging
                  ? { duration: 0.72, ease: [0.6, 0.04, 0.3, 0.96] }
                  : { duration: 0.4 }
              }
              className="origin-center"
            >
              {/* Small kicker above headline */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="text-xs sm:text-sm font-semibold uppercase tracking-[0.18em] text-[#2563EB] mb-2"
              >
                One Engineering Workspace
              </motion.div>

              {/* Line 1: GOT */}
              <div className="overflow-hidden">
                <motion.h1
                  initial={{ y: '105%', opacity: 0 }}
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{ duration: 0.52, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="font-condensed text-[clamp(3rem,8.5vw,6.8rem)] font-extrabold leading-[0.88] tracking-[-0.02em] text-neutral-950 uppercase"
                >
                  Got Something
                </motion.h1>
              </div>

              {/* Line 2: TO BUILD? */}
              <div className="overflow-hidden">
                <motion.div
                  initial={{ y: '105%', opacity: 0 }}
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{ duration: 0.52, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="font-condensed text-[clamp(3rem,8.5vw,6.8rem)] font-extrabold leading-[0.88] tracking-[-0.02em] text-neutral-950 uppercase"
                >
                  To Build?
                </motion.div>
              </div>

              {/* Beat 2: FOLLOW ME. / Come with me. */}
              <div className="overflow-hidden mt-3 sm:mt-4">
                <motion.div
                  initial={{ y: '110%', opacity: 0 }}
                  animate={{
                    y: phase === 'follow' || isMerging ? '0%' : '110%',
                    opacity: phase === 'follow' || isMerging ? 1 : 0,
                  }}
                  transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-wrap items-baseline gap-x-4 gap-y-1"
                >
                  <span className="font-condensed text-[clamp(2.4rem,6.4vw,5rem)] font-extrabold leading-[0.9] tracking-[-0.015em] text-[#2563EB] uppercase">
                    Follow Me.
                  </span>
                  <span className="text-sm sm:text-base font-medium text-neutral-500">
                    Come with me — loading your workspace.
                  </span>
                </motion.div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Subtle magnetic merge flash inside container center right as words fold in */}
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0, scale: 0.4 }}
          animate={
            phase === 'merge'
              ? { opacity: [0, 0.85, 0], scale: [0.4, 1.35, 0.9] }
              : { opacity: 0, scale: 0.4 }
          }
          transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
          className="fixed left-1/2 top-[52%] -translate-x-1/2 -translate-y-1/2 w-[320px] h-[110px] rounded-full bg-blue-500/25 blur-3xl z-20 pointer-events-none"
        />

        {/* Quiet progress caption along the dark horizon during truck drive */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: phase === 'drive' ? 1 : 0 }}
          transition={{ duration: 0.35 }}
          className="fixed bottom-8 left-7 sm:left-14 z-20 flex items-center gap-4 text-white/75 text-xs tracking-wide font-medium pointer-events-none"
        >
          <span>Delivering CircuitCraft</span>
          <span className="w-16 h-px bg-white/30" aria-hidden="true" />
          <span className="font-mono tabular-nums text-blue-400">01 / 01</span>
        </motion.div>
      </motion.div>

      {/* Luminous blue liquid wave surging from bottom -> full screen -> reveals app */}
      <LiquidWaveOverlay active={showWave} revealing={showReveal} />

      {/* Always-reachable Skip Intro button */}
      {!showReveal && (
        <button
          type="button"
          onClick={finishIntro}
          className="fixed bottom-6 right-6 sm:right-8 z-50 px-4 py-2 text-xs font-medium tracking-wide text-white/90 hover:text-white bg-neutral-900/75 hover:bg-neutral-900 backdrop-blur-md border border-white/15 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Skip Intro
        </button>
      )}
    </motion.div>
  );
};
