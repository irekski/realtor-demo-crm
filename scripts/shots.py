#!/usr/bin/env python3
"""Screenshots + sanity checks. Usage: python3 scripts/shots.py BASE_URL OUT_DIR [--motion]
Scrolls each page so reveal animations have played, captures console/CSP errors and horizontal overflow."""
import sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
motion = "--motion" in sys.argv
pages = [("home", "/"), ("listings", "/listings/"), ("listing-detail", "/listing/lampwick-court-cobble-yard/"), ("about", "/about/"), ("neighbourhoods", "/neighbourhoods/"), ("sell", "/sell/"), ("contact", "/contact/")]
if "--all" not in sys.argv: pages = pages[:3]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    for w, h in ((1280, 800), (390, 844)):
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, reduced_motion="no-preference" if motion else "reduce")
        pg = ctx.new_page(); errs = []
        pg.on("console", lambda m: errs.append(m.text) if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e: errs.append(str(e)))
        for name, path in pages:
            pg.goto(base + path, wait_until="networkidle")
            H = pg.evaluate("document.documentElement.scrollHeight")
            for y in range(0, H, 500): pg.evaluate(f"scrollTo(0,{y})"); pg.wait_for_timeout(80)
            pg.wait_for_timeout(1600); pg.evaluate("scrollTo(0,0)"); pg.wait_for_timeout(300)
            ov = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
            f = f"{out}/{name}-{w}.png"; pg.screenshot(path=f, full_page=True)
            print(f, "overflow", ov)
        print(w, "console issues:", errs[:6]); ctx.close()
    b.close()
