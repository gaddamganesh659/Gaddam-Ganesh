import React, { useRef } from 'react';
import {
  Plus,
  Trash2,
  Download,
  Upload,
  LogOut,
  ArrowUpRight,
  Sun,
  Moon,
  Play,
} from 'lucide-react';
import type { AuthUser, ProjectRecord, UserPreferences } from '../types/circuit';
import { GlassSurface } from './GlassSurface';

interface DashboardViewProps {
  user: AuthUser | null;
  projects: ProjectRecord[];
  activeProjectId: string | null;
  preferences: UserPreferences;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  onNewProject: () => void;
  onLoadProject: (project: ProjectRecord) => void;
  onDeleteProject: (id: string) => void;
  onExportProject: (project: ProjectRecord) => void;
  onImportJson: (raw: string) => void;
  onReplayIntro: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  projects,
  activeProjectId,
  preferences,
  onUpdatePreferences,
  onOpenAuth,
  onLogout,
  onNewProject,
  onLoadProject,
  onDeleteProject,
  onExportProject,
  onImportJson,
  onReplayIntro,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onImportJson(reader.result);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[var(--cc-text)]">
            {user ? `Welcome, ${user.name}` : 'Workspace Dashboard'}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--cc-text-secondary)]">
            {user
              ? 'Manage saved circuits, import/export designs, and tune your workspace.'
              : 'Sign in to save projects permanently to the server, or import/export local JSON designs.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--cc-border-strong)] text-xs font-medium text-[var(--cc-text)] hover:bg-white/10 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Import JSON
          </button>
          <button
            type="button"
            onClick={onNewProject}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Circuit
          </button>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Saved Projects List */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--cc-text)]">
              Saved Projects ({projects.length})
            </h2>
            {user ? (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 text-xs text-[var(--cc-text-muted)] hover:text-red-400 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="text-xs font-semibold text-[var(--cc-accent)] hover:underline cursor-pointer"
              >
                Sign In / Register
              </button>
            )}
          </div>

          {!user ? (
            <GlassSurface className="rounded-2xl p-8 text-center space-y-4">
              <div className="text-base font-semibold text-[var(--cc-text)]">
                Sync projects across sessions
              </div>
              <p className="text-sm text-[var(--cc-text-secondary)] max-w-md mx-auto leading-relaxed">
                Create a free local CircuitCraft account to store your circuits, Arduino sketches, and preferences persistently on the backend server.
              </p>
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
              >
                Create Account or Sign In
              </button>
            </GlassSurface>
          ) : projects.length === 0 ? (
            <GlassSurface className="rounded-2xl p-8 text-center space-y-3">
              <div className="text-sm font-semibold text-[var(--cc-text)]">No saved projects yet</div>
              <p className="text-xs text-[var(--cc-text-secondary)]">
                Build a circuit in the Simulator and click Save, or start a fresh canvas.
              </p>
              <button
                type="button"
                onClick={onNewProject}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
              >
                Create First Project
              </button>
            </GlassSurface>
          ) : (
            <div className="space-y-3">
              {projects.map((p) => (
                <GlassSurface
                  key={p.id}
                  interactive
                  className={`rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    activeProjectId === p.id ? 'border-[var(--cc-accent)]' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs text-[var(--cc-text-muted)] mb-1">
                      {p.category} · {p.circuit.components.length} components · {p.circuit.wires.length} wires
                    </div>
                    <div className="text-base font-semibold text-[var(--cc-text)] truncate">
                      {p.name}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--cc-text-muted)] mt-1">
                      Updated {new Date(p.updatedAt).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportProject(p)}
                      title="Export JSON"
                      className="p-2 rounded-lg border border-[var(--cc-border)] text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProject(p.id)}
                      title="Delete project"
                      className="p-2 rounded-lg border border-[var(--cc-border)] text-red-400 hover:bg-red-500/15 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onLoadProject(p)}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[var(--cc-accent)] hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Open
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </GlassSurface>
              ))}
            </div>
          )}
        </div>

        {/* Workspace Preferences */}
        <GlassSurface variant="default" className="lg:col-span-4 rounded-2xl p-6 space-y-5">
          <h2 className="text-sm font-semibold text-[var(--cc-text)]">Workspace Preferences</h2>

          <div className="space-y-4 text-xs">
            {/* Theme */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-medium text-[var(--cc-text)]">Appearance</div>
                <div className="text-[var(--cc-text-muted)]">Graphite dark or pearl light</div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdatePreferences({
                    theme: preferences.theme === 'dark' ? 'light' : 'dark',
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--cc-border-strong)] text-[var(--cc-text)] hover:bg-white/10 cursor-pointer"
              >
                {preferences.theme === 'dark' ? (
                  <>
                    <Moon className="w-3.5 h-3.5" />
                    Dark
                  </>
                ) : (
                  <>
                    <Sun className="w-3.5 h-3.5" />
                    Light
                  </>
                )}
              </button>
            </div>

            {/* Wire routing */}
            <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--cc-border)]">
              <div>
                <div className="font-medium text-[var(--cc-text)]">Wire Routing</div>
                <div className="text-[var(--cc-text-muted)]">Rounded bends or smooth curves</div>
              </div>
              <select
                value={preferences.wireStyle}
                onChange={(e) =>
                  onUpdatePreferences({
                    wireStyle: e.target.value as 'orthogonal' | 'bezier',
                  })
                }
                className="px-2.5 py-1.5 rounded-lg bg-black/10 dark:bg-white/[0.06] border border-[var(--cc-border)] text-[var(--cc-text)] outline-none cursor-pointer"
              >
                <option value="orthogonal">Orthogonal</option>
                <option value="bezier">Curved</option>
              </select>
            </div>

            {/* Toggles */}
            {[
              {
                key: 'gridSnap' as const,
                title: 'Snap to Grid',
                desc: 'Align placed components to 10px intervals',
                checked: preferences.gridSnap,
              },
              {
                key: 'showCurrentFlow' as const,
                title: 'Current Flow Animation',
                desc: 'Show moving dashes along energized wires',
                checked: preferences.showCurrentFlow,
              },
              {
                key: 'reducedMotion' as const,
                title: 'Reduced Motion',
                desc: 'Shorten intro and interface transitions',
                checked: preferences.reducedMotion,
              },
            ].map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--cc-border)]"
              >
                <div>
                  <div className="font-medium text-[var(--cc-text)]">{item.title}</div>
                  <div className="text-[var(--cc-text-muted)]">{item.desc}</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={item.checked}
                  onClick={() => onUpdatePreferences({ [item.key]: !item.checked })}
                  className={`w-10 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                    item.checked ? 'bg-blue-600' : 'bg-neutral-500/40'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      item.checked ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            ))}

            {/* Replay Cinematic Intro */}
            <div className="pt-4 border-t border-[var(--cc-border)]">
              <button
                type="button"
                onClick={onReplayIntro}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border border-[var(--cc-border-strong)] text-[var(--cc-text)] hover:bg-white/10 font-medium cursor-pointer transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                Replay Cinematic Intro
              </button>
            </div>
          </div>
        </GlassSurface>
      </div>
    </div>
  );
};
