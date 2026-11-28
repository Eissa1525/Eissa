# Swirl Drink Lab — interactive drinks landing page

Original iced-drinks shop page: five flavours, each with its own colour world, a real-time 3D cup
(Three.js) that spins into the next flavour and rebuilds live as you change size, ice and toppings.

```bash
cd drinks
npm install
npm run dev       # http://localhost:5173
npm run build     # static site in drinks/dist (relative paths, host anywhere)
```

- Flavours, prices, colours, garnish: `src/data.ts`
- 3D cup (cup, liquid, pearls, jelly, ice, cream swirl, badge, garnish): `src/cup.ts`
- Renderer, lighting, spin-swap transition, menu stills: `src/stage.ts`
- UI, customiser, order drawer, WhatsApp checkout: `src/main.ts`

Before launch: set the shop's WhatsApp number in the `wa.me/` link in `src/main.ts`,
real prices and opening hours (the hours in `index.html` are placeholders marked `data-assumed`).
