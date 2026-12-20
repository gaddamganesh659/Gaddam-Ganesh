import type {
  CircuitData,
  ComponentRuntimeState,
  DiagnosticIssue,
  PinRuntimeState,
  SimulationResult,
} from '../types/circuit';
import { COMPONENT_CATALOG, getLdrResistance, LED_COLORS } from './catalog';

class UnionFind {
  private parent = new Map<string, string>();

  add(key: string) {
    if (!this.parent.has(key)) this.parent.set(key, key);
  }

  find(key: string): string {
    this.add(key);
    let root = key;
    while (this.parent.get(root) !== root) {
      root = this.parent.get(root)!;
    }
    let curr = key;
    while (this.parent.get(curr) !== root) {
      const next = this.parent.get(curr)!;
      this.parent.set(curr, root);
      curr = next;
    }
    return root;
  }

  union(a: string, b: string) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
}

interface ConductanceBranch {
  netA: string;
  netB: string;
  g: number; // 1 / R (Siemens)
  vOffset?: number; // For piecewise-linear diode/LED Vf drop: I = (Va - Vb - vOffset) / rDyn
}

/**
 * Gaussian elimination linear solver for Modified Nodal Analysis (A * x = b).
 */
function solveLinearSystem(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(M[r][col]);
      if (val > maxAbs) {
        maxAbs = val;
        pivotRow = r;
      }
    }
    if (maxAbs < 1e-12) continue;
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }
    const diag = M[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = M[r][col] / diag;
      if (factor === 0) continue;
      for (let c = col; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    if (Math.abs(M[r][r]) < 1e-12) {
      x[r] = 0;
      continue;
    }
    let sum = M[r][n];
    for (let c = r + 1; c < n; c++) {
      sum -= M[r][c] * x[c];
    }
    x[r] = sum / M[r][r];
  }
  return x;
}

/**
 * Real electrical DC / piecewise-linear Modified Nodal Analysis (MNA) circuit simulator.
 * Evaluates actual breadboard internal strips, jumper wires, voltage sources, resistors,
 * LEDs (forward voltage & burnout), switches, potentiometers, LDRs, buzzers, transistors,
 * diodes, capacitors, servos, and HC-SR04 ultrasonic sensors.
 */
export function evaluateCircuit(
  circuit: CircuitData,
  arduinoPins: Record<string, { mode: 'INPUT' | 'OUTPUT'; value: number }> = {},
  prevCapVoltages: Record<string, number> = {},
  running = true,
  dtSec = 0.08
): SimulationResult {
  const uf = new UnionFind();
  const diagnostics: DiagnosticIssue[] = [];
  const pinKey = (cId: string, pId: string) => `${cId}:${pId}`;

  // 1. Register all pins & apply internal physical conductivity (breadboard strips, Arduino GNDs, switches)
  for (const comp of circuit.components) {
    const spec = COMPONENT_CATALOG[comp.type];
    if (!spec) continue;
    for (const pin of spec.pins) {
      const k = pinKey(comp.id, pin.id);
      uf.add(k);
      if (pin.internalNet) {
        uf.union(k, `internal:${comp.id}:${pin.internalNet}`);
      }
    }
    if (comp.type === 'arduino_uno') {
      // All GND headers on Arduino Uno are physically bonded together on PCB ground plane
      uf.union(pinKey(comp.id, 'GND_T'), pinKey(comp.id, 'GND_B1'));
      uf.union(pinKey(comp.id, 'GND_B1'), pinKey(comp.id, 'GND_B2'));
    } else if (comp.type === 'pushbutton' && comp.props.pressed) {
      uf.union(pinKey(comp.id, 'T1'), pinKey(comp.id, 'T2'));
    } else if (comp.type === 'switch') {
      if ((comp.props.switchPos ?? 'A') === 'A') {
        uf.union(pinKey(comp.id, 'COM'), pinKey(comp.id, 'A'));
      } else {
        uf.union(pinKey(comp.id, 'COM'), pinKey(comp.id, 'B'));
      }
    }
  }

  // 2. Union all jumper wires
  for (const wire of circuit.wires) {
    uf.union(pinKey(wire.fromCompId, wire.fromPinId), pinKey(wire.toCompId, wire.toPinId));
  }

  // Map every pin to its resolved electrical net ID
  const pinToNet: Record<string, string> = {};
  for (const comp of circuit.components) {
    const spec = COMPONENT_CATALOG[comp.type];
    if (!spec) continue;
    for (const pin of spec.pins) {
      const k = pinKey(comp.id, pin.id);
      pinToNet[k] = uf.find(k);
    }
  }

  // 3. Collect ideal voltage sources (fixed potential nets)
  const fixedNets = new Map<string, number>();
  const sourceDescriptions = new Map<string, string>();
  let shortCircuitDetected = false;

  const setFixed = (netId: string, voltage: number, desc: string, compId?: string) => {
    if (fixedNets.has(netId)) {
      const existing = fixedNets.get(netId)!;
      if (Math.abs(existing - voltage) > 0.8) {
        shortCircuitDetected = true;
        diagnostics.push({
          id: `short-${netId}-${compId || 'sys'}`,
          severity: 'error',
          title: 'Short Circuit Detected',
          message: `Direct zero-resistance connection between ${existing.toFixed(1)} V (${sourceDescriptions.get(netId)}) and ${voltage.toFixed(1)} V (${desc}). Add a resistive load or disconnect the conflicting wire.`,
          componentId: compId,
        });
      }
      return;
    }
    fixedNets.set(netId, voltage);
    sourceDescriptions.set(netId, desc);
  };

  for (const comp of circuit.components) {
    if (comp.type === 'battery') {
      const v = comp.props.voltage ?? 9;
      setFixed(pinToNet[pinKey(comp.id, 'NEG')], 0, `${comp.props.label || 'Battery'} (−)`, comp.id);
      setFixed(pinToNet[pinKey(comp.id, 'POS')], v, `${comp.props.label || 'Battery'} (+${v}V)`, comp.id);
    } else if (comp.type === 'arduino_uno') {
      setFixed(pinToNet[pinKey(comp.id, 'GND_B1')], 0, 'Arduino GND', comp.id);
      setFixed(pinToNet[pinKey(comp.id, '5V')], 5, 'Arduino 5V', comp.id);
      setFixed(pinToNet[pinKey(comp.id, '3V3')], 3.3, 'Arduino 3.3V', comp.id);
      // Drive digital OUTPUT pins from live Arduino runtime
      for (const [dPin, state] of Object.entries(arduinoPins)) {
        const key = pinKey(comp.id, dPin);
        if (pinToNet[key] && state.mode === 'OUTPUT') {
          const outV = (Math.max(0, Math.min(255, state.value)) / 255) * 5;
          setFixed(pinToNet[key], outV, `Arduino ${dPin}`, comp.id);
        }
      }
    }
  }

  // Track nonlinear conducting states across iterations
  const ledOn = new Map<string, boolean>();
  const diodeOn = new Map<string, boolean>();
  const transistorOn = new Map<string, boolean>();
  let netVoltages: Record<string, number> = {};

  // Solve nonlinear network using iterative piecewise-linear relaxation
  const maxIter = 8;
  for (let iter = 0; iter < maxIter; iter++) {
    const branches: ConductanceBranch[] = [];
    const freeNetSet = new Set<string>();

    const registerNet = (n: string) => {
      if (!fixedNets.has(n)) freeNetSet.add(n);
    };

    for (const comp of circuit.components) {
      if (comp.type === 'resistor') {
        const a = pinToNet[pinKey(comp.id, 'T1')];
        const b = pinToNet[pinKey(comp.id, 'T2')];
        const r = Math.max(1, comp.props.resistance ?? 220);
        registerNet(a); registerNet(b);
        branches.push({ netA: a, netB: b, g: 1 / r });
      } else if (comp.type === 'ldr') {
        const a = pinToNet[pinKey(comp.id, 'T1')];
        const b = pinToNet[pinKey(comp.id, 'T2')];
        const r = getLdrResistance(comp.props.lux ?? 300);
        registerNet(a); registerNet(b);
        branches.push({ netA: a, netB: b, g: 1 / r });
      } else if (comp.type === 'potentiometer') {
        const a = pinToNet[pinKey(comp.id, 'VCC')];
        const w = pinToNet[pinKey(comp.id, 'WIPER')];
        const b = pinToNet[pinKey(comp.id, 'GND')];
        const totalR = Math.max(100, comp.props.resistance ?? 10000);
        const pos = Math.max(0.01, Math.min(0.99, comp.props.wiper ?? 0.5));
        registerNet(a); registerNet(w); registerNet(b);
        branches.push({ netA: a, netB: w, g: 1 / (totalR * (1 - pos)) });
        branches.push({ netA: w, netB: b, g: 1 / (totalR * pos) });
      } else if (comp.type === 'buzzer') {
        const a = pinToNet[pinKey(comp.id, 'POS')];
        const b = pinToNet[pinKey(comp.id, 'NEG')];
        registerNet(a); registerNet(b);
        branches.push({ netA: a, netB: b, g: 1 / 200 });
      } else if (comp.type === 'led') {
        const a = pinToNet[pinKey(comp.id, 'A')];
        const k = pinToNet[pinKey(comp.id, 'K')];
        const vf = LED_COLORS[comp.props.ledColor ?? 'red'].vf;
        registerNet(a); registerNet(k);
        if (ledOn.get(comp.id)) {
          // Conducting: dynamic resistance ~18 ohms + Vf offset
          branches.push({ netA: a, netB: k, g: 1 / 18, vOffset: vf });
        } else {
          // Very high reverse/off leakage resistance
          branches.push({ netA: a, netB: k, g: 1e-7 });
        }
      } else if (comp.type === 'diode') {
        const a = pinToNet[pinKey(comp.id, 'A')];
        const k = pinToNet[pinKey(comp.id, 'K')];
        registerNet(a); registerNet(k);
        if (diodeOn.get(comp.id)) {
          branches.push({ netA: a, netB: k, g: 1 / 5, vOffset: 0.7 });
        } else {
          branches.push({ netA: a, netB: k, g: 1e-7 });
        }
      } else if (comp.type === 'transistor_npn') {
        const b = pinToNet[pinKey(comp.id, 'B')];
        const c = pinToNet[pinKey(comp.id, 'C')];
        const e = pinToNet[pinKey(comp.id, 'E')];
        registerNet(b); registerNet(c); registerNet(e);
        // Base-emitter junction input impedance
        branches.push({ netA: b, netB: e, g: 1 / 2200 });
        if (transistorOn.get(comp.id)) {
          branches.push({ netA: c, netB: e, g: 1 / 2.5 });
        } else {
          branches.push({ netA: c, netB: e, g: 1e-7 });
        }
      } else if (comp.type === 'hc_sr04') {
        const vcc = pinToNet[pinKey(comp.id, 'VCC')];
        const gnd = pinToNet[pinKey(comp.id, 'GND')];
        registerNet(vcc); registerNet(gnd);
        branches.push({ netA: vcc, netB: gnd, g: 1 / 333 }); // ~15mA @ 5V
      } else if (comp.type === 'servo') {
        const vcc = pinToNet[pinKey(comp.id, 'VCC')];
        const gnd = pinToNet[pinKey(comp.id, 'GND')];
        registerNet(vcc); registerNet(gnd);
        branches.push({ netA: vcc, netB: gnd, g: 1 / 50 }); // idle/active servo draw
      } else if (comp.type === 'capacitor') {
        const p = pinToNet[pinKey(comp.id, 'POS')];
        const n = pinToNet[pinKey(comp.id, 'NEG')];
        registerNet(p); registerNet(n);
        const capV = prevCapVoltages[comp.id] ?? 0;
        // Companion resistor model for RC step (large resistance for DC steady state)
        branches.push({ netA: p, netB: n, g: 1 / 10000, vOffset: capV });
      }
    }

    const freeNets = Array.from(freeNetSet);
    const idxMap = new Map<string, number>();
    freeNets.forEach((n, i) => idxMap.set(n, i));

    const n = freeNets.length;
    const G: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
    const I: number[] = new Array<number>(n).fill(0);

    // Subtle gmin to stabilize floating nodes
    for (let i = 0; i < n; i++) G[i][i] += 1e-9;

    for (const br of branches) {
      const iA = idxMap.get(br.netA);
      const iB = idxMap.get(br.netB);
      const vOff = br.vOffset ?? 0;

      if (iA !== undefined) {
        G[iA][iA] += br.g;
        if (iB !== undefined) G[iA][iB] -= br.g;
        else I[iA] += (fixedNets.get(br.netB) ?? 0) * br.g;
        if (vOff !== 0) I[iA] += vOff * br.g;
      }
      if (iB !== undefined) {
        G[iB][iB] += br.g;
        if (iA !== undefined) G[iB][iA] -= br.g;
        else I[iB] += (fixedNets.get(br.netA) ?? 0) * br.g;
        if (vOff !== 0) I[iB] -= vOff * br.g;
      }
    }

    const solved = n > 0 ? solveLinearSystem(G, I) : [];
    const nextVoltages: Record<string, number> = {};
    for (const [net, v] of fixedNets.entries()) nextVoltages[net] = v;
    freeNets.forEach((net, idx) => {
      nextVoltages[net] = solved ? solved[idx] : 0;
    });
    netVoltages = nextVoltages;

    // Update nonlinear states & check convergence
    let changed = false;
    for (const comp of circuit.components) {
      if (comp.type === 'led') {
        const va = netVoltages[pinToNet[pinKey(comp.id, 'A')]] ?? 0;
        const vk = netVoltages[pinToNet[pinKey(comp.id, 'K')]] ?? 0;
        const vf = LED_COLORS[comp.props.ledColor ?? 'red'].vf;
        const shouldConduct = va - vk >= vf - 0.05;
        if (Boolean(ledOn.get(comp.id)) !== shouldConduct) {
          ledOn.set(comp.id, shouldConduct);
          changed = true;
        }
      } else if (comp.type === 'diode') {
        const va = netVoltages[pinToNet[pinKey(comp.id, 'A')]] ?? 0;
        const vk = netVoltages[pinToNet[pinKey(comp.id, 'K')]] ?? 0;
        const shouldConduct = va - vk >= 0.65;
        if (Boolean(diodeOn.get(comp.id)) !== shouldConduct) {
          diodeOn.set(comp.id, shouldConduct);
          changed = true;
        }
      } else if (comp.type === 'transistor_npn') {
        const vb = netVoltages[pinToNet[pinKey(comp.id, 'B')]] ?? 0;
        const ve = netVoltages[pinToNet[pinKey(comp.id, 'E')]] ?? 0;
        const shouldConduct = vb - ve >= 0.65;
        if (Boolean(transistorOn.get(comp.id)) !== shouldConduct) {
          transistorOn.set(comp.id, shouldConduct);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  // 4. Compute per-component electrical metrics & diagnostics
  const componentStates: Record<string, ComponentRuntimeState> = {};
  const pinStates: Record<string, PinRuntimeState> = {};
  const wireCurrents: Record<string, number> = {};
  let totalCurrentA = 0;
  let totalPowerW = 0;

  for (const comp of circuit.components) {
    const spec = COMPONENT_CATALOG[comp.type];
    if (!spec) continue;
    for (const pin of spec.pins) {
      const k = pinKey(comp.id, pin.id);
      const net = pinToNet[k];
      const v = netVoltages[net];
      const ard = comp.type === 'arduino_uno' ? arduinoPins[pin.id] : undefined;
      pinStates[k] = {
        netId: net,
        voltageV: Number.isFinite(v) ? v : null,
        driven: ard?.mode === 'OUTPUT' ? (ard.value > 0 && ard.value < 255 ? 'PWM' : ard.value >= 255 ? 'HIGH' : 'LOW') : undefined,
        pwmDuty: ard?.mode === 'OUTPUT' ? ard.value / 255 : undefined,
      };
    }

    const vAt = (pid: string) => netVoltages[pinToNet[pinKey(comp.id, pid)]] ?? 0;

    if (comp.type === 'resistor') {
      const r = Math.max(1, comp.props.resistance ?? 220);
      const dv = Math.abs(vAt('T1') - vAt('T2'));
      const i = dv / r;
      const p = dv * i;
      componentStates[comp.id] = { currentA: i, voltageV: dv, powerW: p };
      totalPowerW += p;
    } else if (comp.type === 'ldr') {
      const r = getLdrResistance(comp.props.lux ?? 300);
      const dv = Math.abs(vAt('T1') - vAt('T2'));
      const i = dv / r;
      componentStates[comp.id] = { currentA: i, voltageV: dv, powerW: dv * i };
    } else if (comp.type === 'potentiometer') {
      const totalR = Math.max(100, comp.props.resistance ?? 10000);
      const dv = Math.abs(vAt('VCC') - vAt('GND'));
      const i = dv / totalR;
      componentStates[comp.id] = { currentA: i, voltageV: vAt('WIPER'), powerW: dv * i };
    } else if (comp.type === 'led') {
      const va = vAt('A');
      const vk = vAt('K');
      const dv = va - vk;
      const vf = LED_COLORS[comp.props.ledColor ?? 'red'].vf;
      const on = Boolean(ledOn.get(comp.id)) && dv > vf * 0.85;
      const i = on ? Math.max(0, (dv - vf) / 18) : 0;
      const burned = i > 0.032;
      const brightness = on && !burned ? Math.min(1, Math.max(0.08, i / 0.02)) : 0;
      componentStates[comp.id] = {
        currentA: i,
        voltageV: dv,
        powerW: Math.max(0, dv * i),
        brightness,
        burned,
      };
      if (burned) {
        diagnostics.push({
          id: `led-overcurrent-${comp.id}`,
          severity: 'error',
          title: 'LED Overcurrent Risk',
          message: `Current through ${comp.props.ledColor ?? 'red'} LED reached ${(i * 1000).toFixed(1)} mA (max 30 mA). Place a 220 Ω–470 Ω current-limiting resistor in series.`,
          componentId: comp.id,
        });
      } else if (dv < -0.5) {
        diagnostics.push({
          id: `led-reverse-${comp.id}`,
          severity: 'warning',
          title: 'LED Reverse Biased',
          message: `Cathode (−) voltage exceeds Anode (+) by ${Math.abs(dv).toFixed(2)} V. Flip the LED leads so current flows from Anode to Cathode.`,
          componentId: comp.id,
        });
      }
      totalCurrentA += i;
      totalPowerW += Math.max(0, dv * i);
    } else if (comp.type === 'diode') {
      const dv = vAt('A') - vAt('K');
      const on = Boolean(diodeOn.get(comp.id));
      const i = on ? Math.max(0, (dv - 0.7) / 5) : 0;
      componentStates[comp.id] = { currentA: i, voltageV: dv, powerW: Math.max(0, dv * i), conducting: on };
    } else if (comp.type === 'transistor_npn') {
      const conducting = Boolean(transistorOn.get(comp.id));
      const vbe = vAt('B') - vAt('E');
      const vce = vAt('C') - vAt('E');
      const ic = conducting ? Math.max(0, vce / 2.5) : 0;
      componentStates[comp.id] = { currentA: ic, voltageV: vbe, powerW: Math.max(0, vce * ic), conducting };
    } else if (comp.type === 'buzzer') {
      const dv = Math.abs(vAt('POS') - vAt('NEG'));
      const active = dv >= 2.2 && !shortCircuitDetected;
      const i = active ? dv / 200 : 0;
      componentStates[comp.id] = { currentA: i, voltageV: dv, powerW: dv * i, active };
      totalCurrentA += i;
      totalPowerW += dv * i;
    } else if (comp.type === 'hc_sr04') {
      const dv = vAt('VCC') - vAt('GND');
      const powered = dv >= 4.0 && dv <= 5.8;
      const dist = comp.props.distanceCm ?? 42;
      const echoUs = powered ? Math.round(dist * 58) : 0;
      componentStates[comp.id] = {
        currentA: powered ? 0.015 : 0,
        voltageV: dv,
        powerW: powered ? dv * 0.015 : 0,
        active: powered,
        echoUs,
      };
      if (circuit.wires.some((w) => w.fromCompId === comp.id || w.toCompId === comp.id) && !powered) {
        diagnostics.push({
          id: `sr04-power-${comp.id}`,
          severity: 'warning',
          title: 'HC-SR04 Unpowered',
          message: `Sensor VCC–GND reads ${dv.toFixed(2)} V (requires 5 V DC from Arduino 5V & GND).`,
          componentId: comp.id,
        });
      }
      totalCurrentA += powered ? 0.015 : 0;
    } else if (comp.type === 'servo') {
      const dv = vAt('VCC') - vAt('GND');
      const powered = dv >= 4.0;
      // Check if SIG wire connects to an Arduino PWM/digital pin
      let angle = comp.props.servoAngle ?? 90;
      const sigNet = pinToNet[pinKey(comp.id, 'SIG')];
      for (const other of circuit.components) {
        if (other.type === 'arduino_uno') {
          for (const [dPin, state] of Object.entries(arduinoPins)) {
            if (pinToNet[pinKey(other.id, dPin)] === sigNet && state.mode === 'OUTPUT') {
              angle = Math.round((state.value / 255) * 180);
            }
          }
        }
      }
      componentStates[comp.id] = {
        currentA: powered ? 0.04 : 0,
        voltageV: dv,
        powerW: powered ? dv * 0.04 : 0,
        active: powered,
        servoAngle: angle,
      };
    } else if (comp.type === 'capacitor') {
      const dv = vAt('POS') - vAt('NEG');
      const prev = prevCapVoltages[comp.id] ?? 0;
      const alpha = Math.min(1, dtSec / 0.35);
      const nextCapV = prev + (dv - prev) * alpha;
      componentStates[comp.id] = {
        currentA: Math.abs(dv - prev) / 10000,
        voltageV: dv,
        powerW: 0,
        capVoltageV: nextCapV,
      };
    } else if (comp.type === 'battery') {
      componentStates[comp.id] = {
        currentA: totalCurrentA,
        voltageV: comp.props.voltage ?? 9,
        powerW: (comp.props.voltage ?? 9) * totalCurrentA,
        active: !shortCircuitDetected,
      };
    } else {
      componentStates[comp.id] = { currentA: 0, voltageV: 0, powerW: 0 };
    }
  }

  // Approximate current visualization on energized jumper wires
  for (const wire of circuit.wires) {
    const net = pinToNet[pinKey(wire.fromCompId, wire.fromPinId)];
    const v = netVoltages[net] ?? 0;
    const fromComp = componentStates[wire.fromCompId]?.currentA ?? 0;
    const toComp = componentStates[wire.toCompId]?.currentA ?? 0;
    const est = Math.max(fromComp, toComp);
    wireCurrents[wire.id] = Math.abs(v) > 0.25 && !shortCircuitDetected ? est : 0;
  }

  if (circuit.components.length === 0) {
    diagnostics.push({
      id: 'empty-circuit',
      severity: 'info',
      title: 'Empty Canvas',
      message: 'Drag components from the left library onto the canvas or open a starter project to begin simulating.',
    });
  } else if (fixedNets.size === 0) {
    diagnostics.push({
      id: 'no-source',
      severity: 'warning',
      title: 'No Power Source',
      message: 'Add a 9V Battery or Arduino Uno R3 to supply voltage across your circuit.',
    });
  }

  return {
    running,
    valid: !shortCircuitDetected && !diagnostics.some((d) => d.severity === 'error'),
    timestamp: Date.now(),
    pinStates,
    componentStates,
    wireCurrents,
    netVoltages,
    diagnostics,
    totalCurrentMa: Math.round(totalCurrentA * 10000) / 10,
    totalPowerMw: Math.round(totalPowerW * 10000) / 10,
    arduinoPins,
  };
}
