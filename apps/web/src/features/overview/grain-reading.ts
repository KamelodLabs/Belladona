/**
 * Dosp's magnifier for the `reading` state, in the orb's own grain, ray-marched and lit by the same
 * light and dithered the same way as the ball: a rim of turned metal with a flat face, a collar
 * and a grip that thickens towards its end, duller than the metal, and on the glass a fine ring of
 * grain at its edge and two glints. It is drawn on a canvas of its own, laid over the stage like
 * the orb's, because it reads Dosp's sign and so has to sit in front of it; the glass itself is
 * clear and the page shows what it magnifies behind it. The magnifier sways gently along a line of
 * the sign, following it where it sags under the orb, and the orb's gaze follows it.
 */

type Vec2 = [number, number];
type Vec3 = [number, number, number];

/** The clear glass's radius inside the rim, in the magnifier's own units. */
export const GLASS = 0.165;

/**
 * GLSL for the magnifier; it needs `bayer8` above it. The sphere marches `lensField` with the rest
 * of the work and shades the grip, from `gripField`, duller than the metal.
 */
export const READING_GLSL = `
uniform float reading;
uniform vec3 lensAt;
uniform float lensTurn;
uniform float lensSize;

// A point in the magnifier's own frame: its glass centred at the origin, facing the user, at
// rest radii over its size, turned by lensTurn.
vec3 lensLocal(vec3 p) {
  vec3 q = (p - lensAt) / lensSize;
  float c = cos(lensTurn);
  float s = sin(lensTurn);
  return vec3(c * q.x + s * q.y, c * q.y - s * q.x, q.z);
}

// The rim: a ring of radius 0.2 with a flat face and rounded edges, like turned metal.
float bezel(vec3 p) {
  vec2 q = abs(vec2(length(p.xy) - 0.2, p.z)) - vec2(0.036, 0.03) + 0.014;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.014;
}

// Along the handle, which leaves the rim to the lower right: how far from its axis (x) and how
// far along it (y).
vec2 handleAxis(vec3 p) {
  float along = dot(p.xy, vec2(0.7071, -0.7071));
  float across = dot(p.xy, vec2(0.7071, 0.7071));
  return vec2(length(vec2(across, p.z)), along);
}

// The collar that joins the rim to the grip: a short drum with rounded edges.
float collar(vec2 a) {
  vec2 q = abs(a - vec2(0.0, 0.258)) - vec2(0.05, 0.032) + 0.01;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.01;
}

// The grip: a rounded handle that thickens towards its end (an uneven capsule along the axis).
float grip(vec2 a) {
  vec2 p = vec2(a.x, a.y - 0.31);
  float b = (0.04 - 0.054) / 0.24;
  float k = sqrt(1.0 - b * b);
  float m = dot(p, vec2(-b, k));
  if (m < 0.0) return length(p) - 0.04;
  if (m > k * 0.24) return length(p - vec2(0.0, 0.24)) - 0.054;
  return dot(p, vec2(k, b)) - 0.04;
}

float lensField(vec3 p) {
  if (reading <= 0.0) return 10.0;
  vec3 q = lensLocal(p);
  vec2 a = handleAxis(q);
  return min(bezel(q), min(collar(a), grip(a))) * lensSize;
}

float gripField(vec3 p) {
  return reading > 0.0 ? grip(handleAxis(lensLocal(p))) * lensSize : 10.0;
}

// The glass: a fine ring of grain just inside the rim, where a convex glass bends the light, a
// crescent glint at its upper left and a thin one low on its right.
float glass(vec2 grain, vec2 view) {
  vec2 off = (view - lensAt.xy) / (${GLASS} * lensSize);
  float r = length(off);
  if (r > 1.0 || r < 0.55) return 0.0;
  float upper = dot(off / r, vec2(-0.7071, 0.7071));
  float edge = 0.45 * smoothstep(0.78, 1.0, r);
  float glint = r < 0.9 && upper > 0.5 ? 1.6 * (upper - 0.5) : 0.0;
  float under = r > 0.8 && upper < -0.75 ? 0.5 : 0.0;
  return step(bayer8(grain) + 0.5 / 64.0, max(edge, max(glint, under)));
}
`;

export const READING_UNIFORMS = [
  "reading",
  "lensAt",
  "lensTurn",
  "lensSize",
] as const;

/**
 * Where the magnifier reads, in the orb's rest radii from its centre: the middle of its sway, how
 * far it sways either way and its size. `dip` bends its line down under the orb, along a bell of
 * that depth and width, so it follows a line of text that sags under the orb's weight.
 */
export type LensPath = {
  at: Vec2;
  sway: number;
  size: number;
  dip?: { depth: number; width: number };
};

export type ReadingFrame = {
  /** How far the magnifier is out, 0 to 1; 0 draws none. */
  amount: number;
  lens: Vec3;
  turn: number;
  size: number;
};

/** One sway of the magnifier along the sign and back, in seconds. */
const SWAY_SECONDS = 5.2;

/**
 * Where the magnifier is along its sway at a moment, -1 at the left to 1 at the right. It runs on
 * the page's clock, so the orb's gaze, drawn apart from it, follows it in step.
 */
export function lensSway(time: number): number {
  return Math.sin((2 * Math.PI * time) / SWAY_SECONDS);
}

/** None drawn: the orb itself holds no magnifier. */
export const NO_READING: ReadingFrame = {
  amount: 0,
  lens: [0, 0, 0],
  turn: 0,
  size: 0.001,
};

/** How far the magnifier's line sinks at `x`, under the orb's middle at 0. */
function dipAt(x: number, path: LensPath): number {
  return path.dip ? path.dip.depth * Math.exp(-((x / path.dip.width) ** 2)) : 0;
}

/** The magnifier at a moment: swaying along `path`, bobbing a little, its handle wavering. */
export function lensFrame(time: number, path: LensPath): ReadingFrame {
  const sway = lensSway(time);
  const x = path.at[0] + path.sway * sway;
  return {
    amount: 1,
    lens: [x, path.at[1] - dipAt(x, path) + 0.04 * Math.sin(2.6 * time), 0],
    turn: -0.12 * sway + 0.05 * Math.sin(1.7 * time),
    size: path.size,
  };
}

type ReadingUniforms = Record<
  (typeof READING_UNIFORMS)[number],
  WebGLUniformLocation | null
>;

export function paintReading(
  gl: WebGLRenderingContext,
  uniforms: ReadingUniforms,
  frame: ReadingFrame,
) {
  gl.uniform1f(uniforms.reading, frame.amount);
  gl.uniform3fv(uniforms.lensAt, frame.lens);
  gl.uniform1f(uniforms.lensTurn, frame.turn);
  gl.uniform1f(uniforms.lensSize, frame.size);
}
