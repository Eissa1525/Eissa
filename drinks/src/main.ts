import '@fontsource/anton/400.css';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/fraunces/wght.css';
import '@fontsource-variable/manrope/wght.css';
import './style.css';

import { FLAVOURS, SIZES, SWEET, ICE, TOPPINGS, priceOf, money, type Config, type ToppingId } from './data';
import { Stage, renderStills, webglOK } from './stage';
import type { DrinkState } from './cup';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------ state ------------------------------ */

const cfg: Config = { flavour: 0, size: 1, sweet: 2, ice: 2, toppings: new Set<ToppingId>(['pearls']) };
const drinkState = (c: Config): DrinkState => ({ flavour: FLAVOURS[c.flavour], ice: c.ice, toppings: new Set(c.toppings) });

interface Line { key: string; flavour: number; size: number; sweet: number; ice: number; toppings: ToppingId[]; qty: number; unit: number }
let cart: Line[] = [];
try { cart = JSON.parse(localStorage.getItem('swirl-cart') || '[]'); } catch { cart = []; }
const saveCart = () => { try { localStorage.setItem('swirl-cart', JSON.stringify(cart)); } catch { /* private mode */ } };

/* ------------------------------ theme ------------------------------ */

function paint(i: number) {
  const f = FLAVOURS[i];
  const r = document.documentElement.style;
  r.setProperty('--bg', f.bg);
  r.setProperty('--bg-deep', f.bgDeep);
  r.setProperty('--ink', f.ink);
  r.setProperty('--accent', f.accent);
  r.setProperty('--accent-ink', f.accentInk);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', f.bg);
}

function fillCopy() {
  const f = FLAVOURS[cfg.flavour];
  $('index').textContent = `${String(cfg.flavour + 1).padStart(2, '0')} / ${String(FLAVOURS.length).padStart(2, '0')}`;
  $('name').textContent = f.name;
  $('kind').textContent = f.kind;
  $('line').textContent = f.line;
  $('notes').innerHTML = f.notes.map((n) => `<li>${n}</li>`).join('');
  const g = $('giant');
  g.textContent = f.word;
  g.parentElement!.style.setProperty('--len', String(f.word.length));
  document.querySelectorAll<HTMLButtonElement>('.swatch').forEach((b, i) => {
    b.setAttribute('aria-pressed', String(i === cfg.flavour));
  });
}

function fillPrice() {
  const p = money(priceOf(cfg));
  $<HTMLOutputElement>('price').value = p;
  $<HTMLOutputElement>('price2').value = p;
}

/* ------------------------------ stage ------------------------------ */

let stage: Stage | null = null;
const hero = document.querySelector<HTMLElement>('.hero')!;

if (webglOK()) {
  try {
    stage = new Stage($('stage'), drinkState(cfg), cfg.size, reduce);
    stage.onSwapMid = () => { fillCopy(); hero.classList.remove('swapping'); };
    new IntersectionObserver(([e]) => stage?.setActive(e.isIntersecting)).observe(hero);
    document.addEventListener('visibilitychange', () => stage?.setActive(!document.hidden));
  } catch { stage = null; }
}
if (!stage) {
  $('stage').hidden = true;
  $('fallback').hidden = false;
}

function update(flavourChanged = false) {
  fillPrice();
  if (flavourChanged) {
    paint(cfg.flavour);
    if (stage && !reduce) hero.classList.add('swapping');
    else fillCopy();
  }
  stage?.set(drinkState(cfg), cfg.size);
  if (!stage) fillCopy();
  syncControls();
}

function go(i: number) {
  const n = FLAVOURS.length;
  const next = ((i % n) + n) % n;
  if (next === cfg.flavour) return;
  cfg.flavour = next;
  update(true);
}

/* ---------------------------- controls ----------------------------- */

function seg(host: HTMLElement, name: string, items: string[], get: () => number, set: (i: number) => void) {
  host.innerHTML = items.map((l, i) => `<label><input type="radio" name="${name}" value="${i}"><span>${l}</span></label>`).join('');
  host.addEventListener('change', (e) => {
    const v = Number((e.target as HTMLInputElement).value);
    set(v); update();
  });
  return () => host.querySelectorAll<HTMLInputElement>('input').forEach((inp, i) => (inp.checked = i === get()));
}

const syncs = [
  seg($('sizes'), 'size', SIZES.map((s) => `${s.id}<small>${s.ml} ml</small>`), () => cfg.size, (i) => (cfg.size = i as 0 | 1 | 2)),
  seg($('sweet'), 'sweet', SWEET.map((s) => `${s}%`), () => cfg.sweet, (i) => (cfg.sweet = i)),
  seg($('ice'), 'ice', [...ICE], () => cfg.ice, (i) => (cfg.ice = i)),
];

$('tops').innerHTML = TOPPINGS.map((t) => `
  <label class="top"><input type="checkbox" value="${t.id}"><span class="tick" aria-hidden="true"></span>
  <span class="t-name">${t.label}</span><span class="t-price">+${money(t.price)}</span></label>`).join('');
$('tops').addEventListener('change', (e) => {
  const inp = e.target as HTMLInputElement;
  const id = inp.value as ToppingId;
  if (inp.checked) cfg.toppings.add(id); else cfg.toppings.delete(id);
  update();
});

function syncControls() {
  syncs.forEach((s) => s());
  $('tops').querySelectorAll<HTMLInputElement>('input').forEach((inp) => (inp.checked = cfg.toppings.has(inp.value as ToppingId)));
}

// swatches
$('swatches').innerHTML = FLAVOURS.map((f, i) => `
  <button class="swatch" style="--c:${f.bg};--c2:${f.liquid[1]}" aria-label="${f.name}" aria-pressed="${i === 0}">
    <span class="dot"></span>
  </button>`).join('');
$('swatches').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('.swatch');
  if (!b) return;
  go([...b.parentElement!.children].indexOf(b));
});
$('prev').addEventListener('click', () => go(cfg.flavour - 1));
$('next').addEventListener('click', () => go(cfg.flavour + 1));
document.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement).tagName;
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(tag) || !$('cart').hidden) return;
  if (hero.getBoundingClientRect().bottom < 100) return;
  if (e.key === 'ArrowRight') go(cfg.flavour + 1);
  if (e.key === 'ArrowLeft') go(cfg.flavour - 1);
});

// swipe across the hero (phones): horizontal flick changes flavour
let sx = 0, sy = 0, swipeOK = false;
hero.addEventListener('touchstart', (e) => {
  swipeOK = !(e.target as HTMLElement).closest('.custom, .switcher, button, input, label');
  sx = e.touches[0].clientX; sy = e.touches[0].clientY;
}, { passive: true });
hero.addEventListener('touchend', (e) => {
  if (!swipeOK) return;
  const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(cfg.flavour + (dx < 0 ? 1 : -1));
});

// mobile customise sheet
const custom = $('custom');
const openSheet = (on: boolean) => {
  custom.classList.toggle('open', on);
  $('openCustom').setAttribute('aria-expanded', String(on));
  if (on) custom.querySelector<HTMLInputElement>('input:checked')?.focus();
};
$('openCustom').addEventListener('click', () => openSheet(true));
$('closeCustom').addEventListener('click', () => { openSheet(false); $('openCustom').focus(); });
custom.addEventListener('submit', (e) => e.preventDefault());

/* ------------------------------ cart ------------------------------- */

function lineKey(c: Config) { return [c.flavour, c.size, c.sweet, c.ice, [...c.toppings].sort().join('+')].join('|'); }

function addCurrent(from?: HTMLElement) {
  addLine({ ...cfg, toppings: new Set(cfg.toppings) });
  from?.classList.add('done');
  setTimeout(() => from?.classList.remove('done'), 900);
}

function addLine(c: Config) {
  const key = lineKey(c);
  const hit = cart.find((l) => l.key === key);
  if (hit) hit.qty++;
  else cart.push({ key, flavour: c.flavour, size: c.size, sweet: c.sweet, ice: c.ice, toppings: [...c.toppings], qty: 1, unit: priceOf(c) });
  saveCart(); renderCart();
  toast(`${FLAVOURS[c.flavour].name}, ${SIZES[c.size].label.toLowerCase()}, added to your order`);
  const b = $('cartBtn'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
}

function describe(l: Line) {
  const tops = l.toppings.map((t) => TOPPINGS.find((x) => x.id === t)!.label.toLowerCase());
  return [`${SIZES[l.size].label}`, `${SWEET[l.sweet]}% sweet`, `${ICE[l.ice].toLowerCase()} ice`, ...tops].join(' · ');
}

function renderCart() {
  const n = cart.reduce((a, l) => a + l.qty, 0);
  $('cartCount').textContent = String(n);
  $('cartCount').setAttribute('aria-label', `${n} item${n === 1 ? '' : 's'}`);
  $('empty').hidden = n > 0;
  $('checkout').hidden = n === 0;
  $('items').innerHTML = cart.map((l, i) => {
    const f = FLAVOURS[l.flavour];
    return `<li class="item" style="--c:${f.bg}">
      <span class="thumb">${stills[l.flavour] ? `<img src="${stills[l.flavour]}" alt="">` : ''}</span>
      <div class="i-body"><p class="i-name">${f.name}</p><p class="i-desc">${describe(l)}</p>
        <div class="qty"><button data-i="${i}" data-d="-1" aria-label="One less ${f.name}">−</button><span>${l.qty}</span><button data-i="${i}" data-d="1" aria-label="One more ${f.name}">+</button></div>
      </div>
      <span class="i-price">${money(l.unit * l.qty)}</span>
    </li>`;
  }).join('');
  $<HTMLOutputElement>('total').value = money(cart.reduce((a, l) => a + l.unit * l.qty, 0));
}

$('items').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-i]');
  if (!b) return;
  const l = cart[Number(b.dataset.i)];
  l.qty += Number(b.dataset.d);
  if (l.qty <= 0) cart.splice(Number(b.dataset.i), 1);
  saveCart(); renderCart();
});

let lastFocus: HTMLElement | null = null;
function openCart(on: boolean) {
  const c = $('cart'), s = $('scrim');
  if (on) {
    lastFocus = document.activeElement as HTMLElement;
    c.hidden = false; s.hidden = false; document.body.classList.add('locked');
    requestAnimationFrame(() => { c.classList.add('open'); s.classList.add('open'); });
    $('closeCart').focus();
  } else {
    c.classList.remove('open'); s.classList.remove('open'); document.body.classList.remove('locked');
    setTimeout(() => { c.hidden = true; s.hidden = true; }, reduce ? 0 : 320);
    lastFocus?.focus();
  }
}
$('cartBtn').addEventListener('click', () => openCart(true));
$('closeCart').addEventListener('click', () => openCart(false));
$('scrim').addEventListener('click', () => openCart(false));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!$('cart').hidden) openCart(false);
    else if (custom.classList.contains('open')) openSheet(false);
  }
  if (e.key === 'Tab' && !$('cart').hidden) {
    const f = [...$('cart').querySelectorAll<HTMLElement>('button, input, select')].filter((x) => x.offsetParent);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }
});

// pick-up slots: every 15 minutes for the next two hours
(() => {
  const sel = $<HTMLSelectElement>('when');
  const now = new Date();
  const opts = ['As soon as it\'s ready'];
  const t = new Date(now); t.setMinutes(Math.ceil((now.getMinutes() + 15) / 15) * 15, 0, 0);
  for (let i = 0; i < 8; i++) { opts.push(t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })); t.setMinutes(t.getMinutes() + 15); }
  sel.innerHTML = opts.map((o) => `<option>${o}</option>`).join('');
})();

$('checkout').addEventListener('submit', (e) => {
  e.preventDefault();
  const who = $<HTMLInputElement>('who');
  const ok = who.value.trim().length > 0;
  $('whoErr').hidden = ok;
  who.setAttribute('aria-invalid', String(!ok));
  if (!ok) { who.focus(); return; }
  const lines = cart.map((l) => `${l.qty} × ${FLAVOURS[l.flavour].name} (${describe(l)}) ${money(l.unit * l.qty)}`);
  const msg = [`Swirl order for ${who.value.trim()}`, `Pick-up: ${$<HTMLSelectElement>('when').value}`, '', ...lines, '', `Total ${$<HTMLOutputElement>('total').value}`].join('\n');
  window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
});

$('add').addEventListener('click', (e) => addCurrent(e.currentTarget as HTMLElement));
$('addSheet').addEventListener('click', (e) => { addCurrent(e.currentTarget as HTMLElement); openSheet(false); });

let toastT = 0;
function toast(msg: string) {
  const t = $('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT);
  toastT = window.setTimeout(() => t.classList.remove('show'), 2200);
}

/* ------------------------- marquee + menu -------------------------- */

const words = FLAVOURS.map((f) => `<span class="mw" style="--c:${f.bg}">${f.word}</span><span class="star" aria-hidden="true">✦</span>`).join('');
$('track').innerHTML = `<div class="run">${words}</div><div class="run" aria-hidden="true">${words}</div>`;
$('pause').addEventListener('click', () => {
  const p = $('marquee').classList.toggle('paused');
  $('pause').setAttribute('aria-pressed', String(p));
  $('pause').innerHTML = p
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5l12 7-12 7Z"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>';
  $('pause').setAttribute('aria-label', p ? 'Play the moving flavour names' : 'Pause the moving flavour names');
});

let stills: string[] = [];
function renderCards() {
  $('cards').innerHTML = FLAVOURS.map((f, i) => `
    <li class="card" style="--c:${f.bg};--cd:${f.bgDeep};--ci:${f.ink};--ca:${f.accent};--cai:${f.accentInk}">
      <button class="card-pick" data-pick="${i}" aria-label="Customise ${f.name}">
        <span class="card-img">${stills[i] ? `<img src="${stills[i]}" alt="${f.name} in a clear cup with ${f.notes[0].toLowerCase()}" width="520" height="640">` : `<span class="card-ph" style="--l:${f.liquid[1]}"></span>`}</span>
      </button>
      <div class="card-body">
        <p class="card-kind">${f.kind}</p>
        <h3>${f.name}</h3>
        <p class="card-notes">${f.notes.join(' · ')}</p>
        <div class="card-foot">
          <span class="card-price">${money(f.price)}</span>
          <button class="btn btn-card" data-add="${i}" aria-label="Add a medium ${f.name} to your order">Add</button>
        </div>
      </div>
    </li>`).join('');
  $('closeCups').innerHTML = stills.length ? [3, 0, 1].map((i) => `<img src="${stills[i]}" alt="" width="520" height="640">`).join('') : '';
  document.querySelectorAll<HTMLButtonElement>('.swatch .dot').forEach((d, i) => {
    if (stills[i]) d.style.backgroundImage = `url(${stills[i]})`;
  });
}
renderCards();
renderCart();

$('cards').addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  const add = t.closest<HTMLElement>('[data-add]');
  if (add) {
    const i = Number(add.dataset.add);
    addLine({ flavour: i, size: 1, sweet: 2, ice: 2, toppings: new Set() });
    add.classList.add('done'); setTimeout(() => add.classList.remove('done'), 900);
    return;
  }
  const pick = t.closest<HTMLElement>('[data-pick]');
  if (pick) {
    go(Number(pick.dataset.pick));
    $('top').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    setTimeout(() => $('add').focus({ preventScroll: true }), reduce ? 0 : 600);
  }
});

if (stage) {
  const idle = (cb: () => void) => ('requestIdleCallback' in window ? (window as any).requestIdleCallback(cb, { timeout: 1500 }) : setTimeout(cb, 600));
  idle(async () => {
    try {
      await document.fonts.ready;
      stills = await renderStills(FLAVOURS.map((_, i) => ({ flavour: FLAVOURS[i], ice: 2, toppings: new Set<ToppingId>(['pearls']) })));
      renderCards(); renderCart();
    } catch { /* cards keep their flat placeholder */ }
  });
}

/* ------------------------------ boot ------------------------------- */

$('year').textContent = String(new Date().getFullYear());
paint(cfg.flavour);
fillCopy();
fillPrice();
syncControls();
const nav = $('nav');
const onScroll = () => nav.classList.toggle('solid', scrollY > innerHeight * 0.85);
addEventListener('scroll', onScroll, { passive: true });
onScroll();
requestAnimationFrame(() => document.body.classList.add('ready'));
