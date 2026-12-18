# Viv (cytario fork)

[![npm version](https://img.shields.io/npm/v/@cytario/viv)](https://www.npmjs.com/package/@cytario/viv)

A WebGL-powered toolkit for interactive visualization of high-resolution, multiplexed bioimaging datasets.

<p align="center">
<img src="./sites/docs/src/3d-slicing.gif" alt="Interactive volumetric view in web browser; sliders control visible planes." width="400"/> <img src="./sites/docs/src/glomerular-lens.png" alt="Multi-channel rendering of high-resolution microscopy dataset" width="400"/>
</p>

## About this fork

This repository is a fork of [Viv](https://github.com/hms-dbmi/viv) by the
[Gehlenborg Lab](https://gehlenborglab.org/) at Harvard Medical School, maintained
by [cytario](https://cytario.com).

This fork develops independently of upstream and aims to move faster: deck.gl and
luma.gl releases are picked up promptly, and improvements can land here directly.

- Track current deck.gl and luma.gl releases and publish the matching builds.
- Release on every merge to `main`.
- Keep Viv's public API, so the package is a drop-in for `@hms-dbmi/viv`.

The fork is published as [`@cytario/viv`](https://www.npmjs.com/package/@cytario/viv)
on the public npm registry, under the same MIT license as upstream.

## Acknowledgements

Viv was created by Trevor Manz and Ilan Gold in the
[Gehlenborg Lab](https://gehlenborglab.org/) at Harvard Medical School, with
contributions from the Vanderbilt University and Indiana University teams listed
in [`CITATION.cff`](./CITATION.cff).

If you use Viv in your research, please cite the paper:

> Trevor Manz, Ilan Gold, Nathan Heath Patterson, Chuck McCallum, Mark S Keller, Bruce W Herr II, Katy Börner, Jeffrey M Spraggins, Nils Gehlenborg,
> "[Viv: multiscale visualization of high-resolution multiplexed bioimaging data on the web](https://www.nature.com/articles/s41592-022-01482-7)."
> **Nature Methods** (2022), [doi:10.31219/10.1038/s41592-022-01482-7](https://doi.org/10.1038/s41592-022-01482-7)

Thanks also to the [deck.gl](https://deck.gl) and [luma.gl](https://luma.gl) teams,
whose rendering stack Viv builds on.

## About Viv

Viv is a JavaScript library for rendering OME-TIFF and OME-NGFF (Zarr) directly in the browser.
The rendering components of Viv are packaged as [deck.gl](https://deck.gl) layers, making it
easy to compose with [existing layers](https://deck.gl/docs/api-reference/layers)
to create rich interactive visualizations.

More details and related work can be found in our paper and original [preprint](https://osf.io/wd2gu/).

## 💻 Related Software

| Description                                                                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [**Avivator**](http://avivator.gehlenborglab.org) — A lightweight viewer for local and remote datasets, maintained upstream.                                                                                                                                                  |
| [**Vizarr**](https://github.com/hms-dbmi/vizarr) — A minimal, purely client-side program for viewing OME-NGFF and other Zarr-based images, with a Python backend via [imjoy-rpc](https://github.com/imjoy-team/imjoy-rpc) for embedding in Jupyter or Google Colab Notebooks. |

## 💥 In Action

- [Vitessce](http://vitessce.io) visualization framework
- HuBMAP Common Coordination Framework Exploration User Interface ([CCF EUI](https://github.com/hubmapconsortium/ccf-ui))
- OME-Blog [OME-NGFF](https://blog.openmicroscopy.org/file-formats/community/2020/11/04/zarr-data/) and
  [OME-NGFF HCS](https://blog.openmicroscopy.org/file-formats/community/2020/12/01/zarr-hcs/) announcements
- ImJoy [I2K Tutorial](https://imjoy.io/docs/#/i2k_tutorial?id=open-integration-with-imjoy)
- Galaxy Project includes Avivator as [default viewer for OME-TIFF files](https://docs.galaxyproject.org/en/release_21.05/releases/21.05_announce_user.html#new-datatypes)
- 10x Genomics uses Viv in their viewer for [Xenium In Situ Analysis Technology](https://www.10xgenomics.com/in-situ-technology): [demo](https://xenium.10xgenomics.com/?image=s3/10x.files/xenium/preview/hbreast/experiment.xenium&z=17&cell_f=true&cell_c=groups)

## 💾 Supported Data Formats

Viv's data loaders support **OME-NGFF** (Zarr), **OME-TIFF**, and **Indexed OME-TIFF**\*.
We recommend converting proprietrary file formats to open standard formats via the
`bioformats2raw` + `raw2ometiff` pipeline. Non-pyramidal datasets are also supported
provided the individual texture can be uploaded to the GPU (< `4096 x 4096` in pixel size).

Please see the [tutorial](./sites/docs/tutorial/README.md) for more information.

> \*We describe **Indexed OME-TIFF** in our paper as an optional enhancement to provide
> efficient random chunk access for OME-TIFF. Our approach substantially improves chunk
> load times for OME-TIFF datasets with large Z, C, or T dimensions that otherwise may
> incur long latencies due to seeking. More information on generating an IFD index (JSON) can
> be found in our tutorial or [documentation](http://viv.gehlenborglab.org/#data-preparation).

## 💽 Installation

```bash
npm install @cytario/viv
```

You will also need to install [deck.gl](https://deck.gl) and other `peerDependencies` manually.
This step prevents you from installing multiple versions of deck.gl in your project.

```bash
npm install deck.gl @luma.gl/core
```

Breaking changes may happen on the minor version update.
Please see the [releases](https://github.com/cytario/viv/releases) for the changelog.

## 📖 Documentation

Detailed API information and example snippets can be found in our [documentation](http://viv.gehlenborglab.org).
API documentation for this fork is built from `sites/docs`.

## 🏗️ Development

The package manager used to install and link dependencies _must_ be `npm`.

Sources live under `src/` (constants, extensions, layers, loaders, types, viewers,
views), tests under `tests/`, and the API documentation site under `sites/docs/`.

1. Run `npm install` in the `viv` root folder
2. Run `npm run build` to build the package
3. Run `npm test` to run all tests
4. Run `npm run lint` to check formatting and lint rules

`npm test` runs two suites: `unit` (Vitest with jsdom) and `render` (Vitest in
headless Chromium, drawing on a real WebGL2 context). Run one at a time with
`npm run test:unit` or `npm run test:render`. The render suite needs Playwright's
Chromium once: `npx playwright install chromium`.

The render suite is the compatibility gate for rendering-stack upgrades (deck.gl,
luma.gl, their shared shader toolchain): it draws every layer type, pixel format,
extension and viewer and fails on any GL error, shader compile failure or tile
fetch rejection, not on pixel-identical output. Add a case when you touch
rendering code rather than matching existing pixels.

## 🛠️ Build

```sh
npm run build
```

To build viv's API documentation (under `sites/docs`), run:

```sh
npm run docs:build
```

## 📄 Sending PRs and making releases

Releases are automated with [semantic-release](https://semantic-release.gitbook.io/semantic-release/)
from [Conventional Commits](https://www.conventionalcommits.org/) on `main`. Every merge
that carries a releasable commit type publishes a new `@cytario/viv` version to npm and a
matching GitHub release. There is no manual version bump.

## 🌎 Browser Support

Viv supports coverage across Safari, Firefox, Chrome, and Edge. Please [file an issue](https://github.com/cytario/viv/issues/new) if you find a browser in which Viv does not work.
