/**
 * Dosp's life between states, for an orb with room to move (grain-sphere.ts): what keeps it from
 * ever looking frozen, and how it answers whoever is in front of it.
 *
 * Its halo breathes with its float: it spreads and thickens as the ball rises and draws in close as
 * it settles. Broad patches of the haze drift slowly out from the ball, so the halo seems to stream
 * from it, and each dot fades in and out instead of popping, glowing and dimming on a slow clock of
 * its own. Its gaze, the light, turns towards the pointer while it moves and for a moment after,
 * and the ball leans a little after its gaze; left alone, it glances about on its own. Under the
 * pointer it perks up. Every key it hears flicks the ball round about its axis, and its halo spreads
 * out from the limb with the turn and draws back in as the ball slows. Poked, it hops and wobbles
 * like something soft, and a question sent to it makes it nod; both send a ring of grain out
 * through its halo.
 */

type Vec2 = [number, number];

/**
 * GLSL for the halo's life. It needs `hash`, `noise`, `bayer8` and the uniform `flow`
 * (grain-sphere.ts) above it. `stretch` squashes and stretches the ball itself.
 */
export const LIFE_GLSL = `
uniform float breath;
uniform float clock;
uniform float drift;
uniform vec2 ripple[4];
uniform vec2 stretch;
uniform float swell;

// Where the haze r ball radii from the middle comes from in the halo of a still ball: as the ball
// whirls, the whole haze spreads out from the limb, so it reaches further and thickens near the
// ball. A still ball's haze is where it is.
float spread(float r) {
  return 1.0 + (r - 1.0) / (1.0 + 0.9 * swell);
}

// How dense the haze is r ball radii from the middle: it reaches further and thickens as Dosp
// breathes in, and draws in close to the ball as it breathes out. Half way, it is the halo at rest.
float breathing(float r) {
  return exp(-(r - 1.0) * mix(4.6, 2.3, breath)) * mix(0.75, 1.3, breath);
}

// Broad patches of the haze, thicker and thinner, drifting slowly out from the ball along dir, so
// the halo seems to stream from it. About 1 on the whole, so they move the haze but never thin it.
float waves(vec2 uv, vec2 dir) {
  return 0.6 + 0.8 * noise(vec3(uv * 2.6 - dir * drift, 0.2 * flow + 11.0));
}

// Rings of grain running out from the limb, one for each poke or nod.
float rings(float r) {
  float sum = 0.0;
  for (int i = 0; i < 4; i++) {
    float d = (r - 1.0 - ripple[i].x) / 0.1;
    sum += ripple[i].y * exp(-d * d);
  }
  return sum;
}

// A dot's glow, 1 for a dot of the halo at rest: it fades in and out as the haze round it crosses
// its threshold, instead of popping, and about one dot in five glows and dims on a slow clock of
// its own, so the halo twinkles.
float dotGlow(vec2 site, float level) {
  float threshold = bayer8(site) + 0.5 / 64.0;
  // Where there is no haze at all no dot shows, not even one with the lowest threshold.
  float shown = smoothstep(max(threshold - 0.015, 0.0), threshold + 0.015, level);
  float star = step(hash(vec3(site, 21.0)), 0.22);
  float rate = 0.7 + 1.6 * hash(vec3(site, 29.0));
  float phase = 6.2832 * hash(vec3(site, 37.0));
  return shown * mix(1.0, 0.75 + 0.45 * sin(clock * rate + phase), star);
}
`;

export const LIFE_UNIFORMS = [
  "breath",
  "clock",
  "drift",
  "ripple",
  "stretch",
  "swell",
] as const;

/** Rings that can run through the halo at once; the shader holds this many. */
const RINGS = 4;

export type LifeFrame = {
  /** How far Dosp has breathed in, 0 to 1; 0.5 is the halo as drawn at rest. */
  breath: number;
  /** Seconds of life, which every dot's glow keeps time by. */
  clock: number;
  /** How far the haze's broad patches have drifted out from the ball, in noise cells. */
  drift: number;
  /** The rings, packed: how far each has run past the limb, in ball radii, and its strength. */
  ripple: Float32Array;
  /** The ball's width and height over its round size, as it squashes and stretches. */
  stretch: Vec2;
  /** How far the haze has spread out from the limb with the ball's whirl, 0 to 1. */
  swell: number;
};

/** Where the pointer is, for an orb. */
export type Pointer = {
  /** From the ball's middle, in ball radii, y up. */
  at: Vec2;
  /** Seconds since it last moved. */
  still: number;
  /** A mouse or a pen, which hovers; a finger lifts away. */
  hovers: boolean;
};

/**
 * What a state asks of Dosp's life: how closely it attends to the pointer, how much it glances
 * about, how deeply it breathes and how fast its haze flows.
 */
export type Mood = {
  attend: number;
  wander: number;
  breathe: number;
  flow: number;
};

export type LifePose = {
  /** The gaze's turn on top of the state's, in radians: yaw, then pitch. */
  gaze: Vec2;
  /** How far the ball is off its pose, in rest radii: its lean after the gaze, its hop and perk. */
  offset: Vec2;
  /** A brief brightening as it is poked or nods, added to its exposure. */
  flash: number;
  /** How far the keys it heard have turned the ball about its axis, in radians. */
  turn: number;
  /** How much more strongly its relief shows as it whirls, added to the state's. */
  rough: number;
  frame: LifeFrame;
};

/** How far the gaze turns towards the pointer at most, in radians: yaw, then pitch. */
const LOOK_TURN: Vec2 = [0.55, 0.35];
/** How far the ball leans after its gaze at most, in rest radii. */
const LOOK_LEAN: Vec2 = [0.045, 0.03];
/** How far off, in ball radii, the pointer turns the gaze about three quarters of the way. */
const LOOK_REACH = 4;
/** Seconds the pointer holds Dosp's attention once it stops, and the time constant of its fading. */
const ATTENTION_HOLD = 2;
const ATTENTION_FADE = 0.6;

/** Glances, when nobody moves: how far at most, how often it looks back ahead, and the seconds between them. */
const GLANCE_TURN: Vec2 = [0.36, 0.2];
const GLANCE_HOME = 0.35;
const GLANCE_EVERY: Vec2 = [2.8, 6.5];

/** The pointer's distance, in ball radii, at which Dosp starts to perk up, and where it is fully up. */
const PERK_FROM = 1.7;
const PERK_FULL = 1.05;
/** A perked-up ball rides this much higher, in rest radii, and breathes in this much more. */
const PERK_LIFT = 0.05;
const PERK_BREATH = 0.3;

/** A ring: seconds it runs and how far past the limb it gets, in ball radii. */
const RING_SECONDS = 1.4;
const RING_REACH = 1.05;
/** How much a fresh ring brightens the ball. */
const FLASH = 0.14;

/**
 * A key flicks the ball round about its axis: how much faster it turns, in radians per second,
 * short of the fastest it ever whirls, and the time constant, in seconds, of its running down.
 */
const FLICK = 1.4;
const MAX_WHIRL = 4.5;
const WHIRL_FADE = 0.6;
/** The haze spreads after the whirl on a spring: stiffness, then damping, per second. */
const SPREAD: Vec2 = [160, 18];
/** How much more strongly the relief shows, so the turn reads, while the haze is fully spread. */
const WHIRL_ROUGH = 1.4;
const TURN = Math.PI * 2;

/** The hop and the wobble are springs: stiffness, then damping, per second. */
const HOP: Vec2 = [90, 7];
const WOBBLE: Vec2 = [300, 11];
/** The most the ball squashes or stretches, as a share of its size. */
const MAX_SQUASH = 0.1;

/** How fast the haze's broad patches drift out, in noise cells per second at idle flow. */
const DRIFT_SPEED = 0.32;

/** A ring as it runs: seconds since it started, and its strength. */
type Ring = { age: number; strength: number };

const clamp = (value: number, low: number, high: number) =>
  Math.min(Math.max(value, low), high);

/** Eases `value` towards `target` with a time constant of `tau` seconds. */
function ease(
  value: number,
  target: number,
  seconds: number,
  tau: number,
): number {
  return value + (target - value) * (1 - Math.exp(-seconds / tau));
}

/** A repeatable pseudo-random number in [0, 1) for the n-th draw, so glances can be tested. */
function chance(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * One step of a damped spring at rest at 0: its value and speed after `seconds`, in small steps so
 * a stiff spring stays stable on a slow frame.
 */
export function springStep(
  value: number,
  speed: number,
  spring: Vec2,
  seconds: number,
): Vec2 {
  const [stiffness, damping] = spring;
  const steps = Math.max(1, Math.ceil(seconds * 240));
  const dt = seconds / steps;
  let [x, v] = [value, speed];
  for (let step = 0; step < steps; step += 1) {
    v += (-stiffness * x - damping * v) * dt;
    x += v * dt;
  }
  return [x, v];
}

/** Where the gaze turns for a pointer at `at`: most of the way when it is a few radii off. */
function lookTowards([x, y]: Vec2): Vec2 {
  return [
    LOOK_TURN[0] * Math.tanh(x / LOOK_REACH),
    LOOK_TURN[1] * Math.tanh(y / LOOK_REACH),
  ];
}

/** How close a hovering pointer is to the ball: 0 out of reach, 1 over the ball. */
function closeness(pointer: Pointer | null): number {
  if (!pointer?.hovers) return 0;
  const t = clamp(
    (PERK_FROM - Math.hypot(...pointer.at)) / (PERK_FROM - PERK_FULL),
    0,
    1,
  );
  return t * t * (3 - 2 * t);
}

/** The rings for the shader: each eases out as it runs and fades as it goes. */
function packRings(rings: Ring[]): Float32Array {
  const packed = new Float32Array(RINGS * 2);
  rings.forEach(({ age, strength }, index) => {
    const t = age / RING_SECONDS;
    packed[index * 2] = RING_REACH * (1 - (1 - t) ** 2);
    packed[index * 2 + 1] = strength * (1 - t) ** 1.5;
  });
  return packed;
}

/** Dosp's life for one orb: advanced every frame, then posed for the frame to draw. */
export class Life {
  private clock = 0;
  private drift = 0;
  private gaze: Vec2 = [0, 0];
  private glance: Vec2 = [0, 0];
  private glances = 0;
  private nextGlance = GLANCE_EVERY[0];
  private attention = 0;
  private perk = 0;
  /** The hop's height, in rest radii, and its speed. */
  private hop: Vec2 = [0, 0];
  /** How far the ball is stretched up (or squashed, below 0), and how fast that changes. */
  private wobble: Vec2 = [0, 0];
  private rings: Ring[] = [];
  /** How fast the keys' flicks turn the ball, in radians a second, and how far they have turned it. */
  private whirl = 0;
  private whirled = 0;
  /** How far the haze has spread out with the whirl, and how fast it is spreading. */
  private swell: Vec2 = [0, 0];

  /**
   * Something Dosp heard, such as a key: it flicks the ball round about its axis, a little faster
   * with each key up to a cap, and its halo spreads out with the whirl.
   */
  hear(): void {
    this.whirl += FLICK * (1 - this.whirl / MAX_WHIRL);
  }

  /** Dosp takes something in, such as a question sent to it: it nods and its halo rings. */
  nod(): void {
    this.ring(1);
    this.hop[1] -= 0.8;
    this.wobble[1] -= 1;
  }

  /** Poked: it hops and wobbles, and its halo rings. */
  poke(): void {
    this.ring(0.85);
    this.hop[1] += 1.4;
    this.wobble[1] -= 1.6;
  }

  advance(seconds: number, mood: Mood, pointer: Pointer | null): void {
    this.clock += seconds;
    this.drift += seconds * mood.flow * DRIFT_SPEED;
    this.attend(seconds, mood, pointer);
    this.glanceAbout(seconds, mood.wander);
    this.hop = springStep(this.hop[0], this.hop[1], HOP, seconds);
    this.wobble = springStep(this.wobble[0], this.wobble[1], WOBBLE, seconds);
    this.whirlOn(seconds);
    this.rings = this.rings
      .map((ring) => ({ ...ring, age: ring.age + seconds }))
      .filter((ring) => ring.age < RING_SECONDS);
  }

  /**
   * The life to draw, `phase` radians into the ball's float (it breathes in as it rises) at a
   * breath `depth` of 0 to 1. Its breaths are not all alike: some go deeper than others.
   */
  pose(phase: number, depth: number): LifePose {
    const squash = clamp(this.wobble[0], -MAX_SQUASH, MAX_SQUASH);
    const deep = depth * (0.8 + 0.2 * Math.sin(this.clock * 0.23));
    const flash = this.rings.reduce(
      (sum, ring) => sum + ring.strength * Math.exp(-ring.age * 7),
      0,
    );
    const swell = clamp(this.swell[0], 0, 1);
    return {
      gaze: [this.gaze[0], this.gaze[1]],
      offset: [
        (this.gaze[0] / LOOK_TURN[0]) * LOOK_LEAN[0],
        (this.gaze[1] / LOOK_TURN[1]) * LOOK_LEAN[1] +
          this.hop[0] +
          PERK_LIFT * this.perk,
      ],
      flash: FLASH * flash,
      turn: this.whirled,
      rough: WHIRL_ROUGH * swell,
      frame: {
        breath: clamp(
          0.5 + 0.5 * deep * Math.sin(phase) + PERK_BREATH * this.perk,
          0,
          1,
        ),
        clock: this.clock,
        drift: this.drift,
        ripple: packRings(this.rings),
        stretch: [1 - 0.6 * squash, 1 + squash],
        swell,
      },
    };
  }

  /** A ring of grain runs out through the halo. */
  private ring(strength: number): void {
    this.rings = [...this.rings, { age: 0, strength }].slice(-RINGS);
  }

  /**
   * The whirl runs down as it turns the ball, and the haze spreads after it: out as the ball speeds
   * up, most of the way already at a modest whirl, and back in as it slows.
   */
  private whirlOn(seconds: number): void {
    this.whirl *= Math.exp(-seconds / WHIRL_FADE);
    this.whirled = (this.whirled + this.whirl * seconds) % TURN;
    const target = 1 - (1 - this.whirl / MAX_WHIRL) ** 3;
    const [offset, speed] = springStep(
      this.swell[0] - target,
      this.swell[1],
      SPREAD,
      seconds,
    );
    this.swell = [offset + target, speed];
  }

  /**
   * Turns the gaze to the pointer while it moves, while it rests over the ball and for a moment
   * after it stops; otherwise to wherever Dosp glances.
   */
  private attend(seconds: number, mood: Mood, pointer: Pointer | null): void {
    const near = closeness(pointer);
    const held =
      pointer !== null && (pointer.still < ATTENTION_HOLD || near > 0);
    this.attention = ease(
      this.attention,
      held ? 1 : 0,
      seconds,
      held ? 0.15 : ATTENTION_FADE,
    );
    this.perk = ease(this.perk, near * mood.attend, seconds, 0.25);
    const looking = this.attention * mood.attend;
    const towards = pointer ? lookTowards(pointer.at) : [0, 0];
    const glancing = (1 - looking) * Math.min(mood.wander, 1);
    const tau = looking > 0.5 ? 0.22 : 0.11;
    this.gaze = [0, 1].map((axis) =>
      ease(
        this.gaze[axis]!,
        towards[axis]! * looking + this.glance[axis]! * glancing,
        seconds,
        tau,
      ),
    ) as Vec2;
  }

  /** Every few seconds, while nobody holds its attention, Dosp glances somewhere else. */
  private glanceAbout(seconds: number, wander: number): void {
    if (wander <= 0 || this.attention > 0.5) return;
    this.nextGlance -= seconds;
    if (this.nextGlance > 0) return;
    this.glances += 1;
    const n = this.glances * 4;
    this.glance =
      chance(n) < GLANCE_HOME
        ? [0, 0]
        : [
            GLANCE_TURN[0] * (2 * chance(n + 1) - 1),
            GLANCE_TURN[1] * (2 * chance(n + 2) - 1),
          ];
    this.nextGlance =
      GLANCE_EVERY[0] + (GLANCE_EVERY[1] - GLANCE_EVERY[0]) * chance(n + 3);
  }
}

/** A life that never moves: an orb with no room, or a still frame, draws this. */
export const STILL_LIFE: LifePose = new Life().pose(0, 0);

type LifeUniforms = Record<
  (typeof LIFE_UNIFORMS)[number],
  WebGLUniformLocation | null
>;

export function paintLife(
  gl: WebGLRenderingContext,
  uniforms: LifeUniforms,
  frame: LifeFrame,
) {
  gl.uniform1f(uniforms.breath, frame.breath);
  gl.uniform1f(uniforms.clock, frame.clock);
  gl.uniform1f(uniforms.drift, frame.drift);
  gl.uniform2fv(uniforms.ripple, frame.ripple);
  gl.uniform2fv(uniforms.stretch, frame.stretch);
  gl.uniform1f(uniforms.swell, frame.swell);
}
