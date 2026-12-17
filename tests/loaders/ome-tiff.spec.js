import { Pool } from 'geotiff';
import { expect, test } from 'vitest';
import { loadOmeTiff } from '../../src/loaders/tiff';
import { loadSingleFileOmeTiff } from '../../src/loaders/tiff/singlefile-ome-tiff';

import * as path from 'node:path';
import * as url from 'node:url';

const __dirname = url.fileURLToPath(path.dirname(import.meta.url));
const FIXTURE = path.resolve(__dirname, './fixtures/multi-channel.ome.tif');
const PYRAMID_FIXTURE = path.resolve(
  __dirname,
  './fixtures/pyramid-lzw.ome.tif'
);

function testPixelSource(expect, data) {
  expect(data.length).toBe(1);
  const [base] = data;
  expect(base.labels).toEqual(['t', 'c', 'z', 'y', 'x']);
  expect(base.shape).toEqual([1, 3, 1, 167, 439]);
  expect(base.meta.photometricInterpretation).toBe(1);
  expect(base.meta.physicalSizes).toBeUndefined();
}

test('Creates correct TiffPixelSource for OME-TIFF.', async () => {
  const [{ data }] = await loadSingleFileOmeTiff(`file://${FIXTURE}`);
  testPixelSource(expect, data);
});

test('Is able to load OME-TIFF from a local file.', async () => {
  const { data } = await loadOmeTiff(`file://${FIXTURE}`);
  testPixelSource(expect, data);
});

test('Get raster data.', async () => {
  const [{ data }] = await loadSingleFileOmeTiff(`file://${FIXTURE}`);
  const [base] = data;
  for (let c = 0; c < 3; c += 1) {
    const selection = { c, z: 0, t: 0 };
    const pixelData = await base.getRaster({ selection });
    expect(pixelData.width).toBe(439);
    expect(pixelData.height).toBe(167);
    expect(pixelData.data.length).toBe(439 * 167);
    expect(pixelData.data.constructor.name).toBe('Int8Array');
  }
  await expect(
    base.getRaster({ selection: { c: 3, z: 0, t: 0 } })
  ).rejects.toThrow();
});

test('Correct OME-XML.', async () => {
  const [{ metadata }] = await loadSingleFileOmeTiff(`file://${FIXTURE}`);
  const { Name, Pixels } = metadata;
  expect(Name).toBe('multi-channel.ome.tif');
  expect(Pixels.SizeC).toBe(3);
  expect(Pixels.SizeT).toBe(1);
  expect(Pixels.SizeX).toBe(439);
  expect(Pixels.SizeY).toBe(167);
  expect(Pixels.SizeZ).toBe(1);
  expect(Pixels.Type).toBe('int8');
  expect(Pixels.Channels.length).toBe(3);
  expect(Pixels.Channels[0].SamplesPerPixel).toBe(1);
});

test('Resolves pyramid levels stored in SubIFDs.', async () => {
  const [{ data }] = await loadSingleFileOmeTiff(`file://${PYRAMID_FIXTURE}`);
  expect(data.length).toBe(2);
  expect(data[0].shape).toEqual([1, 1, 3, 32, 32]);
  expect(data[1].shape).toEqual([1, 1, 3, 16, 16]);
});

test('Decodes LZW-compressed tiles at each pyramid level.', async () => {
  const { data } = await loadOmeTiff(`file://${PYRAMID_FIXTURE}`);
  const selection = { c: 1, z: 0, t: 0 };
  const full = await data[0].getRaster({ selection });
  const downsampled = await data[1].getRaster({ selection });

  expect(full.width).toBe(32);
  expect(full.height).toBe(32);
  expect(full.data[0]).toBe(30);
  expect(downsampled.width).toBe(16);
  expect(downsampled.height).toBe(16);
  expect(downsampled.data[0]).toBe(30);
});

test('Rejects a prebuilt source from an older geotiff.', async () => {
  const legacySource = { ifdRequests: [], source: null };
  await expect(loadOmeTiff('', { source: legacySource })).rejects.toThrow(
    /geotiff 3/
  );
});

test('Decodes through a geotiff Pool bound to the tile parameters.', async () => {
  const pool = new Pool(0);
  const { data } = await loadOmeTiff(`file://${PYRAMID_FIXTURE}`, { pool });
  const raster = await data[0].getRaster({ selection: { c: 1, z: 0, t: 0 } });

  expect(raster.data[0]).toBe(30);
  await pool.destroy();
});
