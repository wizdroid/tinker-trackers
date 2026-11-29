# Tinker Trackers

A tiny, **dependency-free** vanilla JS + CSS library of animated generation / progress trackers. No bundler, no CDN, works offline.

[![Built with Grok](docs/built-with-grok.svg)](#built-with-grok)

The default type is a half-size **Rubik’s cube** that actually turns layers (not a spinning prop) and plays a quick solve when the job finishes. Twenty types in all, grouped as **classic**, **cosmic** and **playful**.

![Tinker Trackers demo, mid-generation](docs/demo-grid-mid.png)

<p align="center"><sub>All twenty trackers mid-stream, Nord theme, default size 90. The <a href="docs/demo-grid-done.png">finished grid</a> and a <a href="docs/demo-grid-compact.png">compact 40px</a> layout are in <code>docs/</code>.</sub></p>

An example project by [Roshan Antony Tauro](https://github.com/wizdroid) (wizdroid), built with [Grok](#built-with-grok).

```html
<link rel="stylesheet" href="src/trackers.css">
<script src="src/trackers.js"></script>
<script>
  const t = Trackers.create(document.getElementById("slot"), {
    type: "rubik",          // default
    theme: "auto",          // 'nord' | 'lcars' | 'auto' (reads closest [data-theme])
    size: 70,               // px visual (apps default 70; the demo defaults to 90 and can go 40–600+)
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

## Live demo

Try the gallery in the browser: **[https://wizdroid.github.io/tinker-trackers/](https://wizdroid.github.io/tinker-trackers/)**.

Or run it locally:

```bash
git clone https://github.com/wizdroid/tinker-trackers.git
cd tinker-trackers
python3 -m http.server 8080
# then open http://127.0.0.1:8080/demo/index.html
```

You can also open `demo/index.html` directly from disk; a local static server is more reliable for the ES-module test page. The demo has Start / Stop / Error / Done, Nord and LCARS themes, and a size slider (40–600px) plus a number box for any size from 16 to 2048.

## Built with Grok

Tinker Trackers was designed and built with **Grok Bot**, Roshan’s assistant in the Grok app (called *randemaga*).

The work happened in conversation: a spec for a progress widget on local Ollama tools became a standalone library, then a set of tracker ideas, then this repo. The code was generated as plain JS and CSS, checked with headless Chrome (Playwright), and revised from feedback — including “make the cube half the size,” the Cosmic prompts (Pangaea drifting into today’s Earth, global cooling turning the planet into an ice ball, Mars going from habitable to red, plus pulsars and black holes), and later a classic and playful set: hourglass, oscilloscope, typewriter, DNA helix, Pac-Man, coffee cup, dominoes, solar system, vinyl, flip-clock, kaleidoscope and origami crane. The clapperboard and Tetris were kept from the first lineup.

See [CREDITS.md](CREDITS.md).

## Gallery

Each tracker mid-stream and at its done state (Nord, default size 90):

<table>
  <tr>
    <th>Tracker</th>
    <th>Mid</th>
    <th>Done</th>
  </tr>
  <tr>
    <td><strong>rubik</strong> (default) · Classic<br><sub>A real 3×3 cube. Random face turns while you wait; it reverse-solves on done, freezes on stop, tints red on error.</sub></td>
    <td><img src="docs/gallery/rubik-mid.png" alt="Rubik mid" width="280"></td>
    <td><img src="docs/gallery/rubik-done.png" alt="Rubik done" width="280"></td>
  </tr>
  <tr>
    <td><strong>reel</strong> · Classic<br><sub>A film slate and ticking reel. Done: the stick claps and the slate says TAKE OK. Stop: CUT. Error: NG.</sub></td>
    <td><img src="docs/gallery/reel-mid.png" alt="Clapperboard mid" width="280"></td>
    <td><img src="docs/gallery/reel-done.png" alt="Clapperboard done" width="280"></td>
  </tr>
  <tr>
    <td><strong>tetris</strong> · Classic<br><sub>Streamed words become falling tetrominoes; lines clear as you go. Done: the well empties. Error: a red top-out wash.</sub></td>
    <td><img src="docs/gallery/tetris-mid.png" alt="Tetris mid" width="280"></td>
    <td><img src="docs/gallery/tetris-done.png" alt="Tetris done" width="280"></td>
  </tr>
  <tr>
    <td><strong>hourglass</strong> · Classic<br><sub>Sand falls from the upper bulb to the lower one. The glass flips 180° when the phase changes. Done: a warm ring glow.</sub></td>
    <td><img src="docs/gallery/hourglass-mid.png" alt="Hourglass mid" width="280"></td>
    <td><img src="docs/gallery/hourglass-done.png" alt="Hourglass done" width="280"></td>
  </tr>
  <tr>
    <td><strong>typewriter</strong> · Classic<br><sub>A carriage types blocks of “text” across the page. Done: the bell dings with gold ring waves.</sub></td>
    <td><img src="docs/gallery/typewriter-mid.png" alt="Typewriter mid" width="280"></td>
    <td><img src="docs/gallery/typewriter-done.png" alt="Typewriter done" width="280"></td>
  </tr>
  <tr>
    <td><strong>flipclock</strong> · Classic<br><sub>Split-flap digits count percent from 000 to 100. The “%” label hides below 64px. Done: a green frame around 100.</sub></td>
    <td><img src="docs/gallery/flipclock-mid.png" alt="Flip-clock mid" width="280"></td>
    <td><img src="docs/gallery/flipclock-done.png" alt="Flip-clock done" width="280"></td>
  </tr>
  <tr>
    <td><strong>vinyl</strong> · Classic<br><sub>A record spins while the tonearm tracks from the outer groove inward. The “TK” label hides below 64px. Done: the arm lifts and the label glints.</sub></td>
    <td><img src="docs/gallery/vinyl-mid.png" alt="Vinyl mid" width="280"></td>
    <td><img src="docs/gallery/vinyl-done.png" alt="Vinyl done" width="280"></td>
  </tr>
  <tr>
    <td><strong>pangaea</strong> · Cosmic<br><sub>A rotating globe starts as one supercontinent. Landmasses drift into today’s continents as progress goes 0→100%. Done: Earth-at-night, city lights, a warm limb glow.</sub></td>
    <td><img src="docs/gallery/pangaea-mid.png" alt="Pangaea mid" width="280"></td>
    <td><img src="docs/gallery/pangaea-done.png" alt="Pangaea done" width="280"></td>
  </tr>
  <tr>
    <td><strong>snowball</strong> · Cosmic<br><sub>Ice caps creep from the poles until the planet is a white ice ball. Done: sparkle.</sub></td>
    <td><img src="docs/gallery/snowball-mid.png" alt="Snowball mid" width="280"></td>
    <td><img src="docs/gallery/snowball-done.png" alt="Snowball done" width="280"></td>
  </tr>
  <tr>
    <td><strong>mars</strong> · Cosmic<br><sub>A blue, cloudy, habitable Mars loses its ocean and air and rusts into the red planet. Done: a dust-storm sweep.</sub></td>
    <td><img src="docs/gallery/mars-mid.png" alt="Mars mid" width="280"></td>
    <td><img src="docs/gallery/mars-done.png" alt="Mars done" width="280"></td>
  </tr>
  <tr>
    <td><strong>pulsar</strong> · Cosmic<br><sub>A neutron star with lighthouse beams that spin faster as tok/s rises. Done: a sharp flash.</sub></td>
    <td><img src="docs/gallery/pulsar-mid.png" alt="Pulsar mid" width="280"></td>
    <td><img src="docs/gallery/pulsar-done.png" alt="Pulsar done" width="280"></td>
  </tr>
  <tr>
    <td><strong>blackhole</strong> · Cosmic<br><sub>An accretion disk and photon ring swell and brighten; a starfield is gravitationally lensed. Done: bipolar jets fire.</sub></td>
    <td><img src="docs/gallery/blackhole-mid.png" alt="Black hole mid" width="280"></td>
    <td><img src="docs/gallery/blackhole-done.png" alt="Black hole done" width="280"></td>
  </tr>
  <tr>
    <td><strong>solar</strong> · Cosmic<br><sub>A miniature orrery: orbit rings are visible from the start and planets lock into place as progress advances. Done: the sun throws flare rays.</sub></td>
    <td><img src="docs/gallery/solar-mid.png" alt="Solar system mid" width="280"></td>
    <td><img src="docs/gallery/solar-done.png" alt="Solar system done" width="280"></td>
  </tr>
  <tr>
    <td><strong>dna</strong> · Cosmic<br><sub>A rotating double helix whose base-pair rungs assemble upward with the token stream. Done: a pulse travels up the helix.</sub></td>
    <td><img src="docs/gallery/dna-mid.png" alt="DNA helix mid" width="280"></td>
    <td><img src="docs/gallery/dna-done.png" alt="DNA helix done" width="280"></td>
  </tr>
  <tr>
    <td><strong>scope</strong> · Playful<br><sub>A CRT phosphor sine whose frequency and amplitude follow tok/s. Progress reveals the trace. Done: a green bezel flash.</sub></td>
    <td><img src="docs/gallery/scope-mid.png" alt="Oscilloscope mid" width="280"></td>
    <td><img src="docs/gallery/scope-done.png" alt="Oscilloscope done" width="280"></td>
  </tr>
  <tr>
    <td><strong>pacman</strong> · Playful<br><sub>Pac-Man eats a ring of pellets, with a ghost running ahead. Done: the last bite clears the board and Pac-Man moves to the centre.</sub></td>
    <td><img src="docs/gallery/pacman-mid.png" alt="Pac-Man mid" width="280"></td>
    <td><img src="docs/gallery/pacman-done.png" alt="Pac-Man done" width="280"></td>
  </tr>
  <tr>
    <td><strong>coffee</strong> · Playful<br><sub>A cup fills with coffee and steam. Done: a heart appears in the foam.</sub></td>
    <td><img src="docs/gallery/coffee-mid.png" alt="Coffee cup mid" width="280"></td>
    <td><img src="docs/gallery/coffee-done.png" alt="Coffee cup done" width="280"></td>
  </tr>
  <tr>
    <td><strong>domino</strong> · Playful<br><sub>A chain of tiles tips over, one by one, as progress advances. Done: an end spark and a slight bounce.</sub></td>
    <td><img src="docs/gallery/domino-mid.png" alt="Dominoes mid" width="280"></td>
    <td><img src="docs/gallery/domino-done.png" alt="Dominoes done" width="280"></td>
  </tr>
  <tr>
    <td><strong>kaleido</strong> · Playful<br><sub>A six-fold pattern of coloured shards blooms with progress. Done: a bright ring bloom locks the jewel.</sub></td>
    <td><img src="docs/gallery/kaleido-mid.png" alt="Kaleidoscope mid" width="280"></td>
    <td><img src="docs/gallery/kaleido-done.png" alt="Kaleidoscope done" width="280"></td>
  </tr>
  <tr>
    <td><strong>origami</strong> · Playful<br><sub>A square of paper folds, step by step, into a crane. Done: the crane lifts and flaps a wing.</sub></td>
    <td><img src="docs/gallery/origami-mid.png" alt="Origami crane mid" width="280"></td>
    <td><img src="docs/gallery/origami-done.png" alt="Origami crane done" width="280"></td>
  </tr>
</table>

On every type, **stop** freezes and dims the scene; **error** is a red flare. All visuals honour `prefers-reduced-motion` (no orbit, no spin, end-states still appear). Labels that would collide or become illegible below ~64px are shortened or hidden (clapperboard, vinyl “TK”, flip-clock “%”).

## API

`Trackers.create(element, options)` returns an instance:

| Method | Purpose |
| --- | --- |
| `.start({ expectedUnits, expectedWords })` | Show the card, start the clock, scramble / animate. Phase starts at `loading` (indeterminate). |
| `.phase('loading' \| 'thinking' \| 'writing')` | Named stages. `writing` ends the indeterminate bar. |
| `.update({ units, tokens, text, rate })` | Feed streamed counts. If you pass `text`, word count is derived. Optional `rate` overrides the displayed tok/s. Fill is `units / expected`, capped at **95%** until `.done()`. |
| `.done()` | Snaps the bar, phase and state to done immediately, then plays the type’s finish. Returns a Promise that resolves when the visual finish ends. |
| `.stop()` | Freeze / dim, amber bar, phase Stopped. |
| `.error(msg?)` | Freeze with a red flare, red bar, phase Error. |
| `.setType(id)` | Swap the visual in place (used by the optional picker). |
| `.setTheme('auto' \| 'nord' \| 'lcars' \| …)` | Restyle. `auto` follows the nearest `[data-theme]`. |
| `.setSize(px)` | Resize the visual to any pixel size (clamped 16–2048). Apps default to 70 and expose a settings slider; the demo defaults to 90. Canvas trackers redraw at `devicePixelRatio`. The Rubik cube is fitted so its orbit, including the diagonal extent of a turn, stays inside the stage. |
| `.destroy()` | Tear down timers, canvases, and DOM. |

Aliases kept for the original Rubik widget: `.setPhase()`, `.setStreamed(text)`, `.complete()`.

Options: `type`, `theme`, `size`, `expectedUnits` (or `expectedWords`), `unitsLabel` (default `"words"`), `picker` (shows a compact type `<select>`), `onTypeChange(id)`, `reducedMotion`.

Also exported: `Trackers.defaultType` (`"rubik"`), `Trackers.types` (metadata, including `group`: `classic` / `cosmic` / `playful`), `Trackers.typeIds`, `Trackers.version`.

### Theming

The widget reads CSS variables already used by the Nord / LCARS local apps (`--bg`, `--text` / `--ink`, `--accent`, `--ok`, `--warn`, `--danger` / `--err`, and so on) and falls back to Nord colours. It sets `data-palette="nord|lcars"` and `data-scheme="dark|light"` on the root `.tk` element.

Compact layout is ~70×70px beside a 9-segment sticker bar, elapsed timer, unit/token counts and tok/s. Below 640px the stack goes vertical and the visual shrinks to 60px.

## Files

```
src/trackers.js       UMD / <script> build (also assigns globalThis.Trackers)
src/trackers.esm.js   ES module entry
src/trackers.css      Layout, bar, Rubik cube, themes
demo/index.html       All types, simulated stream, theme + size toggles
docs/                 Demo-grid screenshots and the Built with Grok badge
docs/gallery/         Per-tracker mid and done crops
index.html            Redirects to the demo (GitHub Pages)
```

Vendored copy used by the local Ollama apps lives at `static/vendor/trackers/` inside each app (h3-t2va, h3-ref2va, text-rewriter).

## License

MIT. Copyright © 2026 wizdroid. See [LICENSE](LICENSE).

https://github.com/wizdroid/tinker-trackers
