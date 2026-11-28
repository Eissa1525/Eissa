export type Garnish = 'leaf' | 'ice' | 'bean' | 'mango' | 'berry' | 'strawberry' | 'mint';

export interface Flavour {
  id: string;
  word: string;          // giant background word
  name: string;          // serif display name
  kind: string;          // kicker line
  line: string;          // one-sentence description
  notes: string[];       // ingredient chips
  price: number;         // medium size, USD
  bg: string;            // page ground
  bgDeep: string;        // vignette / deep tone
  ink: string;           // text on ground
  accent: string;        // buttons, highlights
  accentInk: string;     // text on accent
  liquid: [string, string, string]; // bottom, middle, top layers
  drizzle: string;       // swirl streak colour
  straw: string;
  garnish: [Garnish, Garnish];
}

export const FLAVOURS: Flavour[] = [
  {
    id: 'matcha',
    word: 'MATCHA',
    name: 'Matcha Cloud',
    kind: 'Iced matcha latte',
    line: 'Stone-ground ceremonial matcha whisked over cold oat milk, topped with a slow-falling vanilla foam.',
    notes: ['Ceremonial matcha', 'Oat milk', 'Vanilla foam'],
    price: 6.25,
    bg: '#3f6b3a',
    bgDeep: '#21401f',
    ink: '#f3f7e9',
    accent: '#d8f06a',
    accentInk: '#1d2f12',
    liquid: ['#f2f1e4', '#9cc45a', '#6f9e34'],
    drizzle: '#e9f3cf',
    straw: '#20361a',
    garnish: ['leaf', 'ice'],
  },
  {
    id: 'caramel',
    word: 'CARAMEL',
    name: 'Salted Caramel',
    kind: 'Cold brew milk tea',
    line: 'Twelve-hour cold brew folded into black milk tea, ribboned with burnt caramel and a pinch of sea salt.',
    notes: ['Cold brew', 'Burnt caramel', 'Sea salt'],
    price: 6.5,
    bg: '#7a4527',
    bgDeep: '#3c1f10',
    ink: '#fbefe2',
    accent: '#ffb35c',
    accentInk: '#3a1b06',
    liquid: ['#5a2f17', '#b5743f', '#e7c29a'],
    drizzle: '#8c4a1c',
    straw: '#f3e2cc',
    garnish: ['bean', 'ice'],
  },
  {
    id: 'mango',
    word: 'MANGO',
    name: 'Mango Sunrise',
    kind: 'Fruit tea with passion fruit',
    line: 'Ripe mango and tart passion fruit shaken with jasmine green tea, then poured over crushed ice.',
    notes: ['Mango purée', 'Passion fruit', 'Jasmine tea'],
    price: 5.95,
    bg: '#f2b324',
    bgDeep: '#c07a08',
    ink: '#2b1900',
    accent: '#2b1900',
    accentInk: '#ffe9a8',
    liquid: ['#ff8a1c', '#ffb52e', '#ffd75a'],
    drizzle: '#ff6a00',
    straw: '#2b1900',
    garnish: ['mango', 'mint'],
  },
  {
    id: 'berry',
    word: 'BERRY',
    name: 'Berry Velvet',
    kind: 'Blueberry cream frappé',
    line: 'Wild blueberries blended with Greek yoghurt and a little lavender honey, finished with whipped cream.',
    notes: ['Wild blueberry', 'Greek yoghurt', 'Lavender honey'],
    price: 6.75,
    bg: '#4b38a8',
    bgDeep: '#241a5e',
    ink: '#f1edff',
    accent: '#ffd2f0',
    accentInk: '#2a1660',
    liquid: ['#3a1f7a', '#7a4fc9', '#c9a8f0'],
    drizzle: '#e8dcff',
    straw: '#ffd2f0',
    garnish: ['berry', 'ice'],
  },
  {
    id: 'strawberry',
    word: 'STRAWBERRY',
    name: 'Strawberry Milk',
    kind: 'Fresh strawberry milk',
    line: 'Hand-crushed strawberries settle under cold whole milk, so every sip pulls fruit up the straw.',
    notes: ['Fresh strawberries', 'Whole milk', 'Brown sugar'],
    price: 5.75,
    bg: '#e9718c',
    bgDeep: '#a8364f',
    ink: '#2e0712',
    accent: '#2e0712',
    accentInk: '#ffe3ea',
    liquid: ['#c81e3c', '#f28aa0', '#fde4ea'],
    drizzle: '#d1213f',
    straw: '#2e0712',
    garnish: ['strawberry', 'ice'],
  },
];

export const SIZES = [
  { id: 'S', label: 'Small', ml: 350, delta: -0.75, scale: 0.88 },
  { id: 'M', label: 'Medium', ml: 500, delta: 0, scale: 1 },
  { id: 'L', label: 'Large', ml: 700, delta: 1.0, scale: 1.1 },
] as const;

export const SWEET = [0, 25, 50, 100] as const;
export const ICE = ['None', 'Light', 'Regular'] as const;

export const TOPPINGS = [
  { id: 'pearls', label: 'Brown sugar pearls', price: 0.75 },
  { id: 'foam', label: 'Cream foam', price: 0.9 },
  { id: 'jelly', label: 'Lychee jelly', price: 0.6 },
] as const;

export type ToppingId = (typeof TOPPINGS)[number]['id'];

export interface Config {
  flavour: number;
  size: 0 | 1 | 2;
  sweet: number;
  ice: number;
  toppings: Set<ToppingId>;
}

export function priceOf(c: Config): number {
  const f = FLAVOURS[c.flavour];
  let p = f.price + SIZES[c.size].delta;
  for (const t of TOPPINGS) if (c.toppings.has(t.id)) p += t.price;
  return Math.round(p * 100) / 100;
}

export const money = (n: number) => `$${n.toFixed(2)}`;
