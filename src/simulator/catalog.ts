import type { ComponentSpec, ComponentType, PinDef, PlacedComponent } from '../types/circuit';

/**
 * Generates real breadboard tie-point holes with corresponding electrical internalNet IDs.
 * Geometry matches Breadboard SVG rendering pixel-for-pixel.
 * Size: 420 x 192 (20 numbered rows x 10 terminal columns + 2 power rails top & bottom).
 */
function buildBreadboardPins(): PinDef[] {
  const pins: PinDef[] = [];
  const startX = 48;
  const colStep = 17; // 20 columns: 48 .. 371

  // Top power rails: y = 20 (+), y = 35 (-)
  for (let c = 1; c <= 20; c++) {
    const x = startX + (c - 1) * colStep;
    pins.push({
      id: `TP${c}`,
      label: `Top + (${c})`,
      x,
      y: 20,
      role: 'power',
      description: 'Top positive power rail (all holes along this red line share one electrical bus).',
      internalNet: 'rail_top_pos',
    });
    pins.push({
      id: `TN${c}`,
      label: `Top − (${c})`,
      x,
      y: 35,
      role: 'ground',
      description: 'Top negative/ground rail (all holes along this blue line share one electrical bus).',
      internalNet: 'rail_top_neg',
    });
  }

  // Upper terminal block rows a-e (connected vertically per column c)
  const upperRows = ['e', 'd', 'c', 'b', 'a'];
  upperRows.forEach((row, rIdx) => {
    const y = 55 + rIdx * 11;
    for (let c = 1; c <= 20; c++) {
      pins.push({
        id: `${row}${c}`,
        label: `${row.toUpperCase()}${c}`,
        x: startX + (c - 1) * colStep,
        y,
        role: 'passive',
        description: `Terminal strip column ${c} (holes a${c}–e${c} are internally connected together).`,
        internalNet: `col_${c}_top`,
      });
    }
  });

  // Lower terminal block rows f-j (connected vertically per column c, isolated across center ravine)
  const lowerRows = ['f', 'g', 'h', 'i', 'j'];
  lowerRows.forEach((row, rIdx) => {
    const y = 117 + rIdx * 11;
    for (let c = 1; c <= 20; c++) {
      pins.push({
        id: `${row}${c}`,
        label: `${row.toUpperCase()}${c}`,
        x: startX + (c - 1) * colStep,
        y,
        role: 'passive',
        description: `Terminal strip column ${c} (holes f${c}–j${c} are internally connected together).`,
        internalNet: `col_${c}_bot`,
      });
    }
  });

  // Bottom power rails: y = 176 (+), y = 191 (-)
  for (let c = 1; c <= 20; c++) {
    const x = startX + (c - 1) * colStep;
    pins.push({
      id: `BP${c}`,
      label: `Bottom + (${c})`,
      x,
      y: 176,
      role: 'power',
      description: 'Bottom positive power rail (all holes along this red line share one electrical bus).',
      internalNet: 'rail_bot_pos',
    });
    pins.push({
      id: `BN${c}`,
      label: `Bottom − (${c})`,
      x,
      y: 191,
      role: 'ground',
      description: 'Bottom negative/ground rail (all holes along this blue line share one electrical bus).',
      internalNet: 'rail_bot_neg',
    });
  }

  return pins;
}

/**
 * Arduino Uno R3 real header geometry (310 x 216).
 */
function buildArduinoPins(): PinDef[] {
  const pins: PinDef[] = [];
  // Top digital header (right to left in real board: D0 is rightmost, D13/GND/AREF leftmost)
  const digitalDefs: Array<{ id: string; label: string; desc: string; role?: PinDef['role'] }> = [
    { id: 'AREF', label: 'AREF', desc: 'Analog reference voltage input.' },
    { id: 'GND_T', label: 'GND', desc: 'Digital ground reference (0 V).', role: 'ground' },
    { id: 'D13', label: '13', desc: 'Digital I/O 13 (connected to onboard yellow L LED & SPI SCK).' },
    { id: 'D12', label: '12', desc: 'Digital I/O 12 (SPI MISO).' },
    { id: 'D11', label: '11~', desc: 'Digital I/O 11 with hardware PWM output.' },
    { id: 'D10', label: '10~', desc: 'Digital I/O 10 with hardware PWM output (SPI SS).' },
    { id: 'D9', label: '9~', desc: 'Digital I/O 9 with hardware PWM output.' },
    { id: 'D8', label: '8', desc: 'Digital I/O 8.' },
    { id: 'D7', label: '7', desc: 'Digital I/O 7.' },
    { id: 'D6', label: '6~', desc: 'Digital I/O 6 with hardware PWM output.' },
    { id: 'D5', label: '5~', desc: 'Digital I/O 5 with hardware PWM output.' },
    { id: 'D4', label: '4', desc: 'Digital I/O 4.' },
    { id: 'D3', label: '3~', desc: 'Digital I/O 3 with PWM & external interrupt INT1.' },
    { id: 'D2', label: '2', desc: 'Digital I/O 2 with external interrupt INT0.' },
    { id: 'D1', label: '1/TX', desc: 'Digital I/O 1 / Hardware UART Transmit.' },
    { id: 'D0', label: '0/RX', desc: 'Digital I/O 0 / Hardware UART Receive.' },
  ];

  // Exact spacing matching top header silkscreen boxes
  digitalDefs.forEach((d, idx) => {
    const gap = idx >= 8 ? 8 : 0; // Authentic gap between D8 and D7 headers
    pins.push({
      id: d.id,
      label: d.label,
      x: 84 + idx * 13 + gap,
      y: 16,
      role: d.role || 'digital',
      description: d.desc,
    });
  });

  // Bottom power + analog headers
  const powerDefs: Array<{ id: string; label: string; role: PinDef['role']; desc: string }> = [
    { id: 'IOREF', label: 'IOREF', role: 'power', desc: 'Voltage reference indicating logic level (5 V on Uno).' },
    { id: 'RESET', label: 'RST', role: 'signal', desc: 'Active-LOW microcontroller reset input.' },
    { id: '3V3', label: '3.3V', role: 'power', desc: 'Regulated 3.3 V power rail (max 50 mA).' },
    { id: '5V', label: '5V', role: 'power', desc: 'Regulated 5 V power supply output.' },
    { id: 'GND_B1', label: 'GND', role: 'ground', desc: 'System ground reference (0 V).' },
    { id: 'GND_B2', label: 'GND', role: 'ground', desc: 'System ground reference (0 V).' },
    { id: 'VIN', label: 'VIN', role: 'power', desc: 'Unregulated external input voltage (7–12 V).' },
  ];
  powerDefs.forEach((p, idx) => {
    pins.push({
      id: p.id,
      label: p.label,
      x: 108 + idx * 13,
      y: 199,
      role: p.role,
      description: p.desc,
    });
  });

  const analogDefs = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'];
  analogDefs.forEach((a, idx) => {
    pins.push({
      id: a,
      label: a,
      x: 214 + idx * 13,
      y: 199,
      role: 'analog',
      description: `Analog input ${a} (10-bit ADC, 0–5 V → 0–1023). Also usable as digital I/O.`,
    });
  });

  return pins;
}

export const COMPONENT_CATALOG: Record<ComponentType, ComponentSpec> = {
  arduino_uno: {
    type: 'arduino_uno',
    name: 'Arduino Uno R3',
    shortName: 'Arduino Uno',
    category: 'Controllers',
    width: 310,
    height: 216,
    summary: 'Open-source ATmega328P microcontroller board with 14 digital I/O pins, 6 analog inputs, USB programming, and regulated 5 V/3.3 V power rails.',
    operatingPrinciple: 'Executes compiled C/C++ instructions in setup() once and loop() continuously at 16 MHz. Digital pins source or sink up to 40 mA at 5 V logic; PWM pins approximate analog output via rapid duty-cycle switching.',
    applications: ['Robotics control', 'Sensor telemetry', 'Home automation', 'Interactive LED matrices', 'Prototyping'],
    specs: [
      { label: 'Microcontroller', value: 'ATmega328P (DIP-28)' },
      { label: 'Operating Voltage', value: '5 V DC' },
      { label: 'Recommended Input', value: '7 – 12 V DC' },
      { label: 'Digital I/O Pins', value: '14 (6 PWM)' },
      { label: 'Analog Inputs', value: '6 (10-bit ADC)' },
      { label: 'Clock Speed', value: '16 MHz' },
      { label: 'Flash Memory', value: '32 KB' },
    ],
    exampleConnections: [
      { from: 'D13', to: 'Resistor → LED Anode', note: 'Drive an external indicator LED with 220 Ω resistor.' },
      { from: '5V / GND', to: 'Breadboard + / − Rails', note: 'Power external sensors and logic chips.' },
      { from: 'A0', to: 'Potentiometer Wiper', note: 'Read analog voltage from 0 to 1023.' },
    ],
    pins: buildArduinoPins(),
  },

  hc_sr04: {
    type: 'hc_sr04',
    name: 'HC-SR04 Ultrasonic Sensor',
    shortName: 'HC-SR04',
    category: 'Sensors',
    width: 156,
    height: 92,
    summary: 'Non-contact ultrasonic sonar rangefinder using twin 40 kHz transducers to measure distances from 2 cm to 400 cm.',
    operatingPrinciple: 'A 10 µs HIGH pulse on TRIG emits eight 40 kHz ultrasonic bursts. The ECHO pin stays HIGH for the round-trip flight time; distance (cm) = echo duration (µs) ÷ 58.',
    applications: ['Obstacle-avoiding robots', 'Parking sensors', 'Liquid level monitors', 'Touchless switches'],
    specs: [
      { label: 'Operating Voltage', value: '5 V DC' },
      { label: 'Working Current', value: '15 mA' },
      { label: 'Range', value: '2 – 400 cm' },
      { label: 'Acoustic Frequency', value: '40 kHz' },
      { label: 'Trigger Pulse', value: '10 µs TTL' },
      { label: 'Measuring Angle', value: '15° cone' },
    ],
    exampleConnections: [
      { from: 'VCC', to: 'Arduino 5V', note: 'Required regulated 5 V supply.' },
      { from: 'TRIG', to: 'Arduino D9', note: 'Output pin sends trigger pulse.' },
      { from: 'ECHO', to: 'Arduino D10', note: 'Input pin measures echo pulse duration.' },
      { from: 'GND', to: 'Arduino GND', note: 'Common ground reference.' },
    ],
    pins: [
      { id: 'VCC', label: 'VCC', x: 54, y: 84, role: 'power', description: '5 V DC power supply input.' },
      { id: 'TRIG', label: 'TRIG', x: 70, y: 84, role: 'signal', description: 'Trigger input — send a 10 µs HIGH pulse to ping.' },
      { id: 'ECHO', label: 'ECHO', x: 86, y: 84, role: 'signal', description: 'Echo output — HIGH pulse width equals round-trip flight time.' },
      { id: 'GND', label: 'GND', x: 102, y: 84, role: 'ground', description: 'Ground reference (0 V).' },
    ],
  },

  breadboard: {
    type: 'breadboard',
    name: 'Solderless Breadboard (400-pt)',
    shortName: 'Breadboard',
    category: 'Prototyping',
    width: 420,
    height: 210,
    summary: 'Reusable prototyping matrix featuring electrically bonded 5-hole vertical terminal strips, a central IC ravine, and continuous top/bottom power rails.',
    operatingPrinciple: 'Internal spring-loaded phosphor bronze clips connect groups of 5 holes vertically (a–e and f–j) and run continuously horizontally along the red (+) and blue (−) supply buses.',
    applications: ['Rapid circuit assembly', 'Sensor wiring hubs', 'Power distribution', 'DIP IC testing'],
    specs: [
      { label: 'Pitch', value: '2.54 mm (0.1 in)' },
      { label: 'Columns', value: '20 numbered strips' },
      { label: 'Power Rails', value: '2 dual buses (+ / −)' },
      { label: 'Max Rating', value: '30 V / 1 A per strip' },
    ],
    exampleConnections: [
      { from: 'Arduino 5V', to: 'Top + Rail', note: 'Energizes entire top red bus.' },
      { from: 'Arduino GND', to: 'Top − Rail', note: 'Provides shared ground along blue bus.' },
      { from: 'Resistor Lead', to: 'Row a5', note: 'Shares node with b5, c5, d5, and e5.' },
    ],
    pins: buildBreadboardPins(),
  },

  led: {
    type: 'led',
    name: '5mm Light-Emitting Diode',
    shortName: 'LED',
    category: 'Output',
    width: 58,
    height: 92,
    summary: 'Semiconductor diode that emits visible light when forward-biased with a safe current-limiting resistor.',
    operatingPrinciple: 'When anode voltage exceeds cathode by the forward voltage drop (Vf ≈ 1.8 V–3.0 V), electrons recombine with holes releasing photons. Always pair with a series resistor to cap current near 10–20 mA.',
    applications: ['Status indicators', 'Signal feedback', 'PWM dimming displays', 'Diagnostic beacons'],
    specs: [
      { label: 'Forward Voltage (Red)', value: '1.8 V' },
      { label: 'Forward Voltage (Green)', value: '2.2 V' },
      { label: 'Forward Voltage (Blue/White)', value: '3.0 V' },
      { label: 'Nominal Current', value: '10 – 20 mA' },
      { label: 'Max Continuous', value: '30 mA (burnout above)' },
    ],
    exampleConnections: [
      { from: 'Anode (+)', to: '220 Ω Resistor → 5V/D13', note: 'Longer lead receives positive current.' },
      { from: 'Cathode (−)', to: 'GND', note: 'Shorter lead on flat rim goes to ground.' },
    ],
    pins: [
      { id: 'A', label: 'Anode (+)', x: 20, y: 84, role: 'passive', description: 'Positive lead (longer leg). Current enters here.' },
      { id: 'K', label: 'Cathode (−)', x: 38, y: 84, role: 'passive', description: 'Negative lead (flat housing edge). Connect toward GND.' },
    ],
  },

  resistor: {
    type: 'resistor',
    name: 'Axial Carbon Film Resistor (¼ W)',
    shortName: 'Resistor',
    category: 'Passive',
    width: 112,
    height: 44,
    summary: 'Precision passive component that limits electrical current and divides voltage according to Ohm’s law (V = I × R).',
    operatingPrinciple: 'Provides calibrated electrical resistance between terminals T1 and T2. Four color bands indicate the first two significant digits, multiplier, and tolerance (±5% gold).',
    applications: ['LED current limiting', 'Pull-up / pull-down inputs', 'Voltage dividers', 'RC timing networks'],
    specs: [
      { label: 'Power Rating', value: '0.25 W (¼ W)' },
      { label: 'Tolerance', value: '±5% (Gold band)' },
      { label: 'Polarity', value: 'Non-polarized' },
      { label: 'Range', value: '10 Ω – 1 MΩ' },
    ],
    exampleConnections: [
      { from: 'T1', to: 'Supply or Output Pin', note: 'No polarity — either end works.' },
      { from: 'T2', to: 'LED Anode', note: 'Use 220 Ω–330 Ω for 5 V LED circuits.' },
    ],
    pins: [
      { id: 'T1', label: 'T1', x: 8, y: 22, role: 'passive', description: 'Resistor terminal 1 (non-polarized).' },
      { id: 'T2', label: 'T2', x: 104, y: 22, role: 'passive', description: 'Resistor terminal 2 (non-polarized).' },
    ],
  },

  pushbutton: {
    type: 'pushbutton',
    name: 'Tactile Push Button (6×6mm)',
    shortName: 'Push Button',
    category: 'Input',
    width: 68,
    height: 68,
    summary: 'Momentary SPST switch that bridges terminals when pressed and springs open on release.',
    operatingPrinciple: 'Depressing the actuator collapses a metal dome connecting left and right contact pairs with negligible resistance (< 0.2 Ω).',
    applications: ['User inputs', 'Reset switches', 'Menu navigation', 'Trigger controls'],
    specs: [
      { label: 'Type', value: 'SPST Momentary (NO)' },
      { label: 'Max Rating', value: '12 V DC / 50 mA' },
      { label: 'Contact Resistance', value: '< 100 mΩ' },
    ],
    exampleConnections: [
      { from: 'T1', to: 'Arduino D2', note: 'Digital input with pull-down or INPUT_PULLUP.' },
      { from: 'T2', to: '5V or GND', note: 'Completes signal loop when pressed.' },
    ],
    pins: [
      { id: 'T1', label: 'T1', x: 14, y: 60, role: 'passive', description: 'Switch contact 1.' },
      { id: 'T2', label: 'T2', x: 54, y: 60, role: 'passive', description: 'Switch contact 2 (connects to T1 when pressed).' },
    ],
  },

  switch: {
    type: 'switch',
    name: 'SPDT Slide Switch',
    shortName: 'Slide Switch',
    category: 'Input',
    width: 82,
    height: 54,
    summary: 'Latching single-pole double-throw slide switch routing common terminal COM to either A or B.',
    operatingPrinciple: 'Sliding the knob mechanically bridges the center wiper (COM) to terminal A (left) or terminal B (right), retaining state without holding.',
    applications: ['Power gating', 'Mode selection', 'Branch routing', 'Safety interlocks'],
    specs: [
      { label: 'Configuration', value: 'SPDT Latching' },
      { label: 'Max Current', value: '500 mA' },
      { label: 'Positions', value: 'A (left) / B (right)' },
    ],
    exampleConnections: [
      { from: 'COM', to: 'Battery +', note: 'Common input terminal.' },
      { from: 'A', to: 'Branch 1 Load', note: 'Energized when toggled left.' },
      { from: 'B', to: 'Branch 2 Load', note: 'Energized when toggled right.' },
    ],
    pins: [
      { id: 'A', label: 'A', x: 18, y: 46, role: 'passive', description: 'Throw terminal A (connected when switch is Left).' },
      { id: 'COM', label: 'COM', x: 41, y: 46, role: 'passive', description: 'Common pole terminal.' },
      { id: 'B', label: 'B', x: 64, y: 46, role: 'passive', description: 'Throw terminal B (connected when switch is Right).' },
    ],
  },

  potentiometer: {
    type: 'potentiometer',
    name: 'Rotary Potentiometer (10 kΩ)',
    shortName: 'Potentiometer',
    category: 'Input',
    width: 80,
    height: 88,
    summary: 'Variable three-terminal resistor producing an adjustable ratiometric voltage divider.',
    operatingPrinciple: 'Rotating the shaft sweeps a wiper along a 10 kΩ resistive track, splitting total resistance into R1 = R × wiper and R2 = R × (1 − wiper).',
    applications: ['Volume knobs', 'Servo angle control', 'Analog dimming', 'Sensor calibration'],
    specs: [
      { label: 'Total Resistance', value: '10 kΩ (editable)' },
      { label: 'Taper', value: 'Linear (B)' },
      { label: 'Rotation', value: '270° sweep' },
    ],
    exampleConnections: [
      { from: 'VCC', to: '5V', note: 'Top of voltage divider.' },
      { from: 'WIPER', to: 'Arduino A0', note: 'Variable 0–5 V analog output.' },
      { from: 'GND', to: 'GND', note: 'Bottom reference of divider.' },
    ],
    pins: [
      { id: 'VCC', label: 'VCC', x: 20, y: 80, role: 'power', description: 'Track end 1 (usually 5 V).' },
      { id: 'WIPER', label: 'OUT', x: 40, y: 80, role: 'analog', description: 'Variable wiper output voltage.' },
      { id: 'GND', label: 'GND', x: 60, y: 80, role: 'ground', description: 'Track end 2 (usually GND).' },
    ],
  },

  buzzer: {
    type: 'buzzer',
    name: 'Active Piezo Buzzer',
    shortName: 'Buzzer',
    category: 'Output',
    width: 68,
    height: 76,
    summary: 'Compact acoustic transducer emitting an audible tone when energized with DC voltage.',
    operatingPrinciple: 'An internal oscillator drives a piezoelectric ceramic disc when voltage across + and − exceeds ~2.5 V, radiating sound waves from the top aperture.',
    applications: ['Proximity alarms', 'Key press feedback', 'Timer completion chimes', 'Fault alerts'],
    specs: [
      { label: 'Operating Voltage', value: '3 – 12 V DC' },
      { label: 'Nominal Current', value: '15 – 25 mA' },
      { label: 'Resonant Tone', value: '2.3 kHz' },
      { label: 'Approx. Load', value: '200 Ω' },
    ],
    exampleConnections: [
      { from: '+', to: 'Arduino D8 or 5V', note: 'Positive drive pin.' },
      { from: '−', to: 'GND', note: 'Negative ground return.' },
    ],
    pins: [
      { id: 'POS', label: '+', x: 22, y: 68, role: 'passive', description: 'Positive acoustic drive terminal.' },
      { id: 'NEG', label: '−', x: 46, y: 68, role: 'passive', description: 'Negative ground terminal.' },
    ],
  },

  battery: {
    type: 'battery',
    name: '9V DC Power Battery',
    shortName: '9V Battery',
    category: 'Power',
    width: 78,
    height: 112,
    summary: 'Independent DC voltage source with configurable output voltage for breadboard and standalone circuit simulations.',
    operatingPrinciple: 'Maintains a steady electric potential difference between its positive (+) and negative (−) terminals, driving conventional current around any closed load path.',
    applications: ['Standalone LED circuits', 'Portable prototypes', 'Arduino VIN power', 'Bench testing'],
    specs: [
      { label: 'Default Voltage', value: '9.0 V DC (editable)' },
      { label: 'Internal Resistance', value: '1.5 Ω' },
      { label: 'Capacity (typical)', value: '550 mAh' },
    ],
    exampleConnections: [
      { from: '+', to: 'Breadboard + Rail', note: 'Positive voltage reference.' },
      { from: '−', to: 'Breadboard − Rail', note: '0 V ground reference.' },
    ],
    pins: [
      { id: 'POS', label: '+', x: 26, y: 12, role: 'power', description: 'Positive terminal (+V).' },
      { id: 'NEG', label: '−', x: 52, y: 12, role: 'ground', description: 'Negative return terminal (0 V).' },
    ],
  },

  servo: {
    type: 'servo',
    name: 'SG90 Micro Servo Motor',
    shortName: 'Servo Motor',
    category: 'Output',
    width: 118,
    height: 92,
    summary: 'Closed-loop geared actuator positioning its output horn accurately from 0° to 180° via PWM control.',
    operatingPrinciple: 'Compares incoming control pulse width (1 ms = 0°, 1.5 ms = 90°, 2 ms = 180°) against an internal feedback potentiometer and drives a DC motor through reduction gears.',
    applications: ['Robotic arms', 'Ultrasonic radar sweeps', 'Pan-tilt camera mounts', 'Valve actuators'],
    specs: [
      { label: 'Operating Voltage', value: '4.8 – 6.0 V DC' },
      { label: 'Rotation Range', value: '0° – 180°' },
      { label: 'Stall Torque', value: '1.8 kg·cm' },
      { label: 'Control Signal', value: '50 Hz PWM' },
    ],
    exampleConnections: [
      { from: 'GND', to: 'Arduino GND', note: 'Brown wire (ground).' },
      { from: 'VCC', to: 'Arduino 5V', note: 'Red wire (power).' },
      { from: 'SIG', to: 'Arduino D9', note: 'Orange wire (PWM signal).' },
    ],
    pins: [
      { id: 'GND', label: 'GND', x: 40, y: 84, role: 'ground', description: 'Brown ground lead.' },
      { id: 'VCC', label: 'VCC', x: 58, y: 84, role: 'power', description: 'Red 5 V supply lead.' },
      { id: 'SIG', label: 'SIG', x: 76, y: 84, role: 'signal', description: 'Orange PWM angle control signal.' },
    ],
  },

  transistor_npn: {
    type: 'transistor_npn',
    name: '2N2222 NPN Transistor',
    shortName: 'NPN Transistor',
    category: 'Semiconductors',
    width: 72,
    height: 76,
    summary: 'General-purpose bipolar junction transistor allowing a small base current to switch larger collector-emitter loads.',
    operatingPrinciple: 'When base-emitter voltage exceeds ~0.65 V with positive current entering the Base, the transistor enters conduction allowing current to flow from Collector to Emitter.',
    applications: ['Motor & buzzer drivers', 'Signal amplification', 'Logic inverters', 'High-current LED arrays'],
    specs: [
      { label: 'Package', value: 'TO-92' },
      { label: 'Max Collector Current', value: '600 mA' },
      { label: 'Vbe (Turn-on)', value: '0.65 V' },
      { label: 'Gain (hFE)', value: '100 – 300' },
    ],
    exampleConnections: [
      { from: 'C', to: 'Load Negative Side', note: 'Collector sinks load current.' },
      { from: 'B', to: '1 kΩ Resistor → Control Pin', note: 'Small base drive turns switch ON.' },
      { from: 'E', to: 'GND', note: 'Emitter referenced to ground.' },
    ],
    pins: [
      { id: 'E', label: 'E', x: 18, y: 68, role: 'passive', description: 'Emitter terminal (connect toward GND).' },
      { id: 'B', label: 'B', x: 36, y: 68, role: 'signal', description: 'Base control terminal (>0.65 V turns ON).' },
      { id: 'C', label: 'C', x: 54, y: 68, role: 'passive', description: 'Collector terminal (connect to load).' },
    ],
  },

  diode: {
    type: 'diode',
    name: '1N4007 Rectifier Diode',
    shortName: 'Diode',
    category: 'Semiconductors',
    width: 108,
    height: 44,
    summary: 'Unidirectional semiconductor diode blocking reverse current while dropping ~0.7 V in forward conduction.',
    operatingPrinciple: 'Conducts conventional current only from Anode (A) to Cathode (K, marked with silver band) when forward voltage exceeds 0.7 V.',
    applications: ['Reverse-polarity protection', 'Flyback suppression', 'AC rectification', 'Signal clamping'],
    specs: [
      { label: 'Forward Drop (Vf)', value: '0.7 V' },
      { label: 'Max Forward Current', value: '1.0 A' },
      { label: 'Peak Reverse Voltage', value: '1000 V' },
    ],
    exampleConnections: [
      { from: 'A', to: 'Positive Side', note: 'Anode enters forward current.' },
      { from: 'K', to: 'Load / Output', note: 'Silver band marks Cathode.' },
    ],
    pins: [
      { id: 'A', label: 'A', x: 8, y: 22, role: 'passive', description: 'Anode (+) terminal.' },
      { id: 'K', label: 'K', x: 100, y: 22, role: 'passive', description: 'Cathode (−) terminal (marked by silver band).' },
    ],
  },

  capacitor: {
    type: 'capacitor',
    name: 'Electrolytic Capacitor (100 µF)',
    shortName: 'Capacitor',
    category: 'Passive',
    width: 64,
    height: 82,
    summary: 'Polarized energy storage element smoothing power rail ripple and creating RC timing delays.',
    operatingPrinciple: 'Stores charge Q = C × V across an internal oxide dielectric, opposing sudden voltage changes.',
    applications: ['Decoupling / smoothing', 'RC timers', 'Audio coupling', 'Power hold-up'],
    specs: [
      { label: 'Capacitance', value: '100 µF (editable)' },
      { label: 'Voltage Rating', value: '25 V DC' },
      { label: 'Polarity', value: 'Polarized (white stripe = −)' },
    ],
    exampleConnections: [
      { from: '+', to: '5V Supply Rail', note: 'Positive plate.' },
      { from: '−', to: 'GND', note: 'Marked by side stripe.' },
    ],
    pins: [
      { id: 'POS', label: '+', x: 22, y: 74, role: 'passive', description: 'Positive terminal.' },
      { id: 'NEG', label: '−', x: 42, y: 74, role: 'passive', description: 'Negative terminal (stripe side).' },
    ],
  },

  ldr: {
    type: 'ldr',
    name: 'Photoresistor (LDR)',
    shortName: 'LDR Sensor',
    category: 'Sensors',
    width: 72,
    height: 76,
    summary: 'Light-dependent cadmium-sulfide resistor whose resistance drops dramatically as ambient illumination increases.',
    operatingPrinciple: 'Photons excite charge carriers in the semiconductor track, reducing resistance from ~100 kΩ in darkness down to ~500 Ω in bright light.',
    applications: ['Automatic night lamps', 'Solar trackers', 'Ambient brightness meters', 'Laser tripwires'],
    specs: [
      { label: 'Dark Resistance', value: '~100 kΩ (10 lux)' },
      { label: 'Bright Resistance', value: '~500 Ω (1000 lux)' },
      { label: 'Polarity', value: 'Non-polarized' },
    ],
    exampleConnections: [
      { from: 'T1', to: '5V', note: 'Top of light-sensing divider.' },
      { from: 'T2', to: 'A0 + 10kΩ to GND', note: 'Measure changing voltage with ADC.' },
    ],
    pins: [
      { id: 'T1', label: 'T1', x: 24, y: 68, role: 'passive', description: 'Photoresistor lead 1.' },
      { id: 'T2', label: 'T2', x: 48, y: 68, role: 'passive', description: 'Photoresistor lead 2.' },
    ],
  },
};

export const COMPONENT_LIST: ComponentSpec[] = Object.values(COMPONENT_CATALOG);

export const WIRE_COLORS = [
  { name: 'Red', value: '#ef4444' },
  { name: 'Black', value: '#27272a' },
  { name: 'Blue', value: '#3b82f6' },
  { name: 'Green', value: '#22c55e' },
  { name: 'Amber', value: '#f59e0b' },
  { name: 'Purple', value: '#a855f7' },
  { name: 'Cyan', value: '#06b6d4' },
  { name: 'Orange', value: '#f97316' },
  { name: 'White', value: '#d4d4d8' },
];

export const LED_COLORS = {
  red: { fill: '#ef4444', glow: '#f87171', vf: 1.8 },
  green: { fill: '#22c55e', glow: '#4ade80', vf: 2.2 },
  blue: { fill: '#3b82f6', glow: '#60a5fa', vf: 3.0 },
  amber: { fill: '#f59e0b', glow: '#fbbf24', vf: 2.0 },
  white: { fill: '#e5e7eb', glow: '#ffffff', vf: 3.0 },
};

/**
 * Transforms a component-local pin coordinate into exact canvas world coordinates,
 * honoring rotation around the component's center.
 */
export function getPinWorldPosition(
  comp: PlacedComponent,
  pinId: string
): { x: number; y: number } | null {
  const spec = COMPONENT_CATALOG[comp.type];
  if (!spec) return null;
  const pin = spec.pins.find((p) => p.id === pinId);
  if (!pin) return null;

  const cx = spec.width / 2;
  const cy = spec.height / 2;
  const dx = pin.x - cx;
  const dy = pin.y - cy;
  const rad = (comp.rotation * Math.PI) / 180;
  const cos = Math.round(Math.cos(rad));
  const sin = Math.round(Math.sin(rad));

  return {
    x: comp.x + cx + dx * cos - dy * sin,
    y: comp.y + cy + dx * sin + dy * cos,
  };
}

/**
 * Computes IEC 4-band resistor colors for any editable resistance value.
 */
const BAND_COLORS = [
  '#18181b', // 0 Black
  '#78350f', // 1 Brown
  '#dc2626', // 2 Red
  '#ea580c', // 3 Orange
  '#eab308', // 4 Yellow
  '#16a34a', // 5 Green
  '#2563eb', // 6 Blue
  '#7c3aed', // 7 Violet
  '#71717a', // 8 Grey
  '#f4f4f5', // 9 White
];

export function getResistorBands(ohms: number): [string, string, string, string] {
  const clamped = Math.max(10, Math.min(9900000, Math.round(ohms || 220)));
  const exp = Math.floor(Math.log10(clamped)) - 1;
  const norm = Math.round(clamped / Math.pow(10, Math.max(0, exp)));
  const d1 = Math.min(9, Math.max(0, Math.floor(norm / 10)));
  const d2 = Math.min(9, Math.max(0, norm % 10));
  const mult = Math.min(9, Math.max(0, exp));
  return [BAND_COLORS[d1], BAND_COLORS[d2], BAND_COLORS[mult], '#d4af37'];
}

export function formatResistance(ohms: number): string {
  if (ohms >= 1000000) return `${(ohms / 1000000).toFixed(ohms % 1000000 === 0 ? 0 : 1)} MΩ`;
  if (ohms >= 1000) return `${(ohms / 1000).toFixed(ohms % 1000 === 0 ? 0 : 1)} kΩ`;
  return `${Math.round(ohms)} Ω`;
}

export function getLdrResistance(lux: number): number {
  const safeLux = Math.max(5, Math.min(2000, lux || 300));
  return Math.round(Math.max(350, Math.min(120000, 120000 / Math.pow(safeLux / 10, 1.15))));
}

export function getSmartWireColor(fromRole: PinDef['role'], fromLabel: string): string {
  const upper = fromLabel.toUpperCase();
  if (upper.includes('GND') || upper === '−' || fromRole === 'ground') return '#27272a';
  if (upper.includes('5V') || upper.includes('VCC') || upper.includes('VIN') || upper === '+' || fromRole === 'power') return '#ef4444';
  if (upper.includes('TRIG')) return '#22c55e';
  if (upper.includes('ECHO')) return '#f59e0b';
  if (upper.includes('SIG') || upper.includes('OUT')) return '#a855f7';
  if (fromRole === 'analog') return '#06b6d4';
  return '#3b82f6';
}
