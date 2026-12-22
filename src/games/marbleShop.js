/** Marble Works economy, kept apart from the scene so its pacing can be tested. */
export const SHOP = [
  { id: 'p1', name: 'Marble press', cost: 0, x: -14, value: 1 },
  { id: 'g1', name: 'Painting arch', cost: 12, x: 1, mul: 2 },
  { id: 'p2', name: 'Second press', cost: 45, x: -10, value: 3 },
  { id: 'fast', name: 'Bigger gears', cost: 150, x: -18 },
  { id: 'p3', name: 'Swirly press', cost: 420, x: -6, value: 9 },
  { id: 'g2', name: 'Polishing brush', cost: 1300, x: 5, mul: 2 },
  { id: 'p4', name: 'Cat’s-eye press', cost: 3800, x: -2, value: 30 },
  { id: 'g3', name: 'Gilding tub', cost: 12000, x: 9, mul: 3 },
  { id: 'bell', name: 'The grand bell', cost: 60000, x: 18 }
];
export const PERIOD = 1.4;
export const period = (owned) => (owned.has('fast') ? PERIOD / 1.6 : PERIOD);
export const multiplier = (owned) => SHOP.reduce((m, s) => (s.mul && owned.has(s.id) ? m * s.mul : m), 1);
export const income = (owned) => SHOP.reduce((n, s) => (s.value && owned.has(s.id) ? n + s.value : n), 0) * multiplier(owned) / period(owned);
/** The next two things you can buy. */
export const onSale = (owned) => SHOP.filter((s) => !owned.has(s.id)).slice(0, 2);
