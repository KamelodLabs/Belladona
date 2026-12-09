// Lumaform 0.3.1 does not expose its declarations through package exports.
declare module "@lumaform/orb" {
  export interface OrbConfig {
    engine: string;
    global?: Record<string, unknown>;
    params?: Record<string, string | number>;
    states?: Record<string, { tempo: number }>;
    initialState?: string;
  }

  export function createOrb(
    host: HTMLElement,
    options: {
      engines: Record<string, unknown>;
      config: OrbConfig;
      autoStart: boolean;
      pixelRatio: number;
    },
  ): {
    start(): void;
    stop(): void;
    dispose(): void;
    runtime: { render(): void };
  };
}

declare module "@lumaform/orb/engines" {
  interface EngineContext {
    camera: unknown;
    params: Record<string, string | number>;
    scene: {
      traverse(
        visit: (object: {
          parent?: { rotation: { y: number } };
          material?: {
            vertexShader: string;
            fragmentShader: string;
            needsUpdate: boolean;
            uniforms?: Record<string, { value: number }>;
            colorWrite: boolean;
          };
        }) => void,
      ): void;
    };
  }

  interface Engine {
    update(frame: { time: number }): void;
    dispose(): void;
  }

  export function coronaveil(context: EngineContext): Engine;
  export function caustics(context: EngineContext): Engine;
}
