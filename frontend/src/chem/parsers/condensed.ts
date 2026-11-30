// Reads a condensed structural formula as a structure: CH3CH(CH3)CH3, CH3-CH=CH2, (CH3)3COH, CH3COOH.
// Every atom binds to the last atom written that still has a free bond. Where the bond order is not
// written, each order is tried, and a reading counts when no atom has a free bond left.
import type { Bond, Graph } from "../graph";

const VALENCE: Record<string, number> = { C: 4, N: 3, O: 2, F: 1, Cl: 1, Br: 1, I: 1 };
const ORDER: Record<string, 1 | 2 | 3> = { "-": 1, "–": 1, "=": 2, "≡": 3, "#": 3 };

type Item =
  | { t: "atom"; el: string; h: number }
  | { t: "bond"; order: 1 | 2 | 3 }
  | { t: "group"; items: Item[] }
  | { t: "ring"; open: 1 | 2 } // C6H5 or C6H4
  | { t: "nitro" };

interface State {
  el: string[];
  h: number[];
  charge: number[];
  free: number[];
  bonds: Bond[];
  /** atoms a later atom may bind to; the last one with a free bond is taken */
  open: number[];
  /** groups written before the first atom, as in (CH3)3CH: they bind to the atom that follows */
  waiting: Item[][];
}

const copy = (s: State): State => ({
  el: [...s.el],
  h: [...s.h],
  charge: [...s.charge],
  free: [...s.free],
  bonds: s.bonds.map((b) => ({ ...b })),
  open: [...s.open],
  waiting: [...s.waiting],
});

class TooManyReadings extends Error {}

/**
 * Every structure the text can mean, as graphs without ring or symmetry data (write them with toSmiles).
 * `ringPositions`: where the second group of a C6H4 ring sits (2, 3 or 4); the caller tries all three.
 */
export function parseCondensed(text: string, ringPosition: 2 | 3 | 4 = 4): Graph[] {
  const items = tokenize(text.replace(/CO2H/g, "COOH"));
  if (!items) return [];
  let budget = 20_000;
  const add = (s: State, el: string, h: number, charge = 0, free = VALENCE[el] - h) => {
    s.el.push(el);
    s.h.push(h);
    s.charge.push(charge);
    s.free.push(free);
    return s.el.length - 1;
  };
  const bond = (s: State, a: number, b: number, order: 1 | 2 | 3) => {
    s.bonds.push({ a, b, order });
    s.free[a] -= order;
    s.free[b] -= order;
  };

  /** Adds the atoms of one item. Returns the atom that binds to what came before. */
  const unit = (s: State, item: Item): number => {
    if (item.t === "atom") {
      const a = add(s, item.el, item.h);
      s.open.push(a);
      return a;
    }
    if (item.t === "nitro") {
      const n = add(s, "N", 0, 1, 4);
      bond(s, n, add(s, "O", 0), 2);
      bond(s, n, add(s, "O", 0, -1, 1), 1);
      s.open.push(n);
      return n;
    }
    const second = item.t === "ring" && item.open === 2 ? ringPosition - 1 : -1;
    const ring = Array.from({ length: 6 }, (_, i) => add(s, "C", i === 0 || i === second ? 0 : 1));
    ring.forEach((a, i) => bond(s, a, ring[(i + 1) % 6], i % 2 ? 1 : 2));
    s.open.push(ring[0]);
    if (second > 0) s.open.push(ring[second]);
    return ring[0];
  };

  /** Runs `items` from index i. `target`: the atom the first item of a group must bind to. */
  const run = (s: State, items: Item[], i: number, explicit: 0 | 1 | 2 | 3, target: number, done: (s: State) => void): void => {
    if (--budget < 0) throw new TooManyReadings();
    if (i === items.length) return done(s);
    const item = items[i];
    if (item.t === "bond") return run(s, items, i + 1, item.order, target, done);
    if (item.t === "group") {
      const to = target >= 0 ? target : lastOpen(s);
      if (to < 0) {
        if (s.el.length) return; // nothing left to bind to
        const next = copy(s);
        next.waiting.push(item.items);
        return run(next, items, i + 1, 0, -1, done);
      }
      return branch(s, item.items, to, explicit, (after) => run(after, items, i + 1, 0, -1, done));
    }
    const to = target >= 0 ? target : lastOpen(s);
    if (to < 0 && s.el.length) return;
    const first = copy(s);
    const a = unit(first, item);
    const orders: number[] = to < 0 ? [0] : explicit ? [explicit] : [1, 2, 3];
    for (const order of orders) {
      if (order && (first.free[a] < order || first.free[to] < order)) continue;
      const next = order === orders[orders.length - 1] ? first : copy(first);
      if (order) bond(next, a, to, order as 1 | 2 | 3);
      // groups written in front of this atom
      const waiting = next.waiting;
      next.waiting = [];
      const attach = (k: number, st: State): void =>
        k === waiting.length ? run(st, items, i + 1, 0, -1, done) : branch(st, waiting[k], a, 0, (after) => attach(k + 1, after));
      attach(0, next);
    }
  };
  /** A group in parentheses: its first atom binds to `to`, and its atoms take no bonds after it ends. */
  const branch = (s: State, group: Item[], to: number, explicit: 0 | 1 | 2 | 3, done: (s: State) => void) => {
    const inner = copy(s);
    const outer = inner.open;
    inner.open = [];
    run(inner, group, 0, explicit, to, (after) => {
      const next = copy(after);
      next.open = outer;
      done(next);
    });
  };
  const lastOpen = (s: State) => s.open.findLast((a) => s.free[a] > 0) ?? -1;

  const found: Graph[] = [];
  try {
    run({ el: [], h: [], charge: [], free: [], bonds: [], open: [], waiting: [] }, items, 0, 0, -1, (s) => {
      if (s.waiting.length || !s.el.length || s.free.some((f) => f !== 0)) return;
      found.push({
        atoms: s.el.map((el, i) => ({ el, h: s.h[i], charge: s.charge[i] })),
        bonds: s.bonds,
        rings: [],
        aromaticAtoms: new Set(),
        ranks: [],
      });
    });
  } catch (e) {
    if (!(e instanceof TooManyReadings)) throw e;
    return [];
  }
  return found;
}

function tokenize(s: string): Item[] | null {
  let i = 0;
  const count = () => {
    const m = /^\d+/.exec(s.slice(i));
    if (!m) return 1;
    i += m[0].length;
    return Number(m[0]);
  };
  const sequence = (depth: number): Item[] | null => {
    const out: Item[] = [];
    let h = 0; // hydrogens written in front of their atom: HO–, H2C=
    const start = i;
    while (i < s.length && s[i] !== ")") {
      const c = s[i];
      if (c in ORDER) {
        out.push({ t: "bond", order: ORDER[c] });
        i++;
      } else if (c === "(") {
        i++;
        const inner = sequence(depth + 1);
        if (!inner?.length || s[i] !== ")") return null;
        i++;
        const n = count();
        // –CH2– in parentheses is a piece of the chain, written n times; anything else is a side group
        const chainPiece = inner[0].t !== "bond" && openBonds(inner) === 2;
        for (let k = 0; k < n; k++) out.push(...(chainPiece ? inner : [{ t: "group", items: inner } as Item]));
      } else if (s.startsWith("C6H5", i) || s.startsWith("C6H4", i)) {
        out.push({ t: "ring", open: s[i + 3] === "5" ? 1 : 2 });
        i += 4;
      } else if (s.startsWith("NO2", i)) {
        out.push({ t: "nitro" });
        i += 3;
      } else if (s.startsWith("C2H5", i)) {
        // ethyl: CH3CH2– at the start of the formula, –CH2CH3 everywhere else
        const ends: Item[] = [{ t: "atom", el: "C", h: 3 }, { t: "atom", el: "C", h: 2 }];
        out.push(...(depth === 0 && i === start ? ends : ends.reverse()));
        i += 4;
      } else {
        const m = /^(Cl|Br|C|N|O|F|I|H)/.exec(s.slice(i));
        if (!m) return null;
        i += m[0].length;
        if (m[0] === "H") {
          h += count();
          continue;
        }
        const n = count();
        if (n > 1 && (m[0] === "C" || h)) return null; // C3H7 and the like have more than one reading
        let own = h;
        h = 0;
        if (s[i] === "H") {
          i++;
          own += count();
        }
        if (own > VALENCE[m[0]] || (n > 1 && own)) return null;
        for (let k = 0; k < n; k++) out.push({ t: "atom", el: m[0], h: own });
      }
    }
    return h ? null : out;
  };
  const items = sequence(0);
  return i === s.length ? items : null;
}

/** How many free bonds a piece in parentheses ends with: 1 for a side group such as (CH3), 2 for a piece of the chain such as (CH2). */
function openBonds(items: Item[]): number {
  const totals = new Set<number>();
  const walk = (i: number, free: number[], open: number[], explicit: number): void => {
    if (i === items.length) return void totals.add(free.reduce((a, b) => a + b, 0));
    const item = items[i];
    if (item.t === "bond") return walk(i + 1, free, open, item.order);
    if (item.t === "group") return walk(i + 1, free, open, 0); // shortcut: side groups inside the piece are not counted, so such a piece is read as a side group
    const f = item.t === "atom" ? VALENCE[item.el] - item.h : item.t === "ring" ? item.open : 1;
    const to = open.findLast((a) => free[a] > 0) ?? -1;
    const orders = to < 0 ? [0] : explicit ? [explicit] : [1, 2, 3];
    for (const order of orders) {
      if (order && (f < order || free[to] < order)) continue;
      const next = [...free, f - order];
      if (to >= 0) next[to] -= order;
      walk(i + 1, next, [...open, free.length], 0);
    }
  };
  walk(0, [], [], 0);
  return totals.has(1) ? 1 : totals.has(2) ? 2 : 0;
}
