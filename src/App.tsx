import React, { useState, useEffect, useRef, useCallback } from 'react';
import { MotionConfig, motion, AnimatePresence } from 'framer-motion';
import type {
  AppView,
  AuthUser,
  CircuitData,
  ComponentType,
  LibraryProject,
  ProjectRecord,
  SimulationResult,
  UserPreferences,
  WebCodeBundle,
} from './types/circuit';
import { LIBRARY_PROJECTS } from './data/projects';
import { evaluateCircuit } from './simulator/engine';
import { ArduinoSketchRunner } from './simulator/arduinoRuntime';
import { CinematicIntro } from './components/CinematicIntro';
import { SimulatorWorkspace } from './components/SimulatorWorkspace';
import { CodingLab } from './components/CodingLab';
import { ProjectLibrary } from './components/ProjectLibrary';
import { LiquidGlassTimer } from './components/LiquidGlassTimer';
import { ComponentInspectorModal } from './components/ComponentInspectorModal';
import { DashboardView } from './components/DashboardView';
import { AuthModal } from './components/AuthModal';

const DEFAULT_PREFS: UserPreferences = {
  theme: 'dark',
  reducedMotion: false,
  gridSnap: true,
  wireStyle: 'orthogonal',
  showCurrentFlow: true,
};

const INITIAL_PROJECT = LIBRARY_PROJECTS[1]; // HC-SR04 Ultrasonic Distance Alarm

function loadInitialPrefs(): UserPreferences {
  try {
    const raw = localStorage.getItem('cc_prefs');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserPreferences>;
      return {
        theme: parsed.theme === 'light' ? 'light' : 'dark',
        reducedMotion: Boolean(parsed.reducedMotion),
        gridSnap: parsed.gridSnap !== false,
        wireStyle: parsed.wireStyle === 'bezier' ? 'bezier' : 'orthogonal',
        showCurrentFlow: parsed.showCurrentFlow !== false,
      };
    }
  } catch {
    // ignore
  }
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  return { ...DEFAULT_PREFS, reducedMotion: Boolean(prefersReduced) };
}

export default function App() {
  const [view, setView] = useState<AppView>('simulator');
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('cc_intro_seen') !== '1';
    } catch {
      return true;
    }
  });
  const [forceReplayIntro, setForceReplayIntro] = useState(false);

  // Auth & persistence
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem('cc_token');
    } catch {
      return null;
    }
  });
  const [authOpen, setAuthOpen] = useState(false);
  const [savedProjects, setSavedProjects] = useState<ProjectRecord[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState(INITIAL_PROJECT.name);
  const [savingState, setSavingState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [toast, setToast] = useState<string | null>(null);

  // Workspace preferences
  const [preferences, setPreferences] = useState<UserPreferences>(loadInitialPrefs);

  // Circuit state + undo/redo stack
  const [circuit, setCircuit] = useState<CircuitData>(INITIAL_PROJECT.circuit);
  const [history, setHistory] = useState<CircuitData[]>([INITIAL_PROJECT.circuit]);
  const [historyIdx, setHistoryIdx] = useState(0);

  // Coding Lab state
  const [arduinoCode, setArduinoCode] = useState(INITIAL_PROJECT.arduinoCode);
  const [webCode, setWebCode] = useState<WebCodeBundle>(INITIAL_PROJECT.webCode);

  // Simulation runtime state
  const [simRunning, setSimRunning] = useState(true);
  const [serialLog, setSerialLog] = useState<string[]>([
    '[CircuitCraft] Electrical engine ready — HC-SR04 Ultrasonic Alarm loaded.',
  ]);
  const [arduinoError, setArduinoError] = useState<string | null>(null);
  const [inspectType, setInspectType] = useState<ComponentType | null>(null);

  const runnerRef = useRef<ArduinoSketchRunner>(new ArduinoSketchRunner());
  const capVoltagesRef = useRef<Record<string, number>>({});
  const circuitRef = useRef(circuit);
  circuitRef.current = circuit;

  const [simulation, setSimulation] = useState<SimulationResult>(() =>
    evaluateCircuit(INITIAL_PROJECT.circuit, {}, {}, true, 0.08)
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((c) => (c === msg ? null : c)), 2800);
  }, []);

  // Sync dark/light class onto <html>
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('cc_prefs', JSON.stringify(preferences));
    } catch {
      // ignore
    }
  }, [preferences]);

  const apiFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (!headers.has('Content-Type') && init.body) {
        headers.set('Content-Type', 'application/json');
      }
      if (authToken) {
        headers.set('Authorization', `Bearer ${authToken}`);
      }
      return fetch(url, { ...init, headers });
    },
    [authToken]
  );

  const loadUserProjects = useCallback(async () => {
    try {
      const res = await apiFetch('/api/projects');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.projects)) setSavedProjects(data.projects);
    } catch {
      // ignore offline error
    }
  }, [apiFetch]);

  // Restore session on mount
  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch('/api/auth/me');
        if (!res.ok) return;
        const data = await res.json();
        if (data.user) {
          setUser(data.user);
          if (data.user.preferences) setPreferences(data.user.preferences);
          await loadUserProjects();
        }
      } catch {
        // Server optional for guest mode
      }
    })();
  }, [apiFetch, loadUserProjects]);

  // Compile & start Arduino runtime
  const startArduinoRuntime = useCallback(() => {
    const hasUno = circuitRef.current.components.some((c) => c.type === 'arduino_uno');
    if (!hasUno) {
      setArduinoError(null);
      return;
    }
    const res = runnerRef.current.compile(arduinoCode);
    if (!res.ok) {
      setArduinoError(res.error);
      return;
    }
    setArduinoError(null);
    const sr04 = circuitRef.current.components.find((c) => c.type === 'hc_sr04');
    const pot = circuitRef.current.components.find((c) => c.type === 'potentiometer');
    runnerRef.current.start({
      distanceCm: sr04?.props.distanceCm ?? 42,
      analogInputs: { A0: Math.round((pot?.props.wiper ?? 0.5) * 1023) },
      digitalInputs: {},
    });
  }, [arduinoCode]);

  // Initialize Arduino runtime when starting simulator
  useEffect(() => {
    if (simRunning) {
      startArduinoRuntime();
    } else {
      runnerRef.current.stop();
    }
  }, [simRunning, startArduinoRuntime]);

  // Real-time Electrical + Arduino Simulation Loop
  useEffect(() => {
    const evalStep = () => {
      const curr = circuitRef.current;
      const sr04 = curr.components.find((c) => c.type === 'hc_sr04');
      const pot = curr.components.find((c) => c.type === 'potentiometer');
      const btn = curr.components.find((c) => c.type === 'pushbutton');
      const sensors = {
        distanceCm: sr04?.props.distanceCm ?? 42,
        analogInputs: { A0: Math.round((pot?.props.wiper ?? 0.5) * 1023) },
        digitalInputs: { D2: btn?.props.pressed ? 1 : 0 },
      };

      const snap = simRunning ? runnerRef.current.step(sensors) : null;
      const pinMap = snap ? snap.pins : {};

      const result = evaluateCircuit(curr, pinMap, capVoltagesRef.current, simRunning, 0.12);
      // Persist RC capacitor voltage across frames
      for (const [cId, st] of Object.entries(result.componentStates)) {
        if (st.capVoltageV !== undefined) {
          capVoltagesRef.current[cId] = st.capVoltageV;
        }
      }

      setSimulation(result);
      if (snap && snap.serialLog.length > 0) {
        setSerialLog(snap.serialLog);
      }
    };

    evalStep();
    const timer = window.setInterval(evalStep, 120);
    return () => window.clearInterval(timer);
  }, [simRunning]);

  // Circuit change with optional undo/redo history push
  const handleCircuitChange = useCallback(
    (next: CircuitData, pushHistory = true) => {
      setCircuit(next);
      if (pushHistory) {
        setHistory((prev) => [...prev.slice(0, historyIdx + 1), next].slice(-50));
        setHistoryIdx((idx) => Math.min(49, idx + 1));
      }
    },
    [historyIdx]
  );

  const handleUndo = useCallback(() => {
    if (historyIdx <= 0) return;
    const prevIdx = historyIdx - 1;
    setHistoryIdx(prevIdx);
    setCircuit(history[prevIdx]);
  }, [history, historyIdx]);

  const handleRedo = useCallback(() => {
    if (historyIdx >= history.length - 1) return;
    const nextIdx = historyIdx + 1;
    setHistoryIdx(nextIdx);
    setCircuit(history[nextIdx]);
  }, [history, historyIdx]);

  // Save project to backend (prompts sign-in if guest)
  const handleSaveProject = useCallback(async () => {
    if (!user) {
      setAuthOpen(true);
      showToast('Sign in to save your project permanently.');
      return;
    }
    setSavingState('saving');
    try {
      const payload = {
        name: projectName,
        description: `${circuit.components.length} components, ${circuit.wires.length} jumper wires`,
        category: 'Arduino',
        circuit,
        arduinoCode,
        webCode,
      };
      const url = activeProjectId ? `/api/projects/${activeProjectId}` : '/api/projects';
      const method = activeProjectId ? 'PUT' : 'POST';
      const res = await apiFetch(url, { method, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error('Save failed');
      const data = await res.json();
      setActiveProjectId(data.project.id);
      setSavingState('saved');
      await loadUserProjects();
      window.setTimeout(() => setSavingState('idle'), 1800);
      showToast('Project saved to your account.');
    } catch {
      setSavingState('idle');
      showToast('Could not save project. Please try again.');
    }
  }, [activeProjectId, apiFetch, arduinoCode, circuit, loadUserProjects, projectName, showToast, user, webCode]);

  const handleExportJson = useCallback(
    (override?: ProjectRecord) => {
      const data = override || {
        name: projectName,
        circuit,
        arduinoCode,
        webCode,
        exportedAt: new Date().toISOString(),
      };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(data.name || 'circuitcraft-project').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Exported project JSON.');
    },
    [arduinoCode, circuit, projectName, showToast, webCode]
  );

  const handleImportJson = useCallback(
    (raw: string) => {
      try {
        const parsed = JSON.parse(raw) as Partial<ProjectRecord>;
        if (!parsed.circuit || !Array.isArray(parsed.circuit.components) || !Array.isArray(parsed.circuit.wires)) {
          showToast('Invalid project JSON file.');
          return;
        }
        setProjectName(parsed.name || 'Imported Circuit');
        setActiveProjectId(null);
        handleCircuitChange(parsed.circuit, true);
        if (typeof parsed.arduinoCode === 'string') setArduinoCode(parsed.arduinoCode);
        if (parsed.webCode) setWebCode(parsed.webCode);
        setView('simulator');
        showToast('Project imported into Simulator.');
      } catch {
        showToast('Could not parse JSON file.');
      }
    },
    [handleCircuitChange, showToast]
  );

  const handleOpenLibraryProject = useCallback(
    (proj: LibraryProject) => {
      setActiveProjectId(null);
      setProjectName(proj.name);
      setCircuit(proj.circuit);
      setHistory([proj.circuit]);
      setHistoryIdx(0);
      setArduinoCode(proj.arduinoCode);
      setWebCode(proj.webCode);
      capVoltagesRef.current = {};
      setSimRunning(true);
      setView('simulator');
      showToast(`Loaded "${proj.name}" into Simulator.`);
    },
    [showToast]
  );

  const handleUpdatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      const next = { ...preferences, ...patch };
      setPreferences(next);
      if (user) {
        try {
          await apiFetch('/api/preferences', {
            method: 'PUT',
            body: JSON.stringify(patch),
          });
        } catch {
          // keep local copy
        }
      }
    },
    [apiFetch, preferences, user]
  );

  const handleDeleteProject = useCallback(
    async (id: string) => {
      const res = await apiFetch(`/api/projects/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setSavedProjects((prev) => prev.filter((p) => p.id !== id));
        if (activeProjectId === id) setActiveProjectId(null);
        showToast('Project deleted.');
      }
    },
    [activeProjectId, apiFetch, showToast]
  );

  const handleLogout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setUser(null);
    setAuthToken(null);
    setSavedProjects([]);
    setActiveProjectId(null);
    try {
      localStorage.removeItem('cc_token');
    } catch {
      // ignore
    }
    showToast('Signed out.');
  }, [apiFetch, showToast]);

  const handleResetSim = useCallback(() => {
    capVoltagesRef.current = {};
    setSerialLog(['[CircuitCraft] Simulation reset.']);
    if (simRunning) startArduinoRuntime();
  }, [simRunning, startArduinoRuntime]);

  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'simulator', label: 'Simulator' },
    { id: 'coding', label: 'Coding Lab' },
    { id: 'projects', label: 'Projects' },
    { id: 'timer', label: 'Timer' },
    { id: 'dashboard', label: 'Dashboard' },
  ];

  return (
    <MotionConfig reducedMotion={preferences.reducedMotion ? 'always' : 'user'}>
      <div className="min-h-screen cc-ambient-field text-[var(--cc-text)] flex flex-col">
        {/* Cinematic Container-Truck + Word-Merge + Luminous Blue Wave Intro */}
        {showIntro && (
          <CinematicIntro
            forcePlay={forceReplayIntro}
            reducedMotion={preferences.reducedMotion}
            onComplete={() => {
              setShowIntro(false);
              setForceReplayIntro(false);
            }}
          />
        )}

        {/* Strict 3-Zone Liquid Glass Top Navigation Bar */}
        <header className="sticky top-0 z-40 h-16 px-4 sm:px-7 liquid-glass border-x-0 border-t-0 flex items-center justify-between gap-8 shrink-0">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setView('simulator')}
            className="text-lg font-bold tracking-tight text-[var(--cc-text)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            CircuitCraft
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="flex items-center gap-1 sm:gap-5 overflow-x-auto no-scrollbar">
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`relative px-2 py-1.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[var(--cc-text)]'
                      : 'text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="cc-nav-underline"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-x-2 -bottom-0.5 h-[2px] rounded-full bg-[var(--cc-accent)]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => setView('dashboard')}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--cc-accent-soft)] text-[var(--cc-accent)] hover:bg-blue-600/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {user.name.split(' ')[0]}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>
        </header>

        {/* Main Active View */}
        <main className="flex-1 min-h-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={view}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="h-full"
            >
              {view === 'simulator' && (
                <SimulatorWorkspace
                  projectName={projectName}
                  onRenameProject={setProjectName}
                  circuit={circuit}
                  onCircuitChange={handleCircuitChange}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  canUndo={historyIdx > 0}
                  canRedo={historyIdx < history.length - 1}
                  simulation={simulation}
                  simRunning={simRunning}
                  onToggleSim={() => setSimRunning((v) => !v)}
                  onStopSim={() => setSimRunning(false)}
                  onResetSim={handleResetSim}
                  serialLog={serialLog}
                  onClearSerial={() => setSerialLog([])}
                  onSaveProject={handleSaveProject}
                  onExportJson={() => handleExportJson()}
                  onInspectType={(type) => setInspectType(type)}
                  gridSnap={preferences.gridSnap}
                  wireStyle={preferences.wireStyle}
                  showCurrentFlow={preferences.showCurrentFlow}
                  onOpenCodingLab={() => setView('coding')}
                  savingState={savingState}
                />
              )}

              {view === 'coding' && (
                <CodingLab
                  arduinoCode={arduinoCode}
                  onArduinoCodeChange={setArduinoCode}
                  webCode={webCode}
                  onWebCodeChange={setWebCode}
                  simRunning={simRunning}
                  onRunArduino={() => {
                    setSimRunning(true);
                    startArduinoRuntime();
                    showToast('Arduino sketch running on simulator.');
                  }}
                  onStopArduino={() => setSimRunning(false)}
                  serialLog={serialLog}
                  arduinoError={arduinoError}
                  onClearSerial={() => setSerialLog([])}
                  onSaveProject={handleSaveProject}
                  arduinoPins={simulation.arduinoPins}
                  onJumpToSimulator={() => setView('simulator')}
                />
              )}

              {view === 'projects' && (
                <ProjectLibrary onOpenProject={handleOpenLibraryProject} />
              )}

              {view === 'timer' && <LiquidGlassTimer />}

              {view === 'dashboard' && (
                <DashboardView
                  user={user}
                  projects={savedProjects}
                  activeProjectId={activeProjectId}
                  preferences={preferences}
                  onUpdatePreferences={handleUpdatePreferences}
                  onOpenAuth={() => setAuthOpen(true)}
                  onLogout={handleLogout}
                  onNewProject={() => {
                    const empty: CircuitData = { components: [], wires: [] };
                    setActiveProjectId(null);
                    setProjectName('Untitled Circuit');
                    setCircuit(empty);
                    setHistory([empty]);
                    setHistoryIdx(0);
                    setView('simulator');
                  }}
                  onLoadProject={(proj) => {
                    setActiveProjectId(proj.id);
                    setProjectName(proj.name);
                    setCircuit(proj.circuit);
                    setHistory([proj.circuit]);
                    setHistoryIdx(0);
                    setArduinoCode(proj.arduinoCode);
                    setWebCode(proj.webCode);
                    setView('simulator');
                  }}
                  onDeleteProject={handleDeleteProject}
                  onExportProject={handleExportJson}
                  onImportJson={handleImportJson}
                  onReplayIntro={() => {
                    setForceReplayIntro(true);
                    setShowIntro(true);
                  }}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Component Inspection Modal */}
        <ComponentInspectorModal
          componentType={inspectType}
          onClose={() => setInspectType(null)}
          onAddToCanvas={(type) => {
            setView('simulator');
            const id = `${type}_${Date.now().toString(36)}`;
            handleCircuitChange(
              {
                ...circuit,
                components: [
                  ...circuit.components,
                  { id, type, x: 240, y: 140, rotation: 0, props: { resistance: 220, ledColor: 'green', voltage: 9, distanceCm: 42 } },
                ],
              },
              true
            );
          }}
        />

        {/* Real Login / Registration Modal */}
        <AuthModal
          open={authOpen}
          onClose={() => setAuthOpen(false)}
          onAuthenticated={(authedUser, token) => {
            setUser(authedUser);
            setAuthToken(token);
            try {
              localStorage.setItem('cc_token', token);
            } catch {
              // ignore
            }
            if (authedUser.preferences) setPreferences(authedUser.preferences);
            loadUserProjects();
            showToast(`Signed in as ${authedUser.name}.`);
          }}
        />

        {/* Subtle Transient Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[95] px-4 py-2 rounded-xl liquid-glass-elevated text-xs font-medium text-[var(--cc-text)] pointer-events-none whitespace-nowrap"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
