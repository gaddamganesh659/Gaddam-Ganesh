import React from 'react';
import type { ComponentRuntimeState, PlacedComponent } from '../types/circuit';
import {
  COMPONENT_CATALOG,
  formatResistance,
  getResistorBands,
  LED_COLORS,
} from './catalog';

interface ComponentGraphicProps {
  component: PlacedComponent;
  runtime?: ComponentRuntimeState;
  arduinoPin13High?: boolean;
  arduinoPowered?: boolean;
  highlightedBreadboardNet?: string | null;
  interactive?: boolean;
  onQuickToggle?: (comp: PlacedComponent) => void;
}

export const ComponentGraphic: React.FC<ComponentGraphicProps> = ({
  component,
  runtime,
  arduinoPin13High = false,
  arduinoPowered = true,
  highlightedBreadboardNet = null,
  interactive = false,
  onQuickToggle,
}) => {
  const { type, props } = component;
  const spec = COMPONENT_CATALOG[type];

  switch (type) {
    case 'arduino_uno': {
      return (
        <g>
          {/* Board drop shadow */}
          <rect
            x="6"
            y="8"
            width="298"
            height="204"
            rx="12"
            fill="rgba(0,0,0,0.28)"
            filter="blur(4px)"
          />
          {/* Iconic Arduino Uno teal-blue PCB */}
          <path
            d="M14,6 L286,6 L304,20 L304,196 L286,210 L14,210 Q6,210 6,202 L6,14 Q6,6 14,6 Z"
            fill="#0A6E82"
            stroke="#064E5D"
            strokeWidth="1.5"
          />
          {/* Subtle inner silkscreen perimeter trace */}
          <path
            d="M17,10 L283,10 L299,22 L299,194 L283,206 L17,206 Q11,206 11,200 L11,16 Q11,10 17,10 Z"
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="0.9"
          />
          {/* PCB Copper traces */}
          <g stroke="rgba(120,220,235,0.16)" strokeWidth="1.4" fill="none">
            <path d="M90,34 L90,82 L145,112" />
            <path d="M128,34 L128,74 L170,104" />
            <path d="M168,34 L168,68 L205,104" />
            <path d="M220,34 L220,86 L245,108" />
            <path d="M140,180 L140,152 L175,134" />
            <path d="M238,180 L238,148 L212,134" />
          </g>
          {/* Mounting holes */}
          {[
            [70, 18],
            [292, 34],
            [292, 182],
            [76, 198],
          ].map(([cx, cy], i) => (
            <g key={i}>
              <circle cx={cx} cy={cy} r="6.5" fill="#d9c68a" stroke="#9e8b4e" strokeWidth="1" />
              <circle cx={cx} cy={cy} r="3.6" fill="#0f1114" />
            </g>
          ))}
          {/* Brushed silver USB Type-B Port */}
          <g>
            <rect x="-4" y="34" width="52" height="44" rx="2.5" fill="url(#cc-usb-metal)" stroke="#52525b" strokeWidth="1.2" />
            <rect x="0" y="38" width="12" height="36" fill="#27272a" />
            <rect x="2" y="42" width="44" height="3" fill="rgba(255,255,255,0.4)" />
            <line x1="18" y1="34" x2="18" y2="78" stroke="#71717a" strokeWidth="0.9" />
          </g>
          {/* Black DC Barrel Power Jack */}
          <g>
            <rect x="-3" y="142" width="48" height="42" rx="3" fill="#1c1c20" stroke="#09090b" strokeWidth="1.2" />
            <rect x="4" y="148" width="38" height="30" rx="2" fill="#26262b" />
            <circle cx="8" cy="163" r="6" fill="#111114" />
          </g>
          {/* Voltage regulator + filter capacitors */}
          <rect x="64" y="154" width="22" height="16" rx="2" fill="#1f2024" stroke="#3f3f46" strokeWidth="0.8" />
          <rect x="67" y="146" width="16" height="8" fill="#c4c7ce" />
          <circle cx="58" cy="122" r="9.5" fill="#d4d4d8" stroke="#71717a" strokeWidth="1" />
          <path d="M58,112.5 A9.5,9.5 0 0,0 58,131.5 Z" fill="#18181b" />
          <circle cx="82" cy="122" r="9.5" fill="#d4d4d8" stroke="#71717a" strokeWidth="1" />
          <path d="M82,112.5 A9.5,9.5 0 0,0 82,131.5 Z" fill="#18181b" />
          {/* 16MHz Crystal Oscillator */}
          <rect x="114" y="106" width="24" height="11" rx="5.5" fill="#e4e4e7" stroke="#71717a" strokeWidth="1" />
          <rect x="118" y="108.5" width="16" height="2" rx="1" fill="#ffffff" opacity="0.7" />
          {/* Reset Push Button */}
          <g>
            <rect x="26" y="12" width="22" height="18" rx="2" fill="#d4d4d8" stroke="#52525b" strokeWidth="0.9" />
            <circle cx="37" cy="21" r="6" fill="#dc2626" stroke="#991b1b" strokeWidth="0.8" />
            <circle cx="35.5" cy="19.5" r="2" fill="#f87171" opacity="0.75" />
          </g>
          {/* Main ATmega328P DIP-28 Microcontroller */}
          <g>
            {/* 14 top & 14 bottom metallic pins */}
            {Array.from({ length: 14 }).map((_, i) => (
              <React.Fragment key={i}>
                <rect x={125 + i * 10} y={120} width="5" height="6" rx="1" fill="#d4d4d8" stroke="#71717a" strokeWidth="0.4" />
                <rect x={125 + i * 10} y={156} width="5" height="6" rx="1" fill="#d4d4d8" stroke="#71717a" strokeWidth="0.4" />
              </React.Fragment>
            ))}
            <rect x="120" y="125" width="146" height="32" rx="2.5" fill="#191a1d" stroke="#0b0c0e" strokeWidth="1.2" />
            <path d="M120,136 A5,5 0 0,1 120,146" fill="#09090b" />
            <text
              x="193"
              y="144"
              textAnchor="middle"
              fill="#a1a1aa"
              fontSize="7.5"
              fontFamily="JetBrains Mono, monospace"
              letterSpacing="0.8"
            >
              ATMEGA328P-PU
            </text>
          </g>
          {/* ATmega16U2 USB interface chip */}
          <rect x="64" y="64" width="22" height="22" rx="1.5" fill="#1a1b1e" stroke="#3f3f46" strokeWidth="0.8" />
          {/* Board Silkscreen Branding */}
          <text
            x="170"
            y="82"
            fill="#f1f5f9"
            fontSize="14"
            fontWeight="700"
            fontFamily="Plus Jakarta Sans, sans-serif"
            letterSpacing="0.6"
          >
            ARDUINO
          </text>
          <rect x="242" y="70" width="34" height="16" rx="2" fill="#f1f5f9" />
          <text
            x="259"
            y="82"
            textAnchor="middle"
            fill="#0A6E82"
            fontSize="10.5"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            UNO
          </text>
          <text x="170" y="94" fill="rgba(255,255,255,0.68)" fontSize="6.5" fontFamily="JetBrains Mono, monospace">
            REV3 · DIGITAL PWM~
          </text>
          {/* Onboard SMD LEDs: ON (green), TX, RX, L (D13 yellow) */}
          <g fontSize="5.5" fontFamily="JetBrains Mono, monospace" fill="rgba(255,255,255,0.85)">
            {/* L LED linked to D13 */}
            <circle cx="110" cy="64" r="2.7" fill={arduinoPin13High ? '#facc15' : '#422006'} />
            {arduinoPin13High && <circle cx="110" cy="64" r="7" fill="#facc15" opacity="0.45" />}
            <text x="118" y="66">L</text>
            {/* TX / RX */}
            <rect x="107" y="75" width="6" height="3.2" rx="0.8" fill="#451a03" />
            <text x="118" y="78">TX</text>
            <rect x="107" y="84" width="6" height="3.2" rx="0.8" fill="#451a03" />
            <text x="118" y="87">RX</text>
            {/* ON Power LED */}
            <circle cx="268" cy="108" r="2.8" fill={arduinoPowered ? '#22c55e' : '#14532d'} />
            {arduinoPowered && <circle cx="268" cy="108" r="7" fill="#22c55e" opacity="0.4" />}
            <text x="276" y="110">ON</text>
          </g>
          {/* ICSP 2x3 Header */}
          <g fill="#27272a" stroke="#52525b" strokeWidth="0.6">
            <rect x="276" y="118" width="16" height="24" rx="1" fill="#0d4e5c" stroke="rgba(255,255,255,0.22)" />
            {[122, 130, 138].map((y) => (
              <React.Fragment key={y}>
                <circle cx="281" cy={y} r="1.8" fill="#d4af37" />
                <circle cx="287" cy={y} r="1.8" fill="#d4af37" />
              </React.Fragment>
            ))}
          </g>
          {/* Female Pin Header Housings */}
          <rect x="76" y="9" width="110" height="14" rx="1.5" fill="#18181b" stroke="#09090b" strokeWidth="0.8" />
          <rect x="190" y="9" width="104" height="14" rx="1.5" fill="#18181b" stroke="#09090b" strokeWidth="0.8" />
          <rect x="101" y="192" width="94" height="14" rx="1.5" fill="#18181b" stroke="#09090b" strokeWidth="0.8" />
          <rect x="207" y="192" width="80" height="14" rx="1.5" fill="#18181b" stroke="#09090b" strokeWidth="0.8" />

          {/* Crisp Individual Pin Labels & Sockets */}
          {spec.pins.map((p) => {
            const isTop = p.y < 100;
            return (
              <g key={p.id}>
                <rect x={p.x - 3} y={p.y - 3} width="6" height="6" rx="0.8" fill="#09090b" stroke="#52525b" strokeWidth="0.6" />
                <text
                  x={p.x}
                  y={isTop ? p.y + 16 : p.y - 11}
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize="5.4"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                  transform={`rotate(${isTop ? -62 : -52}, ${p.x}, ${isTop ? p.y + 16 : p.y - 11})`}
                >
                  {p.label}
                </text>
              </g>
            );
          })}
        </g>
      );
    }

    case 'hc_sr04': {
      const powered = Boolean(runtime?.active);
      return (
        <g>
          <rect x="4" y="6" width="148" height="68" rx="6" fill="rgba(0,0,0,0.28)" filter="blur(3px)" />
          {/* Blue Ultrasonic PCB */}
          <rect x="2" y="4" width="152" height="68" rx="6" fill="#166088" stroke="#0f415d" strokeWidth="1.4" />
          {/* Corner mounting holes */}
          {[
            [9, 11],
            [147, 11],
            [9, 65],
            [147, 65],
          ].map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r="3.2" fill="#0f1114" stroke="#d4c189" strokeWidth="1.2" />
          ))}
          {/* Center Quartz Crystal */}
          <rect x="65" y="10" width="26" height="10" rx="5" fill="#e4e4e7" stroke="#71717a" strokeWidth="0.9" />
          {/* Dual Ultrasonic Transducer Cans (T & R) */}
          {[
            { cx: 36, lbl: 'T' },
            { cx: 120, lbl: 'R' },
          ].map(({ cx, lbl }) => (
            <g key={lbl}>
              <circle cx={cx} cy="38" r="24" fill="url(#cc-can-metal)" stroke="#52525b" strokeWidth="1.4" />
              <circle cx={cx} cy="38" r="19.5" fill="#27272a" stroke="#71717a" strokeWidth="0.8" />
              <circle cx={cx} cy="38" r="17" fill="url(#cc-mesh)" />
              {/* Center acoustic cap */}
              <circle cx={cx} cy="38" r="6" fill="#18181b" stroke="#52525b" strokeWidth="0.6" />
              <text x={cx} y="12" textAnchor="middle" fill="#e0f2fe" fontSize="6.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                {lbl}
              </text>
              {powered && (
                <circle
                  cx={cx}
                  cy="38"
                  r="23"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="1.2"
                  className="cc-acoustic-pulse"
                />
              )}
            </g>
          ))}
          <text
            x="78"
            y="42"
            textAnchor="middle"
            fill="#f1f5f9"
            fontSize="8.5"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            HC-SR04
          </text>
          {powered && (
            <text
              x="78"
              y="54"
              textAnchor="middle"
              fill="#7dd3fc"
              fontSize="7"
              fontFamily="JetBrains Mono, monospace"
            >
              {props.distanceCm ?? 42} cm
            </text>
          )}
          {/* Male Header Pins pointing down */}
          {spec.pins.map((p) => (
            <g key={p.id}>
              <rect x={p.x - 4} y="68" width="8" height="10" rx="1" fill="#18181b" />
              <rect x={p.x - 1.5} y="74" width="3" height="12" rx="0.5" fill="#d4af37" />
              <text
                x={p.x}
                y="65"
                textAnchor="middle"
                fill="#f8fafc"
                fontSize="5.4"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {p.label}
              </text>
            </g>
          ))}
        </g>
      );
    }

    case 'breadboard': {
      return (
        <g>
          <rect x="4" y="6" width="412" height="202" rx="8" fill="rgba(0,0,0,0.22)" filter="blur(3px)" />
          {/* Off-white ABS plastic breadboard body */}
          <rect x="2" y="2" width="416" height="206" rx="7" fill="#f3f2ee" stroke="#c8c5bc" strokeWidth="1.4" />
          {/* Top & bottom power rail stripes */}
          <line x1="36" y1="12" x2="386" y2="12" stroke="#dc2626" strokeWidth="2.2" />
          <line x1="36" y1="43" x2="386" y2="43" stroke="#2563eb" strokeWidth="2.2" />
          <line x1="36" y1="168" x2="386" y2="168" stroke="#dc2626" strokeWidth="2.2" />
          <line x1="36" y1="199" x2="386" y2="199" stroke="#2563eb" strokeWidth="2.2" />
          {/* + / − rail labels */}
          <g fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            <text x="18" y="23" fill="#dc2626">+</text>
            <text x="18" y="39" fill="#2563eb">−</text>
            <text x="18" y="180" fill="#dc2626">+</text>
            <text x="18" y="195" fill="#2563eb">−</text>
          </g>
          {/* Center IC divider ravine */}
          <rect x="10" y="104" width="400" height="7" rx="2" fill="#dedbd2" stroke="#c8c5bc" strokeWidth="0.6" />
          {/* Row letters a–e / f–j */}
          <g fontSize="7" fontWeight="600" fill="#6b6e75" fontFamily="JetBrains Mono, monospace">
            {['e', 'd', 'c', 'b', 'a'].map((r, i) => (
              <text key={r} x="24" y={57.5 + i * 11} textAnchor="middle">
                {r}
              </text>
            ))}
            {['f', 'g', 'h', 'i', 'j'].map((r, i) => (
              <text key={r} x="24" y={119.5 + i * 11} textAnchor="middle">
                {r}
              </text>
            ))}
          </g>
          {/* Column numbers 1–20 (shown at 1, 5, 10, 15, 20 for crispness) */}
          <g fontSize="6.5" fontWeight="600" fill="#6b6e75" fontFamily="JetBrains Mono, monospace">
            {[1, 5, 10, 15, 20].map((c) => {
              const cx = 48 + (c - 1) * 17;
              return (
                <React.Fragment key={c}>
                  <text x={cx} y={102} textAnchor="middle">{c}</text>
                  <text x={cx} y={166} textAnchor="middle">{c}</text>
                </React.Fragment>
              );
            })}
          </g>
          {/* Real Highlighted Electrical Strip / Bus when hovering a hole */}
          {highlightedBreadboardNet && (
            <g>
              {spec.pins
                .filter((p) => p.internalNet === highlightedBreadboardNet)
                .map((p) => (
                  <rect
                    key={`hl-${p.id}`}
                    x={p.x - 4.5}
                    y={p.y - 4.5}
                    width="9"
                    height="9"
                    rx="1.8"
                    fill="rgba(37, 99, 235, 0.25)"
                    stroke="#2563eb"
                    strokeWidth="0.9"
                  />
                ))}
            </g>
          )}
          {/* Individual Tie-Point Socket Holes */}
          {spec.pins.map((p) => (
            <rect
              key={p.id}
              x={p.x - 2.6}
              y={p.y - 2.6}
              width="5.2"
              height="5.2"
              rx="0.9"
              fill="#27272a"
              stroke="#9ca3af"
              strokeWidth="0.45"
            />
          ))}
        </g>
      );
    }

    case 'led': {
      const colorKey = props.ledColor ?? 'red';
      const c = LED_COLORS[colorKey];
      const brightness = runtime?.brightness ?? 0;
      const burned = Boolean(runtime?.burned);
      return (
        <g>
          {/* Metallic bent leads */}
          <path d="M20,46 L20,86" stroke="#d4d4d8" strokeWidth="3" strokeLinecap="round" />
          <path d="M38,46 L38,84" stroke="#a1a1aa" strokeWidth="3" strokeLinecap="round" />
          {/* Real optical emission glow scaled to simulated forward current */}
          {brightness > 0 && !burned && (
            <circle cx="29" cy="24" r={22 + brightness * 16} fill={c.glow} opacity={brightness * 0.48} filter="blur(8px)" />
          )}
          {/* Translucent 5mm Epoxy Dome */}
          <path
            d="M12,44 L12,24 A17,17 0 0,1 46,24 L46,44 Z"
            fill={burned ? '#3f3f46' : c.fill}
            fillOpacity={burned ? 0.85 : 0.45 + brightness * 0.52}
            stroke={burned ? '#18181b' : c.glow}
            strokeWidth="1.2"
          />
          {/* Base Flange Rim (flat edge on cathode side) */}
          <rect x="9" y="42" width="38" height="6" rx="1.5" fill={burned ? '#27272a' : c.fill} fillOpacity="0.88" />
          {/* Internal Anode Post & Cathode Cup */}
          <path d="M21,44 L21,29 L26,29 L26,44" fill="#d4d4d8" opacity="0.7" />
          <path d="M32,44 L32,26 L37,26 L37,44" fill="#a1a1aa" opacity="0.7" />
          {/* Specular glass dome reflection */}
          <path d="M18,21 A12,12 0 0,1 26,12" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" opacity="0.72" />
          {/* Burnout crack mark if overcurrent */}
          {burned && (
            <path d="M24,18 L30,27 L27,31 L34,37" fill="none" stroke="#09090b" strokeWidth="1.8" strokeLinecap="round" />
          )}
          {/* Polarity cues */}
          <text x="14" y="64" fill="#ef4444" fontSize="8" fontWeight="700" fontFamily="JetBrains Mono, monospace">+</text>
          <text x="41" y="64" fill="#71717a" fontSize="8" fontWeight="700" fontFamily="JetBrains Mono, monospace">−</text>
        </g>
      );
    }

    case 'resistor': {
      const ohms = props.resistance ?? 220;
      const [b1, b2, b3, b4] = getResistorBands(ohms);
      return (
        <g>
          {/* Metallic axial wire leads */}
          <line x1="6" y1="22" x2="106" y2="22" stroke="#d4d4d8" strokeWidth="3.2" strokeLinecap="round" />
          {/* Ceramic peanut body */}
          <path
            d="M24,11 L32,12 Q56,14 80,12 L88,11 Q94,11 94,22 Q94,33 88,33 L80,32 Q56,30 32,32 L24,33 Q18,33 18,22 Q18,11 24,11 Z"
            fill="#d9c29c"
            stroke="#9a825c"
            strokeWidth="1.1"
          />
          {/* Live computed IEC 4-band color rings */}
          <rect x="31" y="12" width="6.5" height="20" fill={b1} />
          <rect x="44" y="13" width="6.5" height="18" fill={b2} />
          <rect x="57" y="13" width="6.5" height="18" fill={b3} />
          <rect x="74" y="12" width="5.5" height="20" fill={b4} />
          {/* Top specular sheen */}
          <line x1="25" y1="15.5" x2="87" y2="15.5" stroke="#ffffff" strokeWidth="2" opacity="0.35" strokeLinecap="round" />
          {/* Quiet numeric value label beneath */}
          <text
            x="56"
            y="43"
            textAnchor="middle"
            fill="currentColor"
            className="text-neutral-600 dark:text-neutral-300"
            fontSize="8.5"
            fontWeight="600"
            fontFamily="JetBrains Mono, monospace"
          >
            {formatResistance(ohms)}
          </text>
        </g>
      );
    }

    case 'pushbutton': {
      const pressed = Boolean(props.pressed);
      return (
        <g
          onClick={interactive && onQuickToggle ? (e) => { e.stopPropagation(); onQuickToggle(component); } : undefined}
          className={interactive ? 'cursor-pointer' : ''}
        >
          {/* Legs */}
          <line x1="14" y1="48" x2="14" y2="62" stroke="#d4d4d8" strokeWidth="3" strokeLinecap="round" />
          <line x1="54" y1="48" x2="54" y2="62" stroke="#d4d4d8" strokeWidth="3" strokeLinecap="round" />
          {/* Black base housing */}
          <rect x="8" y="8" width="52" height="44" rx="5" fill="#18181b" stroke="#3f3f46" strokeWidth="1.2" />
          {/* Silver retaining plate */}
          <rect x="13" y="13" width="42" height="34" rx="3" fill="#d4d4d8" stroke="#71717a" strokeWidth="0.9" />
          {/* Corner rivets */}
          {[[18,18],[50,18],[18,42],[50,42]].map(([cx,cy],i) => (
            <circle key={i} cx={cx} cy={cy} r="2.2" fill="#52525b" />
          ))}
          {/* Tactile actuator cap */}
          <circle
            cx="34"
            cy="30"
            r="12"
            fill={pressed ? '#2563eb' : '#27272a'}
            stroke={pressed ? '#60a5fa' : '#09090b'}
            strokeWidth="1.5"
          />
          <circle cx="32" cy="27" r="4" fill="#ffffff" opacity={pressed ? 0.35 : 0.16} />
        </g>
      );
    }

    case 'switch': {
      const pos = props.switchPos ?? 'A';
      return (
        <g
          onClick={interactive && onQuickToggle ? (e) => { e.stopPropagation(); onQuickToggle(component); } : undefined}
          className={interactive ? 'cursor-pointer' : ''}
        >
          {/* Three leads */}
          <line x1="18" y1="34" x2="18" y2="48" stroke="#d4d4d8" strokeWidth="3" strokeLinecap="round" />
          <line x1="41" y1="34" x2="41" y2="48" stroke="#d4d4d8" strokeWidth="3" strokeLinecap="round" />
          <line x1="64" y1="34" x2="64" y2="48" stroke="#d4d4d8" strokeWidth="3" strokeLinecap="round" />
          {/* Metallic body */}
          <rect x="6" y="10" width="70" height="26" rx="4" fill="#d4d4d8" stroke="#52525b" strokeWidth="1.2" />
          <rect x="14" y="16" width="54" height="14" rx="2.5" fill="#18181b" />
          {/* Sliding handle */}
          <rect
            x={pos === 'A' ? 17 : 42}
            y="13"
            width="23"
            height="20"
            rx="2.5"
            fill="#3b82f6"
            stroke="#1d4ed8"
            strokeWidth="1"
          />
          <line x1={pos === 'A' ? 24 : 49} y1="16" x2={pos === 'A' ? 24 : 49} y2="30" stroke="#93c5fd" strokeWidth="1.2" />
          <line x1={pos === 'A' ? 32 : 57} y1="16" x2={pos === 'A' ? 32 : 57} y2="30" stroke="#93c5fd" strokeWidth="1.2" />
        </g>
      );
    }

    case 'potentiometer': {
      const wiper = Math.max(0, Math.min(1, props.wiper ?? 0.5));
      const angleDeg = -135 + wiper * 270;
      return (
        <g>
          {/* Three leads */}
          {[20, 40, 60].map((x) => (
            <line key={x} x1={x} y1="62" x2={x} y2="82" stroke="#d4d4d8" strokeWidth="3" strokeLinecap="round" />
          ))}
          {/* Blue potentiometer housing */}
          <rect x="10" y="10" width="60" height="54" rx="8" fill="#1e40af" stroke="#1e3a8a" strokeWidth="1.4" />
          {/* Outer metallic nut */}
          <circle cx="40" cy="36" r="20" fill="#d4d4d8" stroke="#52525b" strokeWidth="1.2" />
          {/* Rotating knurled dial */}
          <g transform={`rotate(${angleDeg}, 40, 36)`}>
            <circle cx="40" cy="36" r="15" fill="#18181b" stroke="#3f3f46" strokeWidth="1.2" />
            <line x1="40" y1="36" x2="40" y2="23" stroke="#38bdf8" strokeWidth="2.8" strokeLinecap="round" />
          </g>
          <text
            x="40"
            y="88"
            textAnchor="middle"
            fill="currentColor"
            className="text-neutral-500 dark:text-neutral-400"
            fontSize="7"
            fontFamily="JetBrains Mono, monospace"
          >
            {Math.round(wiper * 100)}%
          </text>
        </g>
      );
    }

    case 'buzzer': {
      const active = Boolean(runtime?.active);
      return (
        <g>
          <line x1="22" y1="54" x2="22" y2="70" stroke="#d4d4d8" strokeWidth="3" strokeLinecap="round" />
          <line x1="46" y1="54" x2="46" y2="70" stroke="#a1a1aa" strokeWidth="3" strokeLinecap="round" />
          {active && (
            <>
              <circle cx="34" cy="32" r="26" fill="none" stroke="#38bdf8" strokeWidth="1.6" className="cc-acoustic-pulse" />
              <circle cx="34" cy="32" r="22" fill="none" stroke="#a78bfa" strokeWidth="1.2" className="cc-acoustic-pulse" />
            </>
          )}
          <circle cx="34" cy="32" r="25" fill="#18181b" stroke="#3f3f46" strokeWidth="1.5" />
          <circle cx="34" cy="32" r="18" fill="#27272a" />
          {/* Acoustic emission aperture */}
          <circle cx="34" cy="32" r="7" fill="#09090b" stroke={active ? '#38bdf8' : '#52525b'} strokeWidth="1.2" />
          <text x="19" y="24" fill="#ef4444" fontSize="9" fontWeight="700">+</text>
        </g>
      );
    }

    case 'battery': {
      const v = props.voltage ?? 9;
      return (
        <g>
          <rect x="6" y="18" width="66" height="90" rx="8" fill="rgba(0,0,0,0.28)" filter="blur(3px)" />
          {/* Snap terminals on top */}
          <rect x="20" y="6" width="12" height="14" rx="2" fill="#d4d4d8" stroke="#52525b" strokeWidth="1" />
          <rect x="46" y="6" width="12" height="14" rx="2" fill="#a1a1aa" stroke="#52525b" strokeWidth="1" />
          {/* Charcoal + brushed bronze 9V body */}
          <rect x="6" y="18" width="66" height="88" rx="7" fill="#18181b" stroke="#3f3f46" strokeWidth="1.4" />
          <rect x="6" y="18" width="66" height="28" rx="7" fill="#b45309" />
          <rect x="6" y="34" width="66" height="12" fill="#b45309" />
          <text x="26" y="36" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="800">+</text>
          <text x="52" y="36" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="800">−</text>
          <text
            x="39"
            y="72"
            textAnchor="middle"
            fill="#f4f4f5"
            fontSize="16"
            fontWeight="800"
            fontFamily="JetBrains Mono, monospace"
          >
            {v}V
          </text>
          <text x="39" y="88" textAnchor="middle" fill="#a1a1aa" fontSize="7" letterSpacing="1.2">
            DC SUPPLY
          </text>
        </g>
      );
    }

    case 'servo': {
      const angle = runtime?.servoAngle ?? props.servoAngle ?? 90;
      const hornDeg = angle - 90;
      return (
        <g>
          {/* Three ribbon leads */}
          <line x1="40" y1="68" x2="40" y2="86" stroke="#78350f" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="58" y1="68" x2="58" y2="86" stroke="#dc2626" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="76" y1="68" x2="76" y2="86" stroke="#f97316" strokeWidth="3.2" strokeLinecap="round" />
          {/* Mounting ears */}
          <rect x="4" y="28" width="110" height="10" rx="2" fill="#1d4ed8" fillOpacity="0.88" stroke="#1e40af" strokeWidth="1" />
          {/* Translucent blue SG90 case */}
          <rect x="18" y="18" width="82" height="52" rx="4" fill="#2563eb" fillOpacity="0.84" stroke="#1e3a8a" strokeWidth="1.4" />
          <rect x="26" y="42" width="52" height="18" rx="1.5" fill="#172554" fillOpacity="0.7" />
          <text x="52" y="54" textAnchor="middle" fill="#e0f2fe" fontSize="7.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            SG90 · {Math.round(angle)}°
          </text>
          {/* Gearbox boss */}
          <circle cx="74" cy="24" r="14" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="1.2" />
          {/* Rotating white servo horn */}
          <g transform={`rotate(${hornDeg}, 74, 24)`}>
            <path d="M68,24 L70,-4 L78,-4 L80,24 Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.9" />
            <circle cx="74" cy="24" r="5" fill="#e2e8f0" stroke="#64748b" strokeWidth="1" />
            <circle cx="74" cy="24" r="2" fill="#475569" />
          </g>
        </g>
      );
    }

    case 'transistor_npn': {
      const conducting = Boolean(runtime?.conducting);
      return (
        <g>
          {[18, 36, 54].map((x) => (
            <line key={x} x1={x} y1="44" x2={x} y2="70" stroke="#d4d4d8" strokeWidth="2.8" strokeLinecap="round" />
          ))}
          {/* TO-92 flat-front package */}
          <path d="M12,44 L12,24 A24,18 0 0,1 60,24 L60,44 Z" fill="#18181b" stroke={conducting ? '#38bdf8' : '#3f3f46'} strokeWidth="1.4" />
          <text x="36" y="32" textAnchor="middle" fill="#e4e4e7" fontSize="6.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            2N2222
          </text>
          <text x="18" y="61" textAnchor="middle" fill="#a1a1aa" fontSize="6" fontFamily="JetBrains Mono, monospace">E</text>
          <text x="36" y="61" textAnchor="middle" fill="#a1a1aa" fontSize="6" fontFamily="JetBrains Mono, monospace">B</text>
          <text x="54" y="61" textAnchor="middle" fill="#a1a1aa" fontSize="6" fontFamily="JetBrains Mono, monospace">C</text>
        </g>
      );
    }

    case 'diode': {
      const conducting = Boolean(runtime?.conducting);
      return (
        <g>
          <line x1="6" y1="22" x2="102" y2="22" stroke="#d4d4d8" strokeWidth="3.2" strokeLinecap="round" />
          <rect x="26" y="10" width="56" height="24" rx="4" fill="#18181b" stroke={conducting ? '#22c55e' : '#3f3f46'} strokeWidth="1.3" />
          {/* Silver Cathode Band */}
          <rect x="66" y="10" width="9" height="24" fill="#d4d4d8" />
          <text x="46" y="25" textAnchor="middle" fill="#a1a1aa" fontSize="7" fontFamily="JetBrains Mono, monospace">
            1N4007
          </text>
        </g>
      );
    }

    case 'capacitor': {
      const uf = props.capacitanceUf ?? 100;
      return (
        <g>
          <line x1="22" y1="54" x2="22" y2="76" stroke="#d4d4d8" strokeWidth="3" strokeLinecap="round" />
          <line x1="42" y1="54" x2="42" y2="76" stroke="#a1a1aa" strokeWidth="3" strokeLinecap="round" />
          <rect x="10" y="12" width="44" height="44" rx="6" fill="#1e3a8a" stroke="#1d4ed8" strokeWidth="1.3" />
          {/* Aluminum top vent */}
          <ellipse cx="32" cy="12" rx="22" ry="6" fill="#d4d4d8" stroke="#71717a" strokeWidth="1" />
          {/* Negative polarity stripe */}
          <rect x="40" y="16" width="11" height="40" fill="#e2e8f0" opacity="0.88" />
          <text x="45.5" y="40" textAnchor="middle" fill="#0f172a" fontSize="10" fontWeight="800">−</text>
          <text x="25" y="38" textAnchor="middle" fill="#dbeafe" fontSize="7.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            {uf}µF
          </text>
        </g>
      );
    }

    case 'ldr': {
      const lux = props.lux ?? 300;
      return (
        <g>
          <line x1="24" y1="48" x2="24" y2="70" stroke="#d4d4d8" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="48" y1="48" x2="48" y2="70" stroke="#d4d4d8" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="36" cy="30" r="21" fill="#d97706" stroke="#92400e" strokeWidth="1.5" />
          <circle cx="36" cy="30" r="17" fill="#fde68a" />
          {/* Cadmium sulfide serpentine track */}
          <path
            d="M24,22 L48,22 L48,27 L24,27 L24,32 L48,32 L48,37 L24,37"
            fill="none"
            stroke="#c2410c"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x="36"
            y="62"
            textAnchor="middle"
            fill="currentColor"
            className="text-neutral-500 dark:text-neutral-400"
            fontSize="6.5"
            fontFamily="JetBrains Mono, monospace"
          >
            {lux} lx
          </text>
        </g>
      );
    }
  }
};

export const SharedSvgDefs: React.FC = () => (
  <defs>
    <linearGradient id="cc-usb-metal" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#f4f4f5" />
      <stop offset="45%" stopColor="#a1a1aa" />
      <stop offset="100%" stopColor="#d4d4d8" />
    </linearGradient>
    <linearGradient id="cc-can-metal" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#f4f4f5" />
      <stop offset="50%" stopColor="#9ca3af" />
      <stop offset="100%" stopColor="#e4e4e7" />
    </linearGradient>
    <pattern id="cc-mesh" width="4" height="4" patternUnits="userSpaceOnUse">
      <rect width="4" height="4" fill="#27272a" />
      <circle cx="2" cy="2" r="1" fill="#52525b" />
    </pattern>
  </defs>
);
