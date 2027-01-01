// Unpacks the pictures for sheets.js, one after the other, and makes them as small as they are shown.
let last = Promise.resolve();

onmessage = ({ data: { url, size, across, down } }) => {
  const file = fetch(url).then((answer) => (answer.ok ? answer.blob() : Promise.reject(answer.status)));
  file.catch(() => {}); // it is reported below, when it is its turn
  last = last.then(async () => {
    try {
      const picture = await createImageBitmap(await file, { resizeWidth: size * across, resizeHeight: size * down, resizeQuality: 'high' });
      postMessage({ url, size, picture }, [picture]);
    } catch {
      postMessage({ url, size });
    }
  });
};
