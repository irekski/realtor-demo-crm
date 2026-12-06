#!/usr/bin/env python3
"""Reduced-motion check: everything visible and static. Usage: python3 scripts/check_motion.py BASE_URL"""
import sys
from playwright.sync_api import sync_playwright
base = sys.argv[1].rstrip("/")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    for rm in ("reduce", "no-preference"):
        ctx = b.new_context(viewport={"width": 1280, "height": 800}, reduced_motion=rm); pg = ctx.new_page(); pg.goto(base + "/", wait_until="networkidle"); pg.wait_for_timeout(1500)
        r = pg.evaluate("""()=>{const q=s=>[...document.querySelectorAll(s)];
          const hidden=q('[data-reveal]').filter(e=>{const c=getComputedStyle(e);return +c.opacity<1||c.transform!=='none'});
          const words=q('.hero h1 .w>span').filter(e=>getComputedStyle(e).transform!=='none');
          const anim=document.getAnimations().filter(a=>a.playState==='running').length;
          const bar=getComputedStyle(document.querySelector('.progress')).display;
          return {revealPending:hidden.length,heroWordsOffset:words.length,runningAnimations:anim,progressDisplay:bar}}""")
        print(rm, r)
        ctx.close()
    b.close()
