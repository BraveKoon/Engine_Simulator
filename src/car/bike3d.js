import * as THREE from 'three';

// Simplified 3D motorcycle (nose toward +x, wheels turning about z), built from the
// real bike's wheelbase, length, height and seat height. Same interface as CarModel.
const RAKE = { sport: 24, naked: 25, cruiser: 32, adventure: 27, touring: 26, classic: 27 };
const DEG = Math.PI / 180;

export class BikeModel {
  constructor(car) {
    this.car = car;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.views = [
      { name: '사선', dir: [0.9, 0.45, 1.0] },
      { name: '정면', dir: [1, 0.25, 0.0001] },
      { name: '측면', dir: [0.0001, 0.15, 1] },
      { name: '위', dir: [0.0001, 1, 0.12] },
      { name: '뒤', dir: [-0.9, 0.35, 0.6] },
    ];
    this.floor = 0;
    this.spinners = [];
    this.disposables = [];
    this.build();
  }

  mat(m) {
    this.disposables.push(m);
    return m;
  }

  add(mesh, parent = this.body) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  // cylinder from a to b (Vector3s)
  rod(a, b, r, m, parent = this.body, segs = 12) {
    const d = new THREE.Vector3().subVectors(b, a);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), segs), m);
    mesh.position.copy(a).addScaledVector(d, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return this.add(mesh, parent);
  }

  box(w, h, d, m, x, y, z = 0, parent = this.body) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    return this.add(mesh, parent);
  }

  build() {
    const { car } = this;
    const real = car.real;
    const st = car.type;
    const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
    const M = {
      paint: this.mat(new THREE.MeshPhysicalMaterial({ color: car.paint || real.paint || '#5d6570', metalness: 0.5, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 })),
      black: this.mat(new THREE.MeshStandardMaterial({ color: 0x17181a, metalness: 0.3, roughness: 0.6 })),
      rubber: this.mat(new THREE.MeshStandardMaterial({ color: 0x141516, roughness: 0.92 })),
      alu: this.mat(new THREE.MeshStandardMaterial({ color: 0xb8bcc0, metalness: 0.85, roughness: 0.3 })),
      chrome: this.mat(new THREE.MeshStandardMaterial({ color: 0xe2e5e8, metalness: 1, roughness: 0.12 })),
      engine: this.mat(new THREE.MeshStandardMaterial({ color: st === 'cruiser' || st === 'classic' ? 0x8f949a : 0x2b2e33, metalness: 0.7, roughness: 0.4 })),
      seat: this.mat(new THREE.MeshStandardMaterial({ color: st === 'cruiser' ? 0x3a2418 : 0x1d1e20, roughness: 0.8 })),
      glass: this.mat(new THREE.MeshPhysicalMaterial({ color: 0x9fb4c8, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.4 })),
      light: this.mat(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4d6, emissiveIntensity: 0.9 })),
      tail: this.mat(new THREE.MeshStandardMaterial({ color: 0x7a0c0c, emissive: 0xff2a1a, emissiveIntensity: 0.7 })),
      disc: this.mat(new THREE.MeshStandardMaterial({ color: 0x9a9fa4, metalness: 0.9, roughness: 0.35 })),
    };
    this.paint = M.paint;

    const wb = real.wb;
    const xr = -wb / 2;
    const xf = wb / 2;
    const rR = car.wheelR;
    const fR = car.frontR || rR;
    const seatY = real.seat;
    const W = real.W;
    const rake = RAKE[st] * DEG;
    const spoked = st === 'adventure' || st === 'classic';

    // ── wheels ──────────────────────────────────────────────
    this.wheel(xf, fR, st === 'cruiser' ? 0.13 : st === 'adventure' ? 0.09 : 0.12, spoked, M, true);
    this.wheel(xr, rR, car.tyre.widthM || 0.18, spoked, M, false);

    // ── fork, head, bars ────────────────────────────────────
    const forkL = Math.max(0.62, (seatY + 0.15 - fR) / Math.cos(rake));
    const head = V(xf - Math.sin(rake) * forkL, fR + Math.cos(rake) * forkL);
    for (const z of [-0.09, 0.09]) {
      this.rod(V(xf, fR, z), head.clone().setZ(z), st === 'cruiser' ? 0.032 : 0.026, st === 'cruiser' || st === 'classic' ? M.chrome : M.alu);
    }
    this.box(0.1, 0.06, 0.26, M.alu, head.x, head.y, 0);
    const barY = { sport: head.y - 0.02, naked: head.y + 0.12, cruiser: head.y + 0.2, adventure: head.y + 0.18, touring: head.y + 0.14, classic: head.y + 0.12 }[st];
    const barX = head.x - (st === 'cruiser' ? 0.18 : st === 'sport' ? 0.02 : 0.08);
    const halfW = (st === 'sport' ? W * 0.42 : W * 0.5) - 0.02;
    for (const s of [-1, 1]) {
      this.rod(V(head.x, head.y + 0.03, s * 0.09), V(barX, barY, s * halfW), 0.014, M.black);
      const grip = this.rod(V(barX, barY, s * (halfW - 0.13)), V(barX, barY, s * (halfW + 0.01)), 0.018, M.rubber);
      grip.castShadow = false;
      if (st !== 'sport') {
        // mirrors
        this.rod(V(barX, barY, s * (halfW - 0.12)), V(barX + 0.03, barY + 0.11, s * (halfW + 0.02)), 0.006, M.black);
        this.box(0.02, 0.05, 0.1, M.black, barX + 0.03, barY + 0.13, s * (halfW + 0.04));
      }
    }

    // ── frame, swingarm, shock ──────────────────────────────
    const pivot = V(xr + wb * (st === 'cruiser' ? 0.36 : 0.4), Math.max(rR + 0.1, seatY * 0.5));
    for (const z of [-0.11, 0.11]) {
      this.rod(head.clone().setZ(z * 0.6), V(pivot.x + 0.02, pivot.y + 0.12, z), 0.028, st === 'sport' ? M.alu : M.black);
      this.rod(V(pivot.x, pivot.y, z), V(xr, rR, z * 1.15), 0.026, st === 'sport' || st === 'naked' ? M.alu : M.black);
    }
    if (st !== 'cruiser') this.rod(V(pivot.x - 0.1, pivot.y + 0.05, 0), V(pivot.x - 0.05, seatY - 0.06, 0), 0.03, M.alu);
    else for (const z of [-0.14, 0.14]) this.rod(V(xr + 0.05, rR + 0.04, z), V(xr + 0.22, seatY + 0.06, z), 0.025, M.chrome);

    // ── engine ─────────────────────────────────────────────
    const eng = car.engine;
    const ex0 = pivot.x + 0.04;
    const ex1 = xf - fR * 0.85;
    const ecx = (ex0 + ex1) / 2;
    const ey0 = Math.max(car.clearance + 0.05, 0.16);
    this.box(ex1 - ex0, 0.24, 0.32, M.engine, ecx, ey0 + 0.12);
    const topY = Math.min(head.y - 0.12, seatY - 0.08);
    const cyl = (x, y, ang, len, r = 0.075, z = 0) => {
      const a = V(x, y, z);
      const b = V(x + Math.sin(ang) * len, y + Math.cos(ang) * len, z);
      this.rod(a, b, r, M.engine, this.body, 16);
      // cooling fins on air-cooled styles
      if (st === 'cruiser' || st === 'classic' || eng.id === 'mb2') {
        for (let k = 1; k <= 4; k++) {
          const p = a.clone().lerp(b, 0.25 + k * 0.15);
          const fin = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.45, r * 1.45, 0.012, 16), M.alu);
          fin.position.copy(p);
          fin.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
          this.add(fin);
        }
      }
      this.box(r * 2.3, 0.06, r * 2.3, M.alu, b.x, b.y, z).rotation.z = -ang;
    };
    const by = ey0 + 0.22;
    const cylLen = Math.max(0.18, topY - by);
    if (eng.id === 'mb2') {
      // BMW boxer: cylinders stick out to either side
      for (const s of [-1, 1]) {
        const c = this.rod(V(ecx + s * 0.03, by + 0.02, s * 0.12), V(ecx + s * 0.03, by + 0.04, s * 0.42), 0.085, M.engine, this.body, 16);
        c.userData.boxer = true;
        this.box(0.2, 0.16, 0.08, M.alu, ecx + s * 0.03, by + 0.04, s * 0.45);
      }
      this.box(0.3, cylLen * 0.7, 0.24, M.engine, ecx, by + cylLen * 0.35);
    } else if (eng.id === 'mvh' || eng.id === 'mvd' || eng.id === 'mv4') {
      const half = (eng.id === 'mvh' ? 45 : 90) * 0.5 * DEG;
      const n = eng.id === 'mv4' ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const z = n === 2 ? (i ? 0.08 : -0.08) : 0;
        cyl(ecx + 0.04, by, half, cylLen, 0.085, z);
        cyl(ecx - 0.04, by, -half, cylLen * (eng.id === 'mvh' ? 1 : 0.8), 0.085, z);
      }
    } else {
      const n = eng.count;
      const lean = st === 'sport' ? 30 * DEG : 15 * DEG;
      const block = this.box(0.26, cylLen, Math.max(0.2, n * 0.085), M.engine, ecx + Math.sin(lean) * cylLen * 0.5, by + cylLen * 0.5);
      block.rotation.z = -lean;
      if (n === 1) cyl(ecx, by, lean, cylLen, 0.09);
    }

    // ── exhaust ────────────────────────────────────────────
    const hx = ecx + 0.2;
    if (st === 'cruiser' || st === 'touring') {
      for (const s of [0.12, 0.2]) {
        this.rod(V(hx, by + 0.1, s), V(ecx, ey0, s + 0.06), 0.03, M.chrome);
        this.rod(V(ecx, ey0, s + 0.06), V(xr - 0.2, rR * 0.75, 0.2 + (s - 0.12)), 0.042, M.chrome);
      }
    } else {
      this.rod(V(hx, by + 0.12, 0.06), V(hx - 0.05, ey0 - 0.03, 0.12), 0.026, M.chrome);
      this.rod(V(hx - 0.05, ey0 - 0.03, 0.12), V(pivot.x, ey0 + 0.02, 0.18), 0.03, M.chrome);
      const high = st === 'adventure' || st === 'classic';
      const m0 = V(pivot.x - 0.02, high ? rR + 0.15 : ey0 + 0.08, 0.2);
      const m1 = V(xr + (st === 'sport' ? 0.3 : 0.05), high ? seatY - 0.05 : rR + 0.12, 0.21);
      this.rod(V(pivot.x, ey0 + 0.02, 0.18), m0, 0.03, M.chrome);
      this.rod(m0, m1, st === 'sport' ? 0.055 : 0.06, st === 'classic' ? M.chrome : M.black);
    }

    // ── tank, seat, tail ───────────────────────────────────
    const tankX = head.x - (st === 'cruiser' ? 0.32 : 0.28);
    const tank = this.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 28, 18), M.paint));
    tank.scale.set(st === 'cruiser' ? 1.4 : 1.25, st === 'classic' || st === 'cruiser' ? 0.6 : 0.65, st === 'adventure' || st === 'touring' ? 1.05 : 0.85);
    tank.position.set(tankX, seatY + (st === 'cruiser' ? 0.12 : 0.1), 0);
    const seatX0 = tankX - 0.22;
    const seatX1 = xr + (st === 'cruiser' ? 0.18 : 0.08);
    const seat = this.box(seatX0 - seatX1, 0.07, st === 'cruiser' ? 0.34 : 0.26, M.seat, (seatX0 + seatX1) / 2, seatY);
    if (st === 'sport') seat.rotation.z = -0.08;
    if (st !== 'cruiser') {
      // tail section under the seat
      const tail = this.box(Math.max(0.2, seatX0 - seatX1 - 0.15), 0.12, 0.22, M.paint, (seatX0 + seatX1) / 2 - 0.05, seatY - 0.08);
      if (st === 'sport') tail.rotation.z = -0.15;
    }
    this.box(0.05, 0.05, 0.12, M.tail, seatX1 - 0.03, seatY - 0.04);
    // rear fender / hugger
    const rearF = this.add(new THREE.Mesh(new THREE.TorusGeometry(rR + 0.04, 0.02, 6, 24, Math.PI * (st === 'cruiser' ? 0.6 : 0.35)), st === 'cruiser' ? M.paint : M.black));
    rearF.scale.z = st === 'cruiser' ? 6 : 4;
    rearF.position.set(xr, rR, 0);
    rearF.rotation.z = Math.PI * (st === 'cruiser' ? 0.25 : 0.45);

    // ── front: fender, lights, bodywork by style ───────────
    const frontF = this.add(new THREE.Mesh(new THREE.TorusGeometry(fR + 0.03, 0.018, 6, 24, Math.PI * 0.45), st === 'cruiser' ? M.paint : st === 'adventure' ? M.paint : M.black));
    frontF.scale.z = st === 'cruiser' ? 5.5 : 4;
    frontF.position.set(xf, st === 'adventure' ? fR + 0.08 : fR, 0);
    frontF.rotation.z = Math.PI * 0.32;
    const lightAt = V(head.x + 0.12, head.y - 0.06);
    if (st === 'sport') {
      // full fairing: a nose cone around the head, side panels over the engine
      const nose = this.add(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 4, 1), M.paint));
      nose.rotation.z = -Math.PI / 2 - 0.25;
      nose.rotation.x = Math.PI / 4;
      nose.scale.set(1, 1, 1.4);
      nose.position.set(head.x + 0.18, head.y - 0.08, 0);
      for (const s of [-1, 1]) {
        const panel = this.box(ex1 - ex0 + 0.15, cylLen * 0.9, 0.02, M.paint, ecx + 0.08, by + cylLen * 0.35, s * 0.2);
        panel.rotation.z = -0.25;
        this.box(0.07, 0.035, 0.07, M.light, head.x + 0.32, head.y - 0.14, s * 0.07);
      }
      const screen = this.box(0.22, 0.01, 0.22, M.glass, head.x + 0.05, head.y + 0.08);
      screen.rotation.z = 0.7;
    } else if (st === 'touring' || st === 'adventure') {
      const fairing = this.box(0.22, 0.28, st === 'touring' ? W * 0.75 : 0.36, M.paint, head.x + 0.1, head.y);
      fairing.rotation.z = 0.25;
      const screen = this.box(0.02, st === 'touring' ? 0.32 : 0.26, st === 'touring' ? 0.5 : 0.3, M.glass, head.x + 0.02, head.y + 0.28);
      screen.rotation.z = 0.35;
      this.box(0.04, 0.06, 0.16, M.light, head.x + 0.22, head.y - 0.06);
      if (st === 'adventure') {
        const beak = this.box(0.28, 0.03, 0.16, M.paint, head.x + 0.32, head.y - 0.22);
        beak.rotation.z = -0.35;
      }
      if (st === 'touring') for (const s of [-1, 1]) this.box(0.5, 0.28, 0.2, M.paint, xr + 0.12, rR + 0.18, s * 0.27);
    } else {
      // naked / cruiser / classic: a round headlight
      const lamp = this.add(new THREE.Mesh(new THREE.CylinderGeometry(st === 'cruiser' ? 0.11 : 0.09, 0.08, 0.09, 24), M.chrome));
      lamp.rotation.z = Math.PI / 2;
      lamp.position.copy(lightAt);
      const lens = this.add(new THREE.Mesh(new THREE.CircleGeometry(st === 'cruiser' ? 0.1 : 0.082, 24), M.light));
      lens.rotation.y = Math.PI / 2;
      lens.position.copy(lightAt).add(V(0.046, 0));
      if (st === 'cruiser') {
        const shield = this.box(0.02, 0.3, 0.42, M.glass, head.x + 0.05, head.y + 0.3);
        shield.rotation.z = 0.2;
      }
    }
  }

  wheel(x, r, tw, spoked, M, front) {
    const g = new THREE.Group();
    g.position.set(x, r, 0);
    this.body.add(g);
    const spin = new THREE.Group();
    g.add(spin);
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(r - tw * 0.42, tw * 0.48, 14, 48), M.rubber);
    tyre.scale.z = 1.05;
    this.add(tyre, spin);
    const rimR = r - tw * 0.9;
    this.add(new THREE.Mesh(new THREE.TorusGeometry(rimR, 0.015, 8, 48), spoked ? M.chrome : M.black), spin);
    this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, tw * 0.9, 16).rotateX(Math.PI / 2), M.alu), spin);
    if (spoked) {
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        const z = (i % 2 ? 1 : -1) * 0.035;
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, rimR - 0.05, 4), M.chrome);
        mesh.position.set(Math.cos(a) * (rimR / 2 + 0.025), Math.sin(a) * (rimR / 2 + 0.025), z);
        mesh.rotation.z = a - Math.PI / 2;
        spin.add(mesh);
      }
    } else {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spoke = this.add(new THREE.Mesh(new THREE.BoxGeometry(rimR - 0.05, 0.028, 0.03), M.black), spin);
        spoke.position.set(Math.cos(a) * (rimR / 2 + 0.02), Math.sin(a) * (rimR / 2 + 0.02), 0);
        spoke.rotation.z = a;
      }
    }
    // brake discs (two up front on most bikes) and the caliper
    for (const z of front ? [-0.07, 0.07] : [0.07]) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * (front ? 0.52 : 0.38), r * (front ? 0.52 : 0.38), 0.008, 32).rotateX(Math.PI / 2), M.disc);
      disc.position.z = z;
      spin.add(disc);
    }
    this.box(0.07, 0.1, 0.04, M.black, -r * 0.35, r * 0.3, front ? 0.09 : 0.09, g);
    this.spinners.push(spin);
  }

  setPaint(hex) {
    this.paint.color.set(hex);
  }

  update(_theta, _rpm, state) {
    const a = state.wheelAngle || 0;
    for (const s of this.spinners) s.rotation.z = -a;
  }

  dispose() {
    this.root.traverse((o) => o.geometry && o.geometry.dispose());
    for (const d of this.disposables) d.dispose();
  }
}
