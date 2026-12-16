import type {
  Labels,
  PixelData,
  PixelSource,
  PixelSourceSelection,
  RasterSelection,
  TileSelection
} from '../../../src/index';
import { trackWork } from './pending';

type Labels3 = ['t', 'c', 'z'];
type Source = PixelSource<Labels3>;

const TYPED_ARRAYS = {
  Uint8: Uint8Array,
  Uint16: Uint16Array,
  Uint32: Uint32Array,
  Int8: Int8Array,
  Int16: Int16Array,
  Int32: Int32Array,
  Float32: Float32Array,
  Float64: Float64Array
};

function allocate(
  dtype: NonNullable<Source['dtype']>,
  length: number
): PixelData['data'] {
  const Ctor = TYPED_ARRAYS[dtype] as new (length: number) => PixelData['data'];
  return new Ctor(length);
}

function fill(
  dtype: NonNullable<Source['dtype']>,
  width: number,
  height: number,
  value: (x: number, y: number) => number
) {
  const data = allocate(dtype, width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      data[y * width + x] = value(x, y);
    }
  }
  return data;
}

type RasterSourceOptions = {
  width: number;
  height: number;
  dtype?: NonNullable<Source['dtype']>;
  /** Value per pixel, default black. */
  value?: (x: number, y: number) => number;
  planes?: number;
  tileSize?: number;
};

/**
 * Single-resolution source. `planes` mirrors the number of z/c slices a
 * selection can request: the value function receives the selected plane index.
 */
export function rasterSource(options: RasterSourceOptions): Source {
  const {
    width,
    height,
    dtype = 'Uint8',
    value = () => 0,
    planes = 1,
    tileSize = Math.max(width, height)
  } = options;
  const rasters = Array.from({ length: planes }, () =>
    fill(dtype, width, height, value)
  );

  const rasterFor = (selection?: PixelSourceSelection<Labels3>) => {
    const plane = (selection?.c ?? 0) + (selection?.z ?? 0);
    return rasters[plane % rasters.length];
  };

  const labels: Labels<Labels3> = ['t', 'c', 'z', 'y', 'x'];

  return trackWork({
    shape: [1, planes, 1, height, width],
    labels,
    dtype,
    tileSize,
    meta: { photometricInterpretation: 1 },
    onTileError: () => {},
    getRaster: async ({ selection }: RasterSelection<Labels3>) => ({
      data: rasterFor(selection),
      width,
      height
    }),
    getTile: async ({ x, y, selection }: TileSelection<Labels3>) => {
      const x0 = x * tileSize;
      const y0 = y * tileSize;
      const tileWidth = Math.max(0, Math.min(tileSize, width - x0));
      const tileHeight = Math.max(0, Math.min(tileSize, height - y0));
      const source = rasterFor(selection);
      const data = allocate(dtype, tileWidth * tileHeight);
      for (let row = 0; row < tileHeight; row++) {
        for (let column = 0; column < tileWidth; column++) {
          data[row * tileWidth + column] =
            source[(y0 + row) * width + x0 + column];
        }
      }
      return { data, width: tileWidth, height: tileHeight };
    }
  });
}

type PyramidSourceOptions = Omit<RasterSourceOptions, 'width' | 'height'> & {
  /** Level dimensions in pixels, highest resolution first. */
  sizes: [width: number, height: number][];
  onTileError?: (error: Error) => void;
};

/** Image pyramid; the value function is evaluated in highest-resolution coordinates. */
export function pyramidSource(options: PyramidSourceOptions): Source[] {
  const { sizes, onTileError, ...rest } = options;
  const [baseWidth] = sizes[0];
  return sizes.map(([width, height]) => {
    const factor = baseWidth / width;
    const level = rasterSource({
      ...rest,
      width,
      height,
      value: rest.value
        ? (x, y) =>
            (rest.value as (x: number, y: number) => number)(
              x * factor,
              y * factor
            )
        : undefined
    });
    return onTileError ? { ...level, onTileError } : level;
  });
}

type VolumeSourceOptions = RasterSourceOptions & {
  depth: number;
  /** Value per voxel. */
  value3d?: (z: number, x: number, y: number) => number;
};

export function volumeSource(options: VolumeSourceOptions): Source {
  const {
    width,
    height,
    depth,
    dtype = 'Uint8',
    value3d = () => 0,
    tileSize = Math.max(width, height)
  } = options;
  const planes = Array.from({ length: depth }, (_, z) =>
    fill(dtype, width, height, (x, y) => value3d(z, x, y))
  );
  const labels: Labels<Labels3> = ['t', 'c', 'z', 'y', 'x'];
  const planeFor = (selection?: PixelSourceSelection<Labels3>) =>
    planes[(selection?.z ?? 0) % planes.length];

  return trackWork({
    shape: [1, 1, depth, height, width],
    labels,
    dtype,
    tileSize,
    meta: {},
    onTileError: () => {},
    getRaster: async ({ selection }: RasterSelection<Labels3>) => ({
      data: planeFor(selection),
      width,
      height
    }),
    getTile: async ({ selection }: TileSelection<Labels3>) => ({
      data: planeFor(selection),
      width,
      height
    })
  });
}
