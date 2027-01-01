// The picture on a ticket is the seating plan of its event: one dot per seat, in rows around a stage.
// Hall.jsx builds the same plan as a room.
const STOCKS = ['coral', 'butter', 'sky', 'pink', 'mint', 'orange'];
export const stockOf = (event) => STOCKS[Number(event.id) % STOCKS.length];

export const PLAN_BOX = '-6 -3 212 120';
export const STAGE = { x: 100, y: 112 };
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
    return { radii: radii.reverse(), counts: counts.reverse(), gap };
  }
}

// The places of seat 1, 2, 3 and so on: first the row at the stage, from left to right.
export function seatPositions(seats) {
  const { radii, counts, gap } = rowsFor(seats);
  const places = radii.flatMap((r, row) =>
    Array.from({ length: counts[row] }, (_, i) => {
      const angle = Math.PI / 2 + SPAN * (counts[row] === 1 ? 0 : i / (counts[row] - 1) - 0.5);
      return { x: STAGE.x - r * Math.cos(angle), y: STAGE.y - r * Math.sin(angle), row, angle };
    })
  );
  return { places, radii, gap, span: SPAN, dot: Math.min(8, gap * 0.36) };
}

// A free seat in the middle of the hall, to start the choice with.
export function goodSeat(event, free) {
  const { places, radii } = seatPositions(event.capacity);
  const middle = (radii.length - 1) * 0.45;
  const cost = (seat) => Math.abs(places[seat - 1].angle - Math.PI / 2) * radii.length + Math.abs(places[seat - 1].row - middle);
  return free.reduce((best, seat) => (cost(seat) < cost(best) ? seat : best), free[0]);
}

const plans = new Map();

// Three SVG paths: free seats, taken seats as a mask for the foil, and the own seat. Above 400 seats a dot stands
// for several seats, and the share of taken dots stays right.
export function seatPlan(event, tickets, own) {
  const taken = tickets.map((t) => t.seat).sort((a, b) => a - b);
  const key = `${event.id} ${event.capacity} ${own} ${taken}`;
  if (!plans.has(key)) {
    const dots = Math.min(MOST_DOTS, event.capacity);
    const { places, dot } = seatPositions(dots);
    const r = dot.toFixed(1);
    const circle = ({ x, y }) => `M${(x - dot).toFixed(1)} ${y.toFixed(1)}a${r} ${r} 0 1 0 ${(2 * dot).toFixed(1)} 0a${r} ${r} 0 1 0-${(2 * dot).toFixed(1)} 0z`;
    const dotOf = (seat) => Math.floor(((seat - 1) * dots) / event.capacity);
    const shiny = new Set(taken.map(dotOf));
    const count = Math.round((Math.min(taken.length, event.capacity) / event.capacity) * dots);
    for (let i = 0; shiny.size < count; i++) shiny.add(i);
    for (const i of [...shiny].slice(count)) shiny.delete(i);
    const path = (wanted) => places.filter((_, i) => wanted(i)).map(circle).join('');
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='${PLAN_BOX}'><path d='${path((i) => shiny.has(i))}'/></svg>`;
    if (plans.size > 200) plans.clear();
    plans.set(key, {
      free: path((i) => !shiny.has(i)),
      own: own ? path((i) => i === dotOf(own)) : '',
      mask: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
    });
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
