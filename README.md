# The Holiday Photobooth

An interactive 3D photobooth on a snowy city street at night. Walk up to the booth, take your photos, pick a frame, and download a vintage newspaper or a photo strip.

Built with [three.js](https://threejs.org) and [Vite](https://vite.dev). There is no framework and no backend.

## Features

- **Photoreal street scene**: PBR building facades, an HDRI night sky, falling snow, bloom and a film grade.
- **ASCII Christmas-tree loader**: rendered in a Web Worker on an `OffscreenCanvas` so it never blocks the main thread. It ends in a split-screen reveal.
- **Cinematic walk-in**: glass-arrow navigation and a camera glide into the booth.
- **Live booth screen**: a camera UI drawn with `CSS3DRenderer` and mapped onto the 3D screen.
- **37 print designs**: 14 newspapers and 23 strips, including "copy the pose" image strips. Each design has its own filter (color, B&W, sepia, film, grain). Today's date is stamped on automatically.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build → dist/
npm run preview    # serve the production build
```

Requires Node 18 or newer (see `.nvmrc`).

| Script                 | Purpose                              |
| ---------------------- | ------------------------------------ |
| `npm run lint`         | ESLint (flat config)                 |
| `npm run format`       | Prettier, write                      |
| `npm run format:check` | Prettier, check only (useful for CI) |

## Project structure

```
├── index.html                 App shell (canvas, loader, overlays)
├── src/
│   ├── main.js                Renderer, camera, post-processing, walk-in flow
│   ├── loader/                ASCII tree intro (worker + fallback)
│   │   ├── loader.js
│   │   ├── loader.worker.js
│   │   └── ascii-tree.js
│   ├── scene/                 Everything in the 3D world
│   │   ├── assets.js          Texture / GLTF / HDRI loaders
│   │   ├── world.js           Street, buildings, props, lights
│   │   ├── booth.js           The photobooth model
│   │   ├── fx.js              Snow, glass arrows
│   │   └── textures.js        Canvas-generated signs and decals
│   ├── screen/                The booth's touchscreen app
│   │   ├── app.js             Capture → choose design → print flow
│   │   ├── templates.js       Print design registry
│   │   ├── filters.js         Photo filters
│   │   └── screen.css
│   └── styles/main.css
├── public/assets/
│   ├── prints/
│   │   ├── _shared/           Shared runtime for all print designs
│   │   ├── newspaper/         Newspaper designs (HTML)
│   │   └── strips/            Strip designs (HTML + image frames)
│   ├── facade/  tex/  models/  hdri/   3D assets (CC0)
│   └── customers/             Sample photos used for previews
├── docs/ADDING_DESIGNS.md     How to add a new print design
├── vite.config.js
└── vercel.json
```

## Adding a print design

Each design is either a self-contained HTML page that uses a small shared runtime, or a plain image frame with photo rectangles. Registering a design takes one line in `src/screen/templates.js`.

See **[docs/ADDING_DESIGNS.md](docs/ADDING_DESIGNS.md)** for the full guide.

## Deploying

The repo is set up for [Vercel](https://vercel.com): import the repository and accept the defaults. `vercel.json` sets the build command and output directory, plus these headers:

- Hashed bundles in `/_app/*` are cached for one year as `immutable`.
- Static assets in `/assets/*` are cached for one week, with `stale-while-revalidate`.
- Basic security headers.

The output is a plain static build, so any static host works, e.g. Netlify, Cloudflare Pages or GitHub Pages.

## Credits

- Building facades: [ambientCG](https://ambientcg.com) (CC0)
- Models, textures and HDRI: [Poly Haven](https://polyhaven.com) (CC0)
- ASCII tree animation adapted from [m-code1/ascii-christmas-tree](https://github.com/m-code1/ascii-christmas-tree)

## License

[MIT](LICENSE)
