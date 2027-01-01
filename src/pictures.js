// The things on the posters, rendered by scripts/render-posters.py: one file with 15 views, one with the middle view.
const files = import.meta.glob('./posters/*.webp', { eager: true, query: '?url', import: 'default' });

export const PICTURES = [
  ['megaphone', 'Megaphone'],
  ['laptop', 'Laptop'],
  ['robot', 'Robot'],
  ['camera', 'Camera'],
  ['scales', 'Scales'],
  ['keycaps', 'Keys'],
  ['database', 'Database'],
  ['joystick', 'Joystick'],
  ['drum', 'Drum'],
  ['ball', 'Ball'],
];

export const pictureOf = (name) => files[`./posters/${name}.webp`];
export const stillOf = (name) => files[`./posters/${name}-still.webp`];
