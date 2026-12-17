import { fromFile } from 'geotiff';
import { expect, test } from 'vitest';

import { createOffsetsProxy } from '../../src/loaders/tiff/lib/proxies';

import * as path from 'node:path';
import * as url from 'node:url';

const __dirname = url.fileURLToPath(path.dirname(import.meta.url));
const FIXTURE = path.resolve(__dirname, './fixtures/multi-channel.ome.tif');

async function ifdOffsets(tiff) {
  const offsets = [];
  let offset = tiff.firstIFDOffset;
  while (offset) {
    const ifd = await tiff.parser.parseFileDirectoryAt(offset);
    offsets.push(offset);
    offset = ifd.nextIFDByteOffset;
  }
  return offsets;
}

test('Inspect tiff proxies.', async () => {
  let tiff = await fromFile(FIXTURE);
  expect(tiff['__viv-offsets']).toBeUndefined();
  tiff = createOffsetsProxy(tiff, []);
  expect(tiff['__viv-offsets']).toBe(true);
});

test('Offsets proxy resolves images without walking the IFD chain.', async () => {
  const offsets = await ifdOffsets(await fromFile(FIXTURE));
  expect(offsets.length).toBeGreaterThan(1);

  const proxied = createOffsetsProxy(await fromFile(FIXTURE), offsets);
  const parse = proxied.parser.parseFileDirectoryAt.bind(proxied.parser);
  let parses = 0;
  proxied.parser.parseFileDirectoryAt = offset => {
    parses += 1;
    return parse(offset);
  };

  const image = await proxied.getImage(offsets.length - 1);

  expect(parses).toBe(1);
  expect(image.getWidth()).toBe(439);
  expect(image.getHeight()).toBe(167);
  expect(image.fileDirectory.getValue('SamplesPerPixel')).toBe(1);
});
