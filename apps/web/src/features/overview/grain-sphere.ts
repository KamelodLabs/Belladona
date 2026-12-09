/**
 * The assistant's sphere: an orthographic ball ordered-dithered to fine grain in one colour. Its
 * light falls off in a long gradient into a deep night side, and the light is its gaze: it drifts
 * while idle, comes round to face the user while listening and speaking, and circles the sphere
 * while thinking. The grain's relief drifts slowly, so the ball breathes even at rest. A single
 * WebGL context draws every sphere on the page and each orb copies its frame into its own 2D
 * canvas, so a long conversation never runs into the browser's limit on live WebGL contexts.
 *
 * A large orb can also scatter its light into a halo: a coarser haze of grain around the ball,
 * densest on the lit side and shimmering with the relief, so the gaze shows in the air around it.
 * Inside a halo the ball has room to move, so it has a body: it floats, comes down and forward to
 * listen, rides up while thinking and swells as it speaks, over a pool of grain on the floor below
 * it that tightens as it comes down. The body is drawn in the shader, not moved with CSS, so the
 * grain stays on the device pixels; the page can follow it (`onPose`). A ball given a backdrop
 * colour fills the gaps between its dots with it, so it is opaque and hides what passes behind it
 * in 3D, such as Dosp's sign. While it builds, a little brick wall and the tools that build it come
 * out of it (grain-tools.ts). While it reads, it turns once about its axis, rises, hangs, then drops
 * with a bounce onto its flat sign, on a wall just behind it, which it presses down and throws a
 * shadow of grain on. The same shader draws Dosp's magnifier on a canvas of its own, with no ball
 * (grain-reading.ts). Between and within states the orb lives (grain-life.ts): its halo breathes,
 * drifts and twinkles, its gaze follows the pointer or glances about, and it answers pokes, keys
 * and questions.
 */

import {
  Life,
  LIFE_GLSL,
  LIFE_UNIFORMS,
  paintLife,
  STILL_LIFE,
  type LifeFrame,
  type LifePose,
  type Pointer,
} from "./grain-life";
import {
  GLASS,
  lensFrame,
  lensSway,
  NO_READING,
  paintReading,
  READING_GLSL,
  READING_UNIFORMS,
  type LensPath,
  type ReadingFrame,
} from "./grain-reading";
import {
  paintTools,
  STRIKE_SECONDS,
  TOOL_UNIFORMS,
  TOOLS_GLSL,
  toolsFrame,
  type ToolsFrame,
} from "./grain-tools";

export type OrbState =
  "idle" | "listening" | "thinking" | "reading" | "building" | "speaking";

type Vec2 = [number, number];
type Vec3 = [number, number, number];
type Vec4 = [number, number, number, number];

/**
 * What a state changes. `yaw` and `pitch` aim the light in radians (0 is straight from the user),
 * `wander` is how far it drifts around that aim, `spin` circles it round the sphere in radians per
 * second, `flow` is the speed of the relief, `gain` the exposure and `pulse` the swell of the voice.
 * The body, in ball radii: `lift` raises the ball off its rest, `bob` is how far it floats up and
 * down around that, `tempo` how fast in radians per second, and `lean` its scale. `read` makes the
 * gaze follow the magnifier (1), `tools` brings the building out of the ball (1) and `cast` throws
 * its shadow on the wall behind it (1), in place of the pool on the floor. A `heavy` ball (1) comes
 * into the state under its weight: it rises a little, hangs, then drops to its rest, overshooting
 * it and coming back, instead of settling. Its life (grain-life.ts): `attend` is how closely the
 * gaze follows the pointer, and whether a poke makes it hop (1), `wander` also sets how much it
 * glances about when nobody moves, and `breathe` is how deeply its halo breathes with the float.
 */
type Look = {
  yaw: number;
  pitch: number;
  wander: number;
  spin: number;
  flow: number;
  gain: number;
  pulse: number;
  lift: number;
  bob: number;
  tempo: number;
  lean: number;
  read: number;
  tools: number;
  cast: number;
  heavy: number;
  attend: number;
  breathe: number;
};

const LOOKS: Record<OrbState, Look> = {
  // At rest the light comes from the upper left and drifts, and the ball floats slowly, breathing
  // its halo in and out; it looks at the pointer and, left alone, glances about.
  idle: {
    yaw: -0.84,
    pitch: 0.58,
    wander: 1,
    spin: 0,
    flow: 1,
    gain: 1,
    pulse: 0,
    lift: 0,
    bob: 0.065,
    tempo: 1.2,
    lean: 1,
    read: 0,
    tools: 0,
    cast: 0,
    heavy: 0,
    attend: 1,
    breathe: 1,
  },
  // Attending, the light comes round to the front, and the ball comes down and forward, still,
  // breathing shallower, as if holding its breath to listen.
  listening: {
    yaw: -0.4,
    pitch: 0.3,
    wander: 0,
    spin: 0,
    flow: 0.5,
    gain: 1.08,
    pulse: 0,
    lift: -0.05,
    bob: 0.015,
    tempo: 1.6,
    lean: 1.04,
    read: 0,
    tools: 0,
    cast: 0,
    heavy: 0,
    attend: 1,
    breathe: 0.5,
  },
  // Thinking looks away, like a person does; the light circles the sphere and the ball rides up
  // and bobs quicker, as if turning the question over.
  thinking: {
    yaw: -1.2,
    pitch: 0.5,
    wander: 0,
    spin: 1.4,
    flow: 3,
    gain: 0.95,
    pulse: 0,
    lift: 0.14,
    bob: 0.09,
    tempo: 2.6,
    lean: 0.97,
    read: 0,
    tools: 0,
    cast: 0,
    heavy: 0,
    attend: 0,
    breathe: 0.8,
  },
  // Reading, the light comes from above, as if the ball leant over what it reads, and it follows
  // the magnifier along the sign; the ball drops, heavy, onto the sign behind it and rests there,
  // low and barely floating, pressing it down, and throws its shadow on it.
  reading: {
    yaw: -0.1,
    pitch: 1.0,
    wander: 0,
    spin: 0,
    flow: 1.2,
    gain: 1,
    pulse: 0,
    lift: -0.25,
    bob: 0.012,
    tempo: 1.1,
    lean: 1,
    read: 1,
    tools: 0,
    cast: 1,
    heavy: 1,
    attend: 0,
    breathe: 0.4,
  },
  // Building, the light comes back up and circles slowly, like a work lamp, the ball bobs busily
  // and its work comes out of it: a wall it holds up and the tools that build it.
  building: {
    yaw: -0.7,
    pitch: 0.55,
    wander: 0,
    spin: 0.5,
    flow: 2.2,
    gain: 1.05,
    pulse: 0,
    lift: 0.06,
    bob: 0.06,
    tempo: 3.4,
    lean: 1,
    read: 0,
    tools: 1,
    cast: 0,
    heavy: 0,
    attend: 0,
    breathe: 0.6,
  },
  // Speaking faces the user and swells with the voice.
  speaking: {
    yaw: -0.4,
    pitch: 0.3,
    wander: 0.15,
    spin: 0,
    flow: 1.5,
    gain: 1,
    pulse: 1,
    lift: 0.03,
    bob: 0.03,
    tempo: 1.8,
    lean: 1,
    read: 0,
    tools: 0,
    cast: 0,
    heavy: 0,
    attend: 0.5,
    breathe: 0.5,
  },
};

/** Below this halo the canvas holds the ball alone, with no room to move it. */
const ROOMY_HALO = 1.3;

/** Time constant, in seconds, for a state change to settle. */
const SETTLE_SECONDS = 0.5;

const TURN = Math.PI * 2;

/** States the ball comes into with a turn about its axis, and how many turns it makes. */
const TURNS_IN: Partial<Record<OrbState, number>> = { reading: 1 };

/** Seconds a turn into a state takes. */
const TURN_SECONDS = 1.4;

/**
 * A heavy ball's entrance: how long it hangs, in seconds, and how high, in rest radii, before it
 * drops; then how hard its height is pulled to its rest and how fast the bounce dies away.
 */
const HANG_SECONDS = 0.9;
const HANG_LIFT = 0.45;
const DROP_PULL = 45;
const DROP_DAMPING = 6;

/**
 * One step of a heavy ball's height: `lift` and its speed `fall` (rest radii, and per second)
 * pulled to `rest` by a spring that overshoots it a little and comes back, so the ball lands under
 * its weight. Returns the new height and speed.
 */
export function dropStep(
  lift: number,
  fall: number,
  rest: number,
  seconds: number,
): Vec2 {
  const speed =
    fall + (DROP_PULL * (rest - lift) - DROP_DAMPING * fall) * seconds;
  return [lift + speed * seconds, speed];
}

/**
 * Where a ball with room to move rests in a state, before its float: its bottom, in CSS pixels
 * below the middle of the box of an orb `size` pixels across.
 */
export function restingBottom(state: OrbState, size: number): number {
  const { lift, lean } = LOOKS[state];
  return (lean - lift) * size * 0.48;
}

/**
 * The ball's turn into a state, `progress` (0 to 1) of the way through it: how far it has turned,
 * in turns, easing in and out, and how strongly its relief shows, which swells mid-turn so the turn
 * reads in the grain and settles back to 1.
 */
export function turning(progress: number): { turns: number; rough: number } {
  const t = Math.min(Math.max(progress, 0), 1);
  const turns = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
  return { turns, rough: 1 + 2.2 * Math.sin(Math.PI * t) };
}

const VERTEX = `
attribute vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const FRAGMENT = `
precision highp float;
uniform vec2 resolution;
uniform float cell;
uniform float halo;
uniform vec3 light;
uniform float gain;
uniform float engraved;
uniform float flow;
uniform vec3 ink;
uniform mat3 orient;
uniform vec2 center;
uniform float scale;
uniform float ground;
uniform vec4 backdrop;
uniform float rough;
uniform float castShadow;

float hash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float near = mix(
    mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
    mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x),
    f.y
  );
  float far = mix(
    mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
    mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x),
    f.y
  );
  return mix(near, far, f.z);
}

// Ordered dithering: an 8 x 8 Bayer threshold built from 2 x 2 steps.
float bayer2(vec2 a) {
  a = floor(a);
  return fract(dot(a, vec2(0.5, a.y * 0.75)));
}

float bayer8(vec2 a) {
  return bayer2(a) + 0.25 * (bayer2(0.5 * a) + 0.25 * bayer2(0.25 * a));
}

${LIFE_GLSL}

// Where a grain of the canvas is, in rest radii from its middle.
vec2 viewOf(vec2 grain) {
  return ((grain * cell / resolution) * 2.0 - 1.0) * halo / 0.96;
}

// The floor under the ball: a flat pool where its light lands, so on a light ground it reads as
// a shadow. It sits below the ball's rest and spreads and fades as the ball rides up.
float pool(vec2 view) {
  float height = center.y;
  vec2 d = (view - vec2(center.x, -1.2)) / vec2(0.78 + 0.5 * height, 0.13 + 0.06 * height);
  return ground * clamp(0.5 - 1.3 * height, 0.12, 0.62) * exp(-2.2 * dot(d, d));
}

// The halo: one two-grain dot per four-grain cell, placed at random inside its cell so the haze
// never reads as a lattice. Its density falls off away from the limb, leans to the side the light
// comes from, shimmers with the relief and lives (grain-life.ts): it breathes in and out, drifts
// out from the ball, spreads out from the limb as the ball whirls and carries the rings of a poke
// or a nod, and its dots fade in and glow on their own clocks. It is measured at the middle of
// each dot, so all its grains agree.
vec4 atmosphere(vec2 grain) {
  vec2 site = floor(grain / 4.0);
  vec2 offset = floor(vec2(hash(vec3(site, 5.0)), hash(vec3(site, 9.0))) * 3.0);
  vec2 within = grain - site * 4.0 - offset;
  if (halo <= 1.0 || any(lessThan(within, vec2(0.0))) || any(greaterThan(within, vec2(1.0)))) {
    return vec4(0.0);
  }
  vec2 at = viewOf(site * 4.0 + offset + 1.0);
  vec2 uv = (at - center) / (scale * stretch);
  float r = length(uv);
  vec2 dir = uv / r;
  // The haze as a still ball has it, spread out as the ball whirls.
  float still = spread(r);
  float aside = length(light.xy);
  float side = aside > 0.001 ? dot(dir, light.xy / aside) : 0.0;
  float lean = pow(0.5 + 0.5 * side, 1.6);
  float facing = mix(0.6, 0.12 + 0.88 * lean, clamp(aside * 1.5, 0.0, 1.0));
  // The haze fades out before the canvas ends, further out while it is spread.
  float fade = halo * mix(0.55, 0.78, swell);
  float edge = 1.0 - smoothstep(fade, halo * mix(0.95, 1.02, swell), length(at));
  float shimmer = noise(vec3(site * 0.31, 0.45 * flow));
  float haze = breathing(still) * facing * (0.25 + 0.75 * shimmer) * waves(dir * still, dir);
  haze += rings(r) * (0.5 + 0.5 * facing) * (0.35 + 0.65 * shimmer);
  float level = max(haze * edge * gain, pool(at) * (0.7 + 0.3 * shimmer)) * mix(0.55, 0.42, engraved);
  return vec4(ink, 1.0) * min(dotGlow(site, level) * 0.8, 1.0);
}

// The grain of a lit surface, the ball's or a tool's: n is its normal, texture scales its tone and
// base is the least of it. A long, soft terminator: the light side fades through the midtones into
// a deep night side.
float grainAt(vec2 grain, vec3 n, float texture, float base) {
  float lit = pow(smoothstep(-0.35, 1.0, dot(n, light)), 1.4);
  float tone = lit * gain * texture;
  float edge = pow(1.0 - max(n.z, 0.0), 3.0);
  // Dark ground: the dots are light and a faint rim keeps the night side.
  // Light ground: the dots are ink, like an engraving, and the limb darkens.
  // Neither ever fills in: even the brightest area stays a field of dots.
  float glow = base + 0.76 * tone + 0.1 * edge;
  float shade = max(base, 0.05) + 0.68 * (1.0 - tone) + 0.2 * edge;
  float level = clamp(mix(glow, shade, engraved), 0.0, 0.8);
  // A little fixed jitter keeps the Bayer lattice from looking mechanical.
  float jitter = (hash(vec3(grain, 1.0)) - 0.5) * 0.08;
  return step(bayer8(grain) + 0.5 / 64.0 + jitter, level);
}

// With a backdrop the gaps between the dots are filled, so the surface is opaque.
vec4 surface(float stipple) {
  float alpha = max(stipple, backdrop.a);
  return vec4(mix(backdrop.rgb, ink, stipple) * alpha, alpha);
}

// While Dosp reads, its flat sign stands on a wall just behind the ball, and the ball throws its
// shadow on it: a soft disc of dark grain cast down and to the right, as if by the room's light
// from the upper left, not by Dosp's own glow. It rides with the ball. Dark dots on the dark
// canvas, ink dots on the light one; the halo's dots stay in front of it.
vec4 wallShadow(vec2 grain, vec2 view) {
  if (castShadow <= 0.0) return vec4(0.0);
  vec2 at = center + vec2(0.26, -0.3) * scale;
  float d = length(view - at) / scale;
  float level = castShadow * 0.7 * (1.0 - smoothstep(0.7, 1.2, d));
  float speck = step(bayer8(grain) + 0.5 / 64.0, level);
  return vec4(ink * engraved, 1.0) * speck * 0.85;
}

${TOOLS_GLSL}

${READING_GLSL}

// All the work at once, the building's pieces and the magnifier, as one field to march.
float workField(vec3 p) {
  return min(tools > 0.0 ? toolField(p) : 10.0, lensField(p));
}

vec3 workNormal(vec3 p) {
  vec2 e = vec2(0.004, -0.004);
  return normalize(
    e.xyy * workField(p + e.xyy) + e.yyx * workField(p + e.yyx) +
    e.yxy * workField(p + e.yxy) + e.xxx * workField(p + e.xxx)
  );
}

// Marches from the user into the canvas. hit is 1 on metal, 0.8 on the wall and the magnifier's
// grip, 0.5 in the thin gap round a piece and 0 elsewhere; depth is how near the user the hit or
// the gap is.
float workHit(vec2 view, out vec3 normal, out float depth) {
  float reach = 0.62 * toolSize;
  vec2 middle = stack.xy + vec2(0.0, 0.32 * stack.z);
  if (
    length(view - toolAt[0].xy) > reach &&
    length(view - toolAt[1].xy) > reach &&
    length(view - middle) > 0.7 * stack.z &&
    length(view - lensAt.xy) > 0.65 * lensSize
  ) return 0.0;
  float z = 2.2;
  float closest = 1.0;
  float closestZ = 0.0;
  for (int i = 0; i < 48; i++) {
    vec3 p = vec3(view, z);
    float d = workField(p);
    if (d < 0.003) {
      normal = workNormal(p);
      depth = z;
      return wallField(p) < 0.004 || gripField(p) < 0.004 ? 0.8 : 1.0;
    }
    if (d < closest) {
      closest = d;
      closestZ = z;
    }
    z -= d * 0.9;
    if (z < -2.2) break;
  }
  depth = closestZ;
  return closest < 0.035 ? 0.5 : 0.0;
}

void main() {
  vec2 grain = floor(gl_FragCoord.xy / cell);
  // view spans the canvas in rest radii; uv is measured from the ball wherever its body is.
  vec2 view = viewOf(grain + 0.5);
  vec2 uv = (view - center) / (scale * stretch);
  float r2 = dot(uv, uv);
  // How near the user the ball's surface comes here, in rest radii.
  float ballZ = r2 <= 1.0 ? sqrt(1.0 - r2) * scale : -9.0;
  vec3 normal = vec3(0.0, 0.0, 1.0);
  float depth = -9.0;
  float hit = tools > 0.0 || reading > 0.0 ? workHit(view, normal, depth) : 0.0;
  if (hit > 0.0 && depth > ballZ) {
    // Metal reads denser than the ball, so it holds as a solid, and the bricks a little less;
    // round each piece, a gap of bare ground.
    float metal = step(0.9, hit);
    gl_FragColor = hit > 0.7
      ? surface(grainAt(grain, normal, mix(1.1, 1.4, metal), mix(0.14, 0.22, metal)))
      : surface(0.0);
  } else if (r2 > 1.0) {
    vec4 air = sparks(view) > 0.0 ? vec4(ink, 1.0) * 0.9 : atmosphere(grain);
    gl_FragColor = air.a > 0.0 ? air : wallShadow(grain, view);
  } else {
    vec3 p = vec3(uv, sqrt(1.0 - r2));
    // Relief fixed to the sphere and slowly drifting, so the grain breathes as the ball turns; it
    // shows more strongly while the ball makes a turn.
    vec3 q = orient * p;
    float relief = 0.6 * noise(q * 2.1 + vec3(3.1, 3.1, 3.1 + 0.25 * flow)) + 0.4 * noise(q * 5.3 + 7.3);
    gl_FragColor = surface(grainAt(grain, p, 0.98 + 0.32 * (relief - 0.5) * rough, 0.03));
  }
  if (reading > 0.0 && glass(grain, view) > 0.0) gl_FragColor = surface(1.0);
}
`;

const UNIFORMS = [
  "resolution",
  "cell",
  "halo",
  "light",
  "gain",
  "engraved",
  "flow",
  "ink",
  "orient",
  "center",
  "scale",
  "ground",
  "backdrop",
  "rough",
  "castShadow",
  ...LIFE_UNIFORMS,
  ...TOOL_UNIFORMS,
  ...READING_UNIFORMS,
] as const;

type Renderer = {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  uniforms: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
};

/** `undefined` until first needed, `null` where WebGL is unavailable. */
let shared: Renderer | null | undefined;

function compile(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

function link(gl: WebGLRenderingContext): WebGLProgram | null {
  const program = gl.createProgram();
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  if (!program || !vertex || !fragment) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

function createRenderer(): Renderer | null {
  // jsdom and very old browsers have no WebGL at all.
  if (typeof WebGLRenderingContext === "undefined") return null;
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", {
    antialias: false,
    premultipliedAlpha: true,
  });
  const program = gl && link(gl);
  if (!gl || !program) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  // One triangle that covers the whole viewport.
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  canvas.addEventListener("webglcontextlost", () => {
    shared = undefined;
  });
  const uniforms = Object.fromEntries(
    UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
  );
  return { canvas, gl, uniforms: uniforms as Renderer["uniforms"] };
}

function renderer(): Renderer | null {
  if (shared === undefined) shared = createRenderer();
  return shared;
}

/** A speech-like swell between 0 and 1 for the speaking state. */
function swell(time: number): number {
  return 0.5 + 0.5 * Math.sin(time * 9) * Math.sin(time * 2.3 + 0.6);
}

function settle(from: Look, to: Look, amount: number): Look {
  const next = { ...from };
  for (const key of Object.keys(to) as (keyof Look)[]) {
    next[key] = from[key] + (to[key] - from[key]) * amount;
  }
  return next;
}

/**
 * Where the light comes from at a moment: the state's aim and its wander, turned by `turn` (the
 * thinking spin and wherever Dosp looks), in radians of yaw and pitch.
 */
function aim(look: Look, turn: Vec2, time: number): Vec3 {
  const yaw = look.yaw + turn[0] + look.wander * 0.45 * Math.sin(time * 0.35);
  const pitch =
    look.pitch + turn[1] + look.wander * 0.2 * Math.sin(time * 0.27 + 1);
  return [
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(yaw) * Math.cos(pitch),
  ];
}

/**
 * The relief's orientation as the ball turns by `yaw` about its vertical axis, slightly tipped
 * towards the user. R = Ry(yaw) · Rx(-0.2) turns object space into view space; the shader needs
 * its inverse (the transpose), passed column-major.
 */
function orientation(yaw: number): Float32Array {
  const [cy, sy, cp, sp] = [
    Math.cos(yaw),
    Math.sin(yaw),
    Math.cos(0.2),
    Math.sin(0.2),
  ];
  return new Float32Array([
    cy,
    -sy * sp,
    sy * cp,
    0,
    cp,
    sp,
    -sy,
    -cy * sp,
    cy * cp,
  ]);
}

/** Reads a CSS colour through a 2D context, so any colour syntax works. */
function readColor(value: string): Vec3 | null {
  const probe = document.createElement("canvas").getContext("2d");
  if (!probe) return null;
  probe.fillStyle = value;
  probe.fillRect(0, 0, 1, 1);
  const [r = 255, g = 255, b = 255] = probe.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}

/** The ink is the canvas's CSS `color`. */
function readInk(element: HTMLElement): Vec3 {
  return readColor(getComputedStyle(element).color) ?? [1, 1, 1];
}

/** The backdrop is the orb's `--orb-backdrop`, as RGBA; without one the alpha is 0. */
function readBackdrop(element: HTMLElement): Vec4 {
  const value = getComputedStyle(element)
    .getPropertyValue("--orb-backdrop")
    .trim();
  const color = value ? readColor(value) : null;
  return color ? [...color, 1] : [0, 0, 0, 0];
}

/** Dark ink means a light ground: the dots draw the shadows, like an engraving. */
function isEngraved([r, g, b]: Vec3): boolean {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.5;
}

type Frame = {
  cell: number;
  /** Canvas radius in ball radii; 1 draws the ball alone. */
  halo: number;
  light: Vec3;
  /** Phase of the relief, in seconds at idle speed; it also turns the ball slowly. */
  flow: number;
  /** How far the ball has turned on top of that, in radians, and how strongly its relief shows. */
  turn: number;
  rough: number;
  gain: number;
  ink: Vec3;
  engraved: boolean;
  /** The ball's centre off the middle of the canvas, in rest radii. */
  center: Vec2;
  /** The ball's radius in rest radii. */
  scale: number;
  /** Strength of the pool of grain on the floor under the ball; 0 draws none. */
  ground: number;
  /** Strength of the ball's shadow on the wall behind it; 0 draws none. */
  cast: number;
  /** Colour that fills the ball between its dots; an alpha of 0 leaves the gaps clear. */
  backdrop: Vec4;
  life: LifeFrame;
  tools: ToolsFrame;
  reading: ReadingFrame;
};

function paint(target: HTMLCanvasElement, frame: Frame): boolean {
  const current = renderer();
  const context = current && target.getContext("2d");
  if (!current || !context) return false;
  const { canvas, gl, uniforms } = current;
  const { width, height } = target;
  if (canvas.width < width) canvas.width = width;
  if (canvas.height < height) canvas.height = height;
  gl.viewport(0, 0, width, height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(uniforms.resolution, width, height);
  gl.uniform1f(uniforms.cell, frame.cell);
  gl.uniform1f(uniforms.halo, frame.halo);
  gl.uniform3fv(uniforms.light, frame.light);
  gl.uniform1f(uniforms.gain, frame.gain);
  gl.uniform1f(uniforms.engraved, frame.engraved ? 1 : 0);
  gl.uniform1f(uniforms.flow, frame.flow);
  gl.uniform3fv(uniforms.ink, frame.ink);
  gl.uniformMatrix3fv(
    uniforms.orient,
    false,
    orientation(0.12 * frame.flow + frame.turn),
  );
  gl.uniform2fv(uniforms.center, frame.center);
  gl.uniform1f(uniforms.scale, frame.scale);
  gl.uniform1f(uniforms.ground, frame.ground);
  gl.uniform4fv(uniforms.backdrop, frame.backdrop);
  gl.uniform1f(uniforms.rough, frame.rough);
  gl.uniform1f(uniforms.castShadow, frame.cast);
  paintLife(gl, uniforms, frame.life);
  paintTools(gl, uniforms, frame.tools);
  paintReading(gl, uniforms, frame.reading);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  context.clearRect(0, 0, width, height);
  // WebGL's origin is the bottom left, so the frame sits at the bottom of the shared canvas.
  context.drawImage(
    canvas,
    0,
    canvas.height - height,
    width,
    height,
    0,
    0,
    width,
    height,
  );
  return true;
}

/** Where the ball is drawn, in CSS pixels from the middle of its box: its centre, down, and radius. */
export type OrbPose = { y: number; radius: number };

type SphereOptions = {
  /** Diameter in CSS pixels. */
  size: number;
  /** Draw settled frames only, never animate. */
  still: boolean;
  /** Canvas radius in ball radii; above 1 the light scatters into a halo of grain. */
  halo: number;
  /**
   * Draw Dosp's magnifier along this path instead of the ball. Each frame the canvas's parent gets
   * the glass's centre and radius as `--lens-x`, `--lens-y` and `--glass`, in pixels from its
   * top left, so the page can show what the glass magnifies.
   */
  lens?: LensPath;
  /** Told where the ball is on every frame it draws, when it has room to move. */
  onPose?: (pose: OrbPose) => void;
};

export type SphereHandle = {
  setState: (state: OrbState) => void;
  /** Something Dosp heard, such as a key: it flicks the ball round and its halo spreads with it. */
  hear: () => void;
  /** Dosp takes something in, such as a question sent to it: it nods and its halo rings. */
  nod: () => void;
  dispose: () => void;
};

/** The pointer as last seen: where on the page, when (performance.now()), and whether a finger. */
type PagePointer = { x: number; y: number; at: number; touch: boolean };

/** Where the body is drawn: its centre off the middle of the canvas, and its radius, in rest radii. */
type Body = { center: Vec2; scale: number };

/** How close to the ball's middle, in ball radii, a press lands to count as a poke. */
const POKE_REACH = 1.05;

/** Draws one orb and keeps it moving while it is animated, allowed to move and on screen. */
class Sphere implements SphereHandle {
  private readonly canvas: HTMLCanvasElement;
  private readonly still: boolean;
  private readonly halo: number;
  /** Inside a halo the ball has room to move, so it has a body and a floor. */
  private readonly roomy: boolean;
  private readonly cell = 1;
  private readonly motion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );
  private readonly scheme = window.matchMedia("(prefers-color-scheme: dark)");
  private readonly observer?: IntersectionObserver;
  private target = LOOKS.idle;
  private look = LOOKS.idle;
  private ink: Vec3 = [1, 1, 1];
  private backdrop: Vec4 = [0, 0, 0, 0];
  private engraved = false;
  /** Radians the thinking state has turned the light; unwinds to a full turn afterwards. */
  private spin = 0;
  /** Phase of the relief; its speed changes with the state, so it is integrated, not timed. */
  private flow = 0;
  /** Phase of the float, in radians; integrated like the relief, so a new tempo never jumps. */
  private bob = 0;
  /** Seconds the tools have worked: it counts the hammer's blows and lays the wall's courses. */
  private work = 0;
  /** How far through its turn into a state the ball is, 0 to 1, and how many turns that is. */
  private turned = 1;
  private turnBy = 0;
  /** A heavy ball's fall: seconds left to hang before it drops, and its speed, rest radii a second. */
  private hang = 0;
  private fall = 0;
  /** What keeps a ball with room alive between states, and the pointer it answers to. */
  private readonly life = new Life();
  private pointer: PagePointer | null = null;
  /** Where the body was last drawn, so a press can tell whether it landed on the ball. */
  private placed: Body = { center: [0, 0], scale: 1 };
  private readonly onPose?: (pose: OrbPose) => void;
  private readonly lens?: LensPath;
  /** Half the orb's box, and the CSS pixels per rest radius (the ball fills 96% of the box). */
  private readonly half: number;
  private readonly unit: number;
  private frame = 0;
  private last = 0;
  private onScreen = true;
  private drawn = false;

  constructor(canvas: HTMLCanvasElement, options: SphereOptions) {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas = canvas;
    this.still = options.still;
    this.halo = options.halo;
    this.lens = options.lens;
    this.onPose = options.onPose;
    this.half = options.size / 2;
    this.unit = this.half * 0.96;
    this.roomy = !options.still && options.halo >= ROOMY_HALO && !options.lens;
    // One grain per device pixel, like the reference: fine on screen at any size.
    canvas.width = Math.round(options.size * options.halo * ratio);
    canvas.height = canvas.width;
    this.readTheme();
    this.motion.addEventListener("change", this.wake);
    this.scheme.addEventListener("change", this.onScheme);
    // A ball with room watches the pointer, wherever it is on the page.
    if (this.roomy) {
      window.addEventListener("pointermove", this.onPointer, { passive: true });
      window.addEventListener("pointerdown", this.onPointer, { passive: true });
      window.addEventListener("pointerout", this.onPointerOut, {
        passive: true,
      });
    }
    if (!options.still && typeof IntersectionObserver !== "undefined") {
      this.observer = new IntersectionObserver(([entry]) => {
        this.onScreen = entry?.isIntersecting ?? true;
        this.wake();
      });
      this.observer.observe(canvas);
    }
  }

  setState(state: OrbState): void {
    const next = LOOKS[state];
    const turns = TURNS_IN[state] ?? 0;
    // Coming into some states on show, the ball turns about its axis.
    if (this.drawn && next !== this.target && turns > 0) {
      this.turned = 0;
      this.turnBy = turns;
    }
    // A heavy ball on show hangs a moment before it drops into the state.
    if (this.drawn && next !== this.target && next.heavy > 0)
      this.hang = HANG_SECONDS;
    this.target = next;
    // The first frame opens in its state; later changes settle.
    if (!this.drawn) this.look = this.target;
    this.wake();
  }

  hear(): void {
    if (this.alive()) this.life.hear();
  }

  nod(): void {
    if (this.alive()) this.life.nod();
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.motion.removeEventListener("change", this.wake);
    this.scheme.removeEventListener("change", this.onScheme);
    window.removeEventListener("pointermove", this.onPointer);
    window.removeEventListener("pointerdown", this.onPointer);
    window.removeEventListener("pointerout", this.onPointerOut);
    this.observer?.disconnect();
  }

  private animated(): boolean {
    return !this.still && !this.motion.matches && this.onScreen;
  }

  /** Only a ball with room to move, and allowed to, answers what happens round it. */
  private alive(): boolean {
    return this.roomy && this.animated();
  }

  /** Remembers the pointer; a press on the ball, while Dosp attends, is a poke. */
  private onPointer = (event: PointerEvent): void => {
    const now = performance.now();
    this.pointer = {
      x: event.clientX,
      y: event.clientY,
      at: now,
      touch: event.pointerType === "touch",
    };
    if (event.type !== "pointerdown" || !this.alive() || this.target.attend < 1)
      return;
    const seen = this.pointerAt(now);
    if (seen && Math.hypot(...seen.at) < POKE_REACH) this.life.poke();
  };

  /** The pointer has left the page: Dosp's attention drifts off. */
  private onPointerOut = (event: PointerEvent): void => {
    if (!event.relatedTarget) this.pointer = null;
  };

  /** The pointer for Dosp's life: where it is from the ball's middle, in ball radii, y up. */
  private pointerAt(now: number): Pointer | null {
    const pointer = this.pointer;
    if (!pointer) return null;
    const box = this.canvas.getBoundingClientRect();
    const { center, scale } = this.placed;
    const x = (pointer.x - box.left - box.width / 2) / this.unit - center[0];
    const y = (box.top + box.height / 2 - pointer.y) / this.unit - center[1];
    return {
      at: [x / scale, y / scale],
      still: (now - pointer.at) / 1000,
      hovers: !pointer.touch,
    };
  }

  /** Starts the loop, or draws one settled frame when the orb may not move. */
  private wake = (): void => {
    if (this.frame) return;
    if (!this.animated()) {
      // A still frame shows the state's own pose, without wander, spin, drift or float.
      this.look = this.target;
      this.spin = 0;
      this.flow = 0;
      this.bob = 0;
      // A still frame of building shows the wall finished and the hammer raised.
      this.work = STRIKE_SECONDS * 3.4;
      this.turned = 1;
      this.hang = 0;
      this.fall = 0;
      this.draw(0);
      return;
    }
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  };

  private tick = (now: number): void => {
    const seconds = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    this.frame = 0;
    this.advance(seconds);
    this.liveOn(seconds, now);
    this.draw(now / 1000);
    if (this.animated()) this.frame = requestAnimationFrame(this.tick);
  };

  private onScheme = (): void => {
    this.readTheme();
    if (!this.frame) this.draw(0);
  };

  private readTheme(): void {
    this.ink = readInk(this.canvas);
    this.engraved = isEngraved(this.ink);
    this.backdrop = readBackdrop(this.canvas);
  }

  /**
   * Moves the look towards its state; after thinking, the spin unwinds to face the user again, and
   * a heavy ball drops instead of settling.
   */
  private advance(seconds: number): void {
    const amount = 1 - Math.exp(-seconds / SETTLE_SECONDS);
    const lift = this.look.lift;
    this.look = settle(this.look, this.target, amount);
    if (this.target.heavy > 0) this.look.lift = this.drop(lift, seconds);
    else this.fall = 0;
    this.flow += this.look.flow * seconds;
    this.bob = (this.bob + this.look.tempo * seconds) % TURN;
    // The work starts once the tools are out and starts over once they are back in the ball.
    if (this.look.tools > 0.9) this.work += seconds;
    else if (this.look.tools < 0.01) this.work = 0;
    this.turned = Math.min(1, this.turned + seconds / TURN_SECONDS);
    if (this.target.spin > 0) this.spin += this.look.spin * seconds;
    else
      this.spin += (Math.round(this.spin / TURN) * TURN - this.spin) * amount;
  }

  /**
   * Moves Dosp's life on, at `now` (performance.now()): a ball with room breathes, glances and
   * answers the pointer while its state attends to it.
   */
  private liveOn(seconds: number, now: number): void {
    if (!this.roomy) return;
    this.life.advance(
      seconds,
      this.look,
      this.look.attend > 0 ? this.pointerAt(now) : null,
    );
  }

  /** A heavy ball's height: it rises a little and hangs, then drops to its rest and bounces. */
  private drop(lift: number, seconds: number): number {
    this.hang = Math.max(0, this.hang - seconds);
    const rest = this.hang > 0 ? HANG_LIFT : this.target.lift;
    const [next, fall] = dropStep(lift, this.fall, rest, seconds);
    this.fall = fall;
    return next;
  }

  /**
   * Where the body is: its pose plus the float and its life (a lean after its gaze, a hop, a perk),
   * and a scale that swells with the voice in step with the light. A ball without room stays at
   * rest, the size of its canvas.
   */
  private body(voice: number, life: LifePose): Body {
    if (!this.roomy) return { center: [0, 0], scale: 1 };
    const { lift, bob, lean, pulse } = this.look;
    return {
      center: [
        life.offset[0],
        lift + bob * Math.sin(this.bob) + life.offset[1],
      ],
      scale: lean * (1 + 0.035 * pulse * voice),
    };
  }

  /** How far some work is out of the ball; a ball without room keeps it all in. */
  private out(amount: number): number {
    return this.roomy && amount >= 0.002 ? amount : 0;
  }

  /**
   * The magnifier, when this canvas draws it: it passes its glass to the page, so what the glass
   * magnifies follows it.
   */
  private reading(time: number): ReadingFrame {
    if (!this.lens) return NO_READING;
    const frame = lensFrame(time, this.lens);
    const holder = this.canvas.parentElement;
    if (holder) {
      const [x, y] = frame.lens;
      holder.style.setProperty(
        "--lens-x",
        `${(this.half + this.unit * x).toFixed(2)}px`,
      );
      holder.style.setProperty(
        "--lens-y",
        `${(this.half - this.unit * y).toFixed(2)}px`,
      );
      holder.style.setProperty(
        "--glass",
        `${(this.unit * GLASS * frame.size).toFixed(2)}px`,
      );
    }
    return frame;
  }

  /** Tells whoever follows the ball where it is drawn; a ball without room has nowhere to go. */
  private pose(body: Body): void {
    this.placed = body;
    if (this.roomy)
      this.onPose?.({
        y: -body.center[1] * this.unit,
        radius: body.scale * this.unit,
      });
  }

  private draw(time: number): void {
    const voice = swell(time);
    // A still frame, like a ball without room, shows no life: no breath, no rings, no glance.
    const life = this.alive()
      ? this.life.pose(this.bob, this.look.breathe)
      : STILL_LIFE;
    const body = this.lens
      ? { center: [0, 9] as Vec2, scale: 1 }
      : this.body(voice, life);
    this.pose(body);
    const tools = toolsFrame(
      this.work,
      time,
      this.out(this.look.tools),
      body.center[1],
    );
    const reading = this.reading(time);
    // While it reads, Dosp's gaze follows its magnifier, which runs on the same clock.
    const gaze = 0.45 * lensSway(time) * this.look.read;
    const { turns, rough } = turning(this.turned);
    const cast = this.out(this.look.cast);
    const ok = paint(this.canvas, {
      cell: this.cell,
      halo: this.halo,
      light: aim(
        this.look,
        [this.spin + gaze + life.gaze[0], life.gaze[1]],
        time,
      ),
      flow: this.flow,
      // The keys Dosp hears whirl the ball on top of its turn into a state.
      turn: TURN * this.turnBy * turns + life.turn,
      rough: rough + life.rough,
      gain: this.look.gain * (1 + 0.2 * this.look.pulse * voice) + life.flash,
      ink: this.ink,
      engraved: this.engraved,
      ...body,
      ground: this.roomy ? 1 - cast : 0,
      cast,
      life: life.frame,
      backdrop: this.backdrop,
      tools,
      reading,
    });
    this.drawn ||= ok;
    const status = ok ? "drawn" : "fallback";
    if (this.canvas.dataset.render !== status)
      this.canvas.dataset.render = status;
  }
}

/** Mounts a sphere on a canvas. Without WebGL it marks the canvas for the CSS fallback instead. */
export function mountSphere(
  canvas: HTMLCanvasElement,
  options: SphereOptions,
): SphereHandle | null {
  if (!renderer()) {
    canvas.dataset.render = "fallback";
    return null;
  }
  return new Sphere(canvas, options);
}
