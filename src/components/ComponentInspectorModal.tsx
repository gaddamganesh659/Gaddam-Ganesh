import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Plus } from 'lucide-react';
import type { ComponentType } from '../types/circuit';
import { COMPONENT_CATALOG } from '../simulator/catalog';
import { ComponentGraphic, SharedSvgDefs } from '../simulator/ComponentGraphic';

interface ComponentInspectorModalProps {
  componentType: ComponentType | null;
  onClose: () => void;
  onAddToCanvas?: (type: ComponentType) => void;
}

export const ComponentInspectorModal: React.FC<ComponentInspectorModalProps> = ({
  componentType,
  onClose,
  onAddToCanvas,
}) => {
  const [hoveredPinId, setHoveredPinId] = useState<string | null>(null);
  const spec = componentType ? COMPONENT_CATALOG[componentType] : null;
  const activePin = spec?.pins.find((p) => p.id === hoveredPinId) ?? null;

  // Compact breadboard pin list for readability in the inspection panel
  const displayPins = spec
    ? spec.type === 'breadboard'
      ? [
          { id: 'TP1', label: 'Top + (1–20)', role: 'power', description: 'Continuous top positive bus rail.' },
          { id: 'TN1', label: 'Top − (1–20)', role: 'ground', description: 'Continuous top ground bus rail.' },
          { id: 'a1', label: 'Rows a–e (cols 1–20)', role: 'passive', description: 'Upper 5-hole vertical tie-point strips.' },
          { id: 'f1', label: 'Rows f–j (cols 1–20)', role: 'passive', description: 'Lower 5-hole vertical tie-point strips isolated by center ravine.' },
          { id: 'BP1', label: 'Bottom + (1–20)', role: 'power', description: 'Continuous bottom positive bus rail.' },
          { id: 'BN1', label: 'Bottom − (1–20)', role: 'ground', description: 'Continuous bottom ground bus rail.' },
        ]
      : spec.pins
    : [];

  return (
    <AnimatePresence>
      {spec && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 sm:p-6 bg-black/55 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`Inspect ${spec.name}`}
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="liquid-glass-elevated w-full max-w-4xl max-h-[88vh] rounded-2xl overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[var(--cc-border)]">
              <div>
                <div className="text-xs font-medium text-[var(--cc-text-muted)] mb-1">
                  {spec.category}
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span>{spec.pins.length} connection {spec.pins.length === 1 ? 'point' : 'points'}</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--cc-text)]">
                  {spec.name}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {onAddToCanvas && (
                  <button
                    type="button"
                    onClick={() => {
                      onAddToCanvas(spec.type);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Place on Canvas
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close inspection panel"
                  className="p-2 rounded-lg text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-4.5 h-4.5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="overflow-y-auto p-6 space-y-6">
              {/* Interactive physical model stage */}
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-stretch">
                <div className="lg:col-span-3 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-canvas-subtle)]/70 cc-dot-grid p-6 flex flex-col items-center justify-center min-h-[240px]">
                  <svg
                    viewBox={`-16 -16 ${spec.width + 32} ${spec.height + 32}`}
                    className="w-full max-h-[220px] overflow-visible"
                  >
                    <SharedSvgDefs />
                    <ComponentGraphic
                      component={{
                        id: 'inspect-preview',
                        type: spec.type,
                        x: 0,
                        y: 0,
                        rotation: 0,
                        props: {
                          resistance: 220,
                          ledColor: 'green',
                          voltage: 9,
                          wiper: 0.65,
                          distanceCm: 36,
                          servoAngle: 110,
                        },
                      }}
                    />
                    {spec.type !== 'breadboard' &&
                      spec.pins.map((p) => {
                        const isHov = hoveredPinId === p.id;
                        return (
                          <circle
                            key={p.id}
                            cx={p.x}
                            cy={p.y}
                            r={isHov ? 6.5 : 4}
                            fill={isHov ? '#3b82f6' : 'rgba(59,130,246,0.22)'}
                            stroke={isHov ? '#93c5fd' : '#3b82f6'}
                            strokeWidth={isHov ? 2 : 1}
                            onMouseEnter={() => setHoveredPinId(p.id)}
                            onMouseLeave={() => setHoveredPinId(null)}
                            className="cursor-pointer transition-all"
                          />
                        );
                      })}
                  </svg>
                  <div className="mt-3 h-5 text-xs text-center text-[var(--cc-text-secondary)]">
                    {activePin ? (
                      <span>
                        <strong className="font-mono text-[var(--cc-accent)]">{activePin.label}</strong>
                        <span className="mx-1.5">·</span>
                        {activePin.description}
                      </span>
                    ) : (
                      <span>Hover any highlighted pin point to read its electrical function.</span>
                    )}
                  </div>
                </div>

                {/* Electrical Specifications */}
                <div className="lg:col-span-2 flex flex-col justify-between">
                  <div>
                    <h3 className="text-xs font-semibold text-[var(--cc-text-muted)] uppercase tracking-wider mb-3">
                      Electrical Specifications
                    </h3>
                    <dl className="divide-y divide-[var(--cc-border)] text-sm">
                      {spec.specs.map((row) => (
                        <div key={row.label} className="flex items-center justify-between py-2 gap-3">
                          <dt className="text-[var(--cc-text-secondary)]">{row.label}</dt>
                          <dd className="font-mono text-xs text-[var(--cc-text)] tabular-nums text-right">
                            {row.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </div>
              </div>

              {/* Overview & Operating Principle */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-[var(--cc-border)]">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--cc-text)] mb-1.5">Overview</h3>
                  <p className="text-sm text-[var(--cc-text-secondary)] leading-relaxed">{spec.summary}</p>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[var(--cc-text)] mb-1.5">Operating Principle</h3>
                  <p className="text-sm text-[var(--cc-text-secondary)] leading-relaxed">
                    {spec.operatingPrinciple}
                  </p>
                </div>
              </div>

              {/* Pinout Table */}
              <div className="pt-2 border-t border-[var(--cc-border)]">
                <h3 className="text-sm font-semibold text-[var(--cc-text)] mb-3">Pinout Reference</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--cc-border)] text-[var(--cc-text-muted)]">
                        <th className="py-2 pr-4 font-medium">Pin</th>
                        <th className="py-2 pr-4 font-medium">Type</th>
                        <th className="py-2 font-medium">Function</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--cc-border)]">
                      {displayPins.map((p) => (
                        <tr
                          key={p.id}
                          onMouseEnter={() => setHoveredPinId(p.id)}
                          onMouseLeave={() => setHoveredPinId(null)}
                          className="hover:bg-white/[0.04] transition-colors"
                        >
                          <td className="py-2 pr-4 font-mono font-semibold text-[var(--cc-text)] whitespace-nowrap">
                            {p.label}
                          </td>
                          <td className="py-2 pr-4 text-[var(--cc-text-muted)] capitalize whitespace-nowrap">
                            {p.role}
                          </td>
                          <td className="py-2 text-[var(--cc-text-secondary)]">{p.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Example Connections & Applications */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-[var(--cc-border)]">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--cc-text)] mb-2.5">Example Wiring</h3>
                  <ul className="space-y-2">
                    {spec.exampleConnections.map((ex, i) => (
                      <li key={i} className="text-xs text-[var(--cc-text-secondary)] leading-relaxed">
                        <span className="font-mono text-[var(--cc-text)]">{ex.from}</span>
                        <span className="mx-1.5 text-[var(--cc-text-muted)]">→</span>
                        <span className="font-mono text-[var(--cc-text)]">{ex.to}</span>
                        <span className="block text-[var(--cc-text-muted)] mt-0.5">{ex.note}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[var(--cc-text)] mb-2.5">Typical Applications</h3>
                  <p className="text-xs text-[var(--cc-text-secondary)] leading-relaxed">
                    {spec.applications.join(' · ')}
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
