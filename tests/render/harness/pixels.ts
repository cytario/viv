import { pendingFetches } from './pending';
export type Region = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type FrameStats = {
  /** Fraction of pixels with any non-black channel. */
  coverage: number;
  /** Mean R, G, B in 0..255. */
  mean: [number, number, number];
};

export type Frame = {
  width: number;
  height: number;
  stats(region?: Region): FrameStats;
};

export function sameStats(left: FrameStats, right: FrameStats): boolean {
  return (
    left.coverage === right.coverage &&
    left.mean.every((channel, index) => channel === right.mean[index])
  );
}

/** A blank 1x1 frame, used until a canvas has been mounted. */
export const EMPTY_FRAME: Frame = {
  width: 1,
  height: 1,
  stats: () => ({ coverage: 0, mean: [0, 0, 0] })
};

export function readFrame(canvas: HTMLCanvasElement): Frame {
  const width = canvas.width;
  const height = canvas.height;
  const copy = document.createElement('canvas');
  copy.width = width;
  copy.height = height;
  const context = copy.getContext('2d');
  if (!context) {
    throw new Error('2D canvas context is unavailable');
  }
  context.drawImage(canvas, 0, 0);
  const { data } = context.getImageData(0, 0, width, height);

  return {
    width,
    height,
    stats(region = { x: 0, y: 0, width, height }) {
      let lit = 0;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      for (let y = region.y; y < region.y + region.height; y++) {
        for (let x = region.x; x < region.x + region.width; x++) {
          const offset = (y * width + x) * 4;
          const red = data[offset];
          const green = data[offset + 1];
          const blue = data[offset + 2];
          if (red + green + blue > 0) {
            lit += 1;
          }
          sumR += red;
          sumG += green;
          sumB += blue;
        }
      }
      const count = region.width * region.height;
      return {
        coverage: lit / count,
        mean: [sumR / count, sumG / count, sumB / count]
      };
    }
  };
}

/** Two animation frames, so a state change has reached the canvas. */
export async function settle(): Promise<void> {
  await new Promise(resolve => requestAnimationFrame(() => resolve(null)));
  await new Promise(resolve => requestAnimationFrame(() => resolve(null)));
}

const POLL_INTERVAL = 50;
/** Consecutive quiet polls before a scene counts as settled. */
const QUIET_TICKS = 4;

type WaitOptions<T> = {
  /** Upper bound on how long to wait, in ms. */
  timeout: number;
  /** Poll the current state. */
  poll: () => T;
  /** How many failures the state has seen so far. */
  failed: (state: T) => number;
  frame: (state: T) => Frame;
};

/**
 * Wait until a scene stops changing. Fetches still in flight, new failures, and
 * frames that changed all restart the quiet count, so data landing late and
 * errors arriving after the first drawn frame still reach the assertion.
 */
export async function waitForFrame<T>(options: WaitOptions<T>): Promise<T> {
  const { timeout, poll, failed, frame } = options;
  const deadline = performance.now() + timeout;
  let state = poll();
  let previous = frame(state).stats();
  let previousFaults = failed(state);
  let quietTicks = 0;

  while (true) {
    await settle();
    state = poll();
    const current = frame(state).stats();
    const faults = failed(state);
    const busy =
      pendingFetches() > 0 ||
      !sameStats(previous, current) ||
      faults !== previousFaults;
    quietTicks = busy ? 0 : quietTicks + 1;
    previous = current;
    previousFaults = faults;

    if (quietTicks >= QUIET_TICKS || performance.now() >= deadline) {
      return state;
    }
    await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL));
  }
}
