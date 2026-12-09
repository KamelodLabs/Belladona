import { createOrb, type OrbConfig } from "@lumaform/orb";
import { caustics, coronaveil } from "@lumaform/orb/engines";
import { useEffect, useRef, useState } from "react";
import { AgentOrb } from "./agent-orb";
import styles from "./overview.module.css";

const coronaVeilLook: OrbConfig = {
  engine: "coronaveil",
  global: { transparentBg: true, bloomStrength: 0 },
  params: {
    detail: 96,
    veilCount: 6,
    coreRadius: 1.5,
    veilShape: "bands",
    veilSurface: "aurora",
    veilColor: "#e14e75",
    accentColor: "#ffc3d0",
    veilSpread: 0.24,
    twist: 0.44,
    waveAmp: 0.035,
    edgeGlow: 0.9,
  },
};

const loopSeconds = 24;

function loopingCoronaVeil(
  context: Parameters<typeof coronaveil>[0],
  getLoopTime: () => number,
) {
  const engine = coronaveil(context);
  const core = caustics({
    ...context,
    params: {
      radius: 1.48,
      edgeFade: 0.21,
      colorShallow: "#a75a81",
      colorDeep: "#632440",
      colorFilament: "#8f4865",
      filamentSharp: 11,
      waterScale: 1.8,
      contrast: 0.96,
      gain: 0.65,
      rim: 0.16,
      breatheAmp: 0,
      haloStrength: 0,
    },
  });
  const phases: {
    drift: { value: number };
    wave: { value: number };
    flow: { value: number };
  }[] = [];
  let waterPhases: Record<string, { value: number }> | undefined;
  let veilRotation: { y: number } | undefined;
  context.scene.traverse(({ material, parent }) => {
    if (!material) return;
    const uniforms = material.uniforms;
    // Keep Corona Veil's original sphere as a depth mask for its back-facing bands.
    if (uniforms?.uCoreColor) material.colorWrite = false;
    if (uniforms?.uFlowPhase) waterPhases = uniforms;
    const drift = uniforms?.uDriftPhase;
    const wave = uniforms?.uWavePhase;
    if (uniforms && drift && wave) {
      const flow = { value: 0 };
      uniforms.uAuroraFlow = flow;
      // Close the mesh and the light pattern at both ends of each ribbon.
      material.vertexShader = material.vertexShader.replace(
        "theta * (1.0 + uTwist * 0.42)",
        "theta + uTwist * 0.42 * sin(theta)",
      );
      material.fragmentShader = material.fragmentShader
        .replace(
          "uniform float uWavePhase;",
          "uniform float uWavePhase;\nuniform float uAuroraFlow;",
        )
        .replace(
          "vAlong * 5.0 + uWavePhase * 0.8",
          "vLoopU * TWO_PI * 5.0 - uAuroraFlow",
        )
        .replace(
          "vAlong * 37.0 + vSeed * 20.0 - uDriftPhase * 1.7",
          "vLoopU * TWO_PI * 37.0 + vSeed * 20.0 - uAuroraFlow * 2.0",
        )
        .replace(
          "vAlong * 61.0 - uDriftPhase * 1.1",
          "vLoopU * TWO_PI * 61.0 - uAuroraFlow * 3.0",
        );
      material.needsUpdate = true;
      phases.push({ drift, wave, flow });
      veilRotation = parent?.rotation;
    }
  });

  return {
    ...engine,
    update(frame: { time: number }) {
      engine.update(frame);
      core.update(frame);
      const turn = getLoopTime() / loopSeconds;
      const angle = turn * 2 * Math.PI;
      // The shader uses fractional phase multipliers, so wrapping its
      // original linear phases would jump. Periodic inputs return smoothly.
      for (const { drift, wave, flow } of phases) {
        drift.value = 0.45 * Math.sin(angle);
        wave.value = 1.2 * Math.sin(2 * angle + Math.PI / 4);
        flow.value = angle;
      }
      if (waterPhases) {
        waterPhases.uFlowPhase.value = 3 + 1.8 * Math.sin(angle);
        waterPhases.uDriftPhase.value = 0.3 * Math.sin(angle);
        waterPhases.uCounterPhase.value = -0.24 * Math.sin(angle);
        waterPhases.uBreathePhase.value = angle;
        waterPhases.uDitherPhase.value = 0;
      }
      if (veilRotation) veilRotation.y = angle;
    },
    dispose() {
      core.dispose();
      engine.dispose();
    },
  };
}

export function LumaformOrb() {
  const host = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    try {
      let loopTime = 0;
      let animationFrame = 0;
      let startTime: number | undefined;
      const orb = createOrb(element, {
        engines: {
          coronaveil: (context: Parameters<typeof coronaveil>[0]) =>
            loopingCoronaVeil(context, () => loopTime),
        },
        config: coronaVeilLook,
        autoStart: false,
        pixelRatio: 2,
      });

      function renderFrame(timestamp: number) {
        startTime ??= timestamp;
        // Both effects use the same phase even when the GPU drops frames.
        loopTime = ((timestamp - startTime) / 1000) % loopSeconds;
        orb.runtime.render();
        animationFrame = requestAnimationFrame(renderFrame);
      }

      function updateMotion() {
        cancelAnimationFrame(animationFrame);
        if (motion.matches) {
          startTime = undefined;
          loopTime = 0;
          orb.runtime.render();
        } else {
          animationFrame = requestAnimationFrame(renderFrame);
        }
      }
      updateMotion();
      motion.addEventListener("change", updateMotion);
      return () => {
        cancelAnimationFrame(animationFrame);
        motion.removeEventListener("change", updateMotion);
        orb.dispose();
      };
    } catch {
      setFallback(true);
    }
  }, []);

  return fallback ? (
    <AgentOrb size={144} halo={1.45} label="" />
  ) : (
    <div ref={host} className={styles.lumaformOrb} aria-hidden="true" />
  );
}
