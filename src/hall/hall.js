// The hall of an event in WebGL 2: one chair per seat on rising rows, one figure per guest, a stage with a screen.
// Lengths are in metres, more or less. The stage is at 0, the rows go back along +z.
import { shareIn } from '../motion.js';
import { seatPositions, STAGE } from '../ticket-art.js';
import { box, buffer, chair, figure, room, sheet } from './shapes.js';
import { ease, look, multiply, perspective, project } from './camera.js';

const SPACE = 1.15; // between two chairs
const RISE = 0.34; // from one row to the next
const GUESTS = ['#ff7d61', '#ffd552', '#8fcbff', '#ffa3c7', '#8fe3b6', '#ffa844', '#f6f1e3'];
const COLOURS = { free: '#2f6355', free_hover: '#a9d8c5', expected: '#b8923a', own: '#ffcb2e', quiet: '#1f4a3f' };
export const FRAMES = { across: 5, down: 3, count: 15, swing: 0.593 };

const rgb = (code) => [1, 3, 5].map((i) => parseInt(code.slice(i, i + 2), 16) / 255);

const SOLID_VERTEX = `#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 place;
layout(location=3) in vec3 tint;
layout(location=4) in vec2 look;
uniform mat4 view;
out vec3 at, facing, colour;
out float glow, low;
void main() {
  float s = sin(place.w), c = cos(place.w);
  mat3 turn = mat3(c, 0, -s, 0, 1, 0, s, 0, c);
  at = turn * (point * look.x) + place.xyz;
  facing = turn * normal;
  colour = tint;
  glow = look.y;
  low = point.y;
  gl_Position = view * vec4(at, 1);
}`;
const SOLID_PIXEL = `#version 300 es
precision highp float;
in vec3 at, facing, colour;
in float glow, low;
uniform vec3 eye, lamp, lampColour, dark;
uniform float reach, shade;
out vec4 result;
void main() {
  vec3 n = normalize(facing), toLamp = lamp - at, toEye = normalize(eye - at);
  float far = length(toLamp);
  toLamp /= far;
  float near = 1. / (1. + pow(far / reach, 2.) * 2.2);
  float above = n.y * .5 + .5;
  vec3 light = mix(vec3(.16, .25, .24), vec3(.62, .74, .7), above);
  light += lampColour * max(dot(n, toLamp), 0.) * near * 1.5;
  light += vec3(1., .95, .84) * max(dot(n, normalize(vec3(-.45, .9, .35))), 0.) * .42;
  float shine = pow(max(dot(n, normalize(toLamp + toEye)), 0.), 28.) * near * .5;
  float rim = pow(1. - max(dot(n, toEye), 0.), 3.) * .22;
  float ground = mix(1., smoothstep(-.1, .75, low), shade);
  vec3 c = colour * light * (.42 + .58 * ground) + lampColour * shine + colour * rim;
  c = mix(c, colour * 1.12, glow);
  result = vec4(mix(dark, c, exp(-pow(length(at.xz - vec2(0., reach * .35)) / (reach * 2.3), 4.))), 1);
}`;
const SHEET_VERTEX = `#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec2 spot;
uniform mat4 view;
uniform vec3 place, size, part;
out vec2 uv;
out float high;
void main() {
  uv = (spot + part.xy) / vec2(part.z > 1. ? 5. : 1., part.z > 1. ? 3. : 1.);
  high = point.y;
  gl_Position = view * vec4(point * size + place, 1);
}`;
const SHEET_PIXEL = `#version 300 es
precision highp float;
in vec2 uv;
in float high;
uniform sampler2D picture;
uniform vec4 beam;
out vec4 result;
void main() {
  result = beam.a > 0. ? vec4(beam.rgb * beam.a * pow(1. - high, 1.6) * smoothstep(1., .25, abs(uv.x * 2. - 1.)), 0) : texture(picture, uv);
}`;

function compile(gl, vertex, pixel) {
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, pixel]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.error(gl.getProgramInfoLog(program));
    return null;
  }
  const spots = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(program, i);
    spots[name] = gl.getUniformLocation(program, name);
  }
  return { program, spots };
}

// The title of the event on the screen behind the stage, every line as wide as the screen. Letters that would get too
// narrow for that get smaller, too.
const NARROWEST = 0.62;
function drawScreen({ lines, footer, colour }) {
  const canvas = new OffscreenCanvas(1280, 720);
  const pen = canvas.getContext('2d');
  pen.fillStyle = colour;
  pen.fillRect(0, 0, 1280, 720);
  pen.fillStyle = '#14211d';
  pen.textBaseline = 'alphabetic';
  const high = Math.min(230, 430 / lines.length);
  let top = 60;
  for (const line of lines) {
    pen.font = `900 ${high}px "Anybody Variable", sans-serif`;
    const fill = 1160 / pen.measureText(line).width;
    const size = Math.min(1, fill / NARROWEST);
    pen.save();
    pen.translate(60, top + high * size * 0.78);
    pen.scale(Math.min(2.1, fill), size);
    pen.fillText(line, 0, 0);
    pen.restore();
    top += high * size * 0.98;
  }
  footer.forEach((line, i) => {
    const font = (size) => `700 ${size}px "Atkinson Hyperlegible Next Variable", sans-serif`;
    pen.font = font(50);
    pen.font = font(50 * Math.min(1, 1160 / pen.measureText(line).width));
    pen.fillText(line, 60, 610 + i * 62);
  });
  return canvas;
}

export function createHall(canvas, { event, colour, screen, picture, still, onHover, onPick }) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  gl.clearColor(...rgb('#0b221d'), 1); // not black until the first picture
  gl.clear(gl.COLOR_BUFFER_BIT);
  const solid = compile(gl, SOLID_VERTEX, SOLID_PIXEL);
  const flat = compile(gl, SHEET_VERTEX, SHEET_PIXEL);
  if (!solid || !flat) return null;

  // ---------- the room ----------
  const plan = seatPositions(event.capacity);
  const k = SPACE / plan.gap;
  const reach = plan.radii.at(-1) * k; // from the stage to the last row
  const seats = plan.places.map(({ x, y, row }) => {
    const at = [(STAGE.x - x) * k, row * RISE, (STAGE.y - y) * k];
    return { at, turn: Math.atan2(at[0], at[2]) };
  });
  const count = seats.length;
  const stageSize = Math.max(0.75, plan.radii[0] * k * 0.68);
  const propSize = Math.min(7, Math.max(1.7, reach * 0.42));
  const wide = Math.min(20, Math.max(3.4, reach * 0.92));
  const screenAt = [0, propSize * 0.5 + 0.35, -stageSize * 0.75 - 0.3];
  const lamp = [0, propSize * 0.9 + 1, stageSize * 0.2];
  const middle = [0, screenAt[1] + wide * 0.26, screenAt[2]];

  const instances = gl.createBuffer();
  const PER = 9; // x, y, z, turn, red, green, blue, size, glow
  const shape = (mesh, isInstanced) => buffer(gl, mesh, isInstanced ? instances : null, PER);
  const { ground, stage } = room(plan, k, RISE, stageSize, colour);
  const shapes = { chair: shape(chair(), true), figure: shape(figure(), true), ground: shape(ground), stage: shape(stage), sheet: sheet(gl) };
  const chairs = new Float32Array(count * PER);
  const guests = new Float32Array(count * PER);
  seats.forEach(({ at, turn }, i) => {
    chairs.set([...at, turn, ...rgb(COLOURS.free), 1, 0], i * PER);
    guests.set([...at, turn, ...rgb(GUESTS[(i * 7 + (i % 5) * 3) % GUESTS.length]), 0, 0], i * PER);
  });
  const wanted = { chair: new Float32Array(count * 4), guest: new Float32Array(count) };
  let isMoving = true;
  let isFirst = true;

  // ---------- pictures ----------
  const texture = (source) => {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return made;
  };
  const pictures = { screen: texture(drawScreen(screen)), prop: null };
  if (picture) {
    const image = new Image();
    image.src = picture;
    image.decode().then(
      () => {
        if (isGone || gl.isContextLost()) return;
        pictures.prop = texture(image);
        start();
      },
      () => {} // without its picture the stage stays empty
    );
  }

  // ---------- where the visitor looks from ----------
  const now = { eye: [0, 0, 0], target: [0, 0, 0], open: 0.7 };
  const drag = { turn: 0, wanted: 0 };
  const lean = { x: 0, y: 0, toX: 0, toY: 0 };
  let way = null;
  let view = { kind: 'overview' };
  let shift = { x: 0, y: 0 };
  let matrix = null;

  // The whole hall with its screen in the picture, as near as possible. On a narrow screen it stands below the header.
  const OPEN = 0.62;
  const RISEN = 0.56;
  const centre = [0, wide * 0.2, reach * 0.3];
  const above = (turn, rise, away) => [
    centre[0] + Math.sin(turn) * Math.cos(rise) * away,
    centre[1] + Math.sin(rise) * away,
    centre[2] + Math.cos(turn) * Math.cos(rise) * away,
  ];
  const outline = [
    ...[-0.5, 0.5].map((side) => [side * wide, screenAt[1] + wide * 0.5625, screenAt[2]]),
    ...seats.flatMap(({ at }) => {
      const out = 1 + 0.8 / Math.hypot(at[0], at[2]);
      return [[at[0] * out, 0, at[2] * out], [at[0] * out, at[1] + 1.6, at[2] * out]];
    }),
  ];
  let fitted = {};
  function fit() {
    const [width, height] = [canvas.clientWidth, Math.max(1, canvas.clientHeight)];
    if (fitted.width === width && fitted.height === height && fitted.x === shift.x) return fitted;
    const header = width < 1000 ? ((document.querySelector('.site-header')?.offsetHeight ?? 0) / height) * 2 : 0;
    const room = header ? 1.9 - header : 1.72;
    const lens = perspective(OPEN, width / height, 0.1, 500);
    const measure = (away) => {
      const m = multiply(lens, look(above(0, RISEN, away), centre));
      const spots = outline.map((point) => project(m, point, [2, 2]));
      const [left, low] = [Math.max(...spots.map((s) => Math.abs(s.x - 1))), Math.max(...spots.map((s) => s.y))];
      return { left, low, high: Math.min(...spots.map((s) => s.y)) };
    };
    let [near, far] = [reach, reach * 9 + 20];
    for (let i = 0; i < 18; i++) {
      const away = (near + far) / 2;
      const { left, low, high } = measure(away);
      if (left < 0.96 - Math.abs(shift.x) && low - high < room) far = away;
      else near = away;
    }
    const { low, high } = measure(far);
    fitted = { width, height, x: shift.x, away: far, y: header ? high - header - 0.05 : (low + high) / 2 - 1.03 };
    return fitted;
  }

  // What a guest sees from a seat. Where the header stands above the picture, the screen of the hall is further down. A
  // tall picture is too narrow for the screen: it looks wider, and if that is not enough, from a little further back.
  const WIDEST = 1.9;
  const corners = [-0.5, 0.5].flatMap((side) => [0, 0.5625].map((up) => [side * wide, screenAt[1] + up * wide, screenAt[2]]));
  let seated = {};
  function sit(number, aspect) {
    if (seated.number === number && seated.aspect === aspect) return seated;
    const { at } = seats[Math.min(number, count) - 1];
    const ahead = Math.atan2(middle[0] - at[0], middle[2] - at[2]);
    const isNarrow = canvas.clientWidth < 1000;
    const from = (back) => {
      const out = 1 + (0.25 + back) / Math.hypot(at[0], at[2]);
      const eye = [at[0] * out, at[1] + 1.52 + back * 0.5, at[2] * out];
      const far = Math.hypot(eye[0], eye[2] - middle[2]);
      const high = middle[1] * 0.8 + (isNarrow ? far * 0.22 : 0);
      const m = look(eye, [eye[0] + Math.sin(ahead) * far, high, eye[2] + Math.cos(ahead) * far]);
      const beside = corners.map(([x, y, z]) => Math.abs((m[0] * x + m[4] * y + m[8] * z + m[12]) / (m[2] * x + m[6] * y + m[10] * z + m[14])));
      return { number, aspect, eye, far, high, ahead, open: isNarrow ? Math.max(0.98, 2 * Math.atan((Math.max(...beside) * 1.14) / aspect)) : 0.98 };
    };
    seated = from(0);
    for (let back = 0.25; seated.open > WIDEST && back < reach * 2; back += 0.25) seated = from(back);
    return seated;
  }

  function goal(time) {
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    if (view.kind === 'seat') {
      const { eye, far, high, ahead, open } = sit(view.seat, aspect);
      const turn = ahead + drag.turn * 1.9 - lean.x * 0.07;
      return { eye, target: [eye[0] + Math.sin(turn) * far, high - lean.y * far * 0.04, eye[2] + Math.cos(turn) * far], open };
    }
    if (view.kind === 'entrance') {
      const back = reach * 1.9 + 4;
      return { eye: [lean.x * 0.8, back * 0.55, back], target: [lean.x * 0.3, 0.6, reach * 0.25], open: aspect < 1 ? 0.8 : 0.62 };
    }
    const { away } = fit();
    const turn = drag.turn + lean.x * 0.13 + (still ? 0 : Math.sin(time / 5200) * 0.045);
    return { eye: above(turn, RISEN - lean.y * 0.06, away), target: centre, open: OPEN };
  }

  // ---------- drawing ----------
  let frame = 0;
  let last = 0;
  let isSeen = true;
  let isGone = false;

  function settle(step) {
    isMoving = false;
    const share = still || isFirst ? 1 : 1 - Math.exp(-step / 110);
    isFirst = false;
    const near = (list, i, to) => {
      const left = to - list[i];
      if (Math.abs(left) < 0.004) {
        list[i] = to;
        return;
      }
      list[i] += left * share;
      isMoving = true;
    };
    for (let i = 0; i < count; i++) {
      for (let c = 0; c < 3; c++) near(chairs, i * PER + 4 + c, wanted.chair[i * 4 + c]);
      near(chairs, i * PER + 8, wanted.chair[i * 4 + 3]);
      near(guests, i * PER + 7, wanted.guest[i]);
      // A guest who arrives drops into the chair.
      guests[i * PER + 1] = seats[i].at[1] + (wanted.guest[i] ? (1 - guests[i * PER + 7]) * 1.6 : 0);
    }
  }

  function draw(time) {
    frame = 0;
    if (isGone || gl.isContextLost()) return;
    const step = Math.max(0, Math.min(60, time - last));
    last = time;
    const size = [canvas.clientWidth, canvas.clientHeight];
    const sharp = Math.min(devicePixelRatio, size[0] < 700 ? 2 : 1.75);
    const pixels = size.map((n) => Math.max(1, Math.round(n * sharp)));
    if (canvas.width !== pixels[0] || canvas.height !== pixels[1]) [canvas.width, canvas.height] = pixels;

    lean.x += (lean.toX - lean.x) * shareIn(step, 0.06);
    lean.y += (lean.toY - lean.y) * shareIn(step, 0.06);
    drag.turn += (drag.wanted - drag.turn) * (still ? 1 : shareIn(step, 0.14));
    if (isMoving) settle(step);

    const to = goal(time);
    let share = 1;
    if (way) {
      share = still ? 1 : ease(Math.min(1, (time - way.since) / way.takes));
      for (const key of ['eye', 'target']) now[key] = to[key].map((n, i) => way.from[key][i] + (n - way.from[key][i]) * share);
      now.eye[1] += Math.sin(share * Math.PI) * reach * 0.12;
      now.open = way.from.open + (to.open - way.from.open) * share;
      if (share === 1) way = null;
    } else Object.assign(now, to);

    const lens = perspective(now.open, size[0] / size[1], 0.1, reach * 12 + 60);
    const part = (kind) => (view.kind === kind ? share : 0) + (way?.kind === kind ? 1 - share : 0);
    const inOverview = part('overview');
    const moved = inOverview + part('entrance');
    const beside = size[0] >= 1000 ? 0.28 : 0; // from a seat, too, the text has its place on the left
    lens[8] = -shift.x * moved - beside * part('seat');
    lens[9] = -shift.y * moved - fit().y * inOverview;
    matrix = multiply(lens, look(now.eye, now.target));

    gl.viewport(0, 0, ...pixels);
    gl.clearColor(...rgb('#0b221d'), 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.useProgram(solid.program);
    gl.uniformMatrix4fv(solid.spots.view, false, matrix);
    gl.uniform3fv(solid.spots.eye, now.eye);
    gl.uniform3fv(solid.spots.lamp, lamp);
    gl.uniform3fv(solid.spots.lampColour, rgb(colour));
    gl.uniform3fv(solid.spots.dark, rgb('#0b221d'));
    gl.uniform1f(solid.spots.reach, reach + 1.5);
    gl.uniform1f(solid.spots.shade, 0);
    shapes.ground.draw(1);
    // The stage leaves no depth. Otherwise it would cut off the lower part of the picture that stands on it.
    gl.depthMask(false);
    shapes.stage.draw(1);
    gl.depthMask(true);
    gl.uniform1f(solid.spots.shade, 1);
    const present = []; // empty chairs need no figure
    for (let i = 0; i < count; i++) if (guests[i * PER + 7] > 0) present.push(...guests.subarray(i * PER, i * PER + PER));
    for (const [name, list] of [['chair', chairs], ['figure', new Float32Array(present)]]) {
      if (!list.length) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, instances);
      gl.bufferData(gl.ARRAY_BUFFER, list, gl.DYNAMIC_DRAW);
      shapes[name].draw(list.length / PER);
    }

    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(flat.program);
    gl.uniformMatrix4fv(flat.spots.view, false, matrix);
    const put = (picture, place, size, part = [0, 0, 1], beam = [0, 0, 0, 0]) => {
      gl.bindTexture(gl.TEXTURE_2D, picture);
      gl.uniform3fv(flat.spots.place, place);
      gl.uniform3fv(flat.spots.size, size);
      gl.uniform3fv(flat.spots.part, part);
      gl.uniform4fv(flat.spots.beam, beam);
    };
    put(pictures.screen, screenAt, [wide, wide * 0.5625, 1]);
    shapes.sheet.draw();
    if (pictures.prop) {
      const side = Math.atan2(now.eye[0], now.eye[2] + stageSize * 0.1);
      const turned = Math.round(((1 - Math.max(-1, Math.min(1, side / FRAMES.swing))) / 2) * (FRAMES.count - 1));
      put(pictures.prop, [0, 0.36 - propSize * 0.14, stageSize * 0.1], [propSize * 1.3, propSize * 1.3, 1], [turned % FRAMES.across, Math.floor(turned / FRAMES.across), 2]);
      shapes.sheet.draw();
    }
    const marked = spotlight && seats[spotlight - 1];
    if (marked && !(view.kind === 'seat' && share > 0.6)) {
      gl.depthMask(false);
      gl.blendFunc(gl.ONE, gl.ONE);
      const pulse = still ? 0.3 : 0.27 + Math.sin(time / 420) * 0.06;
      put(null, marked.at, [1.5, 4 + reach * 0.25, 1], [0, 0, 1], [...rgb(COLOURS.own), pulse * 2]);
      shapes.sheet.draw();
      gl.depthMask(true);
    }

    const isResting = !way && !isMoving && Math.abs(lean.toX - lean.x) + Math.abs(lean.toY - lean.y) + Math.abs(drag.wanted - drag.turn) < 0.002;
    if (isSeen && !(still && isResting)) frame = requestAnimationFrame(draw);
  }
  function start() {
    if (!frame && isSeen && !isGone) {
      last = performance.now();
      frame = requestAnimationFrame(draw);
    }
  }

  // ---------- pointer ----------
  let held = null;
  let hovered = 0;
  const nearest = (x, y) => {
    if (!matrix || view.kind !== 'overview') return 0;
    const size = [canvas.clientWidth, canvas.clientHeight];
    let best = 0;
    let distance = Infinity;
    for (let i = 0; i < count; i++) {
      const { at } = seats[i];
      const spot = project(matrix, [at[0], at[1] + 0.65, at[2]], size);
      const away = Math.hypot(spot.x - x, (spot.y - y) * 0.9);
      const radius = Math.max(9, (0.62 / spot.deep) * (size[1] / 2 / Math.tan(now.open / 2)));
      if (away < radius && away < distance) [best, distance] = [i + 1, away];
    }
    return best;
  };
  const point = (e) => {
    const area = canvas.getBoundingClientRect();
    return [e.clientX - area.left, e.clientY - area.top];
  };
  const hover = (seat, e) => {
    if (seat !== hovered) {
      hovered = seat;
      paint();
    }
    canvas.style.cursor = seat ? 'pointer' : 'grab';
    const spot = seat && matrix && project(matrix, [seats[seat - 1].at[0], seats[seat - 1].at[1] + 1.5, seats[seat - 1].at[2]], [canvas.clientWidth, canvas.clientHeight]);
    onHover?.(seat ? { seat, x: spot.x, y: spot.y, isTouch: e?.pointerType === 'touch' } : null);
  };
  const down = (e) => {
    held = { x: e.clientX, y: e.clientY, turn: drag.wanted, far: 0 };
  };
  const move = (e) => {
    lean.toX = (e.clientX / innerWidth) * 2 - 1;
    lean.toY = (e.clientY / innerHeight) * 2 - 1;
    if (held) {
      held.far = Math.max(held.far, Math.hypot(e.clientX - held.x, e.clientY - held.y));
      if (held.far > 6) {
        drag.wanted = Math.max(-0.62, Math.min(0.62, held.turn - ((e.clientX - held.x) / canvas.clientWidth) * 1.6));
        hover(0);
      }
    } else if (e.target === canvas && e.pointerType !== 'touch') hover(nearest(...point(e)), e);
    start();
  };
  const up = (e) => {
    if (held && held.far <= 6 && e.target === canvas) {
      const seat = nearest(...point(e));
      if (e.pointerType === 'touch') hover(seat, e);
      if (seat) onPick?.(seat);
    }
    held = null;
  };
  const leave = () => hover(0);
  const cancel = () => {
    held = null;
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointerleave', leave);
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', cancel);
  const watcher = new IntersectionObserver(([entry]) => {
    isSeen = entry.isIntersecting;
    start();
  });
  watcher.observe(canvas);
  const sizes = new ResizeObserver(start);
  sizes.observe(canvas);

  // ---------- who sits where ----------
  let marks = new Map(); // seat number -> 'guest', 'expected' or 'own'
  let spotlight = 0;
  function paint() {
    for (let i = 0; i < count; i++) {
      const mark = marks.get(i + 1);
      const isLit = i + 1 === spotlight;
      const isHovered = i + 1 === hovered;
      const name = isLit ? 'own' : mark === 'expected' ? 'expected' : mark === 'guest' ? 'quiet' : isHovered ? 'free_hover' : 'free';
      wanted.chair.set([...rgb(COLOURS[name]), isLit ? 0.55 : isHovered && !mark ? 0.35 : 0], i * 4);
      // Nobody sees the own head.
      const isVisitor = view.kind === 'seat' && view.seat === i + 1;
      wanted.guest[i] = mark === 'guest' && !isVisitor ? 1 : 0;
    }
    isMoving = true;
    start();
  }

  return {
    // marks: Map from seat number to 'guest' or 'expected'. spotlight: the seat that shines.
    setSeats(next, lit) {
      marks = next;
      spotlight = lit <= count ? lit : 0;
      paint();
    },
    // kind: 'overview', 'entrance' or 'seat' with its number. takes: milliseconds for the way there.
    setView(next, takes = 1700) {
      if (next.kind === view.kind && next.seat === view.seat) return;
      way = matrix ? { kind: view.kind, from: { eye: [...now.eye], target: [...now.target], open: now.open }, since: performance.now(), takes } : null;
      view = next;
      drag.wanted = 0;
      hover(0);
      paint();
    },
    // Moves the middle of the picture, from -1 to 1, to make room for text.
    setShift(x, y) {
      shift = { x, y };
      start();
    },
    destroy() {
      isGone = true;
      cancelAnimationFrame(frame);
      watcher.disconnect();
      sizes.disconnect();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointerleave', leave);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      for (const made of Object.values(shapes)) made.free();
      for (const made of Object.values(pictures)) gl.deleteTexture(made);
      gl.deleteBuffer(instances);
      gl.deleteProgram(solid.program);
      gl.deleteProgram(flat.program);
    },
  };
}
