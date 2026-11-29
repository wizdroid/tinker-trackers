#!/usr/bin/env python3
"""Capture mid/done grids at 40/90/300/600 in Nord and LCARS, plus a per-tracker gallery."""
import http.server, os, socketserver, threading, shutil

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DOCS = os.path.join(ROOT, "docs")
GALLERY = os.path.join(DOCS, "gallery")
PORT = 19182
os.makedirs(DOCS, exist_ok=True)
os.makedirs(GALLERY, exist_ok=True)

TYPES = ['rubik', 'pangaea', 'snowball', 'mars', 'pulsar', 'blackhole', 'solar', 'dna', 'reel', 'tetris', 'hourglass', 'typewriter', 'flipclock', 'vinyl', 'scope', 'pacman', 'coffee', 'domino', 'kaleido', 'origami']

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)
    def log_message(self, fmt, *args):
        print("[review]", fmt % args)

def crop_cards(page, suffix):
    cards = page.locator("#grid .card")
    n = cards.count()
    for i in range(min(n, len(TYPES))):
        path = os.path.join(GALLERY, f"{TYPES[i]}-{suffix}.png")
        cards.nth(i).screenshot(path=path)
        print("wrote", path)

def main():
    from playwright.sync_api import sync_playwright
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", PORT), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path="/usr/bin/google-chrome",
            args=["--no-sandbox", "--disable-gpu"],
            headless=True,
        )
        page = browser.new_page(viewport={"width": 1600, "height": 1800})
        page.goto(f"http://127.0.0.1:{PORT}/demo/index.html", wait_until="load")
        page.wait_for_function("window.__tinker", timeout=8000)
        themes = [("nord-dark", "nord"), ("lcars-dark", "lcars")]
        sizes = [40, 90, 300, 600]
        for theme, tname in themes:
            page.select_option("#selTheme", theme)
            page.wait_for_timeout(120)
            for size in sizes:
                page.evaluate("window.__tinker.setSize(%d)" % size)
                page.wait_for_timeout(200)
                page.evaluate("window.__tinker.seek(144)")
                page.wait_for_function(
                    'document.querySelector(".tk").getAttribute("data-phase")==="writing"',
                    timeout=8000,
                )
                page.wait_for_timeout(700)
                mid = os.path.join(DOCS, "review", f"demo-grid-{tname}-{size}-mid.png")
                os.makedirs(os.path.dirname(mid), exist_ok=True)
                page.screenshot(path=mid, full_page=True)
                print("wrote", mid)
                if tname == "nord" and size == 90:
                    crop_cards(page, "mid")
                page.click("#btnDone")
                page.wait_for_function(
                    '[...document.querySelectorAll(".tk")].every(e => e.getAttribute("data-state")==="done")',
                    timeout=12000,
                )
                page.wait_for_timeout(900)
                done = os.path.join(DOCS, "review", f"demo-grid-{tname}-{size}-done.png")
                page.screenshot(path=done, full_page=True)
                print("wrote", done)
                if tname == "nord" and size == 90:
                    page.wait_for_function(
                        'document.querySelector(".tk[data-type=rubik]").getAttribute("data-solved")==="1"',
                        timeout=8000,
                    )
                    page.evaluate("""() => {
                      const orbit = document.querySelector('.tk[data-type=rubik] .tk-orbit');
                      if (orbit) {
                        orbit.style.animation = 'none';
                        orbit.style.transform = 'rotateX(-22deg) rotateY(32deg)';
                      }
                    }""")
                    page.wait_for_timeout(200)
                    crop_cards(page, "done")
        # Canonical docs shots: Nord 90 mid/done + alias demo-grid.png, plus compact 40
        page.select_option("#selTheme", "nord-dark")
        page.evaluate("window.__tinker.setSize(90)")
        page.wait_for_timeout(150)
        page.evaluate("window.__tinker.seek(144)")
        page.wait_for_function(
            'document.querySelector(".tk").getAttribute("data-phase")==="writing"',
            timeout=8000,
        )
        page.wait_for_timeout(800)
        page.screenshot(path=os.path.join(DOCS, "demo-grid-mid.png"), full_page=True)
        page.click("#btnDone")
        page.wait_for_function(
            '[...document.querySelectorAll(".tk")].every(e => e.getAttribute("data-state")==="done")',
            timeout=12000,
        )
        page.wait_for_function(
            'document.querySelector(".tk[data-type=rubik]").getAttribute("data-solved")==="1"',
            timeout=10000,
        )
        page.evaluate("""() => {
          const orbit = document.querySelector('.tk[data-type=rubik] .tk-orbit');
          if (orbit) {
            orbit.style.animation = 'none';
            orbit.style.transform = 'rotateX(-22deg) rotateY(32deg)';
          }
        }""")
        page.wait_for_timeout(400)
        done = os.path.join(DOCS, "demo-grid-done.png")
        page.screenshot(path=done, full_page=True)
        shutil.copy(done, os.path.join(DOCS, "demo-grid.png"))
        page.evaluate("window.__tinker.setSize(40)")
        page.wait_for_timeout(250)
        page.screenshot(path=os.path.join(DOCS, "demo-grid-compact.png"), full_page=True)
        page.close()
        browser.close()
    httpd.shutdown()
    print("review shots done")

if __name__ == "__main__":
    main()
