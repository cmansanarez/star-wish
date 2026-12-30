# A Wish in the Stars

An interactive birthday card: a palmistry hand, eight playable stars, and a three-card birthday reading. It is a plain static site, built on Soup Symphony.

## Personalize

Open `public/card.config.js`. It holds the name, greeting, signature, fortunes and model paths.

To make a link for one person, add their name: `https://star-wish.noirmak.com/?name=Ada`. For names with spaces or symbols, use `%20` for a space (`?name=Aunt%20May`). The same link works in a QR code.

## Add your models

Put the files in `public/assets/`, replacing the placeholders:

| File | Model |
| --- | --- |
| `hand.glb` | Palmistry hand |
| `star-1.glb` to `star-8.glb` | Stars, in key order (C4 to C5) |

Then run `npm run models` to see each file's weight, size, orientation and animations.

- Each model is centered and scaled to fit, and its first animation clip loops.
- If a model faces the wrong way, set `rotation` for it in `card.config.js`.
- If you have fewer than eight stars, list only those files. They repeat at varied angles and sizes.

### Slim down heavy models

Keep full-size exports in `models-original/`, which Git ignores, and put compressed copies in `public/assets/`.

Aim for a hand under 1.5 MB and stars under 400 KB each. This usually shrinks a file by 80% or more:

```sh
npx @gltf-transform/cli optimize models-original/hand.glb public/assets/hand.glb --compress meshopt --texture-compress webp --texture-size 1024 --simplify-error 0.0001
```

For stars, use `--texture-size 512 --simplify-error 0.002`.

Draco and Meshopt compression both work. KTX2/Basis textures do not.

## Preview in VS Code

You need Node 18 or newer. In the terminal (Terminal > New Terminal):

```sh
npm install      # first time only
npm run dev      # live preview; open the Network address on a phone on the same Wi-Fi
```

## Build and deploy

```sh
npm run build    # writes dist/
npm run preview  # checks the finished build
```

Render builds the site from `render.yaml`: build command `npm ci --include=dev && npm run build`, publish directory `dist`. Any other static host works too: upload the contents of `dist/`. All paths are relative, so a subfolder works. Opening `dist/index.html` by double-clicking does not work, because browsers block modules and models on `file://`.

`dist/card.config.js` stays readable, so small text changes can be made there. The next build replaces it with the copy in `public/`.

## Code

| Path | Purpose |
| --- | --- |
| `src/main.js` | Reading, playing, recording, layout |
| `src/audio.js` | The Tone.js voice and reverb |
| `src/scene.js`, `src/glow.js` | Three.js models, lighting, motion, the hand's glow |
| `src/art.js`, `src/hand-art.js` | Tarot linework and the fallback hand |
| `scripts/make-placeholders.mjs` | Rebuilds placeholder models; never overwrites files unless given `--force` |

## Licenses

Tone.js (MIT), `public/vendor/Tone-LICENSE.md`. Three.js (MIT), `public/vendor/three-LICENSE.txt`, which also covers the bundled loaders; the Draco decoder is Apache 2.0 and the Meshopt decoder is MIT. Goudy Bookletter 1911 (SIL OFL), `public/fonts/OFL-LICENSE.txt`.
