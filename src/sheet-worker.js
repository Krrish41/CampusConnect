// Loads and unpacks the pictures for sheets.js, one after the other, and makes them as small as they are shown.
let last = Promise.resolve();

onmessage = ({ data: { url, size, across, down } }) => {
  last = last.then(async () => {
    try {
      const answer = await fetch(url);
      if (!answer.ok) throw new Error(answer.status);
      const picture = await createImageBitmap(await answer.blob(), { resizeWidth: size * across, resizeHeight: size * down, resizeQuality: 'high' });
      postMessage({ url, size, picture }, [picture]);
    } catch {
      postMessage({ url, size });
    }
  });
};
