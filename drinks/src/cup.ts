import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Flavour, Garnish, ToppingId } from './data';

/* ------------------------------------------------------------------ *
 *  Procedural iced drink: clear cup, layered liquid with drizzle,
 *  pearls / jelly / ice pressed against the wall, cream swirl, dome
 *  lid, straw, printed badge and floating garnish around it.
 * ------------------------------------------------------------------ */

const H = 2.4;               // cup height
const Y0 = -H / 2;           // cup bottom
const R_BOT = 0.6;
const R_TOP = 0.84;
const FILL = 0.98;           // liquid top (y)
const WALL = 0.11;           // gap between liquid and cup wall

const cupR = (y: number) => R_BOT + ((y - Y0) / H) * (R_TOP - R_BOT);

let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

export interface DrinkState {
  flavour: Flavour;
  ice: number;            // 0..2
  toppings: Set<ToppingId>;
}

/* ---------------------------- textures ---------------------------- */

function liquidTexture(f: Flavour, foam: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, c.height, 0, 0);
  grad.addColorStop(0, f.liquid[0]);
  grad.addColorStop(0.32, f.liquid[0]);
  grad.addColorStop(0.5, f.liquid[1]);
  grad.addColorStop(0.78, f.liquid[2]);
  grad.addColorStop(1, f.liquid[2]);
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);

  // soft marbling between layers
  seed = f.id.length * 977;
  for (let i = 0; i < 46; i++) {
    const y = c.height * (0.25 + rand() * 0.55);
    const x = rand() * c.width;
    const r = 30 + rand() * 120;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    const col = rand() > 0.5 ? f.liquid[2] : f.liquid[0];
    rg.addColorStop(0, col + 'aa');
    rg.addColorStop(1, col + '00');
    g.fillStyle = rg;
    g.beginPath(); g.ellipse(x, y, r * 1.8, r * 0.55, 0, 0, Math.PI * 2); g.fill();
  }

  // drizzle ribbons running down the wall
  g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const x0 = (i / 9) * c.width + rand() * 60;
    const len = c.height * (0.35 + rand() * 0.45);
    g.strokeStyle = f.drizzle;
    g.lineWidth = 10 + rand() * 18;
    g.globalAlpha = 0.9;
    g.beginPath();
    for (let t = 0; t <= 1.001; t += 0.02) {
      const y = 40 + t * len;
      const x = x0 + Math.sin(t * 7 + i) * 28 + t * 40;
      if (t === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
    // drip bead
    g.beginPath();
    g.arc(x0 + Math.sin(7 + i) * 28 + 40, 40 + len, g.lineWidth * 0.75, 0, Math.PI * 2);
    g.fillStyle = f.drizzle; g.fill();
  }
  g.globalAlpha = 1;

  // creamy top band
  const top = g.createLinearGradient(0, 0, 0, foam ? 170 : 60);
  top.addColorStop(0, foam ? '#fffaf2' : f.liquid[2]);
  top.addColorStop(1, (foam ? '#fffaf2' : f.liquid[2]) + '00');
  g.fillStyle = top; g.fillRect(0, 0, c.width, foam ? 170 : 60);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

function badgeTexture(f: Flavour): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d')!;
  const cx = 512, cy = 256, r = 200;
  g.fillStyle = '#16120f';
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#f4ead8'; g.lineWidth = 8;
  g.beginPath(); g.arc(cx, cy, r - 22, 0, Math.PI * 2); g.stroke();

  g.fillStyle = '#f4ead8';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 108px "Fraunces Variable", Georgia, serif';
  g.fillText('swirl', cx, cy - 6);
  g.font = '600 30px "Manrope Variable", Arial, sans-serif';
  // arc text
  const label = `${f.word} · DRINK LAB ·`;
  const chars = [...label];
  const span = Math.PI * 1.05;
  chars.forEach((ch, i) => {
    const a = Math.PI / 2 + span / 2 - (i / (chars.length - 1)) * span;
    g.save();
    g.translate(cx + Math.cos(a) * (r - 58), cy + Math.sin(a) * (r - 58));
    g.rotate(a - Math.PI / 2);
    g.fillText(ch, 0, 0);
    g.restore();
  });
  // star
  g.fillStyle = f.accent === '#2b1900' || f.accent === '#2e0712' ? f.bg : f.accent;
  star(g, cx, cy - 118, 18);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? r * 0.38 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath(); g.fill();
}

let seedTex: THREE.CanvasTexture | null = null;
function strawberryTexture() {
  if (seedTex) return seedTex;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d4142e'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    const x = (i * 37) % 256 + ((i * 7) % 9), y = ((i * 53) % 256);
    g.fillStyle = '#f7d36b';
    g.beginPath(); g.ellipse(x, y, 3, 4.5, 0, 0, Math.PI * 2); g.fill();
  }
  seedTex = new THREE.CanvasTexture(c);
  seedTex.colorSpace = THREE.SRGBColorSpace;
  seedTex.wrapS = seedTex.wrapT = THREE.RepeatWrapping;
  return seedTex;
}

/* ---------------------------- geometry ---------------------------- */

function profile(y0: number, y1: number, inset: number, steps = 24) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= steps; i++) {
    const y = y0 + ((y1 - y0) * i) / steps;
    pts.push(new THREE.Vector2(cupR(y) - inset, y));
  }
  return pts;
}

const GEO = {
  cup: (() => {
    const pts = [new THREE.Vector2(0.001, Y0), new THREE.Vector2(R_BOT - 0.04, Y0), ...profile(Y0 + 0.02, Y0 + H, 0)];
    return new THREE.LatheGeometry(pts, 96);
  })(),
  liquid: (() => {
    const pts = [new THREE.Vector2(0.001, Y0 + 0.04), ...profile(Y0 + 0.05, FILL, WALL)];
    pts.push(new THREE.Vector2(0.001, FILL));
    return new THREE.LatheGeometry(pts, 96);
  })(),
  label: new THREE.LatheGeometry(profile(-0.5, 0.2, -0.004, 12), 48, -0.95, 1.9),
  rim: new THREE.TorusGeometry(R_TOP + 0.015, 0.035, 12, 96),
  dome: new THREE.SphereGeometry(R_TOP + 0.02, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2),
  straw: new THREE.CylinderGeometry(0.075, 0.075, 3.1, 24, 1, true),
  pearl: new THREE.SphereGeometry(0.085, 18, 12),
  jelly: new RoundedBoxGeometry(0.15, 0.15, 0.15, 3, 0.03),
  iceIn: new RoundedBoxGeometry(0.26, 0.26, 0.26, 3, 0.05),
  ice: new RoundedBoxGeometry(0.34, 0.34, 0.34, 4, 0.07),
  bean: (() => { const g = new THREE.SphereGeometry(0.16, 24, 16); g.scale(0.78, 0.55, 1.15); return g; })(),
  mango: new RoundedBoxGeometry(0.3, 0.3, 0.3, 4, 0.06),
  berry: new THREE.SphereGeometry(0.15, 32, 20),
  berryCrown: new THREE.CylinderGeometry(0.03, 0.055, 0.04, 5, 1, true),
  strawberry: (() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const r = Math.sin(Math.PI * Math.pow(t, 0.75)) * 0.19 * (0.55 + 0.45 * t);
      pts.push(new THREE.Vector2(Math.max(r, 0.001), -0.24 + t * 0.4));
    }
    return new THREE.LatheGeometry(pts, 36);
  })(),
  leaf: leafGeometry(0.42, 0.2),
  mint: leafGeometry(0.26, 0.15),
  cream: creamGeometry(),
};

function leafGeometry(len: number, wid: number) {
  const s = new THREE.Shape();
  s.moveTo(0, -len / 2);
  s.bezierCurveTo(wid, -len / 4, wid * 0.8, len / 4, 0, len / 2);
  s.bezierCurveTo(-wid * 0.8, len / 4, -wid, -len / 4, 0, -len / 2);
  const g = new THREE.ShapeGeometry(s, 16);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i, x * x * 2.2 - Math.abs(y) * 0.15);
  }
  g.computeVertexNormals();
  return g;
}

function creamGeometry() {
  const pts: THREE.Vector3[] = [];
  const turns = 3.2;
  for (let i = 0; i <= 220; i++) {
    const t = i / 220;
    const a = t * Math.PI * 2 * turns;
    const r = (1 - t) * 0.62 + 0.04;
    pts.push(new THREE.Vector3(Math.cos(a) * r, t * 0.52, Math.sin(a) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, 400, 0.17, 16, false);
  // fluted piping: modulate radius around the tube
  const p = g.attributes.position as THREE.BufferAttribute;
  const n = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const ring = i % 17;
    const k = 1 + 0.12 * Math.cos((ring / 16) * Math.PI * 2 * 6);
    const along = Math.floor(i / 17) / 400;
    const taper = 0.65 + 0.35 * (1 - along);
    p.setXYZ(i,
      p.getX(i) + n.getX(i) * 0.17 * (k * taper - 1),
      p.getY(i) + n.getY(i) * 0.17 * (k * taper - 1),
      p.getZ(i) + n.getZ(i) * 0.17 * (k * taper - 1));
  }
  g.computeVertexNormals();
  return g;
}

/* ---------------------------- materials --------------------------- */

const MAT = {
  cup: new THREE.MeshPhysicalMaterial({
    color: '#ffffff', transparent: true, opacity: 0.16, roughness: 0.04, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false,
  }),
  dome: new THREE.MeshPhysicalMaterial({
    color: '#ffffff', transparent: true, opacity: 0.13, roughness: 0.03,
    clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.8, side: THREE.DoubleSide, depthWrite: false,
  }),
  rim: new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, roughness: 0.1, clearcoat: 1 }),
  pearl: new THREE.MeshPhysicalMaterial({ color: '#2a1408', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.4, sheenColor: new THREE.Color('#7a3d12') }),
  jelly: new THREE.MeshPhysicalMaterial({ color: '#f6f0d9', transparent: true, opacity: 0.8, roughness: 0.08, clearcoat: 1 }),
  ice: new THREE.MeshPhysicalMaterial({ color: '#f4fbff', transparent: true, opacity: 0.3, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 2.6, specularIntensity: 1, depthWrite: false }),
  cream: new THREE.MeshPhysicalMaterial({ color: '#fff8ee', roughness: 0.55, sheen: 1, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.6 }),
  bean: new THREE.MeshPhysicalMaterial({ color: '#4a240f', roughness: 0.35, clearcoat: 0.6 }),
  mango: new THREE.MeshPhysicalMaterial({ color: '#ffa114', roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.15, sheen: 0.5, sheenColor: new THREE.Color('#ffe08a') }),
  berry: new THREE.MeshPhysicalMaterial({ color: '#2c2a6b', roughness: 0.42, sheen: 1, sheenColor: new THREE.Color('#9aa6d8'), sheenRoughness: 0.5 }),
  berryCrown: new THREE.MeshStandardMaterial({ color: '#1a1840', roughness: 0.8, side: THREE.DoubleSide }),
  strawberry: new THREE.MeshPhysicalMaterial({ map: strawberryTexture(), roughness: 0.3, clearcoat: 0.8 }),
  leaf: new THREE.MeshPhysicalMaterial({ color: '#5fae2e', roughness: 0.45, side: THREE.DoubleSide, sheen: 0.5, sheenColor: new THREE.Color('#c9f07a') }),
  mint: new THREE.MeshPhysicalMaterial({ color: '#3fae4e', roughness: 0.5, side: THREE.DoubleSide }),
};

/* ----------------------------- the rig ---------------------------- */

export class Drink {
  readonly group = new THREE.Group();
  readonly cupGroup = new THREE.Group();
  readonly garnishGroup = new THREE.Group();
  private liquidMat = new THREE.MeshPhysicalMaterial({ roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5, envMapIntensity: 0.55 });
  private labelMat = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.45, metalness: 0, alphaTest: 0.02, envMapIntensity: 0.4 });
  private strawMat = new THREE.MeshPhysicalMaterial({ roughness: 0.25, clearcoat: 0.8, side: THREE.DoubleSide });
  private inner = new THREE.Group();   // pearls, jelly, ice, cream (rebuilt on change)
  private garnishItems: { mesh: THREE.Object3D; base: THREE.Vector3; spin: THREE.Vector3; phase: number }[] = [];
  private texCache = new Map<string, THREE.Texture>();

  constructor() {
    const cup = new THREE.Mesh(GEO.cup, MAT.cup);
    cup.renderOrder = 3;
    const liquid = new THREE.Mesh(GEO.liquid, this.liquidMat);
    const label = new THREE.Mesh(GEO.label, this.labelMat);
    label.renderOrder = 4;
    const rim = new THREE.Mesh(GEO.rim, MAT.rim);
    rim.rotation.x = Math.PI / 2; rim.position.y = Y0 + H;
    const dome = new THREE.Mesh(GEO.dome, MAT.dome);
    dome.position.y = Y0 + H; dome.scale.y = 0.62; dome.renderOrder = 5;
    const straw = new THREE.Mesh(GEO.straw, this.strawMat);
    straw.position.set(0.14, 0.62, 0.05); straw.rotation.z = -0.16; straw.rotation.x = 0.06;
    this.cupGroup.add(liquid, this.inner, cup, label, rim, dome, straw);
    this.group.add(this.cupGroup, this.garnishGroup);
  }

  private tex(key: string, make: () => THREE.Texture) {
    let t = this.texCache.get(key);
    if (!t) { t = make(); this.texCache.set(key, t); }
    return t;
  }

  /** Apply flavour + options to the cup (instant). */
  apply(s: DrinkState) {
    const f = s.flavour;
    const foam = s.toppings.has('foam');
    this.liquidMat.map = this.tex(`l-${f.id}-${foam}`, () => liquidTexture(f, foam));
    this.liquidMat.needsUpdate = true;
    this.labelMat.map = this.tex(`b-${f.id}`, () => badgeTexture(f));
    this.labelMat.needsUpdate = true;
    this.strawMat.color.set(f.straw);

    this.inner.clear();
    seed = 1234;
    if (s.toppings.has('pearls')) {
      const rows = 3, per = 30;
      const im = new THREE.InstancedMesh(GEO.pearl, MAT.pearl, rows * per);
      const m = new THREE.Matrix4();
      let k = 0;
      for (let r = 0; r < rows; r++) for (let i = 0; i < per; i++) {
        const y = Y0 + 0.13 + r * 0.145 + rand() * 0.03;
        const a = (i / per) * Math.PI * 2 + r * 0.11 + rand() * 0.05;
        const rr = cupR(y) - 0.095;
        m.makeTranslation(Math.sin(a) * rr, y, Math.cos(a) * rr);
        im.setMatrixAt(k++, m);
      }
      this.inner.add(im);
    }
    if (s.toppings.has('jelly')) {
      const n = 22;
      const im = new THREE.InstancedMesh(GEO.jelly, MAT.jelly, n);
      const o = new THREE.Object3D();
      for (let i = 0; i < n; i++) {
        const y = Y0 + 0.65 + rand() * 0.9;
        const a = rand() * Math.PI * 2;
        const rr = cupR(y) - WALL + 0.02;
        o.position.set(Math.sin(a) * rr, y, Math.cos(a) * rr);
        o.rotation.set(rand() * 3, rand() * 3, rand() * 3);
        o.updateMatrix(); im.setMatrixAt(i, o.matrix);
      }
      this.inner.add(im);
    }
    if (s.ice > 0) {
      const n = s.ice === 1 ? 5 : 11;
      const im = new THREE.InstancedMesh(GEO.iceIn, MAT.ice, n);
      const o = new THREE.Object3D();
      for (let i = 0; i < n; i++) {
        const y = FILL - 0.15 - rand() * 0.55;
        const a = (i / n) * Math.PI * 2 + rand() * 0.4;
        const rr = cupR(y) - WALL + 0.01;
        o.position.set(Math.sin(a) * rr, y, Math.cos(a) * rr);
        o.rotation.set(rand() * 3, rand() * 3, rand() * 3);
        o.updateMatrix(); im.setMatrixAt(i, o.matrix);
      }
      im.renderOrder = 2;
      this.inner.add(im);
    }
    if (foam) {
      const cream = new THREE.Mesh(GEO.cream, MAT.cream);
      cream.position.y = FILL + 0.08;
      cream.scale.setScalar(1.08);
      this.inner.add(cream);
    }
  }

  /** Rebuild the floating garnish for a flavour. */
  setGarnish(f: Flavour, count = 11) {
    this.garnishGroup.clear();
    this.garnishItems = [];
    seed = f.id.charCodeAt(0) * 131 + 17;
    // fixed composition slots around the cup (x, y, z) — balanced left/right, some in front
    const slots: [number, number, number][] = [
      [-1.55, 1.15, -0.3], [1.6, 1.35, -0.5], [-1.35, -0.6, 0.7], [1.45, -0.25, 0.5],
      [-1.9, 0.3, -1.6], [1.95, 0.45, -1.7], [-0.9, 1.95, -0.9], [1.0, 2.05, -1.2],
      [-1.05, -1.45, 0.4], [1.25, -1.3, 0.3], [-2.1, -1.0, -2.2], [2.2, -0.9, -2.0],
    ];
    for (let i = 0; i < Math.min(count, slots.length); i++) {
      const type: Garnish = f.garnish[i % 3 === 1 ? 1 : 0];
      const mesh = garnishMesh(type);
      const [x, y, z] = slots[i];
      const base = new THREE.Vector3(x, y, z);
      mesh.position.copy(base);
      mesh.rotation.set(rand() * 6, rand() * 6, rand() * 6);
      const s = 0.85 + rand() * 0.5;
      mesh.scale.setScalar(s);
      mesh.userData.s = s;
      this.garnishGroup.add(mesh);
      this.garnishItems.push({ mesh, base, spin: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.6), phase: rand() * 6 });
    }
  }

  /** Per-frame idle motion for garnish. grow 0..1 scales pieces in/out. */
  tick(t: number, dt: number, grow: number, motion = true) {
    const out = 1 + (1 - grow) * 0.6;   // fly in from further out
    const e = easeOutBack(grow);
    for (const g of this.garnishItems) {
      const by = motion ? Math.sin(t * 0.9 + g.phase) * 0.08 : 0;
      const bx = motion ? Math.cos(t * 0.6 + g.phase) * 0.04 : 0;
      g.mesh.position.set((g.base.x + bx) * out, g.base.y + by, g.base.z);
      if (motion) {
        g.mesh.rotation.x += g.spin.x * dt;
        g.mesh.rotation.y += g.spin.y * dt;
      }
      g.mesh.scale.setScalar(Math.max(0.0001, (g.mesh.userData.s as number) * e));
    }
  }
}

function easeOutBack(x: number) {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function garnishMesh(type: Garnish): THREE.Object3D {
  switch (type) {
    case 'ice': { const m = new THREE.Mesh(GEO.ice, MAT.ice); m.renderOrder = 6; return m; }
    case 'bean': {
      const g = new THREE.Group();
      const b = new THREE.Mesh(GEO.bean, MAT.bean);
      const crease = new THREE.Mesh(new THREE.TorusGeometry(0.184, 0.016, 6, 40, Math.PI), new THREE.MeshStandardMaterial({ color: '#1e0c03', roughness: 0.6 }));
      crease.rotation.y = Math.PI / 2; crease.scale.set(1, 0.48, 1);
      g.add(b, crease); return g;
    }
    case 'mango': return new THREE.Mesh(GEO.mango, MAT.mango);
    case 'berry': {
      const g = new THREE.Group();
      const b = new THREE.Mesh(GEO.berry, MAT.berry);
      const c = new THREE.Mesh(GEO.berryCrown, MAT.berryCrown); c.position.y = 0.145;
      g.add(b, c); return g;
    }
    case 'strawberry': {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(GEO.strawberry, MAT.strawberry));
      for (let i = 0; i < 5; i++) {
        const l = new THREE.Mesh(GEO.mint, MAT.mint);
        l.scale.set(0.45, 0.6, 0.45);
        l.position.set(Math.sin((i / 5) * 6.28) * 0.07, 0.17, Math.cos((i / 5) * 6.28) * 0.07);
        l.rotation.set(-1.1, (i / 5) * 6.28, 0, 'YXZ');
        g.add(l);
      }
      return g;
    }
    case 'mint': return new THREE.Mesh(GEO.mint, MAT.mint);
    case 'leaf':
    default: return new THREE.Mesh(GEO.leaf, MAT.leaf);
  }
}

export const CUP_TOP = Y0 + H;
