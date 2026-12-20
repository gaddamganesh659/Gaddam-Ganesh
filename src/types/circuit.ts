export type ComponentType =
  | 'arduino_uno'
  | 'hc_sr04'
  | 'breadboard'
  | 'led'
  | 'resistor'
  | 'pushbutton'
  | 'switch'
  | 'potentiometer'
  | 'buzzer'
  | 'battery'
  | 'servo'
  | 'transistor_npn'
  | 'diode'
  | 'capacitor'
  | 'ldr';

export type PinRole = 'power' | 'ground' | 'digital' | 'analog' | 'signal' | 'passive';

export interface PinDef {
  id: string;
  label: string;
  /** Local X coordinate inside the component's unrotated bounding box */
  x: number;
  /** Local Y coordinate inside the component's unrotated bounding box */
  y: number;
  role: PinRole;
  description: string;
  /** Optional breadboard internal net group key */
  internalNet?: string;
}

export interface ComponentSpec {
  type: ComponentType;
  name: string;
  shortName: string;
  category: 'Controllers' | 'Sensors' | 'Output' | 'Passive' | 'Power' | 'Prototyping' | 'Semiconductors' | 'Input';
  width: number;
  height: number;
  summary: string;
  operatingPrinciple: string;
  applications: string[];
  specs: Array<{ label: string; value: string }>;
  exampleConnections: Array<{ from: string; to: string; note: string }>;
  pins: PinDef[];
}

export interface CircuitComponentProps {
  /** Resistance in ohms (resistor, potentiometer) */
  resistance?: number;
  /** LED color */
  ledColor?: 'red' | 'green' | 'blue' | 'amber' | 'white';
  /** Battery voltage in volts */
  voltage?: number;
  /** Button pressed state */
  pressed?: boolean;
  /** SPDT Switch position ('A' | 'B') */
  switchPos?: 'A' | 'B';
  /** Potentiometer wiper ratio 0..1 */
  wiper?: number;
  /** HC-SR04 target distance in cm (2..400) */
  distanceCm?: number;
  /** LDR ambient light in lux (10..1000) */
  lux?: number;
  /** Servo target angle (0..180) */
  servoAngle?: number;
  /** Capacitor value in uF */
  capacitanceUf?: number;
  /** Custom user label */
  label?: string;
}

export interface PlacedComponent {
  id: string;
  type: ComponentType;
  x: number;
  y: number;
  rotation: 0 | 90 | 180 | 270;
  props: CircuitComponentProps;
}

export interface Wire {
  id: string;
  fromCompId: string;
  fromPinId: string;
  toCompId: string;
  toPinId: string;
  color: string;
  style?: 'orthogonal' | 'bezier';
}

export interface CircuitData {
  components: PlacedComponent[];
  wires: Wire[];
}

export interface DiagnosticIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  title: string;
  message: string;
  componentId?: string;
}

export interface ComponentRuntimeState {
  /** Current flowing through component in amps */
  currentA: number;
  /** Voltage drop across component primary terminals */
  voltageV: number;
  /** Power dissipated in watts */
  powerW: number;
  /** LED normalized brightness 0..1 */
  brightness?: number;
  /** LED/component overcurrent damaged */
  burned?: boolean;
  /** Buzzer active state */
  active?: boolean;
  /** HC-SR04 calculated echo pulse in microseconds */
  echoUs?: number;
  /** Servo current live angle in degrees */
  servoAngle?: number;
  /** Transistor conducting state */
  conducting?: boolean;
  /** Capacitor stored voltage */
  capVoltageV?: number;
}

export interface PinRuntimeState {
  voltageV: number | null;
  netId: string;
  driven?: 'HIGH' | 'LOW' | 'PWM';
  pwmDuty?: number;
}

export interface SimulationResult {
  running: boolean;
  valid: boolean;
  timestamp: number;
  /** Key: `${compId}:${pinId}` */
  pinStates: Record<string, PinRuntimeState>;
  /** Key: compId */
  componentStates: Record<string, ComponentRuntimeState>;
  /** Key: wireId -> current in amps (approximate branch indicator) */
  wireCurrents: Record<string, number>;
  /** Key: netId -> voltage */
  netVoltages: Record<string, number | null>;
  diagnostics: DiagnosticIssue[];
  /** Total estimated supply current in mA */
  totalCurrentMa: number;
  /** Total estimated power in mW */
  totalPowerMw: number;
  /** Active Arduino pin states from code runner */
  arduinoPins: Record<string, { mode: 'INPUT' | 'OUTPUT'; value: number }>;
}

export interface WebCodeBundle {
  html: string;
  css: string;
  js: string;
}

export interface ProjectRecord {
  id: string;
  name: string;
  description: string;
  category: string;
  circuit: CircuitData;
  arduinoCode: string;
  webCode: WebCodeBundle;
  createdAt: string;
  updatedAt: string;
}

export interface LibraryProject {
  id: string;
  name: string;
  category:
    | 'Arduino'
    | 'Robotics'
    | 'IoT'
    | 'Sensors'
    | 'Smart Devices'
    | 'Assistive Technology'
    | 'Automation'
    | 'Science Fair';
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  estimatedTime: string;
  image?: string;
  description: string;
  componentsList: Array<{ name: string; qty: number; role: string }>;
  pinConnections: Array<{ from: string; to: string; signal: string }>;
  buildSteps: string[];
  testingSteps: string[];
  circuit: CircuitData;
  arduinoCode: string;
  webCode: WebCodeBundle;
  simulatable: boolean;
}

export interface UserPreferences {
  theme: 'dark' | 'light';
  reducedMotion: boolean;
  gridSnap: boolean;
  wireStyle: 'orthogonal' | 'bezier';
  showCurrentFlow: boolean;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  preferences: UserPreferences;
}

export type AppView = 'simulator' | 'coding' | 'projects' | 'timer' | 'dashboard';
