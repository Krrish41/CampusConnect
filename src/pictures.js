// The things on the posters. Each file has 15 views of one thing, rendered by scripts/render-posters.py.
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
