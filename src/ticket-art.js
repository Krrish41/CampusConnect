// The picture on a ticket is the seating plan of its event: one dot per seat, in rows around a stage.
const STOCKS = ['coral', 'butter', 'sky', 'pink', 'mint', 'orange'];
export const stockOf = (event) => STOCKS[Number(event.id) % STOCKS.length];

export const PLAN_BOX = '-6 -3 212 120';
const STAGE = { x: 100, y: 112 };
const INNER = 26;
const OUTER = 100;
const SPAN = (150 * Math.PI) / 180;
const MOST_DOTS = 400;

function rowsFor(seats) {
  for (let gap = 40; ; gap *= 0.97) {
    const radii = [];
    for (let r = OUTER; r >= INNER; r -= gap) radii.push(r);
    const room = radii.map((r) => Math.floor((SPAN * r) / gap) + 1);
    const total = room.reduce((a, b) => a + b, 0);
    if (total < seats) continue;
    // Every row gives up the same share of its places, the outer rows take the rest.
    const counts = room.map((n) => Math.floor((n * seats) / total));
    for (let i = 0, left = seats - counts.reduce((a, b) => a + b, 0); left > 0; i = (i + 1) % counts.length, left--) counts[i]++;
    return { radii, counts, dot: Math.min(8, gap * 0.36) };
  }
}

function seatPositions(seats) {
  const { radii, counts, dot } = rowsFor(seats);
  const places = radii.flatMap((r, row) =>
    Array.from({ length: counts[row] }, (_, i) => {
      const angle = Math.PI / 2 + SPAN * (counts[row] === 1 ? 0 : i / (counts[row] - 1) - 0.5);
      return [STAGE.x - r * Math.cos(angle), STAGE.y - r * Math.sin(angle)];
    })
  );
  return { places, dot };
}

function shuffle(list, seed) {
  const result = [...list];
  let state = seed * 7919 + 17;
  for (let i = result.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const plans = new Map();

// Two SVG paths. Above 400 seats a dot stands for several seats, and the share of taken dots stays right.
export function seatPlan(event, taken) {
  const key = `${event.id} ${event.capacity} ${taken}`;
  if (!plans.has(key)) {
    const dots = Math.min(MOST_DOTS, event.capacity);
    const { places, dot } = seatPositions(dots);
    const r = dot.toFixed(1);
    const circle = ([x, y]) => `M${(x - dot).toFixed(1)} ${y.toFixed(1)}a${r} ${r} 0 1 0 ${(2 * dot).toFixed(1)} 0a${r} ${r} 0 1 0-${(2 * dot).toFixed(1)} 0z`;
    const seats = shuffle(places, Number(event.id));
    const count = Math.round((Math.min(taken, event.capacity) / event.capacity) * dots);
    const path = seats.slice(0, count).map(circle).join('');
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='${PLAN_BOX}'><path d='${path}'/></svg>`;
    plans.set(key, { free: seats.slice(count).map(circle).join(''), mask: `url("data:image/svg+xml,${encodeURIComponent(svg)}")` });
  }
  return plans.get(key);
}

// Breaks a title into two lines of similar length, or leaves a single word alone.
export function titleLines(title) {
  const words = title.split(/\s+/);
  let best = [title];
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    if (Math.max(...lines.map((l) => l.length)) < Math.max(...best.map((l) => l.length))) best = lines;
  }
  return best;
}
