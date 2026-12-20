import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Play, Square, Wand2, Save, RotateCcw, Terminal, Globe, Cpu } from 'lucide-react';
import type { WebCodeBundle } from '../types/circuit';
import { formatArduinoCode } from '../simulator/arduinoRuntime';
import { GlassSurface } from './GlassSurface';

interface CodingLabProps {
  arduinoCode: string;
  onArduinoCodeChange: (code: string) => void;
  webCode: WebCodeBundle;
  onWebCodeChange: (next: WebCodeBundle) => void;
  simRunning: boolean;
  onRunArduino: () => void;
  onStopArduino: () => void;
  serialLog: string[];
  arduinoError: string | null;
  onClearSerial: () => void;
  onSaveProject: () => void;
  arduinoPins: Record<string, { mode: 'INPUT' | 'OUTPUT'; value: number }>;
  onJumpToSimulator: () => void;
}

const ARDUINO_EXAMPLES = [
  {
    name: 'Blink D13',
    code: `const int ledPin = 13;

void setup() {
  pinMode(ledPin, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(ledPin, HIGH);
  Serial.println("LED HIGH");
  delay(650);
  digitalWrite(ledPin, LOW);
  Serial.println("LED LOW");
  delay(650);
}`,
  },
  {
    name: 'Ultrasonic Alarm',
    code: `const int trigPin = 9;
const int echoPin = 10;
const int buzzerPin = 8;
const int ledPin = 13;

void setup() {
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  pinMode(buzzerPin, OUTPUT);
  pinMode(ledPin, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int distanceCm = pulseIn(echoPin, HIGH) / 58;
  Serial.println(distanceCm);
  if (distanceCm < 35) {
    digitalWrite(buzzerPin, HIGH);
    digitalWrite(ledPin, HIGH);
  } else {
    digitalWrite(buzzerPin, LOW);
    digitalWrite(ledPin, LOW);
  }
  delay(250);
}`,
  },
  {
    name: 'Servo Pot Control',
    code: `const int potPin = A0;
const int servoPin = 9;

void setup() {
  pinMode(servoPin, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int raw = analogRead(A0);
  int angle = map(raw, 0, 1023, 0, 180);
  servo.write(angle);
  Serial.println(angle);
  delay(120);
}`,
  },
];

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function highlightCode(code: string, lang: 'cpp' | 'html' | 'css' | 'js'): string {
  let html = escapeHtml(code);
  if (lang === 'cpp') {
    html = html.replace(/(\/\/.*$)/gm, '<span class="text-neutral-500 italic">$1</span>');
    html = html.replace(/(&quot;[^&]*&quot;|"[^"]*")/g, '<span class="text-emerald-400">$1</span>');
    html = html.replace(
      /\b(void|const|int|long|float|double|bool|byte|if|else|for|while|return|HIGH|LOW|OUTPUT|INPUT|true|false)\b/g,
      '<span class="text-sky-400 font-medium">$1</span>'
    );
    html = html.replace(
      /\b(setup|loop|pinMode|digitalWrite|digitalRead|analogWrite|analogRead|pulseIn|delay|millis|map|tone|noTone|Serial)\b/g,
      '<span class="text-violet-300">$1</span>'
    );
  } else if (lang === 'js') {
    html = html.replace(/(\/\/.*$)/gm, '<span class="text-neutral-500 italic">$1</span>');
    html = html.replace(/('[^']*'|"[^"]*")/g, '<span class="text-emerald-400">$1</span>');
    html = html.replace(
      /\b(const|let|var|function|return|if|else|for|while|new|true|false)\b/g,
      '<span class="text-sky-400 font-medium">$1</span>'
    );
  } else if (lang === 'css') {
    html = html.replace(/([a-z-]+)(?=\s*:)/g, '<span class="text-sky-300">$1</span>');
  } else if (lang === 'html') {
    html = html.replace(/(&lt;\/?[\w-]+)/g, '<span class="text-sky-400">$1</span>');
  }
  return html + '\n';
}

const HighlightedEditor: React.FC<{
  value: string;
  onChange: (next: string) => void;
  language: 'cpp' | 'html' | 'css' | 'js';
}> = ({ value, onChange, language }) => {
  const preRef = useRef<HTMLPreElement | null>(null);
  const lines = useMemo(() => value.split('\n').length, [value]);
  const highlighted = useMemo(() => highlightCode(value, language), [value, language]);

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    if (preRef.current) {
      preRef.current.scrollTop = e.currentTarget.scrollTop;
      preRef.current.scrollLeft = e.currentTarget.scrollLeft;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = value.slice(0, start) + '  ' + value.slice(end);
      onChange(next);
      window.requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
  };

  return (
    <div className="relative flex flex-1 min-h-0 overflow-hidden bg-[#0c0e12] text-[#e5e7eb] font-mono text-[13px] leading-6">
      <div className="w-11 shrink-0 py-4 pr-2.5 text-right select-none text-neutral-600 border-r border-white/[0.06] tabular-nums overflow-hidden">
        {Array.from({ length: Math.max(lines, 18) }).map((_, i) => (
          <div key={i}>{i + 1}</div>
        ))}
      </div>
      <div className="relative flex-1 min-w-0 overflow-hidden">
        <pre
          ref={preRef}
          aria-hidden="true"
          className="absolute inset-0 m-0 p-4 overflow-hidden pointer-events-none whitespace-pre"
          dangerouslySetInnerHTML={{ __html: highlighted }}
        />
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onScroll={handleScroll}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          className="absolute inset-0 w-full h-full m-0 p-4 bg-transparent text-transparent caret-blue-400 outline-none resize-none whitespace-pre overflow-auto selection:bg-blue-500/35"
        />
      </div>
    </div>
  );
};

export const CodingLab: React.FC<CodingLabProps> = ({
  arduinoCode,
  onArduinoCodeChange,
  webCode,
  onWebCodeChange,
  simRunning,
  onRunArduino,
  onStopArduino,
  serialLog,
  arduinoError,
  onClearSerial,
  onSaveProject,
  arduinoPins,
  onJumpToSimulator,
}) => {
  const [mode, setMode] = useState<'arduino' | 'web'>('arduino');
  const [webTab, setWebTab] = useState<'html' | 'css' | 'js'>('html');
  const [runNonce, setRunNonce] = useState(0);
  const [webConsole, setWebConsole] = useState<string[]>([]);

  // Listen to sandboxed iframe console messages
  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (event.data && event.data.__ccSandbox === true) {
        setWebConsole((prev) => [...prev.slice(-80), String(event.data.payload)]);
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  const sandboxSrcDoc = useMemo(() => {
    const bridge = `<script>
const _log = console.log, _err = console.error;
const post = (type, args) => parent.postMessage({ __ccSandbox: true, payload: '[' + type + '] ' + args.map(a => { try { return typeof a === 'object' ? JSON.stringify(a) : String(a); } catch { return String(a); } }).join(' ') }, '*');
console.log = (...a) => { post('log', a); _log(...a); };
console.error = (...a) => { post('error', a); _err(...a); };
window.onerror = (msg, _s, line) => post('error', [msg + ' (line ' + line + ')']);
</script>`;
    return `<!doctype html><html><head><style>${webCode.css}</style>${bridge}</head><body>${webCode.html}<script>${webCode.js}<\/script></body></html>`;
  }, [webCode.html, webCode.css, webCode.js, runNonce]);

  return (
    <div className="flex flex-col h-[calc(100vh-64px)] overflow-hidden">
      {/* Top Mode & Action Toolbar */}
      <GlassSurface
        variant="clear"
        className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-2.5 border-x-0 border-t-0 shrink-0"
      >
        <div className="flex items-center gap-3">
          <div className="flex items-center p-0.5 rounded-lg border border-[var(--cc-border)] bg-black/5 dark:bg-white/[0.04]">
            <button
              type="button"
              onClick={() => setMode('arduino')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'arduino'
                  ? 'bg-[var(--cc-accent)] text-white'
                  : 'text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)]'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              Arduino Simulation
            </button>
            <button
              type="button"
              onClick={() => setMode('web')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'web'
                  ? 'bg-[var(--cc-accent)] text-white'
                  : 'text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)]'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              HTML / CSS / JS Sandbox
            </button>
          </div>
          <span className="hidden lg:inline text-xs text-[var(--cc-text-muted)]">
            {mode === 'arduino'
              ? 'Microcontroller runtime linked to Circuit Simulator pins'
              : 'Isolated browser execution inside sandboxed iframe'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {mode === 'arduino' ? (
            <>
              <button
                type="button"
                onClick={() => onArduinoCodeChange(formatArduinoCode(arduinoCode))}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] border border-[var(--cc-border)] rounded-lg hover:bg-white/10 cursor-pointer whitespace-nowrap"
              >
                <Wand2 className="w-3.5 h-3.5" />
                Format
              </button>
              <button
                type="button"
                onClick={simRunning ? onStopArduino : onRunArduino}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
                  simRunning ? 'bg-amber-500 text-neutral-950' : 'bg-blue-600 hover:bg-blue-500 text-white'
                }`}
              >
                {simRunning ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {simRunning ? 'Stop Runtime' : 'Run on Simulator'}
              </button>
              <button
                type="button"
                onClick={onJumpToSimulator}
                className="hidden sm:inline-flex px-2.5 py-1.5 text-xs font-medium text-[var(--cc-accent)] hover:underline cursor-pointer whitespace-nowrap"
              >
                View Circuit
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setWebConsole([]);
                  setRunNonce((n) => n + 1);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                Run Preview
              </button>
              <button
                type="button"
                onClick={() => {
                  setWebConsole([]);
                  onWebCodeChange({ html: '', css: '', js: '' });
                }}
                className="p-1.5 rounded-lg text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 cursor-pointer"
                title="Clear Web Playground"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onSaveProject}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[var(--cc-border-strong)] text-[var(--cc-text)] rounded-lg hover:bg-white/10 cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            Save
          </button>
        </div>
      </GlassSurface>

      {/* Main Split Editor Pane */}
      {mode === 'arduino' ? (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
          {/* Code Editor */}
          <div className="lg:col-span-7 flex flex-col min-h-0 border-r border-[var(--cc-border)]">
            <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--cc-border)] bg-[var(--cc-canvas-subtle)]/60">
              <span className="text-xs font-mono text-[var(--cc-text-secondary)]">sketch.ino</span>
              <div className="flex items-center gap-1.5 overflow-x-auto">
                <span className="text-[11px] text-[var(--cc-text-muted)] mr-1 hidden sm:inline">Examples:</span>
                {ARDUINO_EXAMPLES.map((ex) => (
                  <button
                    key={ex.name}
                    type="button"
                    onClick={() => onArduinoCodeChange(ex.code)}
                    className="px-2 py-0.5 text-[11px] rounded border border-[var(--cc-border)] text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 whitespace-nowrap cursor-pointer"
                  >
                    {ex.name}
                  </button>
                ))}
              </div>
            </div>
            <HighlightedEditor value={arduinoCode} onChange={onArduinoCodeChange} language="cpp" />
          </div>

          {/* Right Live Pin Matrix + Serial Monitor */}
          <div className="lg:col-span-5 flex flex-col min-h-0 overflow-hidden bg-[var(--cc-canvas)]/60">
            <div className="px-4 py-3 border-b border-[var(--cc-border)]">
              <div className="text-xs font-semibold text-[var(--cc-text)] mb-2">Live Microcontroller Pins</div>
              {Object.keys(arduinoPins).length === 0 ? (
                <p className="text-xs text-[var(--cc-text-muted)]">
                  Click Run on Simulator to activate digital and PWM pin outputs.
                </p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {Object.entries(arduinoPins).map(([pin, state]) => (
                    <div
                      key={pin}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--cc-border)] bg-black/5 dark:bg-white/[0.03] font-mono text-[11px]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[var(--cc-text)]">{pin}</span>
                        <span className="text-[10px] text-[var(--cc-text-muted)]">
                          {state.mode === 'OUTPUT' ? 'OUT' : 'IN'}
                        </span>
                      </div>
                      <div
                        className={`text-[10px] mt-0.5 ${
                          state.value > 0 ? 'text-blue-400' : 'text-[var(--cc-text-muted)]'
                        }`}
                      >
                        {state.value >= 255
                          ? 'HIGH (5V)'
                          : state.value === 0
                            ? 'LOW (0V)'
                            : `PWM ${Math.round((state.value / 255) * 100)}%`}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--cc-border)]">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cc-text)]">
                  <Terminal className="w-3.5 h-3.5" />
                  Serial Monitor (9600 baud)
                </div>
                <button
                  type="button"
                  onClick={onClearSerial}
                  className="text-[11px] text-[var(--cc-text-muted)] hover:text-[var(--cc-text)] cursor-pointer"
                >
                  Clear
                </button>
              </div>
              {arduinoError && (
                <div className="mx-4 mt-3 px-3 py-2 rounded-lg bg-red-500/15 border border-red-500/30 text-xs text-red-300 font-mono">
                  {arduinoError}
                </div>
              )}
              <div className="flex-1 overflow-y-auto p-4 font-mono text-xs space-y-1 text-[var(--cc-text-secondary)]">
                {serialLog.length === 0 ? (
                  <p className="text-[var(--cc-text-muted)]">No serial output yet.</p>
                ) : (
                  serialLog.map((line, i) => (
                    <div key={i}>
                      <span className="text-[var(--cc-text-muted)] mr-2 tabular-nums">
                        {String(i + 1).padStart(3, '0')}
                      </span>
                      {line}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
          <div className="lg:col-span-6 flex flex-col min-h-0 border-r border-[var(--cc-border)]">
            <div className="flex items-center gap-1 px-4 py-2 border-b border-[var(--cc-border)] bg-[var(--cc-canvas-subtle)]/60">
              {(['html', 'css', 'js'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setWebTab(t)}
                  className={`px-3 py-1 rounded-md text-xs font-mono uppercase cursor-pointer ${
                    webTab === t
                      ? 'bg-[var(--cc-accent-soft)] text-[var(--cc-accent)] font-semibold'
                      : 'text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <HighlightedEditor
              value={webCode[webTab]}
              onChange={(v) => onWebCodeChange({ ...webCode, [webTab]: v })}
              language={webTab}
            />
          </div>
          <div className="lg:col-span-6 flex flex-col min-h-0">
            <div className="px-4 py-2 border-b border-[var(--cc-border)] text-xs font-medium text-[var(--cc-text-secondary)]">
              Sandboxed Live Preview
            </div>
            <iframe
              key={runNonce}
              title="Web Playground Preview"
              sandbox="allow-scripts"
              srcDoc={sandboxSrcDoc}
              className="w-full flex-1 bg-[#101114] border-0"
            />
            <div className="h-32 border-t border-[var(--cc-border)] overflow-y-auto p-3 font-mono text-[11px] bg-[#0c0e12] text-neutral-300 space-y-1">
              <div className="text-[10px] text-neutral-500 mb-1">Console Output</div>
              {webConsole.length === 0 ? (
                <div className="text-neutral-600">console.log output from your script appears here.</div>
              ) : (
                webConsole.map((line, i) => <div key={i}>{line}</div>)
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
