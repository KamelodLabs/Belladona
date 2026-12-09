"use client";

import {
  useEffect,
  useImperativeHandle,
  useRef,
  type CSSProperties,
  type Ref,
} from "react";
import styles from "./overview.module.css";
import {
  mountSphere,
  type OrbPose,
  type OrbState,
  type SphereHandle,
} from "./grain-sphere";

export type { OrbPose, OrbState } from "./grain-sphere";

/**
 * What the page can tell an orb with room to move. Each is a gesture of its life (grain-life.ts)
 * and does nothing on a still orb, under reduced motion or without WebGL.
 */
export type OrbHandle = Pick<SphereHandle, "hear" | "nod">;

/** Below this size the orb is a still avatar: same drawing, no motion. */
const STILL_MAX_SIZE = 64;

/**
 * A halo spills past the orb's box without taking space. The orb isolates it, so it paints with the
 * orb; text after the orb that is positioned paints above it.
 */
function canvasLayout(size: number, halo: number) {
  if (halo <= 1) return { className: styles.agentOrbCanvas };
  return {
    className: styles.agentOrbHalo,
    style: { width: size * halo, height: size * halo },
  };
}

type AgentOrbProps = {
  state?: OrbState;
  /** Diameter in CSS pixels. */
  size?: number;
  /** Accessible name; pass an empty string when the orb is purely decorative. */
  label?: string;
  /**
   * Radius of the grain halo in ball radii; 1, the default, draws the ball alone. The halo spills
   * past the orb's box without taking space, behind the nearest stacking context's content.
   */
  halo?: number;
  /**
   * Told where the ball is drawn on every frame, while it has room to move in a halo, so the page
   * can follow it, such as a sign it presses down.
   */
  onPose?: (pose: OrbPose) => void;
  /** For the page to tell the orb what happens round it: a key heard, a question sent. */
  ref?: Ref<OrbHandle>;
  className?: string;
};

/**
 * The assistant's avatar: a grain-dithered sphere (see grain-sphere.ts) whose light follows the
 * conversation state. Inside a halo it lives (grain-life.ts): it breathes, follows the pointer and
 * answers pokes and whatever the page tells it through `ref`. It draws in the CSS `color` of
 * `.agent-orb`, set in globals.css.
 */
export function AgentOrb({
  state = "idle",
  size = 200,
  label,
  halo: haloProp = 1,
  onPose,
  ref,
  className,
}: AgentOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sphereRef = useRef<SphereHandle | null>(null);
  // The latest listener, so a new one never remounts the sphere.
  const poseRef = useRef(onPose);
  const still = size <= STILL_MAX_SIZE;
  // Still avatars sit in text; they never scatter light.
  const halo = still ? 1 : Math.max(1, haloProp);
  const decorative = label === "";

  useEffect(() => {
    poseRef.current = onPose;
  }, [onPose]);

  useImperativeHandle(
    ref,
    () => ({
      hear: () => sphereRef.current?.hear(),
      nod: () => sphereRef.current?.nod(),
    }),
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const sphere = mountSphere(canvas, {
      size,
      still,
      halo,
      onPose: (pose) => poseRef.current?.(pose),
    });
    sphereRef.current = sphere;
    return () => {
      sphere?.dispose();
      sphereRef.current = null;
    };
  }, [size, still, halo]);

  useEffect(() => {
    sphereRef.current?.setState(state);
  }, [state, size, halo]);

  return (
    <span
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : (label ?? "Asistente de obra")}
      data-state={state}
      data-still={still ? "" : undefined}
      className={[styles.agentOrb, className].filter(Boolean).join(" ")}
      style={{ width: size, height: size, "--halo": halo } as CSSProperties}
    >
      <canvas ref={canvasRef} {...canvasLayout(size, halo)} />
    </span>
  );
}
