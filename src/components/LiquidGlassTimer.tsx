import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, RotateCcw, Flag, Volume2, VolumeX } from 'lucide-react';
import { GlassSurface } from './GlassSurface';

function formatTime(ms: number): { main: string; centis: string } {
  const safe = Math.max(0, Math.round(ms));
  const totalSec = Math.floor(safe / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const cs = Math.floor((safe % 1000) / 10);
  const main =
    hours > 0
      ? `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
      : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return { main, centis: String(cs).padStart(2, '0') };
}

function playCompletionChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + i * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.14);
      osc.stop(ctx.currentTime + i * 0.14 + 0.6);
    });
  } catch {
    // Audio unavailable
  }
}

export const LiquidGlassTimer: React.FC = () => {
  const [mode, setMode] = useState<'countdown' | 'stopwatch'>('countdown');
  const [durationMs, setDurationMs] = useState(5 * 60 * 1000);
  const [customMin, setCustomMin] = useState('5');
  const [customSec, setCustomSec] = useState('0');
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [displayMs, setDisplayMs] = useState(5 * 60 * 1000);
  const [laps, setLaps] = useState<number[]>([]);

  // Wall-clock accurate anchor refs — immune to tab throttling or paused animations
  const anchorTimeRef = useRef<number>(0);
  const accumulatedRef = useRef<number>(0);

  const syncFrame = useCallback(() => {
    const now = Date.now();
    const elapsed = accumulatedRef.current + (running ? now - anchorTimeRef.current : 0);

    if (mode === 'countdown') {
      const remaining = Math.max(0, durationMs - elapsed);
      setDisplayMs(remaining);
      if (remaining === 0 && running) {
        setRunning(false);
        setFinished(true);
        accumulatedRef.current = durationMs;
        if (soundOn) playCompletionChime();
      }
    } else {
      setDisplayMs(elapsed);
    }
  }, [durationMs, mode, running, soundOn]);

  useEffect(() => {
    if (!running) return;
    let rafId = 0;
    const tick = () => {
      syncFrame();
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    const onVis = () => {
      if (document.visibilityState === 'visible') syncFrame();
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [running, syncFrame]);

  const handleStartPause = () => {
    if (running) {
      accumulatedRef.current += Date.now() - anchorTimeRef.current;
      setRunning(false);
      return;
    }
    if (mode === 'countdown' && finished) {
      accumulatedRef.current = 0;
      setFinished(false);
      setDisplayMs(durationMs);
    }
    anchorTimeRef.current = Date.now();
    setRunning(true);
  };

  const handleReset = () => {
    setRunning(false);
    setFinished(false);
    accumulatedRef.current = 0;
    setLaps([]);
    setDisplayMs(mode === 'countdown' ? durationMs : 0);
  };

  const switchMode = (nextMode: 'countdown' | 'stopwatch') => {
    setMode(nextMode);
    setRunning(false);
    setFinished(false);
    accumulatedRef.current = 0;
    setLaps([]);
    setDisplayMs(nextMode === 'countdown' ? durationMs : 0);
  };

  const applyPreset = (mins: number, secs = 0) => {
    const ms = Math.max(1000, (mins * 60 + secs) * 1000);
    setDurationMs(ms);
    setCustomMin(String(mins));
    setCustomSec(String(secs));
    setRunning(false);
    setFinished(false);
    accumulatedRef.current = 0;
    setDisplayMs(ms);
  };

  const applyCustom = () => {
    const m = Math.max(0, Math.min(180, Number(customMin) || 0));
    const s = Math.max(0, Math.min(59, Number(customSec) || 0));
    applyPreset(m, s);
  };

  const recordLap = () => {
    if (mode !== 'stopwatch') return;
    const elapsed = accumulatedRef.current + (running ? Date.now() - anchorTimeRef.current : 0);
    setLaps((prev) => [elapsed, ...prev]);
  };

  const formatted = formatTime(displayMs);
  const progress =
    mode === 'countdown'
      ? Math.max(0, Math.min(1, displayMs / Math.max(1, durationMs)))
      : (displayMs % 60000) / 60000;

  const radius = 126;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (1 - progress);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-10 sm:py-14 flex flex-col items-center">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-[var(--cc-text)]">
          Bench Timer
        </h1>
        <p className="mt-1.5 text-sm text-[var(--cc-text-secondary)]">
          Wall-clock accurate countdown and stopwatch for lab tests and build sprints.
        </p>
      </div>

      <GlassSurface
        variant="elevated"
        interactive
        className="w-full max-w-[460px] rounded-3xl p-8 flex flex-col items-center"
      >
        {/* Mode Switcher */}
        <div className="flex items-center p-1 rounded-xl border border-[var(--cc-border)] bg-black/5 dark:bg-white/[0.04] mb-8">
          <button
            type="button"
            onClick={() => switchMode('countdown')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'countdown'
                ? 'bg-[var(--cc-accent)] text-white'
                : 'text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)]'
            }`}
          >
            Countdown
          </button>
          <button
            type="button"
            onClick={() => switchMode('stopwatch')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'stopwatch'
                ? 'bg-[var(--cc-accent)] text-white'
                : 'text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)]'
            }`}
          >
            Stopwatch
          </button>
        </div>

        {/* Circular Glass Progress Dial */}
        <div className="relative w-[290px] h-[290px] flex items-center justify-center">
          <svg viewBox="0 0 300 300" className="w-full h-full -rotate-90">
            <defs>
              <linearGradient id="cc-timer-ring" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#60a5fa" />
                <stop offset="55%" stopColor="#2563eb" />
                <stop offset="100%" stopColor="#38bdf8" />
              </linearGradient>
            </defs>
            <circle
              cx="150"
              cy="150"
              r={radius}
              fill="none"
              stroke="var(--cc-border-strong)"
              strokeWidth="8"
            />
            <circle
              cx="150"
              cy="150"
              r={radius}
              fill="none"
              stroke={finished ? '#ef4444' : 'url(#cc-timer-ring)'}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeOffset}
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center select-none">
            <div className="font-mono tabular-nums text-5xl font-semibold tracking-tight text-[var(--cc-text)]">
              {formatted.main}
            </div>
            <div className="font-mono tabular-nums text-sm text-[var(--cc-text-muted)] mt-1">
              .{formatted.centis}
            </div>
            {finished && (
              <div className="mt-2 text-xs font-medium text-red-400">Complete</div>
            )}
          </div>
        </div>

        {/* Transport Controls */}
        <div className="mt-8 flex items-center gap-3">
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset timer"
            className="w-11 h-11 rounded-xl border border-[var(--cc-border-strong)] flex items-center justify-center text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4.5 h-4.5" />
          </button>

          <button
            type="button"
            onClick={handleStartPause}
            className="h-12 px-8 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-lg shadow-blue-900/30"
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {running ? 'Pause' : finished ? 'Restart' : displayMs !== (mode === 'countdown' ? durationMs : 0) ? 'Resume' : 'Start'}
          </button>

          {mode === 'stopwatch' ? (
            <button
              type="button"
              onClick={recordLap}
              disabled={!running && displayMs === 0}
              aria-label="Record lap"
              className="w-11 h-11 rounded-xl border border-[var(--cc-border-strong)] flex items-center justify-center text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 disabled:opacity-35 transition-colors cursor-pointer"
            >
              <Flag className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSoundOn((s) => !s)}
              aria-label="Toggle chime"
              className="w-11 h-11 rounded-xl border border-[var(--cc-border-strong)] flex items-center justify-center text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 transition-colors cursor-pointer"
            >
              {soundOn ? <Volume2 className="w-4.5 h-4.5" /> : <VolumeX className="w-4.5 h-4.5" />}
            </button>
          )}
        </div>

        {/* Countdown Presets & Custom Duration */}
        {mode === 'countdown' && (
          <div className="mt-8 w-full pt-6 border-t border-[var(--cc-border)] space-y-4">
            <div className="flex items-center justify-center gap-2 flex-wrap">
              {[1, 5, 10, 25, 45].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => applyPreset(m, 0)}
                  className="px-3 py-1 text-xs font-mono rounded-lg border border-[var(--cc-border)] text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 cursor-pointer"
                >
                  {m}m
                </button>
              ))}
            </div>
            <div className="flex items-center justify-center gap-2">
              <input
                type="number"
                min="0"
                max="180"
                value={customMin}
                onChange={(e) => setCustomMin(e.target.value)}
                aria-label="Minutes"
                className="w-16 px-2.5 py-1.5 text-center font-mono text-xs rounded-lg bg-black/5 dark:bg-white/[0.05] border border-[var(--cc-border)] text-[var(--cc-text)] outline-none"
              />
              <span className="text-xs text-[var(--cc-text-muted)]">min</span>
              <input
                type="number"
                min="0"
                max="59"
                value={customSec}
                onChange={(e) => setCustomSec(e.target.value)}
                aria-label="Seconds"
                className="w-16 px-2.5 py-1.5 text-center font-mono text-xs rounded-lg bg-black/5 dark:bg-white/[0.05] border border-[var(--cc-border)] text-[var(--cc-text)] outline-none"
              />
              <span className="text-xs text-[var(--cc-text-muted)]">sec</span>
              <button
                type="button"
                onClick={applyCustom}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--cc-border-strong)] text-[var(--cc-text)] hover:bg-white/10 cursor-pointer"
              >
                Set
              </button>
            </div>
          </div>
        )}

        {/* Stopwatch Laps */}
        {mode === 'stopwatch' && laps.length > 0 && (
          <div className="mt-6 w-full pt-5 border-t border-[var(--cc-border)] max-h-40 overflow-y-auto divide-y divide-[var(--cc-border)] font-mono text-xs tabular-nums">
            {laps.map((lapMs, idx) => {
              const f = formatTime(lapMs);
              return (
                <div key={idx} className="flex justify-between py-2 text-[var(--cc-text-secondary)]">
                  <span>Lap {laps.length - idx}</span>
                  <span className="text-[var(--cc-text)]">
                    {f.main}.{f.centis}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </GlassSurface>
    </div>
  );
};
