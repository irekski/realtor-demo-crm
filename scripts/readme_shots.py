#!/usr/bin/env python3
"""README screenshots from a local dev run. Usage: E2E_ADMIN_PASSWORD=... python3 scripts/readme_shots.py BASE_URL docs"""
import sys, os
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    pg = b.new_context(viewport={"width": 1280, "height": 800}, reduced_motion="reduce").new_page()
    for name, path in (("home", "/"), ("listings", "/listings/"), ("listing", "/listing/lampwick-court-cobble-yard/")):
        pg.goto(base + path, wait_until="networkidle"); pg.wait_for_timeout(800); pg.screenshot(path=f"{out}/{name}.png")
    pg.goto(base + "/admin/", wait_until="load"); pg.wait_for_selector("#pw")
    pg.fill("input[type=password]", os.environ["E2E_ADMIN_PASSWORD"]); pg.keyboard.press("Enter"); pg.wait_for_timeout(1500)
    pg.screenshot(path=f"{out}/admin.png")
    b.close()
