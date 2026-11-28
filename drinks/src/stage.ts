import * as THREE from 'three';
import { Drink, type DrinkState } from './cup';
import { SIZES } from './data';

export function webglOK(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

/** Product-shot studio: dim room, two tall strip lights and a top softbox. */
function studioEnv() {
  const env = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: '#4a4744', side: THREE.BackSide }));
  env.add(room);
  const glow = (w: number, h: number, k: number, x: number, y: number, z: number, ry = 0, rx = 0) => {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    p.position.set(x, y, z); p.rotation.set(rx, ry, 0);
    env.add(p);
  };
  glow(1.2, 14, 9, -7, 1, 3, Math.PI / 2.6);      // left strip
  glow(0.8, 14, 6, 7, 1, 2, -Math.PI / 2.4);      // right strip
  glow(10, 6, 2.5, 0, 9, 0, 0, Math.PI / 2);      // top softbox
  glow(6, 6, 1.2, 0, 2, 10);                       // soft front fill
  return env;
}

function buildScene(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(studioEnv(), 0.02).texture;
  pm.dispose();
  const key = new THREE.DirectionalLight('#fff4e6', 2.4);
  key.position.set(-3, 5, 4);
  const rim = new THREE.DirectionalLight('#ffffff', 2.2);
  rim.position.set(4, 2, -4);
  const fill = new THREE.HemisphereLight('#ffffff', '#40302a', 0.6);
  scene.add(key, rim, fill);
  return scene;
}

function shadowSprite() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  r.addColorStop(0, 'rgba(0,0,0,0.55)');
  r.addColorStop(0.5, 'rgba(0,0,0,0.22)');
  r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

export class Stage {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  drink = new Drink();
  private shadow = shadowSprite();
  private clock = new THREE.Clock();
  private active = true;
  private raf = 0;

  private spin = 0;            // user/auto rotation
  private spinVel = 0.25;
  private dragging = false;
  private lastX = 0;
  private pointer = new THREE.Vector2();
  private look = new THREE.Vector2();

  private swap: { t: number; next: DrinkState; applied: boolean } | null = null;
  private pulse = 0;
  private sizeScale = 1;
  private sizeTarget = 1;
  private grow = 0;
  private state: DrinkState;
  private reduce: boolean;
  onSwapMid?: () => void;

  constructor(private host: HTMLElement, initial: DrinkState, size: number, reduce: boolean) {
    this.reduce = reduce;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(this.renderer.domElement);
    this.renderer.domElement.setAttribute('aria-hidden', 'true');

    this.scene = buildScene(this.renderer);
    this.shadow.position.y = -1.32;
    this.drink.group.add(this.shadow);
    this.scene.add(this.drink.group);

    this.state = initial;
    this.drink.apply(initial);
    this.drink.setGarnish(initial.flavour);
    this.sizeScale = this.sizeTarget = SIZES[size].scale;
    this.grow = reduce ? 1 : 0;

    this.resize();
    new ResizeObserver(() => this.resize()).observe(host);
    this.bindPointer();
    this.loop();
  }

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // keep the cup a constant share of the shorter side
    const narrow = w / h < 0.8;
    this.camera.fov = narrow ? 34 : 27;
    this.camera.position.set(0, 0.35, narrow ? 12.5 : 10.4);
    this.camera.lookAt(0, narrow ? 0.05 : 0.25, 0);
    this.camera.updateProjectionMatrix();
  }

  private bindPointer() {
    const el = this.host;
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;   // phones: a swipe changes flavour instead
      this.dragging = true; this.lastX = e.clientX;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      this.lastX = e.clientX;
      this.spin += dx * 0.012;
      this.spinVel = dx * 0.6;
    });
    const up = () => { this.dragging = false; };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', () => this.pointer.set(0, 0));
  }

  setActive(on: boolean) {
    if (on === this.active) return;
    this.active = on;
    if (on) { this.clock.getDelta(); this.loop(); } else cancelAnimationFrame(this.raf);
  }

  /** Change flavour (with a spin-swap) or options (with a pulse). */
  set(next: DrinkState, size: number) {
    this.sizeTarget = SIZES[size].scale;
    if (next.flavour.id !== this.state.flavour.id && !this.reduce) {
      this.swap = { t: 0, next, applied: false };
    } else {
      if (next.flavour.id !== this.state.flavour.id) this.drink.setGarnish(next.flavour);
      this.drink.apply(next);
      this.pulse = 1;
      this.onSwapMid?.();
    }
    this.state = next;
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;

    // rotation: drag inertia decays towards a slow auto turn
    if (!this.dragging) {
      const idle = this.reduce ? 0 : 0.22;
      this.spinVel += (idle - this.spinVel) * Math.min(1, dt * 2.2);
      this.spin += this.spinVel * dt;
    }

    let swapRot = 0, swapScale = 1;
    if (this.swap) {
      this.swap.t = Math.min(1, this.swap.t + dt / 1.05);
      const k = ease(this.swap.t);
      swapRot = k * Math.PI * 2;
      swapScale = 1 - Math.sin(Math.PI * this.swap.t) * 0.16;
      this.grow = this.swap.t < 0.5 ? 1 - this.swap.t * 2 : (this.swap.t - 0.5) * 2;
      if (!this.swap.applied && this.swap.t >= 0.5) {
        this.drink.apply(this.swap.next);
        this.drink.setGarnish(this.swap.next.flavour);
        this.swap.applied = true;
        this.onSwapMid?.();
      }
      if (this.swap.t >= 1) { this.swap = null; this.spin += Math.PI * 2; swapRot = 0; this.grow = 1; }
    } else if (this.grow < 1) {
      this.grow = Math.min(1, this.grow + dt / 0.9);
    }

    this.pulse = Math.max(0, this.pulse - dt * 2.5);
    this.sizeScale += (this.sizeTarget - this.sizeScale) * Math.min(1, dt * 6);
    const pulseS = 1 + Math.sin(this.pulse * Math.PI) * 0.04;

    const cg = this.drink.cupGroup;
    cg.rotation.y = this.spin + swapRot;
    cg.rotation.z = Math.sin(t * 0.7) * (this.reduce ? 0 : 0.025);
    cg.position.y = this.reduce ? 0 : Math.sin(t * 1.1) * 0.06;
    cg.scale.setScalar(this.sizeScale * swapScale * pulseS);
    this.shadow.scale.setScalar(this.sizeScale * (1 - (cg.position.y + 0.06) * 0.8));

    // gentle parallax on the whole rig
    this.look.lerp(this.pointer, Math.min(1, dt * 3));
    this.drink.group.rotation.x = this.look.y * 0.06;
    this.drink.garnishGroup.rotation.y = this.look.x * 0.12;

    this.drink.tick(t, dt, this.grow, !this.reduce);
    this.renderer.render(this.scene, this.camera);
  };
}

/** Render a still of each drink once, for the menu cards. */
export async function renderStills(states: DrinkState[], w = 520, h = 640): Promise<string[]> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = buildScene(renderer);
  const cam = new THREE.PerspectiveCamera(30, w / h, 0.1, 100);
  cam.position.set(0, 0.6, 9.6);
  cam.lookAt(0, 0.15, 0);
  const drink = new Drink();
  const sh = shadowSprite(); sh.position.y = -1.32; drink.group.add(sh);
  scene.add(drink.group);
  const out: string[] = [];
  for (const s of states) {
    drink.apply(s);
    drink.setGarnish(s.flavour, 7);
    drink.cupGroup.rotation.set(0, -0.25, 0.04);
    drink.tick(1.3, 0, 1, false);
    renderer.render(scene, cam);
    out.push(renderer.domElement.toDataURL('image/webp', 0.86));
    await new Promise((r) => setTimeout(r, 0));
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
