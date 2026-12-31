import qrcode from 'qrcode-generator';

// The path of an SVG with one unit per square, and its width with the white border that scanners need.
export function qrPath(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const size = qr.getModuleCount();
  const squares = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) if (qr.isDark(y, x)) squares.push(`M${x + 4} ${y + 4}h1v1h-1z`);
  }
  return { width: size + 8, path: squares.join('') };
}
