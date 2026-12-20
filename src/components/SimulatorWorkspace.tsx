import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelRightClose,
  PanelBottomClose,
  PanelLeftOpen,
  PanelRightOpen,
  PanelBottomOpen,
  RotateCw,
  Trash2,
  Search,
  Info,
  Save,
  MousePointer2,
  Cable,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Download,
} from 'lucide-react';
import type {
  CircuitData,
  ComponentType,
  PlacedComponent,
  SimulationResult,
  Wire,
} from '../types/circuit';
import {
  COMPONENT_CATALOG,
  COMPONENT_LIST,
  formatResistance,
  getPinWorldPosition,
  getSmartWireColor,
  LED_COLORS,
  WIRE_COLORS,
} from '../simulator/catalog';
import { ComponentGraphic, SharedSvgDefs } from '../simulator/ComponentGraphic';
import { GlassSurface } from './GlassSurface';

interface SimulatorWorkspaceProps {
  projectName: string;
  onRenameProject: (name: string) => void;
  circuit: CircuitData;
  onCircuitChange: (next: CircuitData, pushHistory?: boolean) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  simulation: SimulationResult;
  simRunning: boolean;
  onToggleSim: () => void;
  onStopSim: () => void;
  onResetSim: () => void;
  serialLog: string[];
  onClearSerial: () => void;
  onSaveProject: () => void;
  onExportJson: () => void;
  onInspectType: (type: ComponentType) => void;
  gridSnap: boolean;
  wireStyle: 'orthogonal' | 'bezier';
  showCurrentFlow: boolean;
  onOpenCodingLab: () => void;
  savingState: 'idle' | 'saving' | 'saved';
}

interface PendingWire {
  fromCompId: string;
  fromPinId: string;
  color: string;
}

const CATEGORIES = ['All', 'Controllers', 'Sensors', 'Output', 'Passive', 'Input', 'Power', 'Prototyping', 'Semiconductors'] as const;

function buildWirePath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  style: 'orthogonal' | 'bezier'
): string {
  if (style === 'bezier') {
    const dx = Math.abs(x2 - x1);
    const dy = Math.abs(y2 - y1);
    const offset = Math.max(36, Math.min(140, (dx + dy) * 0.35));
    return `M${x1},${y1} C${x1},${y1 + (y2 >= y1 ? offset * 0.65 : -offset * 0.65)} ${x2},${y2 + (y1 >= y2 ? offset * 0.65 : -offset * 0.65)} ${x2},${y2}`;
  }
  // Clean rounded orthogonal jumper routing
  const midY = Math.round((y1 + y2) / 2);
  const r = Math.min(12, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2);
  if (Math.abs(x2 - x1) < 2 || Math.abs(y2 - y1) < 2) {
    return `M${x1},${y1} L${x2},${y2}`;
  }
  const dirX = x2 > x1 ? 1 : -1;
  const dirY1 = midY > y1 ? 1 : -1;
  const dirY2 = y2 > midY ? 1 : -1;
  return [
    `M${x1},${y1}`,
    `L${x1},${midY - dirY1 * r}`,
    `Q${x1},${midY} ${x1 + dirX * r},${midY}`,
    `L${x2 - dirX * r},${midY}`,
    `Q${x2},${midY} ${x2},${midY + dirY2 * r}`,
    `L${x2},${y2}`,
  ].join(' ');
}

export const SimulatorWorkspace: React.FC<SimulatorWorkspaceProps> = ({
  projectName,
  onRenameProject,
  circuit,
  onCircuitChange,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  simulation,
  simRunning,
  onToggleSim,
  onStopSim,
  onResetSim,
  serialLog,
  onClearSerial,
  onSaveProject,
  onExportJson,
  onInspectType,
  gridSnap,
  wireStyle,
  showCurrentFlow,
  onOpenCodingLab,
  savingState,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 30, y: 20 });
  const [tool, setTool] = useState<'select' | 'wire'>('select');
  const [activeWireColor, setActiveWireColor] = useState('#3b82f6');
  const [selectedCompId, setSelectedCompId] = useState<string | null>(null);
  const [selectedWireId, setSelectedWireId] = useState<string | null>(null);
  const [pendingWire, setPendingWire] = useState<PendingWire | null>(null);
  const [cursorWorld, setCursorWorld] = useState({ x: 0, y: 0 });
  const [hoveredPin, setHoveredPin] = useState<{ compId: string; pinId: string; label: string; net?: string } | null>(null);
  const [dragState, setDragState] = useState<{
    kind: 'comp' | 'pan';
    id?: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  // Panel visibility & search
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [bottomOpen, setBottomOpen] = useState(true);
  const [bottomTab, setBottomTab] = useState<'console' | 'measurements' | 'diagnostics'>('diagnostics');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [recentTypes, setRecentTypes] = useState<ComponentType[]>(['arduino_uno', 'hc_sr04', 'led', 'resistor', 'breadboard']);
  const [editingName, setEditingName] = useState(false);
  const [wireMessage, setWireMessage] = useState<string | null>(null);

  const selectedComp = useMemo(
    () => circuit.components.find((c) => c.id === selectedCompId) || null,
    [circuit.components, selectedCompId]
  );
  const selectedWire = useMemo(
    () => circuit.wires.find((w) => w.id === selectedWireId) || null,
    [circuit.wires, selectedWireId]
  );

  // Filtered library
  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return COMPONENT_LIST.filter((c) => {
      const catOk = activeCategory === 'All' || c.category === activeCategory;
      const qOk =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.shortName.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [searchQuery, activeCategory]);

  // Convert client screen coordinates -> SVG world coordinates
  const clientToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      if (!svg) return { x: 0, y: 0 };
      const rect = svg.getBoundingClientRect();
      return {
        x: (clientX - rect.left - pan.x) / zoom,
        y: (clientY - rect.top - pan.y) / zoom,
      };
    },
    [pan, zoom]
  );

  const flashNotice = useCallback((msg: string) => {
    setWireMessage(msg);
    window.setTimeout(() => setWireMessage((curr) => (curr === msg ? null : curr)), 2600);
  }, []);

  // Place component
  const addComponent = useCallback(
    (type: ComponentType, worldX?: number, worldY?: number) => {
      const spec = COMPONENT_CATALOG[type];
      const count = circuit.components.length;
      const x = worldX !== undefined ? worldX - spec.width / 2 : 160 + (count % 5) * 44;
      const y = worldY !== undefined ? worldY - spec.height / 2 : 120 + (count % 4) * 38;
      const snappedX = gridSnap ? Math.round(x / 10) * 10 : Math.round(x);
      const snappedY = gridSnap ? Math.round(y / 10) * 10 : Math.round(y);
      const id = `${type}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;

      const defaultProps: PlacedComponent['props'] = {};
      if (type === 'resistor') defaultProps.resistance = 220;
      if (type === 'led') defaultProps.ledColor = 'green';
      if (type === 'battery') defaultProps.voltage = 9;
      if (type === 'potentiometer') { defaultProps.resistance = 10000; defaultProps.wiper = 0.5; }
      if (type === 'hc_sr04') defaultProps.distanceCm = 42;
      if (type === 'ldr') defaultProps.lux = 300;
      if (type === 'servo') defaultProps.servoAngle = 90;
      if (type === 'switch') defaultProps.switchPos = 'A';
      if (type === 'capacitor') defaultProps.capacitanceUf = 100;

      const newComp: PlacedComponent = { id, type, x: snappedX, y: snappedY, rotation: 0, props: defaultProps };
      onCircuitChange({ ...circuit, components: [...circuit.components, newComp] }, true);
      setSelectedCompId(id);
      setSelectedWireId(null);
      setRecentTypes((prev) => [type, ...prev.filter((t) => t !== type)].slice(0, 6));
    },
    [circuit, gridSnap, onCircuitChange]
  );

  // Rotate selected component
  const rotateSelected = useCallback(() => {
    if (!selectedCompId) return;
    onCircuitChange(
      {
        ...circuit,
        components: circuit.components.map((c) =>
          c.id === selectedCompId ? { ...c, rotation: (((c.rotation + 90) % 360) as 0 | 90 | 180 | 270) } : c
        ),
      },
      true
    );
  }, [circuit, selectedCompId, onCircuitChange]);

  // Delete selected component or wire
  const deleteSelected = useCallback(() => {
    if (selectedWireId) {
      onCircuitChange(
        { ...circuit, wires: circuit.wires.filter((w) => w.id !== selectedWireId) },
        true
      );
      setSelectedWireId(null);
      return;
    }
    if (selectedCompId) {
      onCircuitChange(
        {
          components: circuit.components.filter((c) => c.id !== selectedCompId),
          wires: circuit.wires.filter(
            (w) => w.fromCompId !== selectedCompId && w.toCompId !== selectedCompId
          ),
        },
        true
      );
      setSelectedCompId(null);
    }
  }, [circuit, onCircuitChange, selectedCompId, selectedWireId]);

  // Update component property
  const updateCompProp = useCallback(
    (compId: string, patch: Partial<PlacedComponent['props']>) => {
      onCircuitChange(
        {
          ...circuit,
          components: circuit.components.map((c) =>
            c.id === compId ? { ...c, props: { ...c.props, ...patch } } : c
          ),
        },
        true
      );
    },
    [circuit, onCircuitChange]
  );

  // Quick interactive click toggle on switches/pushbuttons
  const handleQuickToggle = useCallback(
    (comp: PlacedComponent) => {
      if (comp.type === 'pushbutton') {
        updateCompProp(comp.id, { pressed: !comp.props.pressed });
      } else if (comp.type === 'switch') {
        updateCompProp(comp.id, { switchPos: (comp.props.switchPos ?? 'A') === 'A' ? 'B' : 'A' });
      }
    },
    [updateCompProp]
  );

  // Pin click handler (real start / complete wire connection)
  const handlePinClick = useCallback(
    (e: React.MouseEvent, compId: string, pinId: string) => {
      e.stopPropagation();
      const comp = circuit.components.find((c) => c.id === compId);
      const pinDef = comp ? COMPONENT_CATALOG[comp.type]?.pins.find((p) => p.id === pinId) : null;
      if (!pinDef) return;

      if (!pendingWire) {
        const autoColor = tool === 'wire' ? activeWireColor : getSmartWireColor(pinDef.role, pinDef.label);
        setPendingWire({ fromCompId: compId, fromPinId: pinId, color: autoColor });
        setSelectedCompId(null);
        setSelectedWireId(null);
        flashNotice(`Wire started at ${COMPONENT_CATALOG[comp!.type].shortName} ${pinDef.label} — click any target pin.`);
        return;
      }

      if (pendingWire.fromCompId === compId && pendingWire.fromPinId === pinId) {
        setPendingWire(null);
        return;
      }

      const duplicate = circuit.wires.some(
        (w) =>
          (w.fromCompId === pendingWire.fromCompId &&
            w.fromPinId === pendingWire.fromPinId &&
            w.toCompId === compId &&
            w.toPinId === pinId) ||
          (w.toCompId === pendingWire.fromCompId &&
            w.toPinId === pendingWire.fromPinId &&
            w.fromCompId === compId &&
            w.fromPinId === pinId)
      );
      if (duplicate) {
        flashNotice('Those two pins are already connected.');
        setPendingWire(null);
        return;
      }

      const newWire: Wire = {
        id: `wire_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        fromCompId: pendingWire.fromCompId,
        fromPinId: pendingWire.fromPinId,
        toCompId: compId,
        toPinId: pinId,
        color: pendingWire.color,
        style: wireStyle,
      };
      onCircuitChange({ ...circuit, wires: [...circuit.wires, newWire] }, true);
      setPendingWire(null);
      setSelectedWireId(newWire.id);
      setSelectedCompId(null);
      flashNotice(`Connected to ${COMPONENT_CATALOG[comp!.type].shortName} ${pinDef.label}.`);
    },
    [activeWireColor, circuit, flashNotice, onCircuitChange, pendingWire, tool, wireStyle]
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;

      if (e.key === 'Escape') {
        setPendingWire(null);
        setTool('select');
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && (selectedCompId || selectedWireId)) {
        e.preventDefault();
        deleteSelected();
      } else if (e.key.toLowerCase() === 'r' && selectedCompId && !e.metaKey && !e.ctrlKey) {
        rotateSelected();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        onUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && e.shiftKey) {
        e.preventDefault();
        onRedo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deleteSelected, onRedo, onUndo, rotateSelected, selectedCompId, selectedWireId]);

  // Pointer drag handling (components & canvas panning)
  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (pendingWire) {
      setPendingWire(null);
      return;
    }
    setSelectedCompId(null);
    setSelectedWireId(null);
    setDragState({
      kind: 'pan',
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: pan.x,
      origY: pan.y,
      moved: false,
    });
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const world = clientToWorld(e.clientX, e.clientY);
    setCursorWorld(world);

    if (!dragState) return;
    const dx = e.clientX - dragState.startClientX;
    const dy = e.clientY - dragState.startClientY;
    if (dragState.kind === 'pan') {
      setPan({ x: dragState.origX + dx, y: dragState.origY + dy });
    } else if (dragState.kind === 'comp' && dragState.id) {
      const nextX = dragState.origX + dx / zoom;
      const nextY = dragState.origY + dy / zoom;
      const sx = gridSnap ? Math.round(nextX / 10) * 10 : Math.round(nextX);
      const sy = gridSnap ? Math.round(nextY / 10) * 10 : Math.round(nextY);
      setDragState({ ...dragState, moved: true });
      onCircuitChange(
        {
          ...circuit,
          components: circuit.components.map((c) =>
            c.id === dragState.id ? { ...c, x: sx, y: sy } : c
          ),
        },
        false
      );
    }
  };

  const handleSvgPointerUp = () => {
    if (dragState?.kind === 'comp' && dragState.moved) {
      onCircuitChange(circuit, true);
    }
    setDragState(null);
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.08 : 0.92;
    setZoom((z) => Math.max(0.45, Math.min(2.2, Math.round(z * factor * 100) / 100)));
  };

  const handleDropOnCanvas = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const type = e.dataTransfer.getData('text/cc-component') as ComponentType;
    if (!type || !COMPONENT_CATALOG[type]) return;
    const world = clientToWorld(e.clientX, e.clientY);
    addComponent(type, world.x, world.y);
  };

  // Pending wire anchor coordinate
  const pendingFromPos = useMemo(() => {
    if (!pendingWire) return null;
    const comp = circuit.components.find((c) => c.id === pendingWire.fromCompId);
    if (!comp) return null;
    return getPinWorldPosition(comp, pendingWire.fromPinId);
  }, [circuit.components, pendingWire]);

  const errorCount = simulation.diagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = simulation.diagnostics.filter((d) => d.severity === 'warning').length;
  const arduinoPin13High = (simulation.arduinoPins?.D13?.value ?? 0) > 127;

  return (
    <div className="flex flex-col h-[calc(100vh-64px)] overflow-hidden">
      {/* Compact Workspace Action Toolbar */}
      <GlassSurface
        variant="clear"
        className="flex items-center justify-between gap-3 px-4 py-2 border-x-0 border-t-0 shrink-0 overflow-x-auto"
      >
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setLeftOpen((v) => !v)}
            title="Toggle component library"
            className="p-1.5 rounded-lg text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 transition-colors cursor-pointer"
          >
            {leftOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </button>

          {editingName ? (
            <input
              type="text"
              value={projectName}
              autoFocus
              onChange={(e) => onRenameProject(e.target.value)}
              onBlur={() => setEditingName(false)}
              onKeyDown={(e) => e.key === 'Enter' && setEditingName(false)}
              className="px-2 py-1 text-sm font-semibold bg-white/10 border border-[var(--cc-border-strong)] rounded-md text-[var(--cc-text)] outline-none w-48"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingName(true)}
              className="px-2 py-1 text-sm font-semibold text-[var(--cc-text)] hover:bg-white/5 rounded-md truncate max-w-[200px] cursor-pointer whitespace-nowrap"
              title="Click to rename project"
            >
              {projectName}
            </button>
          )}

          <div className="w-px h-5 bg-[var(--cc-border)] mx-1" aria-hidden="true" />

          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            className="p-1.5 rounded-lg text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Shift+Z)"
            className="p-1.5 rounded-lg text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="w-px h-5 bg-[var(--cc-border)] mx-1" aria-hidden="true" />

          {/* Tool switcher */}
          <div className="flex items-center p-0.5 rounded-lg border border-[var(--cc-border)] bg-black/5 dark:bg-white/[0.04]">
            <button
              type="button"
              onClick={() => { setTool('select'); setPendingWire(null); }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tool === 'select'
                  ? 'bg-[var(--cc-accent)] text-white'
                  : 'text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)]'
              }`}
            >
              <MousePointer2 className="w-3.5 h-3.5" />
              Select
            </button>
            <button
              type="button"
              onClick={() => setTool('wire')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tool === 'wire'
                  ? 'bg-[var(--cc-accent)] text-white'
                  : 'text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)]'
              }`}
            >
              <Cable className="w-3.5 h-3.5" />
              Wire
            </button>
          </div>

          {/* Wire Color Swatches */}
          {tool === 'wire' && (
            <div className="hidden lg:flex items-center gap-1 ml-1">
              {WIRE_COLORS.map((wc) => (
                <button
                  key={wc.value}
                  type="button"
                  title={`${wc.name} wire`}
                  onClick={() => setActiveWireColor(wc.value)}
                  className={`w-4.5 h-4.5 rounded-full border transition-transform cursor-pointer ${
                    activeWireColor === wc.value ? 'scale-125 border-white' : 'border-white/25 hover:scale-110'
                  }`}
                  style={{ backgroundColor: wc.value }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Center Simulation Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleSim}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              simRunning
                ? 'bg-amber-500/90 hover:bg-amber-500 text-neutral-950'
                : 'bg-blue-600 hover:bg-blue-500 text-white'
            }`}
          >
            {simRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {simRunning ? 'Pause' : 'Run Simulation'}
          </button>
          <button
            type="button"
            onClick={onStopSim}
            title="Stop Simulation"
            className="p-1.5 rounded-lg text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 cursor-pointer"
          >
            <Square className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onResetSim}
            title="Reset Simulation"
            className="p-1.5 rounded-lg text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right Utility Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenCodingLab}
            className="hidden sm:inline-flex px-2.5 py-1.5 text-xs font-medium text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 rounded-lg cursor-pointer whitespace-nowrap"
          >
            Edit Code
          </button>
          <button
            type="button"
            onClick={onSaveProject}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--cc-text)] border border-[var(--cc-border-strong)] hover:bg-white/10 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            {savingState === 'saving' ? 'Saving...' : savingState === 'saved' ? 'Saved' : 'Save'}
          </button>
          <button
            type="button"
            onClick={onExportJson}
            title="Export circuit JSON"
            className="p-1.5 rounded-lg text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 cursor-pointer"
          >
            <Download className="w-4 h-4" />
          </button>
          <div className="w-px h-5 bg-[var(--cc-border)] mx-0.5" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.45, Math.round((z - 0.12) * 100) / 100))}
            title="Zoom Out"
            className="p-1.5 rounded-lg text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-xs tabular-nums text-[var(--cc-text-secondary)] w-10 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, Math.round((z + 0.12) * 100) / 100))}
            title="Zoom In"
            className="p-1.5 rounded-lg text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => { setZoom(1); setPan({ x: 30, y: 20 }); }}
            title="Reset View"
            className="p-1.5 rounded-lg text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 cursor-pointer"
          >
            {leftOpen || rightOpen || bottomOpen ? (
              <Maximize2 className="w-3.5 h-3.5" onClick={(e) => { e.stopPropagation(); setLeftOpen(false); setRightOpen(false); setBottomOpen(false); }} />
            ) : (
              <Minimize2 className="w-3.5 h-3.5" onClick={(e) => { e.stopPropagation(); setLeftOpen(true); setRightOpen(true); setBottomOpen(true); }} />
            )}
          </button>
          <button
            type="button"
            onClick={() => setBottomOpen((v) => !v)}
            title="Toggle console panel"
            className="p-1.5 rounded-lg text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 cursor-pointer"
          >
            {bottomOpen ? <PanelBottomClose className="w-4 h-4" /> : <PanelBottomOpen className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setRightOpen((v) => !v)}
            title="Toggle inspector panel"
            className="p-1.5 rounded-lg text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 cursor-pointer"
          >
            {rightOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
          </button>
        </div>
      </GlassSurface>

      {/* Main 3-Column Engineering Area */}
      <div className="flex flex-1 min-h-0 overflow-hidden relative">
        {/* LEFT SIDEBAR — Component Library */}
        {leftOpen && (
          <GlassSurface
            variant="default"
            className="w-[248px] shrink-0 border-y-0 border-l-0 flex flex-col overflow-hidden z-20 max-md:absolute max-md:inset-y-0 max-md:left-0 max-md:shadow-2xl"
          >
            <div className="p-3 border-b border-[var(--cc-border)] space-y-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--cc-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search components..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-black/5 dark:bg-white/[0.05] border border-[var(--cc-border)] text-[var(--cc-text)] placeholder:text-[var(--cc-text-muted)] outline-none focus:border-[var(--cc-accent)]"
                />
              </div>
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar">
                {CATEGORIES.slice(0, 6).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeCategory === cat
                        ? 'bg-[var(--cc-accent)] text-white'
                        : 'text-[var(--cc-text-secondary)] hover:bg-white/10 hover:text-[var(--cc-text)]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              {/* Recently used row */}
              {!searchQuery && activeCategory === 'All' && (
                <div>
                  <div className="text-[11px] font-medium text-[var(--cc-text-muted)] mb-2 px-1">
                    Recently Used
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recentTypes.map((rt) => (
                      <button
                        key={`recent-${rt}`}
                        type="button"
                        onClick={() => addComponent(rt)}
                        className="px-2 py-1 text-[11px] text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] bg-black/5 dark:bg-white/[0.04] hover:bg-white/10 border border-[var(--cc-border)] rounded-md transition-colors cursor-pointer"
                      >
                        {COMPONENT_CATALOG[rt].shortName}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Library items with real scaled physical SVG previews */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-[var(--cc-text-muted)] px-1">
                  Library · {filteredCatalog.length}
                </div>
                {filteredCatalog.map((spec) => (
                  <div
                    key={spec.type}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/cc-component', spec.type)}
                    className="group flex items-center gap-2.5 p-2 rounded-xl border border-transparent hover:border-[var(--cc-border-strong)] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-all cursor-grab active:cursor-grabbing"
                    onClick={() => addComponent(spec.type)}
                  >
                    <div className="w-12 h-9 rounded-lg bg-black/5 dark:bg-black/25 flex items-center justify-center shrink-0 p-1 overflow-hidden">
                      <svg
                        viewBox={`-8 -8 ${spec.width + 16} ${spec.height + 16}`}
                        className="w-full h-full"
                      >
                        <SharedSvgDefs />
                        <ComponentGraphic
                          component={{
                            id: `lib-${spec.type}`,
                            type: spec.type,
                            x: 0,
                            y: 0,
                            rotation: 0,
                            props: { resistance: 220, ledColor: 'red', voltage: 9, wiper: 0.5 },
                          }}
                        />
                      </svg>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-[var(--cc-text)] truncate">
                        {spec.shortName}
                      </div>
                      <div className="text-[11px] text-[var(--cc-text-muted)] truncate">
                        {spec.category}
                      </div>
                    </div>
                    <button
                      type="button"
                      title={`Inspect ${spec.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onInspectType(spec.type);
                      }}
                      className="p-1.5 rounded-md opacity-60 group-hover:opacity-100 text-[var(--cc-text-secondary)] hover:text-[var(--cc-accent)] hover:bg-white/10 transition-all cursor-pointer"
                    >
                      <Info className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </GlassSurface>
        )}

        {/* CENTER — Circuit Building Canvas + Bottom Panel */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
          <div
            className="flex-1 relative overflow-hidden cc-dot-grid"
            style={{ backgroundSize: `${22 * zoom}px ${22 * zoom}px` }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDropOnCanvas}
          >
            {/* Subtle top-left active action toast */}
            {wireMessage && (
              <div className="absolute top-3 left-3 z-20 px-3 py-1.5 rounded-lg liquid-glass-elevated text-xs text-[var(--cc-text)] pointer-events-none">
                {wireMessage}
              </div>
            )}

            {/* Empty canvas prompt */}
            {circuit.components.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none p-6">
                <div className="text-center max-w-sm">
                  <p className="text-sm font-semibold text-[var(--cc-text)]">Ready to build your circuit</p>
                  <p className="text-xs text-[var(--cc-text-muted)] mt-1">
                    Click or drag components from the left library onto the grid, then click any pin to draw jumper wires.
                  </p>
                </div>
              </div>
            )}

            {/* Main SVG Interactive Circuit Canvas */}
            <svg
              ref={svgRef}
              className="w-full h-full touch-none select-none"
              style={{
                cursor: dragState?.kind === 'pan' ? 'grabbing' : pendingWire || tool === 'wire' ? 'crosshair' : 'default',
              }}
              onPointerDown={handleSvgPointerDown}
              onPointerMove={handleSvgPointerMove}
              onPointerUp={handleSvgPointerUp}
              onWheel={handleWheel}
            >
              <SharedSvgDefs />

              <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                {/* Placed Electronic Components */}
                {circuit.components.map((comp) => {
                  const spec = COMPONENT_CATALOG[comp.type];
                  const isSelected = selectedCompId === comp.id;
                  const runtime = simulation.componentStates[comp.id];
                  const cx = spec.width / 2;
                  const cy = spec.height / 2;
                  return (
                    <g
                      key={comp.id}
                      transform={`translate(${comp.x}, ${comp.y}) rotate(${comp.rotation}, ${cx}, ${cy})`}
                      onPointerDown={(e) => {
                        if (tool === 'wire' || pendingWire) return;
                        e.stopPropagation();
                        setSelectedCompId(comp.id);
                        setSelectedWireId(null);
                        setDragState({
                          kind: 'comp',
                          id: comp.id,
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          origX: comp.x,
                          origY: comp.y,
                          moved: false,
                        });
                      }}
                      className={tool === 'wire' ? '' : 'cursor-move'}
                    >
                      {/* Selection outline */}
                      {isSelected && (
                        <rect
                          x="-6"
                          y="-6"
                          width={spec.width + 12}
                          height={spec.height + 12}
                          rx="10"
                          fill="rgba(59,130,246,0.06)"
                          stroke="#3b82f6"
                          strokeWidth="1.5"
                          strokeDasharray="5 3"
                          pointerEvents="none"
                        />
                      )}

                      <ComponentGraphic
                        component={comp}
                        runtime={runtime}
                        arduinoPin13High={arduinoPin13High}
                        arduinoPowered={simRunning}
                        highlightedBreadboardNet={
                          hoveredPin?.compId === comp.id ? hoveredPin.net || null : null
                        }
                        interactive
                        onQuickToggle={handleQuickToggle}
                      />

                      {/* Physical Selectable Pin Hit Targets */}
                      {spec.pins.map((p) => {
                        const isHov = hoveredPin?.compId === comp.id && hoveredPin.pinId === p.id;
                        const isOrigin = pendingWire?.fromCompId === comp.id && pendingWire.fromPinId === p.id;
                        const hitR = comp.type === 'breadboard' ? 4.8 : 7.5;
                        return (
                          <g
                            key={p.id}
                            onMouseEnter={() =>
                              setHoveredPin({ compId: comp.id, pinId: p.id, label: p.label, net: p.internalNet })
                            }
                            onMouseLeave={() => setHoveredPin(null)}
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => handlePinClick(e, comp.id, p.id)}
                            className="cursor-crosshair"
                          >
                            <circle
                              cx={p.x}
                              cy={p.y}
                              r={hitR}
                              fill={
                                isOrigin
                                  ? '#2563eb'
                                  : isHov
                                    ? 'rgba(59, 130, 246, 0.35)'
                                    : 'transparent'
                              }
                              stroke={
                                isOrigin
                                  ? '#bfdbfe'
                                  : isHov || pendingWire
                                    ? '#3b82f6'
                                    : 'transparent'
                              }
                              strokeWidth={isHov || isOrigin ? 1.8 : 0.8}
                              strokeOpacity={isHov || isOrigin ? 1 : comp.type === 'breadboard' ? 0.25 : 0.55}
                            />
                          </g>
                        );
                      })}
                    </g>
                  );
                })}

                {/* Real Jumper Wires terminating strictly at pin world centers */}
                {circuit.wires.map((wire) => {
                  const fromComp = circuit.components.find((c) => c.id === wire.fromCompId);
                  const toComp = circuit.components.find((c) => c.id === wire.toCompId);
                  if (!fromComp || !toComp) return null;
                  const p1 = getPinWorldPosition(fromComp, wire.fromPinId);
                  const p2 = getPinWorldPosition(toComp, wire.toPinId);
                  if (!p1 || !p2) return null;

                  const d = buildWirePath(p1.x, p1.y, p2.x, p2.y, wire.style || wireStyle);
                  const isSel = selectedWireId === wire.id;
                  const currentA = simulation.wireCurrents[wire.id] ?? 0;
                  const flowing = showCurrentFlow && simRunning && currentA > 0.0005;

                  return (
                    <g
                      key={wire.id}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setSelectedWireId(wire.id);
                        setSelectedCompId(null);
                      }}
                      className="cursor-pointer"
                    >
                      {/* Wide invisible hit target */}
                      <path d={d} fill="none" stroke="transparent" strokeWidth="14" />
                      {/* Outer shadow/selection halo */}
                      {isSel && (
                        <path d={d} fill="none" stroke="#60a5fa" strokeWidth="7.5" strokeLinecap="round" opacity="0.55" />
                      )}
                      {/* Actual insulated jumper wire */}
                      <path
                        d={d}
                        fill="none"
                        stroke={wire.color}
                        strokeWidth={isSel ? 4.2 : 3.4}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {/* Specular insulation edge highlight */}
                      <path
                        d={d}
                        fill="none"
                        stroke="rgba(255,255,255,0.28)"
                        strokeWidth="1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        pointerEvents="none"
                      />
                      {/* Animated current flow dashes when energized */}
                      {flowing && (
                        <path
                          d={d}
                          fill="none"
                          stroke="#e0f2fe"
                          strokeWidth="1.8"
                          strokeDasharray="4 20"
                          strokeLinecap="round"
                          className="cc-wire-flow"
                          pointerEvents="none"
                        />
                      )}
                      {/* Metal crimp ferrules snapped at exact pin terminals */}
                      <circle cx={p1.x} cy={p1.y} r="3.4" fill={wire.color} stroke="#0f1114" strokeWidth="1" />
                      <circle cx={p2.x} cy={p2.y} r="3.4" fill={wire.color} stroke="#0f1114" strokeWidth="1" />
                    </g>
                  );
                })}

                {/* Live Dragging Wire Preview following cursor */}
                {pendingFromPos && pendingWire && (
                  <g pointerEvents="none">
                    <path
                      d={buildWirePath(
                        pendingFromPos.x,
                        pendingFromPos.y,
                        cursorWorld.x,
                        cursorWorld.y,
                        wireStyle
                      )}
                      fill="none"
                      stroke={pendingWire.color}
                      strokeWidth="3.2"
                      strokeDasharray="6 4"
                      strokeLinecap="round"
                      opacity="0.92"
                    />
                    <circle cx={pendingFromPos.x} cy={pendingFromPos.y} r="5" fill={pendingWire.color} />
                    <circle cx={cursorWorld.x} cy={cursorWorld.y} r="4" fill="#60a5fa" />
                  </g>
                )}
              </g>
            </svg>

            {/* Floating Pin Hover Readout */}
            {hoveredPin && (
              <div className="absolute bottom-3 left-3 z-20 px-2.5 py-1 rounded-lg liquid-glass-elevated text-[11px] font-mono text-[var(--cc-text)] pointer-events-none">
                {COMPONENT_CATALOG[circuit.components.find((c) => c.id === hoveredPin.compId)?.type || 'led'].shortName}
                {' · '}
                <span className="text-[var(--cc-accent)] font-semibold">{hoveredPin.label}</span>
                {simulation.pinStates[`${hoveredPin.compId}:${hoveredPin.pinId}`]?.voltageV != null && (
                  <span className="ml-2 text-[var(--cc-text-secondary)]">
                    {simulation.pinStates[`${hoveredPin.compId}:${hoveredPin.pinId}`].voltageV!.toFixed(2)} V
                  </span>
                )}
              </div>
            )}

            {/* Quiet Bottom-Right Live Summary */}
            <div className="absolute bottom-3 right-3 z-20 px-3 py-1 rounded-lg liquid-glass-clear text-[11px] font-mono tabular-nums text-[var(--cc-text-secondary)] pointer-events-none flex items-center gap-3">
              <span>{simulation.totalCurrentMa.toFixed(1)} mA</span>
              <span aria-hidden="true">·</span>
              <span>{simulation.totalPowerMw.toFixed(1)} mW</span>
              <span aria-hidden="true">·</span>
              <span className={errorCount > 0 ? 'text-red-400' : warningCount > 0 ? 'text-amber-400' : 'text-emerald-400'}>
                {errorCount > 0 ? `${errorCount} error` : warningCount > 0 ? `${warningCount} warning` : 'Valid'}
              </span>
            </div>
          </div>

          {/* BOTTOM PANEL — Console, Measurements, Diagnostics */}
          {bottomOpen && (
            <GlassSurface
              variant="default"
              className="h-[190px] shrink-0 border-x-0 border-b-0 flex flex-col overflow-hidden"
            >
              <div className="flex items-center justify-between px-4 py-1.5 border-b border-[var(--cc-border)]">
                <div className="flex items-center gap-1">
                  {(['diagnostics', 'measurements', 'console'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setBottomTab(tab)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer whitespace-nowrap ${
                        bottomTab === tab
                          ? 'bg-[var(--cc-accent-soft)] text-[var(--cc-accent)]'
                          : 'text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)]'
                      }`}
                    >
                      {tab}
                      {tab === 'diagnostics' && errorCount > 0 ? ` (${errorCount})` : ''}
                    </button>
                  ))}
                </div>
                {bottomTab === 'console' && (
                  <button
                    type="button"
                    onClick={onClearSerial}
                    className="text-[11px] text-[var(--cc-text-muted)] hover:text-[var(--cc-text)] cursor-pointer"
                  >
                    Clear Output
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-3 text-xs">
                {bottomTab === 'diagnostics' && (
                  <div className="space-y-2">
                    {simulation.diagnostics.length === 0 ? (
                      <div className="flex items-center gap-2 text-emerald-400">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>Circuit evaluated cleanly with no electrical faults or short circuits.</span>
                      </div>
                    ) : (
                      simulation.diagnostics.map((d) => (
                        <div
                          key={d.id}
                          className="flex items-start gap-2.5 p-2 rounded-lg border border-[var(--cc-border)] bg-black/[0.03] dark:bg-white/[0.02]"
                        >
                          {d.severity === 'error' ? (
                            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                          ) : d.severity === 'warning' ? (
                            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          ) : (
                            <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                          )}
                          <div>
                            <div className="font-semibold text-[var(--cc-text)]">{d.title}</div>
                            <p className="text-[var(--cc-text-secondary)] mt-0.5 leading-relaxed">{d.message}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {bottomTab === 'measurements' && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left font-mono text-[11px] tabular-nums">
                      <thead>
                        <tr className="border-b border-[var(--cc-border)] text-[var(--cc-text-muted)]">
                          <th className="py-1.5 pr-4 font-sans font-medium">Component</th>
                          <th className="py-1.5 pr-4 font-sans font-medium text-right">Voltage</th>
                          <th className="py-1.5 pr-4 font-sans font-medium text-right">Current</th>
                          <th className="py-1.5 pr-4 font-sans font-medium text-right">Power</th>
                          <th className="py-1.5 font-sans font-medium">State</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--cc-border)]">
                        {circuit.components.map((comp) => {
                          const rt = simulation.componentStates[comp.id];
                          if (!rt) return null;
                          return (
                            <tr key={comp.id} className="hover:bg-white/[0.03]">
                              <td className="py-1.5 pr-4 font-sans text-[var(--cc-text)]">
                                {COMPONENT_CATALOG[comp.type].shortName}
                                <span className="text-[var(--cc-text-muted)] ml-1.5 font-mono text-[10px]">
                                  {comp.id.slice(-4)}
                                </span>
                              </td>
                              <td className="py-1.5 pr-4 text-right text-[var(--cc-text-secondary)]">
                                {rt.voltageV.toFixed(2)} V
                              </td>
                              <td className="py-1.5 pr-4 text-right text-[var(--cc-text-secondary)]">
                                {(rt.currentA * 1000).toFixed(2)} mA
                              </td>
                              <td className="py-1.5 pr-4 text-right text-[var(--cc-text-secondary)]">
                                {(rt.powerW * 1000).toFixed(2)} mW
                              </td>
                              <td className="py-1.5 font-sans text-[var(--cc-text-muted)]">
                                {rt.burned
                                  ? 'Burned (Overcurrent)'
                                  : rt.brightness !== undefined
                                    ? `${Math.round(rt.brightness * 100)}% lit`
                                    : rt.echoUs !== undefined && rt.active
                                      ? `Echo ${rt.echoUs} µs`
                                      : rt.servoAngle !== undefined
                                        ? `${rt.servoAngle}°`
                                        : rt.active
                                          ? 'Active'
                                          : 'Idle'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {bottomTab === 'console' && (
                  <div className="font-mono text-[11px] space-y-1 text-[var(--cc-text-secondary)]">
                    {serialLog.length === 0 ? (
                      <div className="text-[var(--cc-text-muted)]">
                        Serial Monitor output appears here when running an Arduino sketch.
                      </div>
                    ) : (
                      serialLog.map((line, i) => (
                        <div key={i} className="leading-relaxed">
                          <span className="text-[var(--cc-text-muted)] mr-2">{String(i + 1).padStart(3, '0')}</span>
                          {line}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </GlassSurface>
          )}
        </div>

        {/* RIGHT SIDEBAR — Selected Component / Wire Properties */}
        {rightOpen && (
          <GlassSurface
            variant="default"
            className="w-[272px] shrink-0 border-y-0 border-r-0 flex flex-col overflow-hidden z-20 max-md:absolute max-md:inset-y-0 max-md:right-0 max-md:shadow-2xl"
          >
            <div className="px-4 py-3 border-b border-[var(--cc-border)] flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[var(--cc-text)]">Inspector</h3>
              {(selectedComp || selectedWire) && (
                <div className="flex items-center gap-1">
                  {selectedComp && (
                    <button
                      type="button"
                      onClick={rotateSelected}
                      title="Rotate 90° (R)"
                      className="p-1.5 rounded-md text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={deleteSelected}
                    title="Delete (Del)"
                    className="p-1.5 rounded-md text-red-400 hover:bg-red-500/15 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
              {selectedComp ? (
                <>
                  <div>
                    <div className="text-[11px] text-[var(--cc-text-muted)]">
                      {COMPONENT_CATALOG[selectedComp.type].category}
                    </div>
                    <div className="text-sm font-semibold text-[var(--cc-text)] mt-0.5">
                      {COMPONENT_CATALOG[selectedComp.type].name}
                    </div>
                    <button
                      type="button"
                      onClick={() => onInspectType(selectedComp.type)}
                      className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--cc-accent)] hover:underline cursor-pointer"
                    >
                      <Info className="w-3.5 h-3.5" />
                      Open Full Component Sheet
                    </button>
                  </div>

                  {/* Dynamic Editable Properties */}
                  <div className="space-y-3 pt-3 border-t border-[var(--cc-border)]">
                    {selectedComp.type === 'resistor' && (
                      <div>
                        <div className="flex justify-between mb-1">
                          <span className="text-[var(--cc-text-secondary)]">Resistance</span>
                          <span className="font-mono text-[var(--cc-text)]">
                            {formatResistance(selectedComp.props.resistance ?? 220)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="10"
                          max="10000"
                          step="10"
                          value={selectedComp.props.resistance ?? 220}
                          onChange={(e) => updateCompProp(selectedComp.id, { resistance: Number(e.target.value) })}
                          className="w-full accent-blue-500"
                        />
                        <div className="flex flex-wrap gap-1 mt-2">
                          {[100, 220, 330, 470, 1000, 10000].map((val) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() => updateCompProp(selectedComp.id, { resistance: val })}
                              className="px-2 py-0.5 rounded border border-[var(--cc-border)] font-mono text-[10px] text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 cursor-pointer"
                            >
                              {formatResistance(val)}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {selectedComp.type === 'led' && (
                      <div>
                        <div className="text-[var(--cc-text-secondary)] mb-2">LED Color</div>
                        <div className="flex items-center gap-2">
                          {(Object.keys(LED_COLORS) as Array<keyof typeof LED_COLORS>).map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => updateCompProp(selectedComp.id, { ledColor: c })}
                              className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                                (selectedComp.props.ledColor ?? 'red') === c
                                  ? 'scale-110 border-white'
                                  : 'border-transparent opacity-70 hover:opacity-100'
                              }`}
                              style={{ backgroundColor: LED_COLORS[c].fill }}
                              title={c}
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {selectedComp.type === 'battery' && (
                      <div>
                        <div className="flex justify-between mb-1">
                          <span className="text-[var(--cc-text-secondary)]">Supply Voltage</span>
                          <span className="font-mono text-[var(--cc-text)]">
                            {(selectedComp.props.voltage ?? 9).toFixed(1)} V
                          </span>
                        </div>
                        <input
                          type="range"
                          min="1.5"
                          max="12"
                          step="0.5"
                          value={selectedComp.props.voltage ?? 9}
                          onChange={(e) => updateCompProp(selectedComp.id, { voltage: Number(e.target.value) })}
                          className="w-full accent-blue-500"
                        />
                      </div>
                    )}

                    {selectedComp.type === 'hc_sr04' && (
                      <div>
                        <div className="flex justify-between mb-1">
                          <span className="text-[var(--cc-text-secondary)]">Target Distance</span>
                          <span className="font-mono text-[var(--cc-text)]">
                            {selectedComp.props.distanceCm ?? 42} cm
                          </span>
                        </div>
                        <input
                          type="range"
                          min="2"
                          max="250"
                          value={selectedComp.props.distanceCm ?? 42}
                          onChange={(e) => updateCompProp(selectedComp.id, { distanceCm: Number(e.target.value) })}
                          className="w-full accent-blue-500"
                        />
                        <div className="text-[11px] font-mono text-[var(--cc-text-muted)] mt-1">
                          Echo pulse: {Math.round((selectedComp.props.distanceCm ?? 42) * 58)} µs
                        </div>
                      </div>
                    )}

                    {selectedComp.type === 'potentiometer' && (
                      <div>
                        <div className="flex justify-between mb-1">
                          <span className="text-[var(--cc-text-secondary)]">Wiper Position</span>
                          <span className="font-mono text-[var(--cc-text)]">
                            {Math.round((selectedComp.props.wiper ?? 0.5) * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={Math.round((selectedComp.props.wiper ?? 0.5) * 100)}
                          onChange={(e) => updateCompProp(selectedComp.id, { wiper: Number(e.target.value) / 100 })}
                          className="w-full accent-blue-500"
                        />
                      </div>
                    )}

                    {selectedComp.type === 'ldr' && (
                      <div>
                        <div className="flex justify-between mb-1">
                          <span className="text-[var(--cc-text-secondary)]">Ambient Light</span>
                          <span className="font-mono text-[var(--cc-text)]">
                            {selectedComp.props.lux ?? 300} lux
                          </span>
                        </div>
                        <input
                          type="range"
                          min="10"
                          max="1000"
                          step="10"
                          value={selectedComp.props.lux ?? 300}
                          onChange={(e) => updateCompProp(selectedComp.id, { lux: Number(e.target.value) })}
                          className="w-full accent-blue-500"
                        />
                      </div>
                    )}

                    {selectedComp.type === 'servo' && (
                      <div>
                        <div className="flex justify-between mb-1">
                          <span className="text-[var(--cc-text-secondary)]">Manual Angle</span>
                          <span className="font-mono text-[var(--cc-text)]">
                            {selectedComp.props.servoAngle ?? 90}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="180"
                          value={selectedComp.props.servoAngle ?? 90}
                          onChange={(e) => updateCompProp(selectedComp.id, { servoAngle: Number(e.target.value) })}
                          className="w-full accent-blue-500"
                        />
                      </div>
                    )}

                    {selectedComp.type === 'pushbutton' && (
                      <button
                        type="button"
                        onClick={() => handleQuickToggle(selectedComp)}
                        className="w-full py-2 rounded-lg text-xs font-semibold bg-[var(--cc-accent)] text-white cursor-pointer"
                      >
                        {selectedComp.props.pressed ? 'Release Button' : 'Press & Hold Button'}
                      </button>
                    )}

                    {selectedComp.type === 'switch' && (
                      <button
                        type="button"
                        onClick={() => handleQuickToggle(selectedComp)}
                        className="w-full py-2 rounded-lg text-xs font-semibold bg-[var(--cc-accent)] text-white cursor-pointer"
                      >
                        Toggle to Position {(selectedComp.props.switchPos ?? 'A') === 'A' ? 'B' : 'A'}
                      </button>
                    )}
                  </div>

                  {/* Live Electrical Summary */}
                  {simulation.componentStates[selectedComp.id] && (
                    <div className="pt-3 border-t border-[var(--cc-border)] space-y-1.5 font-mono text-[11px] tabular-nums">
                      <div className="font-sans text-[11px] font-medium text-[var(--cc-text-muted)] mb-1">
                        Live Readout
                      </div>
                      <div className="flex justify-between">
                        <span className="font-sans text-[var(--cc-text-secondary)]">Voltage</span>
                        <span className="text-[var(--cc-text)]">
                          {simulation.componentStates[selectedComp.id].voltageV.toFixed(2)} V
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-sans text-[var(--cc-text-secondary)]">Current</span>
                        <span className="text-[var(--cc-text)]">
                          {(simulation.componentStates[selectedComp.id].currentA * 1000).toFixed(2)} mA
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-sans text-[var(--cc-text-secondary)]">Power</span>
                        <span className="text-[var(--cc-text)]">
                          {(simulation.componentStates[selectedComp.id].powerW * 1000).toFixed(2)} mW
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Pin voltages list (truncated for breadboard) */}
                  {selectedComp.type !== 'breadboard' && (
                    <div className="pt-3 border-t border-[var(--cc-border)]">
                      <div className="text-[11px] font-medium text-[var(--cc-text-muted)] mb-2">
                        Pins ({COMPONENT_CATALOG[selectedComp.type].pins.length})
                      </div>
                      <div className="space-y-1 max-h-56 overflow-y-auto">
                        {COMPONENT_CATALOG[selectedComp.type].pins.map((p) => {
                          const ps = simulation.pinStates[`${selectedComp.id}:${p.id}`];
                          return (
                            <div
                              key={p.id}
                              className="flex items-center justify-between py-1 px-2 rounded hover:bg-white/[0.04]"
                            >
                              <span className="font-mono text-[11px] text-[var(--cc-text)]">{p.label}</span>
                              <span className="font-mono text-[10px] text-[var(--cc-text-secondary)] tabular-nums">
                                {ps?.voltageV != null ? `${ps.voltageV.toFixed(2)} V` : '—'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              ) : selectedWire ? (
                <div className="space-y-4">
                  <div>
                    <div className="text-[11px] text-[var(--cc-text-muted)]">Jumper Wire</div>
                    <div className="text-sm font-semibold text-[var(--cc-text)] mt-0.5 font-mono">
                      {selectedWire.fromPinId} → {selectedWire.toPinId}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--cc-text-secondary)] mb-2">Insulation Color</div>
                    <div className="flex flex-wrap gap-2">
                      {WIRE_COLORS.map((wc) => (
                        <button
                          key={wc.value}
                          type="button"
                          onClick={() =>
                            onCircuitChange(
                              {
                                ...circuit,
                                wires: circuit.wires.map((w) =>
                                  w.id === selectedWire.id ? { ...w, color: wc.value } : w
                                ),
                              },
                              true
                            )
                          }
                          className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                            selectedWire.color === wc.value ? 'border-white scale-110' : 'border-transparent opacity-80'
                          }`}
                          style={{ backgroundColor: wc.value }}
                          title={wc.name}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="pt-3 border-t border-[var(--cc-border)] font-mono text-[11px] tabular-nums">
                    <div className="flex justify-between">
                      <span className="font-sans text-[var(--cc-text-secondary)]">Est. Current</span>
                      <span className="text-[var(--cc-text)]">
                        {((simulation.wireCurrents[selectedWire.id] ?? 0) * 1000).toFixed(2)} mA
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 text-[var(--cc-text-muted)]">
                  <p className="leading-relaxed">
                    Click any component or jumper wire on the canvas to inspect electrical values, pinout voltages, and editable properties.
                  </p>
                  <div className="pt-3 border-t border-[var(--cc-border)] space-y-1.5 text-[11px]">
                    <div className="text-[var(--cc-text-secondary)] font-medium mb-1">Quick Shortcuts</div>
                    <div className="flex justify-between"><span>Rotate part</span><span className="font-mono">R</span></div>
                    <div className="flex justify-between"><span>Delete selection</span><span className="font-mono">Del</span></div>
                    <div className="flex justify-between"><span>Cancel wire</span><span className="font-mono">Esc</span></div>
                    <div className="flex justify-between"><span>Undo / Redo</span><span className="font-mono">Ctrl+Z</span></div>
                  </div>
                </div>
              )}
            </div>
          </GlassSurface>
        )}
      </div>
    </div>
  );
};
