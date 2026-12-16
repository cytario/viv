import { Deck, type Layer, OrbitView, OrthographicView } from '@deck.gl/core';
import { afterEach, expect } from 'vitest';
import { type Frame, readFrame, waitForFrame } from './pixels';

export type Scene = {
  deck: Deck;
  canvas: HTMLCanvasElement;
  frame: Frame;
  /** Errors reported by deck.gl, luma.gl and the page's unhandled queues. */
  faults: string[];
};

export type SceneOptions = {
  layers: Layer[];
  /** World-space point at the centre of the view. */
  target?: [number, number, number];
  zoom?: number;
  /** Use a 3D orbit camera instead of the 2D orthographic one. */
  orbit?: boolean;
  /** Upper bound on how long to wait for the scene to settle, in ms. */
  timeout?: number;
  /** Stop waiting as soon as this holds. Defaults to "the frame stopped changing". */
  until?: (scene: Scene) => boolean;
};

const SIZE = 256;
const activeScenes: Scene[] = [];

afterEach(() => {
  for (const scene of activeScenes.splice(0)) {
    scene.deck.finalize();
    scene.canvas.remove();
  }
});

/**
 * Render layers on a real WebGL2 device and wait until the frame settles.
 *
 * Every failure channel the rendering stack has counts: deck.gl's `onError`,
 * luma.gl's device error callback, and the page's error and rejection queues.
 */
export async function renderScene(options: SceneOptions): Promise<Scene> {
  const {
    layers,
    target = [SIZE / 2, SIZE / 2, 0],
    zoom = 0,
    orbit = false,
    timeout = 5000,
    until
  } = options;

  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  document.body.appendChild(canvas);

  const faults: string[] = [];
  const onWindowError = (event: ErrorEvent) =>
    faults.push(`window: ${event.message}`);
  const onWindowRejection = (event: PromiseRejectionEvent) =>
    faults.push(`rejection: ${String(event.reason?.message ?? event.reason)}`);
  window.addEventListener('error', onWindowError);
  window.addEventListener('unhandledrejection', onWindowRejection);

  const deck = new Deck({
    canvas,
    width: SIZE,
    height: SIZE,
    useDevicePixels: false,
    views: orbit
      ? new OrbitView({ id: 'orbit', orbitAxis: 'Y' })
      : new OrthographicView({ id: 'ortho' }),
    initialViewState: (orbit
      ? { target, zoom, rotationX: 0, rotationOrbit: 0 }
      : { target, zoom }) as never,
    layers,
    onError: (error: Error) => faults.push(error.message),
    deviceProps: {
      onError: (error: Error) => faults.push(error.message)
    }
  });

  const poll = (): Scene => ({
    deck: deck as unknown as Deck,
    canvas,
    frame: readFrame(canvas),
    faults
  });
  const scene = await waitForFrame({
    timeout,
    until,
    poll,
    failed: state => state.faults.length > 0,
    frame: state => state.frame
  });

  window.removeEventListener('error', onWindowError);
  window.removeEventListener('unhandledrejection', onWindowRejection);
  activeScenes.push(scene);
  return scene;
}

/** Fail when the scene logged any error, keeping the message in the report. */
export function expectNoFaults(scene: Scene): void {
  expect(scene.faults).toEqual([]);
}
