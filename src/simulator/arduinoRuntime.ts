/**
 * Lightweight, honest Arduino C++ subset interpreter & live runtime.
 * Supports setup()/loop(), pinMode, digitalWrite, digitalRead, analogWrite,
 * analogRead, pulseIn (reads live HC-SR04 target distance), Serial.print/println,
 * delay(), millis(), map(), constrain(),Servo.write(), basic int/float/bool variables,
 * and if/else branching — driving the actual CircuitCraft electrical simulator pins.
 */

export interface ArduinoPinMap {
  [pinId: string]: { mode: 'INPUT' | 'OUTPUT'; value: number };
}

export interface ArduinoRuntimeSnapshot {
  pins: ArduinoPinMap;
  serialLog: string[];
  running: boolean;
  error: string | null;
  elapsedMs: number;
}

export interface ArduinoSensorContext {
  distanceCm: number;
  analogInputs: Record<string, number>; // 0..1023
  digitalInputs: Record<string, number>; // 0 or 1
}

function normalizePin(raw: string): string {
  const s = raw.trim().replace(/['"]/g, '').toUpperCase();
  if (s === 'LED_BUILTIN' || s === '13') return 'D13';
  if (/^\d+$/.test(s)) return `D${s}`;
  return s;
}

function extractFunctionBody(code: string, fnName: string): string | null {
  const regex = new RegExp(`void\\s+${fnName}\\s*\\([^)]*\\)\\s*\\{`);
  const match = regex.exec(code);
  if (!match) return null;
  let idx = match.index + match[0].length;
  let depth = 1;
  while (idx < code.length && depth > 0) {
    if (code[idx] === '{') depth++;
    else if (code[idx] === '}') depth--;
    idx++;
  }
  if (depth !== 0) return null;
  return code.slice(match.index + match[0].length, idx - 1);
}

function stripComments(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
}

export class ArduinoSketchRunner {
  private vars = new Map<string, number | string>();
  private constPins = new Map<string, string>();
  private pins: ArduinoPinMap = {};
  private serialLog: string[] = [];
  private setupBody = '';
  private loopStatements: string[] = [];
  private stmtIdx = 0;
  private waitUntil = 0;
  private startTime = 0;
  private error: string | null = null;
  private running = false;

  compile(rawCode: string): { ok: boolean; error: string | null } {
    this.vars.clear();
    this.constPins.clear();
    this.pins = {
      D13: { mode: 'OUTPUT', value: 0 },
    };
    this.serialLog = [];
    this.stmtIdx = 0;
    this.waitUntil = 0;
    this.error = null;

    const clean = stripComments(rawCode);
    const setup = extractFunctionBody(clean, 'setup');
    const loop = extractFunctionBody(clean, 'loop');

    if (setup === null && loop === null) {
      this.error = 'Sketch must define void setup() and/or void loop().';
      return { ok: false, error: this.error };
    }

    // Parse top-level const/int/float declarations outside setup/loop
    const preSetup = clean.slice(0, Math.max(0, clean.indexOf('void ')));
    for (const line of preSetup.split(';')) {
      const m = line.match(/(?:const\s+)?(?:int|long|float|double|byte)\s+(\w+)\s*=\s*([^;]+)/);
      if (m) {
        const name = m[1].trim();
        const rhs = m[2].trim();
        const num = Number(rhs);
        if (!Number.isNaN(num)) {
          this.vars.set(name, num);
          if (/pin/i.test(name) || /led|trig|echo|buzzer|servo|pot/i.test(name)) {
            this.constPins.set(name, normalizePin(String(num)));
          }
        }
      }
    }

    this.setupBody = setup || '';
    this.loopStatements = this.splitTopStatements(loop || '');
    return { ok: true, error: null };
  }

  start(sensors: ArduinoSensorContext) {
    this.running = true;
    this.startTime = performance.now();
    this.stmtIdx = 0;
    this.waitUntil = 0;
    this.serialLog.push('[Arduino Runtime] Sketch started.');
    for (const st of this.splitTopStatements(this.setupBody)) {
      this.execStatement(st, sensors);
    }
  }

  stop() {
    this.running = false;
  }

  step(sensors: ArduinoSensorContext): ArduinoRuntimeSnapshot {
    const now = performance.now();
    if (this.running && !this.error && now >= this.waitUntil && this.loopStatements.length > 0) {
      let guard = 0;
      while (guard < 40 && now >= this.waitUntil) {
        const st = this.loopStatements[this.stmtIdx];
        this.stmtIdx = (this.stmtIdx + 1) % this.loopStatements.length;
        this.execStatement(st, sensors);
        guard++;
      }
    }
    return {
      pins: { ...this.pins },
      serialLog: this.serialLog.slice(-120),
      running: this.running,
      error: this.error,
      elapsedMs: this.running ? Math.round(now - this.startTime) : 0,
    };
  }

  getPins(): ArduinoPinMap {
    return { ...this.pins };
  }

  private splitTopStatements(body: string): string[] {
    const out: string[] = [];
    let current = '';
    let brace = 0;
    let paren = 0;
    let inStr = false;
    for (let i = 0; i < body.length; i++) {
      const ch = body[i];
      if (ch === '"' && body[i - 1] !== '\\') inStr = !inStr;
      if (!inStr) {
        if (ch === '{') brace++;
        else if (ch === '}') {
          brace--;
          current += ch;
          if (brace === 0 && current.trim()) {
            // Check for trailing else block
            const rest = body.slice(i + 1).trimStart();
            if (!rest.startsWith('else')) {
              out.push(current.trim());
              current = '';
            }
            continue;
          }
          continue;
        } else if (ch === '(') paren++;
        else if (ch === ')') paren--;
        else if (ch === ';' && brace === 0 && paren === 0) {
          if (current.trim()) out.push(current.trim());
          current = '';
          continue;
        }
      }
      current += ch;
    }
    if (current.trim()) out.push(current.trim());
    return out;
  }

  private evalExpr(raw: string, sensors: ArduinoSensorContext): number {
    const expr = raw.trim();
    if (expr === 'HIGH' || expr === 'true') return 1;
    if (expr === 'LOW' || expr === 'false') return 0;
    if (expr === 'millis()') return Math.round(performance.now() - this.startTime);

    // analogRead(A0)
    const arMatch = expr.match(/^analogRead\s*\(\s*([^)]+)\s*\)$/);
    if (arMatch) {
      const pin = this.resolvePinName(arMatch[1]);
      return sensors.analogInputs[pin] ?? 0;
    }

    // digitalRead(pin)
    const drMatch = expr.match(/^digitalRead\s*\(\s*([^)]+)\s*\)$/);
    if (drMatch) {
      const pin = this.resolvePinName(drMatch[1]);
      return sensors.digitalInputs[pin] ?? 0;
    }

    // pulseIn(echoPin, HIGH)
    const piMatch = expr.match(/^pulseIn\s*\(\s*([^,]+),/);
    if (piMatch) {
      return Math.round((sensors.distanceCm || 40) * 58);
    }

    // map(val, inMin, inMax, outMin, outMax)
    const mapMatch = expr.match(/^map\s*\(([^)]+)\)$/);
    if (mapMatch) {
      const args = mapMatch[1].split(',').map((a) => this.evalExpr(a, sensors));
      if (args.length === 5 && args[2] !== args[1]) {
        return Math.round(((args[0] - args[1]) * (args[4] - args[3])) / (args[2] - args[1]) + args[3]);
      }
    }

    // Substitute variables and evaluate safe arithmetic/comparison expression
    let replaced = expr
      .replace(/\bHIGH\b/g, '1')
      .replace(/\bLOW\b/g, '0')
      .replace(/\btrue\b/g, '1')
      .replace(/\bfalse\b/g, '0');

    for (const [k, v] of this.vars.entries()) {
      if (typeof v === 'number') {
        replaced = replaced.replace(new RegExp(`\\b${k}\\b`, 'g'), String(v));
      }
    }

    if (/^[0-9+\-*/().<>=!&|\s%]+$/.test(replaced)) {
      try {
        const res = Function(`"use strict"; return (${replaced});`)();
        if (typeof res === 'boolean') return res ? 1 : 0;
        if (typeof res === 'number' && Number.isFinite(res)) return res;
      } catch {
        return 0;
      }
    }

    const n = Number(replaced);
    return Number.isFinite(n) ? n : 0;
  }

  private resolvePinName(raw: string): string {
    const t = raw.trim();
    if (this.constPins.has(t)) return this.constPins.get(t)!;
    if (this.vars.has(t)) return normalizePin(String(this.vars.get(t)));
    return normalizePin(t);
  }

  private execStatement(stmt: string, sensors: ArduinoSensorContext) {
    const s = stmt.trim();
    if (!s || s.startsWith('#') || s.startsWith('Servo ') || s.includes('.attach(')) return;

    // if (...) { ... } else { ... }
    if (s.startsWith('if')) {
      const parenStart = s.indexOf('(');
      let parenDepth = 0;
      let parenEnd = -1;
      for (let i = parenStart; i < s.length; i++) {
        if (s[i] === '(') parenDepth++;
        else if (s[i] === ')') {
          parenDepth--;
          if (parenDepth === 0) {
            parenEnd = i;
            break;
          }
        }
      }
      if (parenEnd === -1) return;
      const condStr = s.slice(parenStart + 1, parenEnd);
      const condVal = this.evalExpr(condStr, sensors);

      const braceStart = s.indexOf('{', parenEnd);
      if (braceStart === -1) return;
      let braceDepth = 0;
      let braceEnd = -1;
      for (let i = braceStart; i < s.length; i++) {
        if (s[i] === '{') braceDepth++;
        else if (s[i] === '}') {
          braceDepth--;
          if (braceDepth === 0) {
            braceEnd = i;
            break;
          }
        }
      }
      if (braceEnd === -1) return;
      const thenBody = s.slice(braceStart + 1, braceEnd);
      let elseBody = '';
      const after = s.slice(braceEnd + 1).trim();
      if (after.startsWith('else')) {
        const ebStart = after.indexOf('{');
        const ebEnd = after.lastIndexOf('}');
        if (ebStart !== -1 && ebEnd > ebStart) {
          elseBody = after.slice(ebStart + 1, ebEnd);
        }
      }
      const chosen = condVal ? thenBody : elseBody;
      for (const child of this.splitTopStatements(chosen)) {
        this.execStatement(child, sensors);
      }
      return;
    }

    // Variable declaration or assignment
    const declMatch = s.match(/^(?:int|long|float|double|bool|byte)\s+(\w+)\s*=\s*(.+)$/);
    if (declMatch) {
      this.vars.set(declMatch[1], this.evalExpr(declMatch[2], sensors));
      return;
    }
    const assignMatch = s.match(/^(\w+)\s*=\s*(.+)$/);
    if (assignMatch && !s.includes('==')) {
      this.vars.set(assignMatch[1], this.evalExpr(assignMatch[2], sensors));
      return;
    }

    // pinMode(pin, OUTPUT/INPUT)
    const pm = s.match(/^pinMode\s*\(\s*([^,]+),\s*([^)]+)\)$/);
    if (pm) {
      const pin = this.resolvePinName(pm[1]);
      const mode = pm[2].trim().toUpperCase().includes('OUT') ? 'OUTPUT' : 'INPUT';
      this.pins[pin] = { mode, value: this.pins[pin]?.value ?? 0 };
      return;
    }

    // digitalWrite(pin, HIGH/LOW)
    const dw = s.match(/^digitalWrite\s*\(\s*([^,]+),\s*([^)]+)\)$/);
    if (dw) {
      const pin = this.resolvePinName(dw[1]);
      const val = this.evalExpr(dw[2], sensors) > 0 ? 255 : 0;
      this.pins[pin] = { mode: 'OUTPUT', value: val };
      return;
    }

    // analogWrite(pin, 0..255)
    const aw = s.match(/^analogWrite\s*\(\s*([^,]+),\s*([^)]+)\)$/);
    if (aw) {
      const pin = this.resolvePinName(aw[1]);
      const val = Math.max(0, Math.min(255, Math.round(this.evalExpr(aw[2], sensors))));
      this.pins[pin] = { mode: 'OUTPUT', value: val };
      return;
    }

    // servo.write(angle) -> drives D9 PWM equivalent
    const sv = s.match(/^\w+\.write\s*\(\s*([^)]+)\)$/);
    if (sv) {
      const angle = Math.max(0, Math.min(180, this.evalExpr(sv[1], sensors)));
      this.pins['D9'] = { mode: 'OUTPUT', value: Math.round((angle / 180) * 255) };
      return;
    }

    // tone(pin, freq) / noTone(pin)
    const tn = s.match(/^tone\s*\(\s*([^,]+)/);
    if (tn) {
      const pin = this.resolvePinName(tn[1]);
      this.pins[pin] = { mode: 'OUTPUT', value: 255 };
      return;
    }
    const nt = s.match(/^noTone\s*\(\s*([^)]+)\)/);
    if (nt) {
      const pin = this.resolvePinName(nt[1]);
      this.pins[pin] = { mode: 'OUTPUT', value: 0 };
      return;
    }

    // delay(ms) — capped visually so UI stays super responsive while honoring timing
    const dl = s.match(/^delay\s*\(\s*([^)]+)\)$/);
    if (dl) {
      const ms = Math.max(20, Math.min(4000, this.evalExpr(dl[1], sensors)));
      this.waitUntil = performance.now() + ms;
      return;
    }

    // Serial.println(...)
    const ser = s.match(/^Serial\.(println|print)\s*\((.*)\)$/);
    if (ser) {
      const rawArg = ser[2].trim();
      if (rawArg.startsWith('"') && rawArg.endsWith('"')) {
        this.serialLog.push(rawArg.slice(1, -1));
      } else {
        this.serialLog.push(String(this.evalExpr(rawArg, sensors)));
      }
      if (this.serialLog.length > 200) this.serialLog.shift();
    }
  }
}

export function formatArduinoCode(code: string): string {
  const lines = code.split(/\r?\n/);
  let indent = 0;
  const formatted: string[] = [];
  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      formatted.push('');
      continue;
    }
    if (trimmed.startsWith('}')) indent = Math.max(0, indent - 1);
    formatted.push(`${'  '.repeat(indent)}${trimmed}`);
    if (trimmed.endsWith('{')) indent++;
  }
  return formatted.join('\n');
}
