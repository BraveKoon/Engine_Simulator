import { peakPower } from '../engines.js';
import { inducedPower } from '../physics.js';
import { estimatePerformance } from './catalog.js';
import { bikesFor } from './realBikes.js';

const RIDER = 75; // kg

// Bike styles stand in for the car builder's chassis step.
export const BIKE_STYLES = [
  {
    id: 'sport',
    name: '스포츠',
    en: 'Supersport',
    desc: '풀 카울에 낮은 클립온 핸들, 높은 뒷좌석. 서킷에서 빠르게 달리려고 만든 바이크예요.',
    pros: ['공기저항이 작아 최고속도가 높음', '가볍고 날카로운 핸들링'],
    cons: ['앞으로 숙인 자세라 장거리가 힘듦', '동승자 자리가 좁음'],
    tyreR: '190/55 ZR17', cda: 0.3, clr: 0.13,
  },
  {
    id: 'naked',
    name: '네이키드',
    en: 'Naked',
    desc: '카울 없이 엔진이 드러난 바이크. 넓은 일자 핸들로 똑바로 앉아요.',
    pros: ['편한 자세와 가벼운 몸놀림', '시내에서 다루기 쉬움'],
    cons: ['고속에서 바람을 그대로 맞음'],
    tyreR: '180/55 ZR17', cda: 0.42, clr: 0.14,
  },
  {
    id: 'cruiser',
    name: '크루저',
    en: 'Cruiser',
    desc: '낮은 시트, 앞으로 뻗은 발, 길게 누운 포크. 느긋하게 달리는 미국식 바이크예요.',
    pros: ['발이 땅에 잘 닿는 낮은 시트', '낮은 회전에서 큰 토크'],
    cons: ['무겁고 코너에서 쉽게 긁힘'],
    tyreR: '240/40 R18', cda: 0.58, clr: 0.12,
  },
  {
    id: 'adventure',
    name: '어드벤처',
    en: 'Adventure',
    desc: '높은 시트와 긴 서스펜션, 큰 앞바퀴. 포장도로와 비포장을 모두 달려요.',
    pros: ['비포장 주행과 장거리 여행', '짐을 많이 실을 수 있음'],
    cons: ['시트가 높아 키가 작으면 힘듦'],
    tyreR: '150/70 R18', cda: 0.55, clr: 0.22,
  },
  {
    id: 'touring',
    name: '투어러',
    en: 'Touring',
    desc: '큰 윈드실드와 짐가방을 단 장거리용 바이크예요.',
    pros: ['바람막이와 편한 시트', '짐가방 기본 장착'],
    cons: ['무겁고 덩치가 큼'],
    tyreR: '180/55 R17', cda: 0.62, clr: 0.13,
  },
  {
    id: 'classic',
    name: '클래식',
    en: 'Classic / Retro',
    desc: '둥근 연료탱크와 동그란 헤드라이트. 옛날 바이크 모양을 살렸어요.',
    pros: ['편하고 정겨운 디자인'],
    cons: ['성능보다 멋'],
    tyreR: '150/70 R17', cda: 0.45, clr: 0.14,
  },
];

const FRONT_TYRE = { 16: '130/90 B16', 17: '120/70 ZR17', 18: '100/90 R18', 19: '120/70 R19', 21: '90/90-21' };
const DRIVE = { mvh: '벨트 후륜구동', mb2: '샤프트 후륜구동' };

const style = (id) => BIKE_STYLES.find((s) => s.id === id);

/** A made-up bike for choices no production bike matches (shown as the simplified model). */
export function virtualBike(engine, styleId) {
  const like = bikesFor(engine.id)[0];
  const st = style(styleId);
  const front = { sport: 17, naked: 17, cruiser: 18, adventure: 21, touring: 17, classic: 18 }[styleId];
  const dims = like
    ? { L: like.L, W: like.W, H: like.H, wb: like.wb, seat: like.seat, kg: like.kg }
    : { L: 2.1, W: 0.8, H: 1.15, wb: 1.45, seat: 0.82, kg: 200 };
  if (styleId === 'cruiser') Object.assign(dims, { L: 2.35, wb: 1.62, seat: 0.68, H: 1.1, kg: dims.kg + 60 });
  if (styleId === 'adventure') Object.assign(dims, { L: 2.3, wb: 1.55, seat: 0.87, H: 1.42, kg: dims.kg + 20 });
  if (styleId === 'touring') Object.assign(dims, { H: 1.42, kg: dims.kg + 50 });
  return { name: `커스텀 ${engine.code} ${st.name}`, engine: engine.id, style: styleId, front, ...dims, paint: like?.paint ?? '#5d6570', virtual: true };
}

export function buildBike(engine, styleId, real = bikesFor(engine.id, styleId)[0] ?? virtualBike(engine, styleId)) {
  const st = style(styleId);
  const rearInch = st.tyreR.match(/(\d+)$/) ? Number(st.tyreR.match(/(\d+)$/)[1]) : 17;
  const [w, a] = st.tyreR.split(/[ /]/).map(Number);
  const wheelR = (rearInch * 25.4) / 2000 + (w * a) / 100000;
  const frontR = (real.front * 25.4) / 2000 + (real.front >= 21 ? 0.08 : real.front >= 19 ? 0.084 : 0.084);
  const induction = real.induction || (engine.turbo ? 'turbo' : 'na');
  const car = {
    bike: true,
    type: styleId,
    typeName: st.name,
    name: real.name,
    real,
    engine,
    chassis: 'bike',
    chassisName: st.name,
    inch: real.front,
    tyre: { label: `${FRONT_TYRE[real.front] || `${real.front}인치`} · ${st.tyreR}`, radius: wheelR, widthM: w / 1000 },
    frontR,
    mass: real.kg + RIDER,
    wheelR,
    cda: st.cda,
    final: engine.final * (wheelR / 0.31),
    maxAccel: engine.maxAccel,
    induction,
    drive: DRIVE[engine.id] || '체인 후륜구동',
    clearance: st.clr,
    paint: real.paint,
    power: { ps: induction === (engine.turbo ? 'turbo' : 'na') ? peakPower(engine).ps : inducedPower(engine, induction) },
  };
  car.perf = estimatePerformance(car);
  return car;
}
