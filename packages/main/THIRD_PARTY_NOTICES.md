# Third-party notices

The published `@cytario/viv` package bundles third-party code besides its own
direct dependencies.

## glsl-colormap

Colormap shaders in `packages/extensions/src/generated-colormaps.js` are
generated from [`glsl-colormap`](https://github.com/substack/glsl-colormap)
and shipped inside the bundle.

```
Copyright (c) 2016 James Halliday

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

Redistributions of source code must retain the above copyright notice, this
list of conditions and the following disclaimer.

Redistributions in binary form must reproduce the above copyright notice, this
list of conditions and the following disclaimer in the documentation and/or
other materials provided with the distribution.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

## Adapted code

Two modules are adapted from MIT-licensed reference implementations, with the
attribution kept inline in the source:

- `packages/layers/src/xr-3d-layer/xr-3d-layer.js` — adapted from
  [Twinklebear/webgl-volume-raycaster](https://github.com/Twinklebear/webgl-volume-raycaster)
  by Will Usher.
- `packages/loaders/src/tiff/lib/utils.ts` — `guessImageDataType` is inspired
  by [geotiff.js](https://github.com/geotiffjs/geotiff.js).
