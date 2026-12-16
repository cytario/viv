import { describe, expect, test } from 'vitest';
import {
  ImageLayer,
  MultiscaleImageLayer,
  type PixelSource,
  getChannelStats,
  loadOmeTiff,
  loadOmeZarrFromStore
} from '../../src/index';
import { createStoreFromMapContents } from '../loaders/base64-store';
import tiffUrl from '../loaders/fixtures/multi-channel.ome.tif?url';
import omeZarrV04 from '../loaders/fixtures/ome-zarr/blobs_image_v04.ome.zarr.json';
import omeZarrV05 from '../loaders/fixtures/ome-zarr/blobs_image_v05.ome.zarr.json';
import { expectNoFaults, renderScene } from './harness/scene';

type Source = PixelSource<['t', 'c', 'z']>;

const drawn = (scene: Parameters<typeof expectNoFaults>[0]) =>
  scene.frame.stats().coverage > 0 || scene.faults.length > 0;

function absolute(url: string): string {
  return new URL(url, window.location.href).href;
}

function zarrStore(contents: unknown) {
  return createStoreFromMapContents(contents as [string, string][]);
}

/** The Zarr fixtures are 3 x 12 x 12 with labels `c, y, x`. */
const zarrSelection = { c: 0 };

/** The OME-TIFF fixture is 3 channels x 167 x 439 with labels `t, c, z, y, x`. */
const tiffSelection = { c: 0, z: 0, t: 0 };

function imageProps(source: unknown, overrides: Record<string, unknown> = {}) {
  return {
    id: 'image',
    loader: source,
    channelsVisible: [true],
    colors: [[0, 255, 0]],
    selections: [tiffSelection],
    pickable: false,
    ...overrides
  } as never;
}

describe('OME-TIFF fixture', () => {
  test('renders all channels with contrast from the pixel data', async () => {
    const { data } = await loadOmeTiff(absolute(tiffUrl));
    const source = data[0] as unknown as Source;
    const channels = [0, 1, 2];
    const contrastLimits = await Promise.all(
      channels.map(async channel => {
        const raster = await source.getRaster({
          selection: { c: channel, z: 0, t: 0 }
        });
        return getChannelStats(raster.data).contrastLimits as [number, number];
      })
    );

    const scene = await renderScene({
      layers: [
        new ImageLayer(
          imageProps(source, {
            contrastLimits,
            channelsVisible: [true, true, true],
            colors: [
              [255, 0, 0],
              [0, 255, 0],
              [0, 0, 255]
            ],
            selections: channels.map(c => ({ c, z: 0, t: 0 }))
          })
        )
      ],
      target: [439 / 2, 167 / 2, 0],
      zoom: 0,
      until: drawn
    });
    expectNoFaults(scene);
    expect(scene.frame.stats().coverage).toBeGreaterThan(0);
  }, 30_000);

  test('renders one channel in its colour', async () => {
    const { data } = await loadOmeTiff(absolute(tiffUrl));
    const source = data[0] as unknown as Source;
    const selection = { c: 1, z: 0, t: 0 };
    const raster = await source.getRaster({ selection });
    const [contrastLimits] = getChannelStats(raster.data).contrastLimits;

    const scene = await renderScene({
      layers: [
        new ImageLayer(
          imageProps(source, {
            contrastLimits: [[0, contrastLimits]],
            selections: [selection]
          })
        )
      ],
      target: [439 / 2, 167 / 2, 0],
      zoom: 0,
      until: drawn
    });
    expectNoFaults(scene);
    const [red, green, blue] = scene.frame.stats().mean;
    expect(green).toBeGreaterThan(red);
    expect(green).toBeGreaterThan(blue);
  }, 30_000);
});

describe('OME-Zarr fixtures', () => {
  test('renders the NGFF v0.4 store', async () => {
    const { data } = await loadOmeZarrFromStore(zarrStore(omeZarrV04) as never);
    const scene = await renderScene({
      layers: [
        new ImageLayer(
          imageProps(data[0], {
            contrastLimits: [[0, 0.5]],
            selections: [zarrSelection]
          })
        )
      ],
      target: [6, 6, 0],
      zoom: 4,
      until: drawn
    });
    expectNoFaults(scene);
    expect(scene.frame.stats().coverage).toBeGreaterThan(0);
  }, 30_000);

  test('renders the NGFF v0.5 store through the multiscale path', async () => {
    const { data } = await loadOmeZarrFromStore(zarrStore(omeZarrV05) as never);
    const scene = await renderScene({
      layers: [
        new MultiscaleImageLayer({
          id: 'image',
          loader: data,
          contrastLimits: [[0, 0.5]],
          channelsVisible: [true],
          colors: [[0, 0, 255]],
          selections: [zarrSelection],
          pickable: false
        } as never)
      ],
      target: [6, 6, 0],
      zoom: 4,
      until: drawn
    });
    expectNoFaults(scene);
    expect(scene.frame.stats().coverage).toBeGreaterThan(0);
  }, 30_000);
});
