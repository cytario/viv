import { BaseDecoder } from 'geotiff';
import { decompress } from 'lzw-tiff-decoder';

type DecoderParameters = ConstructorParameters<typeof BaseDecoder>[0];

export default class LZWDecoder extends BaseDecoder {
  maxUncompressedSize: number;

  constructor(parameters: DecoderParameters) {
    super(parameters);
    const { bitsPerSample, tileHeight, tileWidth } = parameters;
    const bits =
      typeof bitsPerSample === 'number' ? bitsPerSample : bitsPerSample[0];
    this.maxUncompressedSize = tileWidth * tileHeight * (bits / 8);
  }

  async decodeBlock(buffer: ArrayBuffer) {
    const bytes = new Uint8Array(buffer);
    const decoded = await decompress(bytes, this.maxUncompressedSize);
    return decoded.buffer;
  }
}
