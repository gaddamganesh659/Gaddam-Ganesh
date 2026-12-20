import type { LibraryProject } from '../types/circuit';

export const LIBRARY_PROJECTS: LibraryProject[] = [
  {
    id: 'led-breadboard-series',
    name: 'LED & Resistor Breadboard Series Circuit',
    category: 'Science Fair',
    difficulty: 'Beginner',
    estimatedTime: '15 min',
    image: '/src/assets/images/project_led_breadboard_1797767570825.jpg',
    description:
      'Construct a classic current-limited LED indicator directly across a real solderless breadboard matrix. Demonstrates Ohm’s law, internal vertical strip continuity, and safe LED forward current.',
    componentsList: [
      { name: '9V DC Battery', qty: 1, role: 'Power supply' },
      { name: 'Solderless Breadboard (400-pt)', qty: 1, role: 'Prototyping matrix' },
      { name: 'Axial Resistor (330 Ω)', qty: 1, role: 'Limits LED current to ~21 mA' },
      { name: '5mm Green LED', qty: 1, role: 'Light-emitting load' },
    ],
    pinConnections: [
      { from: 'Battery (+)', to: 'Breadboard Top + (1)', signal: '+9V Rail' },
      { from: 'Battery (−)', to: 'Breadboard Top − (1)', signal: 'GND Rail' },
      { from: 'Breadboard Top + (5)', to: 'Resistor T1', signal: '+9V Feed' },
      { from: 'Resistor T2', to: 'LED Anode (+)', signal: 'Current-limited' },
      { from: 'LED Cathode (−)', to: 'Breadboard Top − (10)', signal: 'GND Return' },
    ],
    buildSteps: [
      'Connect the 9V battery positive (+) terminal to the red top power rail of the breadboard.',
      'Connect the battery negative (−) terminal to the blue top ground rail.',
      'Wire a jumper from the red (+) rail to Terminal 1 of the 330 Ω resistor.',
      'Connect Terminal 2 of the resistor to the longer Anode (+) lead of the LED.',
      'Return the shorter Cathode (−) lead of the LED to the blue (−) ground rail.',
    ],
    testingSteps: [
      'Run the simulation and confirm the green LED illuminates brightly without an overcurrent warning.',
      'Open the Measurements tab and verify forward current sits near 20.5 mA.',
      'Lower the resistor to 50 Ω to watch the simulator trigger the LED overcurrent burnout alert!',
    ],
    simulatable: true,
    circuit: {
      components: [
        { id: 'bat1', type: 'battery', x: 80, y: 160, rotation: 0, props: { voltage: 9, label: '9V Supply' } },
        { id: 'bb1', type: 'breadboard', x: 240, y: 200, rotation: 0, props: {} },
        { id: 'res1', type: 'resistor', x: 310, y: 92, rotation: 0, props: { resistance: 330 } },
        { id: 'led1', type: 'led', x: 495, y: 68, rotation: 0, props: { ledColor: 'green' } },
      ],
      wires: [
        { id: 'w1', fromCompId: 'bat1', fromPinId: 'POS', toCompId: 'bb1', toPinId: 'TP1', color: '#ef4444' },
        { id: 'w2', fromCompId: 'bat1', fromPinId: 'NEG', toCompId: 'bb1', toPinId: 'TN1', color: '#27272a' },
        { id: 'w3', fromCompId: 'bb1', fromPinId: 'TP5', toCompId: 'res1', toPinId: 'T1', color: '#ef4444' },
        { id: 'w4', fromCompId: 'res1', fromPinId: 'T2', toCompId: 'led1', toPinId: 'A', color: '#f59e0b' },
        { id: 'w5', fromCompId: 'led1', fromPinId: 'K', toCompId: 'bb1', toPinId: 'TN12', color: '#27272a' },
      ],
    },
    arduinoCode: `// Standalone analog/DC circuit — no Arduino required.
// Try adding an Arduino Uno to drive this LED programmatically!`,
    webCode: {
      html: `<div class="card">
  <h2>Ohm's Law Calculator</h2>
  <label>Supply (V): <input id="v" type="number" value="9" step="0.5" /></label>
  <label>LED Vf (V): <input id="vf" type="number" value="2.2" step="0.1" /></label>
  <label>Resistance (Ω): <input id="r" type="number" value="330" step="10" /></label>
  <div id="out" class="result"></div>
</div>`,
      css: `body { font-family: system-ui, sans-serif; background: #101114; color: #f3f4f6; display: grid; place-items: center; min-height: 92vh; margin: 0; }
.card { background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12); padding: 24px; border-radius: 14px; width: 290px; }
h2 { margin: 0 0 14px; font-size: 16px; }
label { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; font-size: 13px; color: #a5aab5; }
input { width: 90px; background: #181a1f; border: 1px solid #2d3139; color: #fff; border-radius: 6px; padding: 4px 8px; }
.result { margin-top: 14px; padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.1); font-family: monospace; color: #60a5fa; font-size: 14px; }`,
      js: `const calc = () => {
  const v = Number(document.getElementById('v').value);
  const vf = Number(document.getElementById('vf').value);
  const r = Math.max(1, Number(document.getElementById('r').value));
  const ma = Math.max(0, (v - vf) / r) * 1000;
  document.getElementById('out').textContent = 'Current: ' + ma.toFixed(2) + ' mA';
  console.log('Calculated LED current:', ma.toFixed(2), 'mA');
};
['v','vf','r'].forEach(id => document.getElementById(id).addEventListener('input', calc));
calc();`,
    },
  },

  {
    id: 'ultrasonic-distance-alarm',
    name: 'HC-SR04 Ultrasonic Distance Alarm',
    category: 'Sensors',
    difficulty: 'Intermediate',
    estimatedTime: '35 min',
    image: '/src/assets/images/project_ultrasonic_radar_1797767567570.jpg',
    description:
      'Wire an HC-SR04 ultrasonic sonar sensor to an Arduino Uno R3 with an active piezo buzzer and warning LED. Drag the target distance slider in the inspector to trigger live acoustic and visual alerts.',
    componentsList: [
      { name: 'Arduino Uno R3', qty: 1, role: 'Microcontroller' },
      { name: 'HC-SR04 Ultrasonic Sensor', qty: 1, role: 'Sonar rangefinder' },
      { name: 'Active Piezo Buzzer', qty: 1, role: 'Proximity alert horn' },
      { name: '5mm Red LED + 220 Ω Resistor', qty: 1, role: 'Visual alarm indicator' },
    ],
    pinConnections: [
      { from: 'HC-SR04 VCC', to: 'Arduino 5V', signal: '5V Power' },
      { from: 'HC-SR04 GND', to: 'Arduino GND', signal: 'Ground' },
      { from: 'HC-SR04 TRIG', to: 'Arduino D9', signal: '10 µs Trigger' },
      { from: 'HC-SR04 ECHO', to: 'Arduino D10', signal: 'Echo Pulse' },
      { from: 'Buzzer (+)', to: 'Arduino D8', signal: 'Alarm Drive' },
      { from: 'D13 → 220 Ω → LED (+)', to: 'Arduino GND', signal: 'Status LED' },
    ],
    buildSteps: [
      'Power the HC-SR04 sensor from the Arduino Uno regulated 5V and GND pins.',
      'Wire TRIG to digital pin D9 and ECHO to digital pin D10.',
      'Connect the piezo buzzer positive (+) lead to D8 and negative (−) lead to GND.',
      'Connect a 220 Ω resistor in series with the red LED from D13 to GND.',
    ],
    testingSteps: [
      'Click Run Simulation and switch to the Coding Lab or leave running to execute the sketch.',
      'Select the HC-SR04 sensor on the canvas and drag Target Distance below 30 cm.',
      'Verify both the buzzer acoustic rings and warning LED activate simultaneously.',
    ],
    simulatable: true,
    circuit: {
      components: [
        { id: 'uno1', type: 'arduino_uno', x: 90, y: 170, rotation: 0, props: {} },
        { id: 'sr04', type: 'hc_sr04', x: 470, y: 76, rotation: 0, props: { distanceCm: 24 } },
        { id: 'buz1', type: 'buzzer', x: 520, y: 270, rotation: 0, props: {} },
        { id: 'res1', type: 'resistor', x: 430, y: 380, rotation: 0, props: { resistance: 220 } },
        { id: 'led1', type: 'led', x: 585, y: 356, rotation: 0, props: { ledColor: 'red' } },
      ],
      wires: [
        { id: 'uw1', fromCompId: 'uno1', fromPinId: '5V', toCompId: 'sr04', toPinId: 'VCC', color: '#ef4444' },
        { id: 'uw2', fromCompId: 'uno1', fromPinId: 'GND_T', toCompId: 'sr04', toPinId: 'GND', color: '#27272a' },
        { id: 'uw3', fromCompId: 'uno1', fromPinId: 'D9', toCompId: 'sr04', toPinId: 'TRIG', color: '#22c55e' },
        { id: 'uw4', fromCompId: 'uno1', fromPinId: 'D10', toCompId: 'sr04', toPinId: 'ECHO', color: '#f59e0b' },
        { id: 'uw5', fromCompId: 'uno1', fromPinId: 'D8', toCompId: 'buz1', toPinId: 'POS', color: '#a855f7' },
        { id: 'uw6', fromCompId: 'buz1', fromPinId: 'NEG', toCompId: 'uno1', toPinId: 'GND_B1', color: '#27272a' },
        { id: 'uw7', fromCompId: 'uno1', fromPinId: 'D13', toCompId: 'res1', toPinId: 'T1', color: '#3b82f6' },
        { id: 'uw8', fromCompId: 'res1', fromPinId: 'T2', toCompId: 'led1', toPinId: 'A', color: '#f97316' },
        { id: 'uw9', fromCompId: 'led1', fromPinId: 'K', toCompId: 'uno1', toPinId: 'GND_B2', color: '#27272a' },
      ],
    },
    arduinoCode: `const int trigPin = 9;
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
  digitalWrite(trigPin, HIGH);
  delay(20);
  digitalWrite(trigPin, LOW);

  int duration = pulseIn(echoPin, HIGH);
  int distanceCm = duration / 58;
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
    webCode: {
      html: `<div class="radar">
  <h3>Ultrasonic Distance Telemetry</h3>
  <input id="dist" type="range" min="2" max="200" value="24" />
  <div id="readout">24 cm — ALERT</div>
</div>`,
      css: `body { background: #101114; color: #f3f4f6; font-family: system-ui, sans-serif; display: grid; place-items: center; min-height: 92vh; margin: 0; }
.radar { width: 320px; padding: 24px; border: 1px solid rgba(255,255,255,0.12); border-radius: 14px; background: rgba(255,255,255,0.05); text-align: center; }
input { width: 100%; margin: 16px 0; }
#readout { font-family: monospace; font-size: 16px; color: #38bdf8; }`,
      js: `const s = document.getElementById('dist');
const r = document.getElementById('readout');
s.addEventListener('input', () => {
  const cm = Number(s.value);
  r.textContent = cm + ' cm — ' + (cm < 35 ? 'PROXIMITY ALERT' : 'CLEAR');
  r.style.color = cm < 35 ? '#f87171' : '#38bdf8';
  console.log('Target:', cm, 'cm');
});`,
    },
  },

  {
    id: 'servo-pot-controller',
    name: 'Servo Angle & Potentiometer Controller',
    category: 'Robotics',
    difficulty: 'Intermediate',
    estimatedTime: '25 min',
    image: '/src/assets/images/project_servo_controller_1797767571377.jpg',
    description:
      'Use a rotary 10 kΩ potentiometer as an analog voltage divider feeding Arduino A0 to command an SG90 micro servo horn smoothly from 0° to 180°.',
    componentsList: [
      { name: 'Arduino Uno R3', qty: 1, role: 'ADC & PWM controller' },
      { name: 'Rotary Potentiometer (10 kΩ)', qty: 1, role: 'Analog angle dial' },
      { name: 'SG90 Micro Servo Motor', qty: 1, role: 'Closed-loop actuator' },
    ],
    pinConnections: [
      { from: 'Potentiometer VCC', to: 'Arduino 5V', signal: '+5V Divider Top' },
      { from: 'Potentiometer GND', to: 'Arduino GND', signal: 'GND Reference' },
      { from: 'Potentiometer OUT', to: 'Arduino A0', signal: '0–5V Analog' },
      { from: 'Servo VCC', to: 'Arduino 5V', signal: '+5V Power' },
      { from: 'Servo GND', to: 'Arduino GND', signal: 'Ground' },
      { from: 'Servo SIG', to: 'Arduino D9', signal: 'PWM Control' },
    ],
    buildSteps: [
      'Connect the potentiometer outer pins to 5V and GND, and the center wiper to A0.',
      'Wire the SG90 servo power leads to 5V and GND.',
      'Attach the orange signal wire to PWM pin D9.',
    ],
    testingSteps: [
      'Click Run Simulation.',
      'Select the potentiometer and sweep its wiper slider from 0% to 100%.',
      'Watch the white SG90 servo horn physically rotate across its full 180° arc.',
    ],
    simulatable: true,
    circuit: {
      components: [
        { id: 'uno1', type: 'arduino_uno', x: 80, y: 150, rotation: 0, props: {} },
        { id: 'pot1', type: 'potentiometer', x: 465, y: 265, rotation: 0, props: { resistance: 10000, wiper: 0.65 } },
        { id: 'srv1', type: 'servo', x: 455, y: 95, rotation: 0, props: { servoAngle: 117 } },
      ],
      wires: [
        { id: 'sw1', fromCompId: 'uno1', fromPinId: '5V', toCompId: 'pot1', toPinId: 'VCC', color: '#ef4444' },
        { id: 'sw2', fromCompId: 'uno1', fromPinId: 'GND_B1', toCompId: 'pot1', toPinId: 'GND', color: '#27272a' },
        { id: 'sw3', fromCompId: 'pot1', fromPinId: 'WIPER', toCompId: 'uno1', toPinId: 'A0', color: '#06b6d4' },
        { id: 'sw4', fromCompId: 'uno1', fromPinId: '5V', toCompId: 'srv1', toPinId: 'VCC', color: '#ef4444' },
        { id: 'sw5', fromCompId: 'uno1', fromPinId: 'GND_T', toCompId: 'srv1', toPinId: 'GND', color: '#27272a' },
        { id: 'sw6', fromCompId: 'uno1', fromPinId: 'D9', toCompId: 'srv1', toPinId: 'SIG', color: '#a855f7' },
      ],
    },
    arduinoCode: `const int potPin = A0;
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
    webCode: {
      html: `<div class="box"><h3>Servo PWM Mapper</h3><input id="ang" type="range" min="0" max="180" value="90" /><p id="p">90° → 1500 µs pulse</p></div>`,
      css: `body{background:#101114;color:#f3f4f6;font-family:system-ui;display:grid;place-items:center;min-height:92vh;margin:0}.box{padding:24px;border:1px solid rgba(255,255,255,0.12);border-radius:14px;width:280px;text-align:center}p{font-family:monospace;color:#a78bfa}`,
      js: `const a=document.getElementById('ang'),p=document.getElementById('p');a.addEventListener('input',()=>{const deg=Number(a.value),us=Math.round(1000+(deg/180)*1000);p.textContent=deg+'° → '+us+' µs pulse';});`,
    },
  },

  {
    id: 'arduino-blink-classic',
    name: 'Arduino Uno Pin 13 Blink Sketch',
    category: 'Arduino',
    difficulty: 'Beginner',
    estimatedTime: '10 min',
    image: '/src/assets/images/project_led_breadboard_1797767570825.jpg',
    description:
      'The foundational microcontroller hello-world. Runs live digitalWrite(13, HIGH/LOW) toggles driving both the onboard yellow L LED on the Arduino Uno R3 and an external blue LED through a 220 Ω resistor.',
    componentsList: [
      { name: 'Arduino Uno R3', qty: 1, role: 'Microcontroller' },
      { name: '220 Ω Resistor', qty: 1, role: 'Current limiter' },
      { name: '5mm Blue LED', qty: 1, role: 'External indicator' },
    ],
    pinConnections: [
      { from: 'Arduino D13', to: 'Resistor T1', signal: 'Digital Output' },
      { from: 'Resistor T2', to: 'LED Anode (+)', signal: 'Current-limited' },
      { from: 'LED Cathode (−)', to: 'Arduino GND', signal: 'Return Path' },
    ],
    buildSteps: [
      'Wire digital pin D13 to Terminal 1 of a 220 Ω axial resistor.',
      'Connect Terminal 2 of the resistor to the Anode (+) of the blue LED.',
      'Wire the Cathode (−) lead back to any GND header on the Arduino Uno.',
    ],
    testingSteps: [
      'Click Run Simulation and observe both the onboard yellow L LED and external blue LED blink in sync.',
      'Modify delay(500) in the Coding Lab to change blink cadence live.',
    ],
    simulatable: true,
    circuit: {
      components: [
        { id: 'uno1', type: 'arduino_uno', x: 100, y: 150, rotation: 0, props: {} },
        { id: 'res1', type: 'resistor', x: 465, y: 165, rotation: 0, props: { resistance: 220 } },
        { id: 'led1', type: 'led', x: 615, y: 140, rotation: 0, props: { ledColor: 'blue' } },
      ],
      wires: [
        { id: 'bw1', fromCompId: 'uno1', fromPinId: 'D13', toCompId: 'res1', toPinId: 'T1', color: '#3b82f6' },
        { id: 'bw2', fromCompId: 'res1', fromPinId: 'T2', toCompId: 'led1', toPinId: 'A', color: '#60a5fa' },
        { id: 'bw3', fromCompId: 'led1', fromPinId: 'K', toCompId: 'uno1', toPinId: 'GND_T', color: '#27272a' },
      ],
    },
    arduinoCode: `const int ledPin = 13;

void setup() {
  pinMode(ledPin, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(ledPin, HIGH);
  Serial.println("LED ON");
  delay(650);
  digitalWrite(ledPin, LOW);
  Serial.println("LED OFF");
  delay(650);
}`,
    webCode: { html: '', css: '', js: '' },
  },

  {
    id: 'parallel-switch-leds',
    name: 'SPDT Switch Dual-Branch LED Selector',
    category: 'Automation',
    difficulty: 'Beginner',
    estimatedTime: '20 min',
    image: '/src/assets/images/project_iot_station_1797767571267.jpg',
    description:
      'Toggle current cleanly between an amber and green indicator branch using a single-pole double-throw slide switch powered from a 9 V supply.',
    componentsList: [
      { name: '9V DC Battery', qty: 1, role: 'Power source' },
      { name: 'SPDT Slide Switch', qty: 1, role: 'Branch selector' },
      { name: 'Axial Resistor (330 Ω)', qty: 2, role: 'Current limiting' },
      { name: '5mm Amber & Green LEDs', qty: 2, role: 'Branch indicators' },
    ],
    pinConnections: [
      { from: 'Battery (+)', to: 'Switch COM', signal: '+9V Common' },
      { from: 'Switch A', to: 'R1 → Amber LED → GND', signal: 'Branch A' },
      { from: 'Switch B', to: 'R2 → Green LED → GND', signal: 'Branch B' },
    ],
    buildSteps: [
      'Feed battery (+) into the center COM pin of the SPDT slide switch.',
      'Wire throw A through a 330 Ω resistor to the amber LED.',
      'Wire throw B through a second 330 Ω resistor to the green LED.',
      'Tie both LED cathodes back to Battery (−).',
    ],
    testingSteps: [
      'Run Simulation and click directly on the slide switch knob on the canvas to toggle between A (Amber) and B (Green).',
    ],
    simulatable: true,
    circuit: {
      components: [
        { id: 'bat1', type: 'battery', x: 90, y: 185, rotation: 0, props: { voltage: 9 } },
        { id: 'sw1', type: 'switch', x: 250, y: 185, rotation: 0, props: { switchPos: 'A' } },
        { id: 'r1', type: 'resistor', x: 410, y: 110, rotation: 0, props: { resistance: 330 } },
        { id: 'l1', type: 'led', x: 560, y: 86, rotation: 0, props: { ledColor: 'amber' } },
        { id: 'r2', type: 'resistor', x: 410, y: 270, rotation: 0, props: { resistance: 330 } },
        { id: 'l2', type: 'led', x: 560, y: 246, rotation: 0, props: { ledColor: 'green' } },
      ],
      wires: [
        { id: 'pw1', fromCompId: 'bat1', fromPinId: 'POS', toCompId: 'sw1', toPinId: 'COM', color: '#ef4444' },
        { id: 'pw2', fromCompId: 'sw1', fromPinId: 'A', toCompId: 'r1', toPinId: 'T1', color: '#f59e0b' },
        { id: 'pw3', fromCompId: 'r1', fromPinId: 'T2', toCompId: 'l1', toPinId: 'A', color: '#f59e0b' },
        { id: 'pw4', fromCompId: 'l1', fromPinId: 'K', toCompId: 'bat1', toPinId: 'NEG', color: '#27272a' },
        { id: 'pw5', fromCompId: 'sw1', fromPinId: 'B', toCompId: 'r2', toPinId: 'T1', color: '#22c55e' },
        { id: 'pw6', fromCompId: 'r2', fromPinId: 'T2', toCompId: 'l2', toPinId: 'A', color: '#22c55e' },
        { id: 'pw7', fromCompId: 'l2', fromPinId: 'K', toCompId: 'bat1', toPinId: 'NEG', color: '#27272a' },
      ],
    },
    arduinoCode: `// Pure electromechanical SPDT switch demonstration.`,
    webCode: { html: '', css: '', js: '' },
  },

  {
    id: 'autonomous-rover-guide',
    name: 'Autonomous Obstacle-Avoiding Rover',
    category: 'Smart Devices',
    difficulty: 'Advanced',
    estimatedTime: '90 min',
    image: '/src/assets/images/project_smart_robotics_1797767571243.jpg',
    description:
      'Dual-wheel aluminum chassis guided by an HC-SR04 rangefinder mounted on a sweeping SG90 servo turret for smart obstacle avoidance.',
    componentsList: [
      { name: 'Arduino Uno R3', qty: 1, role: 'Navigation controller' },
      { name: 'HC-SR04 Ultrasonic Sensor', qty: 1, role: 'Forward distance scanner' },
      { name: 'SG90 Micro Servo Motor', qty: 1, role: 'Turret sweep actuator' },
      { name: 'Active Piezo Buzzer', qty: 1, role: 'Collision warning chirp' },
    ],
    pinConnections: [
      { from: 'HC-SR04 TRIG / ECHO', to: 'Arduino D9 / D10', signal: 'Sonar Ping' },
      { from: 'Servo SIG', to: 'Arduino D6', signal: 'Turret PWM' },
      { from: 'Buzzer (+)', to: 'Arduino D8', signal: 'Alert Tone' },
    ],
    buildSteps: [
      'Mount the HC-SR04 ultrasonic sensor onto the servo horn bracket centered at the front of the chassis.',
      'Route power wires through a regulated 5V distribution rail with common GND.',
      'Upload the scan routine and test sweep clearance at 20 cm, 40 cm, and 100 cm.',
    ],
    testingSteps: [
      'Open in Simulator to validate ultrasonic ping logic and warning response while adjusting target distance.',
    ],
    simulatable: true,
    circuit: {
      components: [
        { id: 'uno1', type: 'arduino_uno', x: 80, y: 155, rotation: 0, props: {} },
        { id: 'sr04', type: 'hc_sr04', x: 465, y: 60, rotation: 0, props: { distanceCm: 52 } },
        { id: 'srv1', type: 'servo', x: 480, y: 205, rotation: 0, props: { servoAngle: 90 } },
        { id: 'buz1', type: 'buzzer', x: 505, y: 345, rotation: 0, props: {} },
      ],
      wires: [
        { id: 'rw1', fromCompId: 'uno1', fromPinId: '5V', toCompId: 'sr04', toPinId: 'VCC', color: '#ef4444' },
        { id: 'rw2', fromCompId: 'uno1', fromPinId: 'GND_T', toCompId: 'sr04', toPinId: 'GND', color: '#27272a' },
        { id: 'rw3', fromCompId: 'uno1', fromPinId: 'D9', toCompId: 'sr04', toPinId: 'TRIG', color: '#22c55e' },
        { id: 'rw4', fromCompId: 'uno1', fromPinId: 'D10', toCompId: 'sr04', toPinId: 'ECHO', color: '#f59e0b' },
        { id: 'rw5', fromCompId: 'uno1', fromPinId: '5V', toCompId: 'srv1', toPinId: 'VCC', color: '#ef4444' },
        { id: 'rw6', fromCompId: 'uno1', fromPinId: 'GND_B1', toCompId: 'srv1', toPinId: 'GND', color: '#27272a' },
        { id: 'rw7', fromCompId: 'uno1', fromPinId: 'D6', toCompId: 'srv1', toPinId: 'SIG', color: '#a855f7' },
        { id: 'rw8', fromCompId: 'uno1', fromPinId: 'D8', toCompId: 'buz1', toPinId: 'POS', color: '#06b6d4' },
        { id: 'rw9', fromCompId: 'buz1', fromPinId: 'NEG', toCompId: 'uno1', toPinId: 'GND_B2', color: '#27272a' },
      ],
    },
    arduinoCode: `const int trigPin = 9;
const int echoPin = 10;
const int buzzerPin = 8;

void setup() {
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  pinMode(buzzerPin, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int dist = pulseIn(echoPin, HIGH) / 58;
  Serial.println(dist);
  if (dist < 30) {
    digitalWrite(buzzerPin, HIGH);
  } else {
    digitalWrite(buzzerPin, LOW);
  }
  delay(220);
}`,
    webCode: { html: '', css: '', js: '' },
  },
];

export const PROJECT_CATEGORIES = [
  'All',
  'Arduino',
  'Robotics',
  'IoT',
  'Sensors',
  'Smart Devices',
  'Assistive Technology',
  'Automation',
  'Science Fair',
] as const;
