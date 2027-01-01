// The things in the hall as triangles. A mesh is { points, normals, tints? }, three numbers per corner.
const rgb = (code) => [1, 3, 5].map((i) => parseInt(code.slice(i, i + 2), 16) / 255);

const empty = () => ({ points: [], normals: [], tints: [] });

// Four corners against the clock, seen from outside.
function quad(mesh, a, b, c, d, tint) {
  const u = b.map((n, i) => n - a[i]);
  const v = d.map((n, i) => n - a[i]);
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const length = Math.hypot(...n) || 1;
  for (const corner of [a, b, c, a, c, d]) {
    mesh.points.push(...corner);
    mesh.normals.push(n[0] / length, n[1] / length, n[2] / length);
    if (tint) mesh.tints.push(...tint);
  }
}

// A box whose upper side is smaller by `taper` on each side. A slanted edge catches the light.
export function box(mesh, [w, h, d], [x, y, z], tint, taper = 0) {
  const [X, D] = [w / 2, d / 2];
  const [tx, td] = [X - taper, D - taper];
  const low = [[-X, -D], [X, -D], [X, D], [-X, D]].map(([a, b]) => [x + a, y, z + b]);
  const high = [[-tx, -td], [tx, -td], [tx, td], [-tx, td]].map(([a, b]) => [x + a, y + h, z + b]);
  quad(mesh, high[3], high[2], high[1], high[0], tint);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    quad(mesh, high[i], high[j], low[j], low[i], tint);
  }
  return mesh;
}

// Looks to -z, like all things on a place without a turn.
export function chair() {
  const mesh = empty();
  box(mesh, [0.14, 0.4, 0.34], [0, 0, 0.02]);
  box(mesh, [0.78, 0.13, 0.66], [0, 0.4, -0.02], null, 0.03);
  box(mesh, [0.76, 0.62, 0.13], [0, 0.5, 0.32], null, 0.04);
  for (const side of [-1, 1]) box(mesh, [0.09, 0.22, 0.56], [side * 0.43, 0.46, 0.04], null, 0.02);
  return mesh;
}

// A guest like the figure of a board game: a round body and a head.
export function figure() {
  const mesh = empty();
  const turns = 20;
  const outline = [[0.3, 0.52], [0.31, 0.62], [0.28, 0.8], [0.22, 0.98], [0.15, 1.12]];
  for (let i = 0; i <= 11; i++) {
    const angle = -0.95 + ((Math.PI / 2 + 0.95) * i) / 11;
    outline.push([Math.max(0.0001, 0.25 * Math.cos(angle)), 1.39 + 0.25 * Math.sin(angle)]);
  }
  for (let i = 0; i + 1 < outline.length; i++) {
    const [[r0, y0], [r1, y1]] = [outline[i], outline[i + 1]];
    const before = outline[i - 1] ?? outline[i];
    const after = outline[i + 2] ?? outline[i + 1];
    const slope = ([ra, ya], [rb, yb]) => {
      const length = Math.hypot(yb - ya, ra - rb) || 1;
      return [(yb - ya) / length, (ra - rb) / length];
    };
    const [n0, n1] = [slope(before, outline[i + 1]), slope(outline[i], after)];
    for (let t = 0; t < turns; t++) {
      const corner = (r, y, n, turn) => {
        const [s, c] = [Math.sin((turn / turns) * 2 * Math.PI), Math.cos((turn / turns) * 2 * Math.PI)];
        mesh.points.push(r * s, y, r * c - 0.04);
        mesh.normals.push(n[0] * s, n[1], n[0] * c);
      };
      for (const [r, y, n, turn] of [[r0, y0, n0, t], [r0, y0, n0, t + 1], [r1, y1, n1, t + 1], [r0, y0, n0, t], [r1, y1, n1, t + 1], [r1, y1, n1, t]]) corner(r, y, n, turn);
    }
  }
  return mesh;
}

// The floor and the steps under the rows, and the stage.
export function room(plan, k, rise, stageSize, stageColour) {
  const [ground, stage] = [empty(), empty()];
  let mesh = ground;
  const [step, strip, floor] = ['#17443a', '#e8b93a', '#0e2b25'].map(rgb);
  const ring = (inner, outer, y, from, to, tint, height, edge) => {
    const parts = Math.max(8, Math.ceil(((to - from) * outer) / 0.5));
    const at = (r, angle, up) => [Math.sin(angle) * r, up, Math.cos(angle) * r];
    for (let i = 0; i < parts; i++) {
      const [a, b] = [from + ((to - from) * i) / parts, from + ((to - from) * (i + 1)) / parts];
      quad(mesh, at(inner, a, y), at(outer, a, y), at(outer, b, y), at(inner, b, y), tint);
      if (!height) continue;
      quad(mesh, at(inner, b, y), at(inner, b, y - height), at(inner, a, y - height), at(inner, a, y), edge ?? tint);
      quad(mesh, at(outer, a, y), at(outer, a, y - height), at(outer, b, y - height), at(outer, b, y), tint);
    }
    if (!height || to - from > 6.28) return; // a full circle has no ends
    for (const [angle, flip] of [[from, false], [to, true]]) {
      const corners = [at(inner, angle, y), at(inner, angle, y - height), at(outer, angle, y - height), at(outer, angle, y)];
      quad(mesh, ...(flip ? corners.reverse() : corners), tint);
    }
  };
  const first = plan.radii[0] * k;
  plan.radii.forEach((radius, row) => {
    const r = radius * k;
    const half = plan.span / 2 + 0.62 / r;
    const y = row * rise;
    if (row > 0) ring(r - 0.57, r + 0.58, y, -half, half, step, y);
    // A line of light on the edge of every step
    if (row > 0) ring(r - 0.575, r - 0.53, y + 0.004, -half, half, strip, 0.05, strip);
  });
  ring(0.0001, (plan.radii.at(-1) * k + first) * 3, -0.01, -Math.PI, Math.PI, floor);
  mesh = stage;
  const height = 0.36;
  ring(0.0001, stageSize, height, -Math.PI, Math.PI, rgb(stageColour).map((n) => n * 0.72), height);
  ring(stageSize - 0.04, stageSize + 0.01, height + 0.004, -Math.PI, Math.PI, strip, 0.05, strip);
  return { ground, stage };
}

// Puts a mesh on the graphics card. With `instances` it is drawn many times, otherwise once at 0.
export function buffer(gl, mesh, instances, per) {
  const array = gl.createVertexArray();
  gl.bindVertexArray(array);
  const own = [];
  const upload = (list, location) => {
    const made = gl.createBuffer();
    own.push(made);
    gl.bindBuffer(gl.ARRAY_BUFFER, made);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 0, 0);
  };
  upload(mesh.points, 0);
  upload(mesh.normals, 1);
  if (instances) {
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    for (const [location, size, from] of [[2, 4, 0], [3, 3, 4], [4, 2, 7]]) {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, per * 4, from * 4);
      gl.vertexAttribDivisor(location, 1);
    }
  } else upload(mesh.tints, 3);
  gl.bindVertexArray(null);
  const corners = mesh.points.length / 3;
  return {
    draw(count) {
      gl.bindVertexArray(array);
      if (!instances) {
        gl.vertexAttrib4f(2, 0, 0, 0, 0);
        gl.vertexAttrib2f(4, 1, 0);
        gl.drawArrays(gl.TRIANGLES, 0, corners);
      } else gl.drawArraysInstanced(gl.TRIANGLES, 0, corners, count);
      gl.bindVertexArray(null);
    },
    free() {
      gl.deleteVertexArray(array);
      own.forEach((made) => gl.deleteBuffer(made));
    },
  };
}

// An upright sheet, one wide and one high, its lower edge in the middle of 0.
export function sheet(gl) {
  const array = gl.createVertexArray();
  gl.bindVertexArray(array);
  const made = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, made);
  const corners = [[-0.5, 0, 0, 1], [0.5, 0, 1, 1], [0.5, 1, 1, 0], [-0.5, 0, 0, 1], [0.5, 1, 1, 0], [-0.5, 1, 0, 0]];
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners.flatMap(([x, y, u, v]) => [x, y, 0, u, v])), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
  gl.bindVertexArray(null);
  return {
    draw() {
      gl.bindVertexArray(array);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.bindVertexArray(null);
    },
    free() {
      gl.deleteVertexArray(array);
      gl.deleteBuffer(made);
    },
  };
}
