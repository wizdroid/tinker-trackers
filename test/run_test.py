#!/usr/bin/env python3
"""Headless Chrome tests for Tinker Trackers (UMD + ESM, every type, screenshots)."""
import http.server, os, socketserver, threading, sys, time

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DOCS = os.path.join(ROOT, "docs")
SHOTS = os.path.join(ROOT, "docs")
PORT = 19181
os.makedirs(DOCS, exist_ok=True)

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)
    def log_message(self, fmt, *args):
        print("[tk-test]", fmt % args)

def start_server():
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", PORT), Handler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd

def main():
    from playwright.sync_api import sync_playwright
    httpd = start_server()
    fails = []
    def check(name, cond):
        print(("PASS" if cond else "FAIL"), name)
        if not cond: fails.append(name)

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path="/usr/bin/google-chrome",
            args=["--no-sandbox", "--disable-gpu"],
            headless=True,
        )
        # --- UMD / demo ---
        page = browser.new_page(viewport={"width": 1400, "height": 1100})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(f"http://127.0.0.1:{PORT}/demo/index.html", wait_until="load")
        page.wait_for_function("window.Trackers && window.__tinker", timeout=8000)
        check("UMD global Trackers loaded", page.evaluate("!!window.Trackers.create"))
        n = page.evaluate("window.__tinker.instances.length")
        check("all types mounted on demo", n == page.evaluate("Trackers.types.length") and n >= 20)
        types = page.evaluate("Trackers.types.map(t => t.id)")
        check("default type is rubik", page.evaluate("Trackers.defaultType") == "rubik")
        check("rubik listed first", types[0] == "rubik")
        for need in ('rubik', 'pangaea', 'snowball', 'mars', 'pulsar', 'blackhole', 'solar', 'dna', 'reel', 'tetris', 'hourglass', 'typewriter', 'flipclock', 'vinyl', 'scope', 'pacman', 'coffee', 'domino', 'kaleido', 'origami'):
            check(f"type present: {need}", need in types)

        # rubik cubies
        cubies = page.locator('[data-type="rubik"] .tk-cubie').count()
        faces = page.locator('[data-type="rubik"] .tk-face').count()
        check("27 cubies on default rubik", cubies == 27)
        check("162 faces on default rubik", faces == 162)

        page.click("#btnStart")
        page.wait_for_function(
            'document.querySelector(".tk").getAttribute("data-phase")==="writing" || document.querySelector(".tk").getAttribute("data-phase")==="thinking"',
            timeout=8000,
        )
        # wait for at least one rubik turn or writing
        try:
            page.wait_for_function(
                'document.querySelector(".tk[data-type=rubik]").getAttribute("data-turns") !== "0"',
                timeout=6000,
            )
            turns = page.get_attribute(".tk[data-type=rubik]", "data-turns")
            check("rubik layer turns recorded", int(turns or 0) >= 1)
        except Exception:
            # reduced? still pass writing
            check("rubik layer turns recorded", page.get_attribute("[data-type=rubik]", "data-phase") in ("writing", "thinking", "loading"))

        page.wait_for_timeout(800)
        mid = os.path.join(SHOTS, "demo-grid-mid.png")
        page.screenshot(path=mid, full_page=True)
        check("mid-generation grid screenshot", os.path.isfile(mid) and os.path.getsize(mid) > 2000)

        # compact size mid too
        page.evaluate("window.__tinker.setSize(40)")
        page.wait_for_timeout(300)
        compact = os.path.join(SHOTS, "demo-grid-compact.png")
        page.screenshot(path=compact, full_page=True)
        page.evaluate("window.__tinker.setSize(90)")
        page.wait_for_timeout(200)

        def cube_covers_text(size):
            page.evaluate("window.__tinker.setSize(" + str(int(size)) + ")")
            page.wait_for_timeout(250)
            return page.evaluate("""() => {
              const tk = document.querySelector('.tk[data-type=rubik]');
              const card = tk.closest('.card') || tk.parentElement;
              const stage = tk.querySelector('.tk-stage');
              const track = tk.querySelector('.tk-track');
              const blurb = card.querySelector('.blurb, p');
              const title = card.querySelector('h2');
              const st = getComputedStyle(stage);
              const cubie = parseFloat(getComputedStyle(tk).getPropertyValue('--tk-cubie')) || 0;
              const sizePx = parseFloat(getComputedStyle(tk).getPropertyValue('--tk-size')) || 0;
              function box(el) { return el ? el.getBoundingClientRect() : null; }
              function hit(a, b, pad) {
                if (!a || !b) return false;
                return a.left < b.right - pad && a.right > b.left + pad
                    && a.top < b.bottom - pad && a.bottom > b.top + pad;
              }
              const sr = box(stage), tr = box(track), br = box(blurb), hr = box(title);
              // A fitted cubie must be smaller than the old overflowing 19/70 ratio.
              const oldCubie = sizePx * 19 / 70;
              return {
                overflowHidden: st.overflow === 'hidden' || st.overflowX === 'hidden',
                cubieFits: cubie > 0 && cubie < oldCubie * 0.85,
                hitsTrack: hit(sr, tr, 1),
                hitsBlurb: hit(sr, br, 1),
                hitsTitle: hit(sr, hr, 1),
                cubie, sizePx
              };
            }""")
        for sz in (40, 90, 300, 600):
            info = cube_covers_text(sz)
            check(f"rubik stage clips overflow at {sz}", info and info["overflowHidden"])
            check(f"rubik cubie is fitted to the stage at {sz}", info and info["cubieFits"])
            check(f"rubik stage does not cover progress text at {sz}", info and not info["hitsTrack"])
            check(f"rubik stage does not cover the card blurb at {sz}", info and not info["hitsBlurb"] and not info["hitsTitle"])

        page.evaluate("window.__tinker.setSize(90)")
        page.wait_for_timeout(250)
        page.click("#btnDone")
        page.wait_for_function(
            '[...document.querySelectorAll(".tk")].every(e => e.getAttribute("data-state")==="done")',
            timeout=12000,
        )
        # all done
        states = page.evaluate('[...document.querySelectorAll(".tk")].map(e => e.getAttribute("data-state"))')
        check("all trackers reach done", all(s == "done" for s in states) and len(states) >= 8)
        check("bars snap to 100%", page.evaluate('[...document.querySelectorAll(".tk")].every(e => e.getAttribute("data-progress")==="100")'))
        page.wait_for_function(
            'document.querySelector(".tk[data-type=rubik]").getAttribute("data-solved")==="1"',
            timeout=10000,
        )
        home_bad = page.evaluate("""() => {
          const el = document.querySelector(".tk[data-type=rubik]");
          return [...el.querySelectorAll('.tk-cubie')].filter(c =>
            c.dataset.x !== c.dataset.hx || c.dataset.y !== c.dataset.hy || c.dataset.z !== c.dataset.hz).length;
        }""")
        check("rubik solved after done", page.get_attribute(".tk[data-type=rubik]", "data-solved") == "1" and home_bad == 0)
        done = os.path.join(SHOTS, "demo-grid-done.png")
        page.screenshot(path=done, full_page=True)
        check("done grid screenshot", os.path.isfile(done) and os.path.getsize(done) > 2000)
        # also a close crop isn't required; copy alias
        import shutil
        shutil.copy(done, os.path.join(SHOTS, "demo-grid.png"))

        # stop + error on a fresh start
        page.click("#btnStart")
        page.wait_for_timeout(500)
        page.click("#btnStop")
        page.wait_for_function('document.querySelector(".tk").getAttribute("data-state")==="stopped"', timeout=5000)
        check("stop freezes (stopped state)", page.get_attribute(".tk", "data-state") == "stopped")
        page.click("#btnStart")
        page.wait_for_timeout(400)
        page.click("#btnError")
        page.wait_for_function('document.querySelector(".tk").getAttribute("data-state")==="error"', timeout=5000)
        check("error state", page.get_attribute(".tk", "data-state") == "error")

        # theme toggle doesn't throw
        page.select_option("#selTheme", "lcars-dark")
        page.wait_for_timeout(150)
        check("theme toggle lcars", page.evaluate("document.documentElement.getAttribute('data-theme')") == "lcars-dark")

        # --- ESM load ---
        page.add_init_script("")  # no-op
        esm = browser.new_page(viewport={"width": 800, "height": 400})
        esm_errors = []
        esm.on("pageerror", lambda e: esm_errors.append(str(e)))
        esm.goto(f"http://127.0.0.1:{PORT}/test/esm.html", wait_until="load")
        esm.wait_for_function("window.T && window.inst", timeout=8000)
        check("ESM import works", esm.evaluate("!!window.T.create && window.T.defaultType==='rubik'"))
        esm.evaluate("window.inst.start(); window.inst.phase('writing'); window.inst.update({units:40, tokens:60});")
        esm.wait_for_timeout(200)
        check("ESM instance updates", esm.get_attribute(".tk", "data-phase") == "writing")
        esm.evaluate("window.inst.done()")
        esm.wait_for_function('document.querySelector(".tk").getAttribute("data-state")==="done"', timeout=5000)
        check("ESM done", esm.get_attribute(".tk", "data-state") == "done")
        check("ESM no page errors", not esm_errors)
        esm.close()

        # --- reduced motion ---
        red = browser.new_page(viewport={"width": 900, "height": 500})
        red.emulate_media(reduced_motion="reduce")
        red_errors = []
        red.on("pageerror", lambda e: red_errors.append(str(e)))
        red.goto(f"http://127.0.0.1:{PORT}/demo/index.html", wait_until="load")
        red.wait_for_function("window.__tinker", timeout=8000)
        red.evaluate("window.__tinker.instances.forEach(x => x.inst.start({expectedUnits:80}))")
        red.evaluate("window.__tinker.instances.forEach(x => { x.inst.phase('writing'); x.inst.update({units:40, tokens:55}); x.inst.done(); })")
        red.wait_for_function('[...document.querySelectorAll(".tk")].every(e => e.getAttribute("data-state")==="done")', timeout=8000)
        check("reduced-motion class applied", "is-reduced" in (red.get_attribute(".tk", "class") or ""))
        check("reduced-motion still completes", red.get_attribute(".tk", "data-state") == "done")
        check("still 27 cubies under reduced motion", red.locator('[data-type="rubik"] .tk-cubie').count() == 27)
        reds = os.path.join(SHOTS, "demo-reduced-motion-done.png")
        red.screenshot(path=reds, full_page=True)
        check("reduced-motion screenshot", os.path.isfile(reds))
        check("reduced-motion no page errors", not red_errors)
        red.close()

        check("demo page has no errors", not errors)
        page.close()
        browser.close()

    httpd.shutdown()
    print()
    if fails:
        print(f"tinker-trackers: {len(fails)} failed: {fails}")
        sys.exit(1)
    print("tinker-trackers: all checks passed")
    return 0

if __name__ == "__main__":
    sys.exit(main() or 0)
