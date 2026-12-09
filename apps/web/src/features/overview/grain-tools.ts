/**
 * Dosp's work for the `building` state: a hammer, a wrench and the little brick wall they build, in
 * the orb's own grain. They are signed distance fields, ray-marched in the sphere's fragment
 * shader, so the same light, ink and dithering draw them as draw the ball. Dosp holds the wall up
 * above itself, clear of its sign: each hammer blow lays a new course of bricks, which pops into
 * place as a fan of sparks flies off it, and the wrench grips the end of the top course and
 * ratchets. All of it comes out of the ball when the state starts and sinks back into it when it
 * ends. A thin gap of bare ground keeps each piece apart from the grain behind it.
 */

type Vec2 = [number, number];
type Vec3 = [number, number, number];
type Rows = [Vec3, Vec3, Vec3];

/**
 * GLSL for the building: the signed distance fields of the pieces and the sparks. It needs `hash`
 * (grain-sphere.ts) above it; the sphere marches `toolField` with the rest of the work.
 */
export const TOOLS_GLSL = `
uniform float tools;
uniform vec3 toolAt[2];
uniform mat3 toolTurn[2];
uniform float toolSize;
uniform vec4 stack;
uniform vec4 spark;

float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a;
  vec3 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float sdBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

// A disc facing the user: radius r, half thickness h.
float sdDisc(vec3 p, float r, float h) {
  vec2 d = abs(vec2(length(p.xy), p.z)) - vec2(r, h);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}

// About one unit long, along y from the grip: a round handle and a block head, its face at +x.
float hammer(vec3 p) {
  float handle = sdCapsule(p, vec3(0.0, -0.5, 0.0), vec3(0.0, 0.28, 0.0), 0.075);
  float head = sdBox(p - vec3(0.06, 0.36, 0.0), vec3(0.27, 0.1, 0.1), 0.02);
  return min(handle, head);
}

// About one unit long, along y, flat: an open jaw on top and a ring at the foot.
float wrench(vec3 p) {
  float shaft = sdBox(p, vec3(0.075, 0.3, 0.04), 0.015);
  vec3 top = p - vec3(0.0, 0.38, 0.0);
  float jaw = max(sdDisc(top, 0.18, 0.045), -sdBox(top - vec3(0.0, 0.15, 0.0), vec3(0.07, 0.15, 0.2), 0.0));
  vec3 foot = p - vec3(0.0, -0.38, 0.0);
  float ring = max(sdDisc(foot, 0.15, 0.045), -sdDisc(foot, 0.07, 0.2));
  return min(shaft, min(jaw, ring));
}

// The wall, from its base: courses 0.16 apart, two bricks each in running bond, with joints wide
// enough to read in grain. stack.w counts the courses laid; the fraction is the newest one growing
// up from its bed with a slight overshoot.
float wall(vec3 p) {
  float d = 10.0;
  for (int k = 0; k < 4; k++) {
    float g = clamp(stack.w - float(k), 0.0, 1.0);
    if (g <= 0.0) break;
    float t = g - 1.0;
    g = 1.0 + 2.7 * t * t * t + 1.7 * t * t;
    float shift = mod(float(k), 2.0) < 0.5 ? -0.08 : 0.08;
    vec3 bed = p - vec3(shift, float(k) * 0.16 + 0.06 * g, 0.0);
    vec3 brick = vec3(0.17, 0.06 * g, 0.14);
    d = min(d, sdBox(bed + vec3(0.19, 0.0, 0.0), brick, 0.012));
    d = min(d, sdBox(bed - vec3(0.19, 0.0, 0.0), brick, 0.012));
  }
  return d;
}

float wallField(vec3 p) {
  return stack.z > 0.01 ? wall((p - vec3(stack.xy, 0.0)) / stack.z) * stack.z : 10.0;
}

float toolField(vec3 p) {
  float a = hammer(toolTurn[0] * (p - toolAt[0]) / toolSize);
  float b = wrench(toolTurn[1] * (p - toolAt[1]) / toolSize);
  return min(min(a, b) * toolSize, wallField(p));
}

// Sparks from a blow: a fan of square grains flung up from spark.xy, falling as they fly. spark.z
// is how far through their flight they are; spark.w is 0 when there are none.
float sparks(vec2 view) {
  if (spark.w <= 0.0) return 0.0;
  float s = spark.z;
  for (int k = 0; k < 7; k++) {
    float a = (float(k) - 3.0) * 0.36;
    vec2 dir = vec2(-sin(a), cos(a));
    float speed = 0.55 + 0.3 * hash(vec3(float(k), 3.0, 7.0));
    vec2 at = spark.xy + dir * speed * s * 0.7 - vec2(0.0, 0.5 * s * s);
    // A square grain, like the halo's, shrinking as it cools.
    vec2 d = abs(view - at);
    if (max(d.x, d.y) < 0.03 * (1.0 - 0.5 * s)) return 1.0;
  }
  return 0.0;
}
`;

export const TOOL_UNIFORMS = [
  "tools",
  "toolAt",
  "toolTurn",
  "toolSize",
  "stack",
  "spark",
] as const;

export type ToolsFrame = {
  /** How far the work is out of the ball, 0 to 1. */
  amount: number;
  /** Centres, in rest radii, then the view-to-tool rotations, both packed for the shader. */
  at: Float32Array;
  turn: Float32Array;
  size: number;
  /** The wall's base centre, its scale and the courses laid, the last one maybe still growing. */
  stack: [number, number, number, number];
  /** Where the sparks fly from, how far through their flight they are, and whether they show. */
  spark: [number, number, number, number];
};

/** A tool's length in rest radii once it is out. */
const TOOL_LENGTH = 0.8;
/** One blow of the hammer, in seconds of work, and the share of it the sparks fly for. */
export const STRIKE_SECONDS = 0.75;
const SPARK_SHARE = 0.35;
/** The wall: its base centre above the ball, its courses and how far apart they are. */
const WALL_BASE: Vec2 = [-0.05, 1.12];
const COURSES = 4;
const COURSE = 0.16;
/** The top of a course stands this far above its bed. */
const BRICK = 0.12;
/** The share of a blow a new course takes to grow into place. */
const LAY_SHARE = 0.15;
/** The hammer's face, in tool units from its grip; where it lands on the top course, in x. */
const HAMMER_FACE: Vec3 = [0.35, 0.86, 0];
const HAMMER_LANDS = -0.15;
/** The hammer lies flat, face down, at the blow, and is raised this far between blows. */
const HAMMER_BLOW = -Math.PI / 2;
const HAMMER_RAISE = 0.95;
/** The wrench points into the wall at its jaw, and ratchets either way about it. */
const WRENCH_GRIP = Math.PI / 2;
const WRENCH_SWING = 0.35;

function multiply(a: Rows, b: Rows): Rows {
  const cell = (r: number, c: number) =>
    a[r]![0] * b[0]![c]! + a[r]![1] * b[1]![c]! + a[r]![2] * b[2]![c]!;
  return [0, 1, 2].map((r) => [cell(r, 0), cell(r, 1), cell(r, 2)]) as Rows;
}

function rotateX(a: number): Rows {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return [
    [1, 0, 0],
    [0, c, -s],
    [0, s, c],
  ];
}

function rotateZ(a: number): Rows {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return [
    [c, -s, 0],
    [s, c, 0],
    [0, 0, 1],
  ];
}

/** Turns a point of a tool, given in tool units, into view space. */
function place(turn: Rows, origin: Vec3, point: Vec3, size: number): Vec3 {
  const [x, y, z] = point.map((value) => value * size) as Vec3;
  return [0, 1, 2].map(
    (r) => origin[r]! + turn[r]![0] * x + turn[r]![1] * y + turn[r]![2] * z,
  ) as Vec3;
}

/** Grows past its size and settles, so a tool pops out of the ball. */
function popOut(amount: number): number {
  if (amount <= 0) return 0;
  const t = Math.min(amount, 1) - 1;
  return 1 + 2.70158 * t * t * t + 1.70158 * t * t;
}

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeIn = (t: number) => t ** 3;
const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

/**
 * How far the hammer is raised through a blow, 0 at the blow: a small rebound, a slow lift, a
 * pause at the top and a fast swing down.
 */
function raise(u: number): number {
  if (u < 0.12) return 0.18 * Math.sin((Math.PI * u) / 0.12);
  if (u < 0.62) return HAMMER_RAISE * easeOut((u - 0.12) / 0.5);
  if (u < 0.8) return HAMMER_RAISE;
  return HAMMER_RAISE * (1 - easeIn((u - 0.8) / 0.2));
}

/**
 * Where the work stands `blows` into it: the courses laid (the newest still growing) and the
 * course the hammer is working on, which moves up to the next one while the hammer is raised.
 */
function progress(blows: number): { courses: number; level: number } {
  const done = Math.floor(blows);
  const u = blows - done;
  const courses = Math.min(done + Math.min(u / LAY_SHARE, 1), COURSES);
  const last = COURSES - 1;
  const level =
    done >= last
      ? last
      : done + easeInOut(Math.min(Math.max((u - 0.12) / 0.5, 0), 1));
  return { courses, level };
}

/** The hammer held at its grip, which sits so that at the blow its face lands on the top course. */
function hammerPose(
  u: number,
  top: Vec3,
  size: number,
): { turn: Rows; at: Vec3 } {
  const tilt = rotateX(0.3);
  const blow = multiply(rotateZ(HAMMER_BLOW), tilt);
  const face = place(blow, [0, 0, 0], HAMMER_FACE, size);
  const grip: Vec3 = [top[0] - face[0], top[1] - face[1], top[2] - face[2]];
  const turn = multiply(rotateZ(HAMMER_BLOW + raise(u)), tilt);
  return { turn, at: place(turn, grip, [0, 0.5, 0], size) };
}

/** The wrench gripping the end of the top course, ratcheting either way about its jaw. */
function wrenchPose(
  time: number,
  jaw: Vec3,
  size: number,
): { turn: Rows; at: Vec3 } {
  const swing = WRENCH_SWING * Math.sin((2 * Math.PI * time) / 1.2);
  const turn = multiply(rotateZ(WRENCH_GRIP + swing), rotateX(0.5));
  const offset = place(turn, [0, 0, 0], [0, 0.38, 0], size);
  return {
    turn,
    at: [jaw[0] - offset[0], jaw[1] - offset[1], jaw[2] - offset[2]],
  };
}

/**
 * The work at a moment. `work` is how many seconds the tools have worked, which counts the blows
 * and lays the courses; `time` drives the ratchet; `amount` is how far the work is out of the ball:
 * the wall grows out of the ball's top and the tools, which keep to it, pop out with it. `lift` is
 * the ball's height, which it all follows. Each rotation is packed row by row, which the shader
 * reads as its transpose: the view-to-tool turn.
 */
export function toolsFrame(
  work: number,
  time: number,
  amount: number,
  lift: number,
): ToolsFrame {
  const size = Math.max(TOOL_LENGTH * popOut(amount), 0.001);
  const scale = Math.min(amount, 1);
  const blows = work / STRIKE_SECONDS;
  const u = blows - Math.floor(blows);
  const { courses, level } = progress(blows);
  const base: Vec2 = [
    WALL_BASE[0] * scale,
    (0.6 + lift) * (1 - scale) + (WALL_BASE[1] + lift) * scale,
  ];
  const bed = base[1] + level * COURSE * scale;
  const top: Vec3 = [base[0] + HAMMER_LANDS * scale, bed + BRICK * scale, 0.05];
  const shift = -0.08 * Math.cos(Math.PI * level);
  const jaw: Vec3 = [
    base[0] + (shift + 0.43) * scale,
    bed + 0.06 * scale,
    0.05,
  ];
  const hammer = hammerPose(u, top, size);
  const wrench = wrenchPose(time, jaw, size);
  return {
    amount,
    at: new Float32Array([...hammer.at, ...wrench.at]),
    turn: new Float32Array([...hammer.turn.flat(), ...wrench.turn.flat()]),
    size,
    stack: [base[0], base[1], scale, courses],
    spark: [
      top[0],
      top[1],
      u / SPARK_SHARE,
      amount > 0.9 && u < SPARK_SHARE ? 1 : 0,
    ],
  };
}

type ToolUniforms = Record<
  (typeof TOOL_UNIFORMS)[number],
  WebGLUniformLocation | null
>;

export function paintTools(
  gl: WebGLRenderingContext,
  uniforms: ToolUniforms,
  frame: ToolsFrame,
) {
  gl.uniform1f(uniforms.tools, frame.amount);
  gl.uniform3fv(uniforms.toolAt, frame.at);
  gl.uniformMatrix3fv(uniforms.toolTurn, false, frame.turn);
  gl.uniform1f(uniforms.toolSize, frame.size);
  gl.uniform4fv(uniforms.stack, frame.stack);
  gl.uniform4fv(uniforms.spark, frame.spark);
}
