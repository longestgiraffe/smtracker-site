# SMTracker website

The website of [SMTracker 3](https://github.com/longestgiraffe/smtracker), single-molecule tracking analysis for
bacteria, from raw movies to diffusive-state fractions, made by the Graumann lab at SYNMIKRO, the Center for Synthetic
Microbiology, University of Marburg. It has two parts:

- **The landing page** (`/`): what SMTracker does, with live demos, and the downloads.
- **The manual** (`/docs`): how to use every window of the program, built with [Fumadocs](https://fumadocs.dev).

It is published at **[longestgiraffe.github.io/smtracker-site](https://longestgiraffe.github.io/smtracker-site)**.
The program itself, its releases and its source are in [longestgiraffe/smtracker](https://github.com/longestgiraffe/smtracker).

## Set up

Everything stays in this folder: the project brings its own Node, and nothing is installed globally or added to a
shell profile.

```bash
./bin/run node -v          # Node 24 from .toolchain/node
./bin/run npm install      # packages into ./node_modules, npm's cache into .toolchain/npm-cache
./bin/run npm run dev      # then open http://localhost:3003
```

`bin/run` runs one command with `.toolchain/node/bin` and `node_modules/.bin` first on `PATH`, and points npm's
cache and prefix into `.toolchain/`.

If `.toolchain/node` is missing (a fresh clone), download the Node 24 darwin-arm64 tarball from
https://nodejs.org/dist/latest-v24.x/, check it against that release's `SHASUMS256.txt`, and unpack it:

```bash
mkdir -p .toolchain/node && tar -xzf node-v24.*-darwin-arm64.tar.gz -C .toolchain/node --strip-components=1
```

`.toolchain/` is not in the repository. Besides Node it holds the tools the maintenance scripts below use, each
installed into its own folder there:

| Tool | Folder | Used by |
| --- | --- | --- |
| Playwright (WebKit) | `.toolchain/pw`, browsers in `.toolchain/ms-playwright` | `scripts/bake-stamps.mjs` |
| ffmpeg | `.toolchain/ffmpeg` (`ffmpeg-static`) | `scripts/bake-stamps.mjs` |
| fonttools and brotli | `.toolchain/fonttools` | the font scripts |

## Where things live

| What | Where |
| --- | --- |
| Landing page | `app/(home)/page.tsx`, `components/landing/landing.tsx` |
| Title page: the cells under the microscope and the loupe | `components/landing/hero-cells.tsx` |
| "Tracks from any tracker": the stamps | `components/landing/stamp.tsx`, `components/landing/source-cards.tsx` |
| "From start to finish": the three instruments | `components/landing/chapter-analysis.tsx`, `components/landing/pipeline.tsx` |
| The analysis prints and the app screenshots | `components/landing/analysis-prints.tsx`, `components/landing/assets/` |
| The sample data the demos show | `lib/sample-tracks.data.json` (made by `scripts/generate-sample-tracks.mts`) |
| Manual pages (MDX) and their order | `content/docs/**`, each folder's `meta.json` |
| Manual components (`Callout`, `Files`, `Kbd`, `IllustratedCard`, …) | `components/docs.tsx`, registered in `components/mdx.tsx` |
| Colors, the landing page's palettes and its CSS | `app/global.css` |
| Fonts and their licenses | `app/fonts/`, loaded in `app/layout.tsx` |

A live reference of every manual component is at `/docs/reference/components`.

## Maintenance scripts

Each regenerates files the site serves; run it again after changing what it is made from.

| Script | Makes | Run it after changing |
| --- | --- | --- |
| `scripts/bake-stamps.mjs` | the stamps' pictures (`components/landing/assets/stamps/`) and their ink edge (`app/ink-edge.png`) | a stamp's drawing, ink or print |
| `scripts/generate-sample-tracks.mts` | the demos' sample data | the simulated cells, tracks or analyses |
| `scripts/cut-inter.py`, `cut-oswald.py`, `cut-allo-titles.py` | the site's fonts, cut to the characters it uses | the characters a font must cover |

```bash
# the stamps (with the dev server running; it captures ?stamps=live, the stamps drawn from their filters)
PLAYWRIGHT_BROWSERS_PATH=.toolchain/ms-playwright ./bin/run node scripts/bake-stamps.mjs

# the sample data
./bin/run npm run data:sample
```

Each font script's header names its source font, version and checksum, and how to run it.

## Check and publish

Before pushing, run the same checks the workflow runs:

```bash
./bin/run npm run lint
./bin/run npm run types:check
NEXT_PUBLIC_BASE_PATH=/smtracker-site ./bin/run npm run build
```

The site is fully static: the build writes plain files to `out/` (every page, the manual's search index, the share
images and the manual's Markdown versions), so GitHub Pages hosts it with no server. The workflow in
`.github/workflows/pages.yml` does the rest:

- **Every push and pull request:** lint, type check and a full build. A failure shows as a red ✗ on GitHub.
- **Every push to `main`:** the built site is published at
  [longestgiraffe.github.io/smtracker-site](https://longestgiraffe.github.io/smtracker-site).

The workflow sets the address prefix itself (`NEXT_PUBLIC_BASE_PATH`, `NEXT_PUBLIC_SITE_URL`), so the same code
works under `/smtracker-site/` on GitHub Pages and at `/` locally. To check the published build locally, build with
the prefix as above and serve `out/` at `/smtracker-site/`. `bin/run` is only for local work; GitHub Actions brings
its own Node 24.

## Credits

SMTracker 3 is developed by the Graumann lab at SYNMIKRO, the Center for Synthetic Microbiology, University of Marburg; see [its repository](https://github.com/longestgiraffe/smtracker)
for the program, its license (GPL-3.0-or-later) and how to cite it. The fonts are used under their own licenses,
each beside its font in `app/fonts/` (Inter, Oswald, Allo, Ioskeley Mono and Bebas Neue, all under the SIL Open
Font License); Geist Mono comes from Google Fonts, under the same license.
