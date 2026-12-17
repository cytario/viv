import { describe, expect, test } from 'vitest';
import {
  ColorPaletteExtension,
  ImageLayer,
  MultiscaleImageLayer,
  type PixelSource,
  XRLayer
} from '../../src/index';
import { expectNoFaults, renderScene } from './harness/scene';
import { pyramidSource, rasterSource } from './harness/sources';

type Source = PixelSource<['t', 'c', 'z']>;

const selection = { c: 0, z: 0, t: 0 };

function imageLayer(source: Source, props: Record<string, unknown> = {}) {
  return new ImageLayer({
    id: 'image',
    loader: source,
    contrastLimits: [[0, 255]],
    channelsVisible: [true],
    colors: [[255, 0, 0]],
    selections: [selection],
    pickable: true,
    extensions: [new ColorPaletteExtension()],
    ...props
  } as never);
}

describe('picking', () => {
  test('the channel shader layer is picked under the cursor', async () => {
    const scene = await renderScene({
      layers: [
        imageLayer(rasterSource({ width: 8, height: 8, value: () => 255 }))
      ],
      target: [4, 4, 0],
      zoom: 3
    });
    expectNoFaults(scene);

    const picked = scene.deck.pickMultipleObjects({
      x: 128,
      y: 128,
      radius: 0,
      depth: 20
    });
    expect(picked.map(info => info.layer?.id)).toContain('image');
    const shaderPick = picked.find(info => info.sourceLayer instanceof XRLayer);
    expect(shaderPick, 'no XRLayer pick at the canvas center').toBeDefined();
    expect(shaderPick?.index).toBe(0);
  });

  test('a standalone XRLayer picks', async () => {
    const scene = await renderScene({
      layers: [
        new XRLayer({
          id: 'xr',
          channelData: {
            data: [new Uint8Array(8 * 8).fill(200)],
            width: 8,
            height: 8
          },
          contrastLimits: [[0, 255]],
          channelsVisible: [true],
          colors: [[255, 0, 0]],
          selections: [selection],
          bounds: [0, 0, 8, 8],
          dtype: 'Uint8',
          pickable: true,
          extensions: [new ColorPaletteExtension()]
        } as never)
      ],
      target: [4, 4, 0],
      zoom: 3
    });
    expectNoFaults(scene);

    const info = scene.deck.pickObject({ x: 128, y: 128, radius: 0 });
    expect(info?.layer).toBeDefined();
    expect(info?.index).toBe(0);
  });

  test('a tile of the multiscale layer picks', async () => {
    const scene = await renderScene({
      layers: [
        new MultiscaleImageLayer({
          id: 'image',
          loader: pyramidSource({
            sizes: [
              [64, 64],
              [32, 32]
            ],
            tileSize: 32,
            value: () => 255
          }),
          contrastLimits: [[0, 255]],
          channelsVisible: [true],
          colors: [[255, 0, 0]],
          selections: [selection],
          pickable: true,
          extensions: [new ColorPaletteExtension()]
        } as never)
      ],
      target: [32, 32, 0],
      zoom: 1
    });
    expectNoFaults(scene);

    const picked = scene.deck.pickMultipleObjects({
      x: 128,
      y: 128,
      radius: 0,
      depth: 20
    });
    expect(picked.length).toBeGreaterThan(0);
  });
});
