import { describe, expect, test } from 'vitest';
import {
  PictureInPictureViewer,
  SideBySideViewer,
  VolumeViewer
} from '../../src/index';
import type { PixelSource } from '../../src/index';
import { pyramidSource, rasterSource, volumeSource } from './harness/sources';
import { expectNoViewerFaults, mountViewer } from './harness/viewer';

type Source = PixelSource<['t', 'c', 'z']>;

function pyramid(): Source[] {
  return pyramidSource({
    sizes: [
      [64, 64],
      [32, 32],
      [16, 16]
    ],
    tileSize: 16,
    value: x => (x < 32 ? 220 : 0)
  });
}

const viewerProps = {
  contrastLimits: [[0, 255]],
  colors: [[0, 200, 0]],
  channelsVisible: [true],
  selections: [{ c: 0, z: 0, t: 0 }]
};

describe('picture-in-picture viewer', () => {
  test('draws detail and scale bar views', async () => {
    const viewer = await mountViewer(PictureInPictureViewer as never, {
      ...viewerProps,
      loader: pyramid()
    });
    expectNoViewerFaults(viewer);
    expect(viewer.frame.stats().coverage).toBeGreaterThan(0);
  });

  test('draws the overview when enabled', async () => {
    const viewer = await mountViewer(PictureInPictureViewer as never, {
      ...viewerProps,
      loader: pyramid(),
      overviewOn: true
    });
    expectNoViewerFaults(viewer);
    expect(viewer.frame.stats().coverage).toBeGreaterThan(0);
  });
});

describe('side-by-side viewer', () => {
  test('draws both panes', async () => {
    const viewer = await mountViewer(SideBySideViewer as never, {
      ...viewerProps,
      loader: pyramid()
    });
    expectNoViewerFaults(viewer);
    const half = viewer.frame.width / 2;
    const left = viewer.frame.stats({
      x: 0,
      y: 0,
      width: half,
      height: viewer.frame.height
    });
    const right = viewer.frame.stats({
      x: half,
      y: 0,
      width: half,
      height: viewer.frame.height
    });
    expect(left.coverage).toBeGreaterThan(0);
    expect(right.coverage).toBeGreaterThan(0);
  });
});

describe('volume viewer', () => {
  test('ray-casts a stack', async () => {
    const viewer = await mountViewer(VolumeViewer as never, {
      ...viewerProps,
      loader: [
        volumeSource({
          width: 16,
          height: 16,
          depth: 4,
          value3d: () => 200
        })
      ]
    });
    expectNoViewerFaults(viewer);
    expect(viewer.frame.stats().coverage).toBeGreaterThan(0);
  });
});

test('single-resolution source renders without a pyramid', async () => {
  const viewer = await mountViewer(PictureInPictureViewer as never, {
    ...viewerProps,
    loader: [
      rasterSource({
        width: 32,
        height: 32,
        value: x => (x < 16 ? 220 : 0)
      })
    ]
  });
  expectNoViewerFaults(viewer);
  expect(viewer.frame.stats().coverage).toBeGreaterThan(0);
});
