import { describe, expect, test } from 'vitest';
import { ImageLayer, VivLayerExtension } from '../../src/index';
import { expectNoFaults, renderScene } from './harness/scene';
import { rasterSource } from './harness/sources';

class BrokenShaderExtension extends VivLayerExtension {
  static extensionName = 'BrokenShaderExtension';
  getVivShaderTemplates() {
    return {
      modules: [
        {
          name: 'broken-shader',
          fs: 'vec4 broken_color(vec4 color) { return color * undefined_symbol; }',
          inject: { 'fs:DECKGL_MUTATE_COLOR': 'rgba = broken_color(rgba);' }
        }
      ]
    };
  }
}

function layer(extensions?: VivLayerExtension[]) {
  return new ImageLayer({
    id: 'image',
    loader: rasterSource({ width: 8, height: 8, value: () => 200 }),
    contrastLimits: [[0, 255]],
    channelsVisible: [true],
    colors: [[255, 0, 0]],
    selections: [{ c: 0, z: 0, t: 0 }],
    pickable: false,
    ...(extensions ? { extensions } : {})
  } as never);
}

describe('render harness', () => {
  test('fails a scene whose shader does not compile', async () => {
    const scene = await renderScene({
      layers: [layer([new BrokenShaderExtension()])],
      target: [4, 4, 0],
      zoom: 3
    });
    expect(scene.faults.length).toBeGreaterThan(0);
    expect(scene.frame.stats().coverage).toBe(0);
  });

  test('fails a scene whose raster rejects', async () => {
    const source = rasterSource({ width: 8, height: 8, value: () => 200 });
    source.getRaster = async () => {
      throw new Error('raster fetch failed');
    };
    const scene = await renderScene({
      layers: [
        new ImageLayer({
          id: 'image',
          loader: source,
          contrastLimits: [[0, 255]],
          channelsVisible: [true],
          colors: [[255, 0, 0]],
          selections: [{ c: 0, z: 0, t: 0 }],
          pickable: false
        } as never)
      ],
      target: [4, 4, 0],
      zoom: 3
    });
    expect(scene.faults.join(' ')).toContain('raster fetch failed');
  });

  test('fails a scene that logs a stack warning', async () => {
    const source = rasterSource({ width: 8, height: 8, value: () => 200 });
    source.getRaster = async () => {
      console.warn('shader attribute not in the buffer layout');
      return { data: new Uint8Array(8 * 8), width: 8, height: 8 };
    };
    const scene = await renderScene({
      layers: [
        new ImageLayer({
          id: 'image',
          loader: source,
          contrastLimits: [[0, 255]],
          channelsVisible: [true],
          colors: [[255, 0, 0]],
          selections: [{ c: 0, z: 0, t: 0 }],
          pickable: false
        } as never)
      ],
      target: [4, 4, 0],
      zoom: 3
    });
    expect(scene.faults).toContain(
      'console: shader attribute not in the buffer layout'
    );
  });

  test('passes a scene that draws cleanly', async () => {
    const scene = await renderScene({
      layers: [layer()],
      target: [4, 4, 0],
      zoom: 3
    });
    expectNoFaults(scene);
    expect(scene.frame.stats().coverage).toBeGreaterThan(0);
  });
});
