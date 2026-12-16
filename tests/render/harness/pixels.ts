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
const SETTLED_MS = 400;

type WaitOptions<T> = {
  /** Upper bound on how long to wait, in ms. */
  timeout: number;
  /** Stop early as soon as this holds. Defaults to "nothing failed and the frame stopped changing". */
  until?: (state: T) => boolean;
  /** Poll the current state and report whether anything failed. */
  poll: () => T;
  failed: (state: T) => boolean;
  frame: (state: T) => Frame;
};

/**
 * Wait for a scene to finish drawing. An explicit `until` is authoritative so
 * a slow fetch is never cut short; otherwise the frame has to stay unchanged
 * for a while before we trust it.
 */
export async function waitForFrame<T>(options: WaitOptions<T>): Promise<T> {
  const { timeout, until, poll, failed, frame } = options;
  const deadline = performance.now() + timeout;
  let state = poll();
  let previous = frame(state).stats();
  let lastChange = performance.now();

  while (true) {
    await settle();
    state = poll();
    const current = frame(state).stats();
    if (!sameStats(previous, current)) {
      lastChange = performance.now();
    }
    previous = current;

    const settled = until
      ? until(state)
      : performance.now() - lastChange >= SETTLED_MS;
    if (settled || failed(state) || performance.now() >= deadline) {
      return state;
    }
    await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL));
  }
}
