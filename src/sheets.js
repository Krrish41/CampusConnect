// The pictures of the posters, ready to be drawn. A file has 15 views, 3200 x 1920 pixels in all, which are 25 MB in
// memory. A worker unpacks them and makes them as small as they are shown, so that the page never stops for it.
export const VIEWS = { across: 5, down: 3, count: 15, pixels: 640 };

const sheets = new Map();
const waiting = new Map();
let worker = null;

export const sheetOf = (url) => sheets.get(url);

function keep(url, picture, size) {
  forget(url);
  sheets.set(url, { picture, size });
}

export function forget(url) {
  sheets.get(url)?.picture.close?.();
  sheets.delete(url);
}

// For a browser whose worker can't do it: the whole file, unpacked by the page.
async function load(url) {
  const picture = new Image();
  picture.src = url;
  await picture.decode().catch(() => {});
  if (picture.naturalWidth) keep(url, picture, picture.naturalWidth / VIEWS.across);
}

function start() {
  worker = new Worker(new URL('./sheet-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = async ({ data: { url, size, picture } }) => {
    if (picture) keep(url, picture, size);
    else await load(url);
    if (waiting.get(url)?.size !== size) return; // a larger one is on its way
    waiting.get(url).done();
    waiting.delete(url);
  };
  // The worker did not even start.
  worker.onerror = () => {
    for (const [url, { done }] of waiting) load(url).then(done);
    waiting.clear();
    worker = null;
  };
}

// Resolves when the picture at `url` can be drawn with views of `size` pixels.
export function prepare(url, size) {
  if (waiting.get(url)?.size >= size) return waiting.get(url).promise;
  if (!worker) start();
  const before = waiting.get(url);
  let done;
  const promise = new Promise((resolve) => {
    done = () => (before?.done(), resolve());
  });
  waiting.set(url, { size, promise, done });
  worker.postMessage({ url, size, across: VIEWS.across, down: VIEWS.down });
  return promise;
}
