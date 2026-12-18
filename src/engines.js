// Engine catalogue + cylinder geometry generation.
// Each cylinder: { x, bank (deg), pin (deg) } — x along the crank axis,
// bank = cylinder axis angle around the crank, pin = crank-pin angle.

const inline = (n, pins, pitch = 1.25) =>
  pins.map((pin, j) => ({ x: (j - (n - 1) / 2) * pitch, bank: 0, pin }));

// V engine: one crank pin per row shared by both banks (split pins via splitPin).
const vee = (rows, angle, pins, { pitch = 1.3, splitPin = 0 } = {}) => {
  const cyl = [];
  pins.forEach((pin, j) => {
    const x = (j - (rows - 1) / 2) * pitch;
    cyl.push({ x: x - pitch * 0.2, bank: -angle / 2, pin });
    cyl.push({ x: x + pitch * 0.2, bank: angle / 2, pin: pin + splitPin });
  });
  return cyl;
};

const boxer = (rows, pins, pitch = 1.3) => {
  const cyl = [];
  pins.forEach((pin, j) => {
    const x = (j - (rows - 1) / 2) * pitch;
    cyl.push({ x: x - pitch * 0.22, bank: -90, pin });
    cyl.push({ x: x + pitch * 0.22, bank: 90, pin: pin + 180 });
  });
  return cyl;
};

// W16: two VR8 banks 90° apart, each VR8 zig-zags ±7.5°.
const w16 = () => {
  const pins = [0, 90, 270, 180, 180, 270, 90, 0];
  const pitch = 0.82;
  const cyl = [];
  pins.forEach((pin, j) => {
    const x = (j - 3.5) * pitch;
    const zig = j % 2 === 0 ? -7.5 : 7.5;
    cyl.push({ x: x - 0.14, bank: -45 + zig, pin: pin + zig });
    cyl.push({ x: x + 0.14, bank: 45 + zig, pin: pin + zig + 45 });
  });
  return cyl;
};

// Assign 4-stroke firing offsets (deg, 0..720) so that cylinders reach
// compression TDC in an evenly interleaved order.
function assignFiring(cyls) {
  const n = cyls.length;
  const step = 720 / n;
  const tdc = cyls.map((c) => (((c.bank - c.pin) % 360) + 360) % 360);
  const base = Math.min(...tdc);
  const free = new Array(n).fill(true);
  const slotErr = (a) => {
    let best = { k: -1, err: Infinity };
    for (let k = 0; k < n; k++) {
      if (!free[k]) continue;
      const d = Math.abs(((a - base - k * step + 1080) % 720) - 360);
      const err = 360 - d;
      if (err < best.err) best = { k, err };
    }
    return best;
  };
  const order = cyls.map((_, i) => i).sort((i, j) => tdc[i] - tdc[j] || i - j);
  for (const i of order) {
    const o1 = slotErr(tdc[i]);
    const o2 = slotErr(tdc[i] + 360);
    const pick = o2.err < o1.err ? { ...o2, a: tdc[i] + 360 } : { ...o1, a: tdc[i] };
    free[pick.k] = false;
    cyls[i].fire = pick.a;
  }
  return cyls;
}

const GEARS6 = [3.64, 2.18, 1.54, 1.18, 0.95, 0.79];

export const ENGINES = [
  {
    id: 'i4',
    code: 'I4',
    name: '직렬 4기통 터보',
    short: '직렬4',
    displacement: 2.0,
    turbo: 1,
    cylinders: inline(4, [0, 180, 180, 0]),
    maxTorque: 400, torqueFrom: 1900, torqueTo: 4500,
    idle: 800, redline: 7000, lowFrac: 0.45, highFrac: 0.62,
    inertia: 0.13,
    mass: 1450, final: 4.1, gears: GEARS6,
    sound: { formants: [150, 380, 1200], rasp: 0.35, imbalance: [0, 0.02, 0.04, 0.01], gain: 1.0 },
    accent: '#5aa9e6',
  },
  {
    id: 'i6',
    code: 'I6',
    name: '직렬 6기통 트윈터보',
    short: '직렬6',
    displacement: 3.0,
    turbo: 2,
    cylinders: inline(6, [0, 120, 240, 240, 120, 0], 1.15),
    maxTorque: 600, torqueFrom: 2000, torqueTo: 5200,
    idle: 750, redline: 7300, lowFrac: 0.45, highFrac: 0.66,
    inertia: 0.17,
    mass: 1600, final: 3.46, gears: GEARS6,
    sound: { formants: [170, 460, 1500], rasp: 0.3, imbalance: [0, 0.01, 0.02, 0.01, 0, 0.02], gain: 1.0 },
    accent: '#63c5a0',
  },
  {
    id: 'v6',
    code: 'V6',
    name: 'V형 6기통 트윈터보',
    short: 'V6',
    displacement: 3.5,
    turbo: 2,
    cylinders: vee(3, 60, [0, 120, 240], { splitPin: 60 }),
    maxTorque: 620, torqueFrom: 2300, torqueTo: 5000,
    idle: 800, redline: 7200, lowFrac: 0.42, highFrac: 0.62,
    inertia: 0.16,
    mass: 1650, final: 3.55, gears: GEARS6,
    sound: { formants: [140, 360, 1100], rasp: 0.4, imbalance: [0, 0.08, 0.02, 0.1, 0.03, 0.06], gain: 1.0 },
    accent: '#e0a458',
  },
  {
    id: 'v8',
    code: 'V8',
    name: 'V형 8기통 크로스플레인',
    short: 'V8',
    displacement: 5.0,
    turbo: 0,
    cylinders: vee(4, 90, [0, 90, 270, 180]),
    maxTorque: 570, torqueFrom: 4200, torqueTo: 5400,
    idle: 700, redline: 7500, lowFrac: 0.62, highFrac: 0.78,
    inertia: 0.2,
    mass: 1700, final: 3.73, gears: GEARS6,
    // cross-plane bank-to-bank firing imbalance → burble
    sound: { formants: [110, 290, 900], rasp: 0.5, imbalance: [0, 0.22, 0.05, 0.3, 0.02, 0.25, 0.08, 0.18], gain: 1.1 },
    accent: '#e86a4b',
  },
  {
    id: 'v10',
    code: 'V10',
    name: 'V형 10기통 자연흡기',
    short: 'V10',
    displacement: 5.2,
    turbo: 0,
    cylinders: vee(5, 90, [0, 72, 144, 216, 288], { pitch: 1.2, splitPin: 18 }),
    maxTorque: 565, torqueFrom: 6000, torqueTo: 6800,
    idle: 900, redline: 8700, lowFrac: 0.55, highFrac: 0.84,
    inertia: 0.15,
    mass: 1550, final: 3.9, gears: GEARS6,
    sound: { formants: [190, 520, 1700], rasp: 0.45, imbalance: [0, 0.04, 0.08, 0.02, 0.06, 0.01, 0.05, 0.03, 0.07, 0.02], gain: 1.0 },
    accent: '#c792ea',
  },
  {
    id: 'v12',
    code: 'V12',
    name: 'V형 12기통 자연흡기',
    short: 'V12',
    displacement: 6.5,
    turbo: 0,
    cylinders: vee(6, 60, [0, 120, 240, 240, 120, 0], { pitch: 1.15 }),
    maxTorque: 720, torqueFrom: 5500, torqueTo: 7000,
    idle: 900, redline: 9000, lowFrac: 0.6, highFrac: 0.82,
    inertia: 0.19,
    mass: 1650, final: 3.6, gears: GEARS6,
    sound: { formants: [230, 640, 2100], rasp: 0.35, imbalance: new Array(12).fill(0).map((_, i) => (i % 3) * 0.02), gain: 1.0 },
    accent: '#f25f5c',
  },
  {
    id: 'w16',
    code: 'W16',
    name: 'W형 16기통 쿼드터보',
    short: 'W16',
    displacement: 8.0,
    turbo: 4,
    cylinders: w16(),
    maxTorque: 1600, torqueFrom: 2000, torqueTo: 6000,
    idle: 800, redline: 6800, lowFrac: 0.35, highFrac: 0.82,
    inertia: 0.34,
    mass: 1990, final: 3.1, gears: [3.18, 2.26, 1.68, 1.29, 1.03, 0.84],
    sound: { formants: [120, 330, 1000], rasp: 0.4, imbalance: new Array(16).fill(0).map((_, i) => ((i * 7) % 5) * 0.03), gain: 1.05 },
    accent: '#4d9de0',
  },
  {
    id: 'h6',
    code: 'F6',
    name: '수평대향 6기통 박서',
    short: '박서6',
    displacement: 4.0,
    turbo: 0,
    cylinders: boxer(3, [0, 120, 240]),
    maxTorque: 470, torqueFrom: 5500, torqueTo: 6800,
    idle: 850, redline: 9000, lowFrac: 0.6, highFrac: 0.8,
    inertia: 0.14,
    mass: 1450, final: 3.97, gears: GEARS6,
    sound: { formants: [180, 480, 1600], rasp: 0.45, imbalance: [0, 0.05, 0.02, 0.06, 0.01, 0.04], gain: 1.0 },
    accent: '#ffc857',
  },
];

// Motorcycle engines: small, light, high-revving, 6-speed sequential gearbox with a
// tall primary + chain final drive (overall ratio is gears × final). mass / wheelR / cda /
// maxAccel describe a typical bike with its rider for the engine-only dyno.
const BIKE_GEARS = [2.6, 1.95, 1.6, 1.38, 1.24, 1.15];
const bike = (o) => ({ bike: true, turbo: 0, gears: BIKE_GEARS, wheelR: 0.31, cda: 0.38, maxAccel: 9.8, ...o });
ENGINES.push(
  bike({
    id: 'm1',
    code: '1',
    name: '단기통',
    short: '단기통',
    displacement: 0.69,
    cylinders: inline(1, [0]),
    maxTorque: 74, torqueFrom: 6000, torqueTo: 7200,
    idle: 1500, redline: 9000, lowFrac: 0.6, highFrac: 0.82,
    inertia: 0.035,
    mass: 230, final: 4.3,
    sound: { formants: [95, 260, 900], rasp: 0.55, imbalance: [0], gain: 1.05 },
    accent: '#e0a458',
  }),
  bike({
    id: 'm2p',
    code: 'P2',
    name: '병렬 2기통 270°',
    short: '병렬2',
    displacement: 0.69,
    cylinders: inline(2, [0, 270], 1.2),
    maxTorque: 68, torqueFrom: 6000, torqueTo: 7000,
    idle: 1250, redline: 10000, lowFrac: 0.62, highFrac: 0.8,
    inertia: 0.04,
    mass: 260, final: 4.6,
    sound: { formants: [120, 330, 1100], rasp: 0.45, imbalance: [0, 0.12], gain: 1.0 },
    accent: '#63c5a0',
  }),
  bike({
    id: 'mvh',
    code: 'V2',
    name: '45° V트윈 크루저',
    short: '빅트윈',
    displacement: 1.87,
    cylinders: vee(1, 45, [0], { pitch: 1.3 }),
    maxTorque: 155, torqueFrom: 2800, torqueTo: 3600,
    idle: 900, redline: 5600, lowFrac: 0.78, highFrac: 0.82,
    inertia: 0.07,
    mass: 400, final: 2.9, wheelR: 0.33, cda: 0.55, maxAccel: 7,
    // the uneven 315° / 405° firing makes the potato-potato rhythm on its own
    sound: { formants: [70, 190, 620], rasp: 0.6, imbalance: [0, 0.25], gain: 1.15 },
    accent: '#f25f5c',
  }),
  bike({
    id: 'mvd',
    code: 'L2',
    name: '90° L트윈',
    short: 'L트윈',
    displacement: 0.94,
    cylinders: vee(1, 90, [0], { pitch: 1.3 }),
    maxTorque: 104, torqueFrom: 7000, torqueTo: 8800,
    idle: 1200, redline: 11000, lowFrac: 0.6, highFrac: 0.82,
    inertia: 0.045,
    mass: 270, final: 4.5,
    sound: { formants: [105, 300, 1000], rasp: 0.55, imbalance: [0, 0.15], gain: 1.1 },
    accent: '#e86a4b',
  }),
  bike({
    id: 'm3',
    code: 'I3',
    name: '직렬 3기통',
    short: '직렬3',
    displacement: 0.89,
    cylinders: inline(3, [0, 240, 120], 1.15),
    maxTorque: 93, torqueFrom: 6500, torqueTo: 7500,
    idle: 1150, redline: 11500, lowFrac: 0.62, highFrac: 0.8,
    inertia: 0.04,
    mass: 270, final: 4.6,
    sound: { formants: [140, 400, 1350], rasp: 0.4, imbalance: [0, 0.03, 0.05], gain: 1.0 },
    accent: '#5aa9e6',
  }),
  bike({
    id: 'm4',
    code: 'I4',
    name: '직렬 4기통 슈퍼바이크',
    short: '직렬4',
    displacement: 1.0,
    cylinders: inline(4, [0, 180, 180, 0], 1.0),
    maxTorque: 113, torqueFrom: 10500, torqueTo: 11800,
    idle: 1200, redline: 14500, lowFrac: 0.45, highFrac: 0.86,
    inertia: 0.035,
    mass: 280, final: 4.7,
    sound: { formants: [230, 700, 2300], rasp: 0.3, imbalance: [0, 0.01, 0.02, 0.01], gain: 1.0 },
    accent: '#c792ea',
  }),
  bike({
    id: 'mv4',
    code: 'V4',
    name: 'V형 4기통',
    short: 'V4',
    displacement: 1.1,
    // 70° offset pins: the 'twin pulse' firing of a racing V4
    cylinders: vee(2, 90, [0, 70], { pitch: 1.2 }),
    maxTorque: 124, torqueFrom: 9500, torqueTo: 11500,
    idle: 1200, redline: 15000, lowFrac: 0.5, highFrac: 0.85,
    inertia: 0.04,
    mass: 280, final: 4.6,
    sound: { formants: [170, 520, 1700], rasp: 0.45, imbalance: [0, 0.12, 0.04, 0.14], gain: 1.1 },
    accent: '#ffc857',
  }),
  bike({
    id: 'mb2',
    code: 'B2',
    name: '수평대향 2기통 박서',
    short: '박서2',
    displacement: 1.3,
    cylinders: boxer(1, [0]),
    maxTorque: 149, torqueFrom: 5500, torqueTo: 6800,
    idle: 1000, redline: 9000, lowFrac: 0.7, highFrac: 0.82,
    inertia: 0.06,
    mass: 330, final: 3.4, cda: 0.5, maxAccel: 8,
    sound: { formants: [100, 270, 850], rasp: 0.45, imbalance: [0, 0.06], gain: 1.05 },
    accent: '#4d9de0',
  }),
);

// Electric drive units. One fixed reduction gear; torque is flat up to the base speed,
// then power stays constant. Figures are for the combined motors.
const electric = (o) => ({ electric: true, cylinders: [], turbo: 0, displacement: 0, idle: 0, lowFrac: 1, highFrac: 1, ...o });
ENGINES.push(
  electric({
    id: 'ev1',
    code: 'EM1',
    name: '싱글 전기모터',
    short: '싱글 모터',
    units: 1,
    maxTorque: 430, baseRpm: 5200, redline: 16000,
    inertia: 0.06, mass: 1800, final: 9.0, gears: [1],
    accent: '#3fb8c9',
  }),
  electric({
    id: 'ev2',
    code: 'EM2',
    name: '듀얼 전기모터',
    short: '듀얼 모터',
    units: 2,
    maxTorque: 1000, baseRpm: 5400, redline: 16000,
    inertia: 0.1, mass: 2300, final: 8.1, gears: [1],
    accent: '#3fb8c9',
  }),
  electric({
    id: 'evm',
    code: 'EM4',
    name: '트라이·쿼드 전기모터',
    short: '멀티 모터',
    units: 4,
    maxTorque: 1700, baseRpm: 7900, redline: 16000,
    inertia: 0.16, mass: 2150, final: 5.6, gears: [1],
    accent: '#3fb8c9',
  }),
);

for (const e of ENGINES) {
  if (!e.electric) assignFiring(e.cylinders);
  e.count = e.cylinders.length;
}

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// Normalised full-load torque curve (0..1) at a given rpm.
export function torqueCurve(e, rpm) {
  if (e.electric) {
    if (rpm <= e.baseRpm) return 1;
    // constant power above base speed, easing off near the motor's top speed
    return (e.baseRpm / rpm) * (rpm > e.redline * 0.92 ? Math.max(0, 1 - (rpm - e.redline * 0.92) / (e.redline * 0.12)) : 1);
  }
  if (rpm <= 0) return e.lowFrac * 0.8;
  if (rpm < e.torqueFrom) {
    const t = rpm / e.torqueFrom;
    return e.lowFrac * 0.8 + (1 - e.lowFrac * 0.8) * smooth(Math.pow(t, 0.8));
  }
  if (rpm <= e.torqueTo) return 1;
  const t = Math.min(1.2, (rpm - e.torqueTo) / (e.redline - e.torqueTo));
  return Math.max(0, 1 - (1 - e.highFrac) * Math.pow(t, 1.4));
}

// Peak power (PS) estimated from the curve.
export function peakPower(e) {
  let best = 0;
  let bestRpm = 0;
  for (let rpm = 1000; rpm <= e.redline; rpm += 50) {
    const p = (e.maxTorque * torqueCurve(e, rpm) * rpm) / 7023;
    if (p > best) {
      best = p;
      bestRpm = rpm;
    }
  }
  return { ps: Math.round(best), rpm: bestRpm };
}
