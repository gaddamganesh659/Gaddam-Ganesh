import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, ArrowUpRight, X, Cpu } from 'lucide-react';
import type { LibraryProject } from '../types/circuit';
import { LIBRARY_PROJECTS, PROJECT_CATEGORIES } from '../data/projects';
import { GlassSurface } from './GlassSurface';

interface ProjectLibraryProps {
  onOpenProject: (project: LibraryProject) => void;
}

export const ProjectLibrary: React.FC<ProjectLibraryProps> = ({ onOpenProject }) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [selected, setSelected] = useState<LibraryProject | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return LIBRARY_PROJECTS.filter((p) => {
      const catOk = category === 'All' || p.category === category;
      const qOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [search, category]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-8">
      {/* Header + Search */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--cc-text)] [text-wrap:balance]">
            Engineering Project Library
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[var(--cc-text-secondary)] leading-relaxed">
            Explore complete, documented hardware builds with real pin connection tables, starter code, and one-click simulation.
          </p>
        </div>

        <div className="relative w-full md:w-72 shrink-0">
          <Search className="w-4 h-4 text-[var(--cc-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects..."
            className="w-full pl-9 pr-4 py-2 text-sm rounded-xl liquid-glass text-[var(--cc-text)] placeholder:text-[var(--cc-text-muted)] outline-none focus:border-[var(--cc-accent)]"
          />
        </div>
      </div>

      {/* Interactive Category Segmented Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {PROJECT_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              category === cat
                ? 'bg-[var(--cc-accent)] text-white'
                : 'liquid-glass-clear text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Project Grid */}
      {filtered.length === 0 ? (
        <div className="py-16 text-center text-sm text-[var(--cc-text-muted)]">
          No projects match your search. Try switching back to All categories.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((proj) => (
            <GlassSurface
              key={proj.id}
              interactive
              onClick={() => setSelected(proj)}
              className="rounded-2xl overflow-hidden flex flex-col cursor-pointer group transition-transform duration-200 hover:-translate-y-0.5"
            >
              <div className="relative aspect-[4/3] w-full bg-[var(--cc-canvas-subtle)] overflow-hidden">
                {proj.image ? (
                  <img
                    src={proj.image}
                    alt={proj.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Cpu className="w-10 h-10 text-[var(--cc-text-muted)]" />
                  </div>
                )}
              </div>

              <div className="relative z-10 p-5 flex-1 flex flex-col">
                <div className="flex items-center gap-2 text-xs text-[var(--cc-text-muted)] mb-2">
                  <span>{proj.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{proj.difficulty}</span>
                  <span aria-hidden="true">·</span>
                  <span>{proj.estimatedTime}</span>
                </div>

                <h2 className="text-base font-semibold text-[var(--cc-text)] leading-snug">
                  {proj.name}
                </h2>
                <p className="mt-2 text-xs text-[var(--cc-text-secondary)] leading-relaxed flex-1">
                  {proj.description}
                </p>

                <div className="mt-5 pt-4 border-t border-[var(--cc-border)] flex items-center justify-between gap-3">
                  <span className="text-xs text-[var(--cc-text-muted)] font-mono tabular-nums">
                    {proj.componentsList.length} parts · {proj.circuit.wires.length} wires
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenProject(proj);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--cc-accent)] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Open in Simulator
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </GlassSurface>
          ))}
        </div>
      )}

      {/* Full Project Blueprint Modal */}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
            onClick={() => setSelected(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={selected.name}
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="liquid-glass-elevated w-full max-w-4xl max-h-[88vh] rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[var(--cc-border)]">
                <div>
                  <div className="text-xs text-[var(--cc-text-muted)] mb-1">
                    {selected.category} · {selected.difficulty} · {selected.estimatedTime}
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-[var(--cc-text)]">{selected.name}</h2>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenProject(selected);
                      setSelected(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Open in Simulator
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="p-2 rounded-lg text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-4.5 h-4.5" />
                  </button>
                </div>
              </div>

              <div className="overflow-y-auto p-6 space-y-6">
                {selected.image && (
                  <div className="aspect-[16/8] rounded-xl overflow-hidden border border-[var(--cc-border)]">
                    <img
                      src={selected.image}
                      alt={selected.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <p className="text-sm text-[var(--cc-text-secondary)] leading-relaxed">
                  {selected.description}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-3 border-t border-[var(--cc-border)]">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--cc-text)] mb-3">Bill of Materials</h3>
                    <ul className="divide-y divide-[var(--cc-border)] text-xs">
                      {selected.componentsList.map((item) => (
                        <li key={item.name} className="py-2 flex items-start justify-between gap-3">
                          <div>
                            <div className="font-medium text-[var(--cc-text)]">{item.name}</div>
                            <div className="text-[var(--cc-text-muted)]">{item.role}</div>
                          </div>
                          <span className="font-mono text-[var(--cc-text-secondary)]">×{item.qty}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-[var(--cc-text)] mb-3">Pin Connection Table</h3>
                    <table className="w-full text-left text-xs">
                      <tbody className="divide-y divide-[var(--cc-border)]">
                        {selected.pinConnections.map((pc, i) => (
                          <tr key={i}>
                            <td className="py-2 pr-2 font-mono text-[var(--cc-text)]">{pc.from}</td>
                            <td className="py-2 px-1 text-[var(--cc-text-muted)]">→</td>
                            <td className="py-2 pl-1 font-mono text-[var(--cc-text)]">{pc.to}</td>
                            <td className="py-2 pl-2 text-right text-[var(--cc-text-muted)]">{pc.signal}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-3 border-t border-[var(--cc-border)]">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--cc-text)] mb-2.5">Assembly Steps</h3>
                    <ol className="list-decimal list-inside space-y-1.5 text-xs text-[var(--cc-text-secondary)] leading-relaxed">
                      {selected.buildSteps.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ol>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--cc-text)] mb-2.5">Testing Procedure</h3>
                    <ol className="list-decimal list-inside space-y-1.5 text-xs text-[var(--cc-text-secondary)] leading-relaxed">
                      {selected.testingSteps.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ol>
                  </div>
                </div>

                {selected.arduinoCode && (
                  <div className="pt-3 border-t border-[var(--cc-border)]">
                    <h3 className="text-sm font-semibold text-[var(--cc-text)] mb-2.5">Firmware Sketch</h3>
                    <pre className="p-4 rounded-xl bg-[#0c0e12] border border-white/10 text-xs font-mono text-neutral-300 overflow-x-auto leading-relaxed">
                      {selected.arduinoCode}
                    </pre>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
