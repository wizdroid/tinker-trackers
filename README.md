# Tinker Trackers

A tiny, **dependency-free** vanilla JS + CSS library of animated generation / progress trackers. No bundler, no CDN, works offline.

The default type is a half-size **Rubik’s cube** that actually turns layers (not a spinning prop) and plays a quick solve when the job finishes. Alongside it is a **Cosmic** set — progress as a planetary transformation — plus a film **clapperboard** (built for video prompt tools) and **Tetris**.

```html
<link rel="stylesheet" href="src/trackers.css">
<script src="src/trackers.js"></script>
<script>
  const t = Trackers.create(document.getElementById("slot"), {
    type: "rubik",          // default
    theme: "auto",          // 'nord' | 'lcars' | 'auto' (reads closest [data-theme])
    size: 70,               // px visual; try 180 on a showcase page
    expectedUnits: 240
  });
  t.start();
  t.phase("thinking");
  t.phase("writing");
  t.update({ units: 40, tokens: 62 });
  t.done();                 // distinctive finish per type
</script>
```

ES modules (still no bundler):

```js
import Trackers from "./src/trackers.esm.js";
```

Open `demo/index.html` over a local static server to try every tracker side by side.

## Trackers

| Type | Group | What it does |
| --- | --- | --- |
| **`rubik`** (default) | Classic | A real 3×3 cube. Random face turns while you wait; it reverse-solves on done, freezes on stop, tints red on error. |
| **`pangaea`** | Cosmic | A rotating globe starts as one supercontinent. Landmasses drift into today’s continents as progress goes 0→100%. Done: Earth-at-night, city lights, a warm limb glow. |
| **`snowball`** | Cosmic | Ice caps creep from the poles until the planet is a white ice ball. Done: sparkle. |
| **`mars`** | Cosmic | A blue, cloudy, habitable Mars loses its ocean and air and rusts into the red planet. Done: a dust-storm sweep. |
| **`pulsar`** | Cosmic | A neutron star with lighthouse beams that spin faster as tok/s rises. Done: a sharp flash. |
| **`blackhole`** | Cosmic | An accretion disk and photon ring swell and brighten; a starfield is gravitationally lensed. Done: bipolar jets fire. |
| **`reel`** | Classic | A film slate and ticking reel. Done: the stick claps and the slate says TAKE OK. Stop: CUT. Error: NG. |
| **`tetris`** | Classic | Streamed words become falling tetrominoes; lines clear as you go. Done: the well empties. Error: a red top-out wash. |

On every Cosmic type, **stop** freezes and dims the scene; **error** is a red flare / supernova fizzle. All visuals honour `prefers-reduced-motion` (no orbit, no spin, end-states still appear).

### Backlog (ideas not built yet)

Hourglass with falling sand that flips on a phase change · Oscilloscope / waveform tied to tok/s · Typewriter carriage that dings on done · DNA helix assembling · Pac-Man eating a dotted progress track · Coffee cup filling · Domino chain · Orbiting solar system (generic) · Vinyl record · Flip-clock · Kaleidoscope · Origami crane folding.

## API

`Trackers.create(element, options)` returns an instance:

| Method | Purpose |
| --- | --- |
| `.start({ expectedUnits, expectedWords })` | Show the card, start the clock, scramble / animate. Phase starts at `loading` (indeterminate). |
| `.phase('loading' \| 'thinking' \| 'writing')` | Named stages. `writing` ends the indeterminate bar. |
| `.update({ units, tokens, text })` | Feed streamed counts. If you pass `text`, word count is derived. Fill is `units / expected`, capped at **95%** until `.done()`. |
| `.done()` | Plays the type’s finish, then snaps the bar to 100% with a glow. Returns a Promise. |
| `.stop()` | Freeze / dim, amber bar, phase Stopped. |
| `.error(msg?)` | Freeze with a red flare, red bar, phase Error. |
| `.setType(id)` | Swap the visual in place (used by the optional picker). |
| `.setTheme('auto' \| 'nord' \| 'lcars' \| …)` | Restyle. `auto` follows the nearest `[data-theme]`. |
| `.setSize(px)` | Resize the visual (apps use ~70; the demo can go 180). |
| `.destroy()` | Tear down timers, canvases, and DOM. |

Aliases kept for the original Rubik widget: `.setPhase()`, `.setStreamed(text)`, `.complete()`.

Options: `type`, `theme`, `size`, `expectedUnits` (or `expectedWords`), `unitsLabel` (default `"words"`), `picker` (shows a compact type `<select>`), `onTypeChange(id)`, `reducedMotion`.

Also exported: `Trackers.defaultType` (`"rubik"`), `Trackers.types` (metadata), `Trackers.typeIds`, `Trackers.version`.

### Theming

The widget reads CSS variables already used by the Nord / LCARS local apps (`--bg`, `--text` / `--ink`, `--accent`, `--ok`, `--warn`, `--danger` / `--err`, and so on) and falls back to Nord colours. It sets `data-palette="nord|lcars"` and `data-scheme="dark|light"` on the root `.tk` element.

Compact layout is ~70×70px beside a 9-segment sticker bar, elapsed timer, unit/token counts and tok/s. Below 640px the stack goes vertical and the visual shrinks to 60px.

## Files

```
src/trackers.js       UMD / <script> build (also assigns globalThis.Trackers)
src/trackers.esm.js   ES module entry
src/trackers.css      Layout, bar, Rubik cube, themes
demo/index.html       All types, simulated stream, theme + size toggles
docs/                 Screenshots
```

Vendored copy used by the local Ollama apps lives at `static/vendor/trackers/` inside each app (h3-t2va, h3-ref2va, text-rewriter).

## License

MIT. Private repository: https://github.com/wizdroid/tinker-trackers
