import { type ComponentType, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect } from 'vitest';
import { EMPTY_FRAME, type Frame, readFrame, waitForFrame } from './pixels';

export type Viewer = {
  container: HTMLDivElement;
  /** Null until React has mounted the Deck canvas. */
  canvas: HTMLCanvasElement | null;
  frame: Frame;
  /** Errors reported through the console, `deckProps.onError`, and the page's error queues. */
  faults: string[];
};

export type MountOptions = {
  /** Size of the viewer and of the container it renders into. */
  size?: number;
  timeout?: number;
  /** Stop waiting as soon as this holds. Defaults to "the frame stopped changing". */
  until?: (viewer: Viewer) => boolean;
};

const activeViewers: {
  root: ReturnType<typeof createRoot>;
  container: HTMLDivElement;
}[] = [];

afterEach(() => {
  for (const viewer of activeViewers.splice(0)) {
    viewer.root.unmount();
    viewer.container.remove();
  }
});

/**
 * Mount a viewer component and wait until it draws.
 *
 * Viewers create their own Deck instance, so failures surface on the console,
 * through `deckProps.onError`, and on the page's error queues.
 */
export async function mountViewer(
  component: ComponentType<Record<string, unknown>>,
  props: Record<string, unknown>,
  options: MountOptions = {}
): Promise<Viewer> {
  const { size = 256, timeout = 5000, until } = options;

  const container = document.createElement('div');
  container.style.width = `${size}px`;
  container.style.height = `${size}px`;
  document.body.appendChild(container);

  const faults: string[] = [];
  const consoleError = console.error;
  const onWindowError = (event: ErrorEvent) =>
    faults.push(`window: ${event.message}`);
  const onWindowRejection = (event: PromiseRejectionEvent) =>
    faults.push(`rejection: ${String(event.reason?.message ?? event.reason)}`);
  const onError = (error: Error) => faults.push(error.message);
  window.addEventListener('error', onWindowError);
  window.addEventListener('unhandledrejection', onWindowRejection);
  console.error = (...args: unknown[]) => {
    faults.push(args.map(String).join(' '));
  };

  const viewer: Viewer = {
    container,
    canvas: null,
    frame: EMPTY_FRAME,
    faults
  };

  const root = createRoot(container);
  root.render(
    createElement(component, {
      ...props,
      width: size,
      height: size,
      deckProps: {
        width: size,
        height: size,
        onError,
        deviceProps: { onError }
      }
    })
  );

  await waitForFrame({
    timeout,
    until,
    poll: () => {
      if (!viewer.canvas) {
        const canvas = container.querySelector('canvas');
        if (!canvas) {
          return viewer;
        }
        viewer.canvas = canvas;
      }
      viewer.frame = readFrame(viewer.canvas);
      return viewer;
    },
    failed: state => state.faults.length > 0,
    frame: state => state.frame
  });

  window.removeEventListener('error', onWindowError);
  window.removeEventListener('unhandledrejection', onWindowRejection);
  console.error = consoleError;
  activeViewers.push({ root, container });
  return viewer;
}

/**
 * React's development build complains that deck.gl's wrapper uses the classic
 * JSX runtime. That is a notice about a dependency's build, not a render
 * failure, so it never fails a viewer test.
 */
const DEPENDENCY_NOTICES = ['outdated JSX transform'];

export function expectNoViewerFaults(viewer: Viewer): void {
  expect(
    viewer.faults.filter(
      message => !DEPENDENCY_NOTICES.some(notice => message.includes(notice))
    )
  ).toEqual([]);
}
