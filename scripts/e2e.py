#!/usr/bin/env python3
"""Admin end-to-end: sign in, add a listing with an uploaded photo, check it on the public site, edit status/featured, check enquiries, delete, reset.
Usage: python3 scripts/e2e.py BASE_URL   (admin password from the E2E_ADMIN_PASSWORD env var, never printed)"""
import sys, re, os
from playwright.sync_api import sync_playwright
base = sys.argv[1].rstrip("/")
import tempfile
from PIL import Image
UPLOAD = os.path.join(tempfile.mkdtemp(), "test-upload.jpg"); Image.new("RGB", (1600, 1000), (120, 140, 160)).save(UPLOAD)
pw = os.environ["E2E_ADMIN_PASSWORD"]
def ok(c, m): print(("PASS " if c else "FAIL ") + m); assert c, m
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome"); ctx = b.new_context(viewport={"width": 1280, "height": 900}, reduced_motion="reduce"); pg = ctx.new_page(); errs = []
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None); pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("dialog", lambda d: d.accept())
    pg.goto(base + "/admin/"); pg.fill("#pw", "wrong-password"); pg.click("button[type=submit]"); pg.wait_for_selector(".form-err:not([hidden])"); ok(True, "wrong password rejected")
    pg.fill("#pw", pw); pg.click("button[type=submit]"); pg.wait_for_selector("table.a-table")
    if pg.locator("table.a-table tbody tr").count() != 9: pg.click("text=Reset demo data"); pg.wait_for_timeout(900)
    ok(pg.locator("table.a-table tbody tr").count() == 9, "signed in, 9 sample listings")
    # public form -> inbox
    pub = ctx.new_page(); pub.goto(base + "/listing/lampwick-court-cobble-yard/"); pub.wait_for_selector("#showing-form")
    pub.fill("#showing-form [name=preferredDate]", "2026-12-20"); pub.fill("#showing-form [name=name]", "Demo Visitor"); pub.fill("#showing-form [name=email]", "visitor@example.com"); pub.fill("#showing-form [name=message]", "E2E <b>test</b> message")
    pub.click("#showing-form button[type=submit]"); pub.wait_for_selector(".form-ok"); ok("nothing was emailed" in pub.inner_text(".form-ok"), "showing request confirmation shown")
    # add listing
    pg.click("text=Add a listing"); pg.fill("#f-title", "E2E Test Home"); pg.fill("#f-street", "Testing Lane"); pg.fill("#f-neighbourhood", "Willowreach"); pg.fill("#f-price", "777000")
    pg.select_option("#f-status", "active"); pg.check("#f-featured"); pg.fill("#f-description", "Line one.\n\nLine two."); pg.fill("#f-features", "Alpha\nBeta")
    pg.set_input_files("#f-up", UPLOAD); pg.wait_for_selector(".photo img"); ok(pg.locator(".photo").count() == 1, "photo uploaded + resized in browser")
    pg.click("text=Create listing"); pg.wait_for_selector("table.a-table"); ok(pg.locator("table.a-table tbody tr").count() == 10, "listing created")
    pg2 = ctx.new_page(); pg2.goto(base + "/listings/"); pg2.wait_for_selector(".card"); ok("E2E Test Home" in pg2.inner_text("#grid"), "new listing visible on public listings page")
    pg2.goto(base + "/listing/testing-lane-willowreach/"); pg2.wait_for_selector("#d-title:has-text('E2E')"); ok("E2E Test Home" in pg2.inner_text("#d-title"), "listing detail page works"); src = pg2.get_attribute("#gallery img", "src"); ok(src.startswith("/media/"), "uploaded photo served from /media/")
    r = pg2.request.get(base + src); ok(r.status == 200 and r.headers.get("content-type", "").startswith("image/"), "media URL returns an image")
    # status + featured toggles
    row = pg.locator("table.a-table tbody tr", has_text="E2E Test Home"); row.locator("select").select_option("sold"); pg.wait_for_timeout(600)
    pg2.goto(base + "/listings/"); pg2.wait_for_selector(".card"); ok("E2E Test Home" not in pg2.inner_text("#grid"), "sold listing hidden by default on public page")
    row.locator("select").select_option("draft"); pg.wait_for_timeout(600); ok(pg2.request.get(base + "/api/listings/testing-lane-willowreach").status == 404, "draft listing is not public")
    # leads
    pg.click("text=Enquiries"); pg.wait_for_selector(".lead"); t = pg.inner_text("main"); ok("Demo Visitor" in t and "showing request" in t.lower(), "showing request appears in inbox"); ok(pg.locator(".lead b").count() == 0, "message rendered as text, not HTML")
    pg.click(".lead >> text=Mark as handled"); pg.wait_for_selector(".lead.done"); pg.click(".lead >> text=Delete"); pg.wait_for_selector("text=No enquiries yet")
    # delete + cleanup
    pg.click("text=Listings"); pg.wait_for_selector("table.a-table"); pg.locator("table.a-table tbody tr", has_text="E2E Test Home").locator("text=Delete").click(); pg.wait_for_timeout(700)
    ok(pg.locator("table.a-table tbody tr").count() == 9, "listing deleted"); ok(pg2.request.get(base + src).status == 404, "its photo was deleted too")
    pg.click("text=Reset demo data"); pg.wait_for_timeout(700); pg.click("text=Sign out"); pg.wait_for_selector("#pw"); ok(pg2.request.get(base + "/api/admin/listings").status == 401, "signed out")
    print("console errors:", errs); b.close()
