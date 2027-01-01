// The little matrix arithmetic that the hall needs. A matrix is a list of 16 numbers, column after column.
export const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

export function perspective(open, aspect, near, far) {
  const f = 1 / Math.tan(open / 2);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
}

const minus = (a, b) => a.map((n, i) => n - b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => a.map((n) => n / Math.hypot(...a));

export function look(eye, target) {
  const z = unit(minus(eye, target));
  const x = unit(cross([0, 1, 0], z));
  const y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
}

export function multiply(a, b) {
  const result = new Array(16).fill(0);
  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 4; i++) result[column * 4 + row] += a[i * 4 + row] * b[column * 4 + i];
    }
  }
  return result;
}

// Where a point of the room is in the picture, in pixels, and how far away it is.
export function project(m, [x, y, z], [width, height]) {
  const deep = m[3] * x + m[7] * y + m[11] * z + m[15];
  return {
    x: (((m[0] * x + m[4] * y + m[8] * z + m[12]) / deep) * 0.5 + 0.5) * width,
    y: (0.5 - ((m[1] * x + m[5] * y + m[9] * z + m[13]) / deep) * 0.5) * height,
    deep,
  };
}
