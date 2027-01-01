// Sets every line of a ticket title so that it fills the ticket: first the size, then the width axis of the font.
// For the heading of a page it measures the longest word, because a line may break, but not a word.
import { useSyncExternalStore } from 'react';
import { titleLines } from './ticket-art.js';

const FONT = '"Anybody Variable"';
const BODY = 32.8; // em the ticket has for a line, the same number as in styles.css
const ROOM = 8.9; // em for all lines together
const AXIS = { min: 50, start: 118, max: 150 };
const HEADING = 88; // the width axis of .title in styles.css

let isReady = false;
const waiting = new Set();
async function loadFont() {
  // The second font is for the small lines on the screen of the hall.
  const load = async () => (await Promise.all([FONT, '"Atkinson Hyperlegible Next Variable"'].map((font) => document.fonts.load(`700 100px ${font}`)))).flat();
  // Empty means that the stylesheet with the fonts has not arrived yet.
  if ((await load()).length === 0 && document.readyState !== 'complete') {
    await new Promise((done) => window.addEventListener('load', done, { once: true }));
    await load();
  }
  isReady = true;
  waiting.forEach((tell) => tell());
}
loadFont();
const subscribe = (tell) => {
  waiting.add(tell);
  return () => waiting.delete(tell);
};
export const useTitleFont = () => useSyncExternalStore(subscribe, () => isReady);

let ruler;
function measure(line) {
  if (!ruler) {
    ruler = document.createElement('span');
    ruler.ariaHidden = 'true';
    ruler.style.cssText = `position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;font:900 100px ${FONT};letter-spacing:-0.02em`;
  }
  document.body.append(ruler);
  ruler.textContent = line;
  const widths = [AXIS.min, 100, AXIS.max].map((wdth) => {
    ruler.style.fontVariationSettings = `'wdth' ${wdth}`;
    return ruler.getBoundingClientRect().width / 100;
  });
  ruler.remove();
  return widths;
}

const between = (from, to, share) => from + (to - from) * share;
const widthAt = ([narrow, normal, wide], wdth) =>
  wdth < 100 ? between(narrow, normal, (wdth - AXIS.min) / (100 - AXIS.min)) : between(normal, wide, (wdth - 100) / (AXIS.max - 100));
const axisFor = ([narrow, normal, wide], width) => {
  if (width <= narrow) return AXIS.min;
  if (width >= wide) return AXIS.max;
  if (width < normal) return between(AXIS.min, 100, (width - narrow) / (normal - narrow));
  return between(100, AXIS.max, (width - normal) / (wide - normal));
};

const fitted = new Map();

export function fitTitle(title) {
  if (!isReady) return titleLines(title).map((text) => ({ text, size: 3.2, wdth: 80 }));
  if (!fitted.has(title)) {
    const lines = titleLines(title).map((text) => ({ text, widths: measure(text) }));
    const wanted = lines.map(({ widths }) => BODY / widthAt(widths, AXIS.start));
    const shrink = Math.min(1, ROOM / wanted.reduce((a, b) => a + b, 0));
    fitted.set(
      title,
      lines.map(({ text, widths }, i) => {
        const size = Math.min(wanted[i] * shrink, BODY / widths[0]);
        return { text, size: size.toFixed(2), wdth: axisFor(widths, BODY / size).toFixed(1) };
      })
    );
  }
  return fitted.get(title);
}

const longest = new Map();

// The width of the widest word in em. styles.css makes the letters smaller where the place is narrower than that.
export function longestWord(text) {
  const words = text.split(/\s+/);
  if (!isReady) return Math.max(...words.map((word) => word.length)) * 0.7;
  if (!longest.has(text)) longest.set(text, Math.max(...words.map((word) => widthAt(measure(word), HEADING))).toFixed(2));
  return longest.get(text);
}
