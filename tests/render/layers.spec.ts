import { describe, expect, test } from 'vitest';
import {
  AdditiveColormapExtension,
  COLORMAPS,
  ColorPaletteExtension,
  DTYPE_VALUES,
  ImageLayer,
  type Labels,
  LensExtension,
  MultiscaleImageLayer,
  type PixelSource,
  VolumeLayer
} from '../../src/index';
import { expectNoFaults, renderScene } from './harness/scene';
import { pyramidSource, rasterSource, volumeSource } from './harness/sources';

type Source = PixelSource<['t', 'c', 'z']>;

const selection = { c: 0, z: 0, t: 0 };
/** Stop waiting as soon as something was drawn, or failed. */
const drawn = (scene: Parameters<typeof expectNoFaults>[0]) =>
  scene.frame.stats().coverage > 0 || scene.faults.length > 0;

function imageLayer(source: Source, props: Record<string, unknown> = {}) {
  return new ImageLayer({
    id: 'image',
    loader: source,
    contrastLimits: [[0, 255]],
    channelsVisible: [true],
    colors: [[255, 0, 0]],
    selections: [selection],
    pickable: false,
    ...props
  } as never);
}

describe('pixel formats', () => {
  for (const [dtype, { max }] of Object.entries(DTYPE_VALUES)) {
    test(`${dtype} renders at full contrast`, async () => {
      const scene = await renderScene({
        layers: [
          imageLayer(
            rasterSource({
              width: 8,
              height: 8,
              dtype: dtype as Source['dtype'],
              value: () => max
            }),
            { contrastLimits: [[0, max]] }
          )
        ],
        target: [4, 4, 0],
        zoom: 3,
        until: drawn
      });
      expectNoFaults(scene);
      expect(scene.frame.stats().coverage).toBeGreaterThan(0);
    });
  }

  test('interleaved RGB renders through the bitmap path', async () => {
    const data = new Uint8Array(8 * 8 * 3).fill(220);
    const labels: Labels<['t', 'c', 'z']> = ['t', 'c', 'z', 'y', 'x', '_c'];
    const interleaved: Source = {
      shape: [1, 1, 1, 8, 8, 3],
      labels,
      dtype: 'Uint8',
      tileSize: 8,
      meta: { photometricInterpretation: 2 },
      onTileError: () => {},
      getRaster: async () => ({ data, width: 8, height: 8 }),
      getTile: async () => ({ data, width: 8, height: 8 })
    };
    const scene = await renderScene({
      layers: [imageLayer(interleaved)],
      target: [4, 4, 0],
      zoom: 3,
      until: drawn
    });
    expectNoFaults(scene);
    expect(scene.frame.stats().coverage).toBeGreaterThan(0);
  });
});

describe('channel composition', () => {
  test('renders the channel colour', async () => {
    const scene = await renderScene({
      layers: [
        imageLayer(
          rasterSource({
            width: 8,
            height: 8,
            value: x => (x < 4 ? 255 : 0)
          })
        )
      ],
      target: [4, 4, 0],
      zoom: 3,
      until: drawn
    });
    expectNoFaults(scene);
    const [red, green, blue] = scene.frame.stats().mean;
    expect(red).toBeGreaterThan(green);
    expect(red).toBeGreaterThan(blue);
  });

  test('hidden channels draw nothing', async () => {
    const scene = await renderScene({
      layers: [
        imageLayer(rasterSource({ width: 8, height: 8, value: () => 255 }), {
          channelsVisible: [false]
        })
      ],
      target: [4, 4, 0],
      zoom: 3
    });
    expectNoFaults(scene);
    expect(scene.frame.stats().coverage).toBe(0);
  });

  test('two channels compose', async () => {
    const scene = await renderScene({
      layers: [
        imageLayer(
          rasterSource({ width: 8, height: 8, planes: 2, value: () => 255 }),
          {
            contrastLimits: [
              [0, 255],
              [0, 255]
            ],
            channelsVisible: [true, true],
            colors: [
              [255, 0, 0],
              [0, 255, 0]
            ],
            selections: [selection, { c: 1, z: 0, t: 0 }]
          }
        )
      ],
      target: [4, 4, 0],
      zoom: 3,
      until: drawn
    });
    expectNoFaults(scene);
    const [red, green] = scene.frame.stats().mean;
    expect(red).toBeGreaterThan(0);
    expect(green).toBeGreaterThan(0);
  });
});

describe('extensions', () => {
  const ramp = () =>
    rasterSource({
      width: 8,
      height: 8,
      value: (_x, y) => Math.round((y / 8) * 255)
    });

  test('color palette extension renders', async () => {
    const scene = await renderScene({
      layers: [
        imageLayer(ramp(), { extensions: [new ColorPaletteExtension()] })
      ],
      target: [4, 4, 0],
      zoom: 3,
      until: drawn
    });
    expectNoFaults(scene);
    expect(scene.frame.stats().coverage).toBeGreaterThan(0);
  });

  test('lens extension renders', async () => {
    const scene = await renderScene({
      layers: [
        imageLayer(ramp(), {
          extensions: [
            new LensExtension({ lensEnabled: true, lensSelection: 0 })
          ]
        })
      ],
      target: [4, 4, 0],
      zoom: 3,
      until: drawn
    });
    expectNoFaults(scene);
    expect(scene.frame.stats().coverage).toBeGreaterThan(0);
  });

  for (const colormap of COLORMAPS) {
    test(`additive colormap ${colormap} compiles and renders`, async () => {
      const scene = await renderScene({
        layers: [
          imageLayer(ramp(), {
            colors: [[255, 255, 255]],
            extensions: [new AdditiveColormapExtension({ colormap })]
          })
        ],
        target: [4, 4, 0],
        zoom: 3,
        until: drawn
      });
      expectNoFaults(scene);
      expect(scene.frame.stats().coverage).toBeGreaterThan(0);
    });
  }
});

describe('multiscale pyramid', () => {
  function pyramidLayer(loader: Source[]) {
    return new MultiscaleImageLayer({
      id: 'image',
      loader,
      contrastLimits: [[0, 255]],
      channelsVisible: [true],
      colors: [[255, 0, 0]],
      selections: [selection],
      pickable: false
    } as never);
  }

  test('draws tiles from the pyramid', async () => {
    const loader = pyramidSource({
      sizes: [
        [64, 64],
        [32, 32],
        [16, 16]
      ],
      tileSize: 16,
      value: x => (x < 32 ? 255 : 0)
    });
    const scene = await renderScene({
      layers: [pyramidLayer(loader)],
      target: [32, 32, 0],
      zoom: 1,
      until: drawn
    });
    expectNoFaults(scene);
    expect(scene.frame.stats().coverage).toBeGreaterThan(0);
  });

  test('tile fetch failures reach the tile error hook', async () => {
    const failures: Error[] = [];
    const loader = pyramidSource({
      sizes: [
        [64, 64],
        [32, 32]
      ],
      tileSize: 16,
      value: () => 255,
      onTileError: error => failures.push(error)
    });
    for (const level of loader) {
      level.getTile = async () => {
        throw new Error('tile fetch failed');
      };
    }
    await renderScene({
      layers: [pyramidLayer(loader)],
      target: [32, 32, 0],
      zoom: 1,
      until: scene => failures.length > 0 || scene.faults.length > 0
    });
    expect(failures.map(error => error.message)).toContain('tile fetch failed');
  });
});

describe('volume', () => {
  test('ray-casts a stack of planes', async () => {
    const scene = await renderScene({
      orbit: true,
      layers: [
        new VolumeLayer({
          id: 'volume',
          loader: [
            volumeSource({
              width: 16,
              height: 16,
              depth: 4,
              value3d: () => 200
            })
          ],
          contrastLimits: [[0, 255]],
          channelsVisible: [true],
          colors: [[255, 0, 0]],
          selections: [selection],
          pickable: false
        } as never)
      ],
      target: [8, 8, 2],
      zoom: 2,
      until: drawn
    });
    expectNoFaults(scene);
    expect(scene.frame.stats().coverage).toBeGreaterThan(0);
  });
});
