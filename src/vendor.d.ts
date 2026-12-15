declare module 'zzfx' {
  /** Plays a synthesised sound. Parameters are positional; see the ZzFX docs. */
  export function zzfx(...parameters: (number | undefined)[]): AudioBufferSourceNode;
  export const ZZFX: { volume: number; sampleRate: number; audioContext: AudioContext };
}

/** Whether this build carries the testing tools (see vite.config.ts). */
declare const __TOOLS__: boolean;
