#!/usr/bin/env python3
"""WCAG 2.x contrast check for every text/background and UI pair used by the Larchmere demo. Exit 1 on any failure."""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from palette import ratio
P, SAND, SAND2, INK, INK2, CLAY, CLAYDK, SPR, ONS2, OCH, W = "#F4EFE6", "#EAE2D3", "#DDD2BE", "#1D1A17", "#4A433B", "#9E3F26", "#7E3019", "#1F3A30", "#C9CFC4", "#E9C27A", "#FFFFFF"
# (use, fg, bg, kind)  text >= 4.5, large/ui >= 3
pairs = [
 ("Body ink on paper", INK, P, "text"), ("Body ink on sand", INK, SAND, "text"), ("Body ink on white", INK, W, "text"),
 ("Secondary text on paper", INK2, P, "text"), ("Secondary text on sand", INK2, SAND, "text"), ("Secondary text on white", INK2, W, "text"),
 ("Links / accent (clay) on paper", CLAY, P, "text"), ("Links / accent (clay) on sand", CLAY, SAND, "text"), ("Clay on white (panels)", CLAY, W, "text"),
 ("Link hover (dark clay) on paper", CLAYDK, P, "text"),
 ("Clay button: white on clay", W, CLAY, "text"), ("Clay button hover: white on dark clay", W, CLAYDK, "text"), ("Dark button: paper on ink", P, INK, "text"),
 ("Featured tag: white on clay", W, CLAY, "text"), ("Conditional tag: ink on ochre", INK, OCH, "text"), ("Sold tag: paper on ink", P, INK, "text"), ("Status tag: ink on paper", INK, P, "text"),
 ("Dark band text: paper on spruce", P, SPR, "text"), ("Dark band secondary on spruce", ONS2, SPR, "text"), ("Dark band accent (ochre) on spruce", OCH, SPR, "text"),
 ("Dark band button: ink on paper", INK, P, "text"), ("Dark band button hover: ink on ochre", INK, OCH, "text"),
 ("Footer text on ink", "#E8E1D4", INK, "text"), ("Footer muted on ink", "#C7BFAF", INK, "text"), ("Demo ribbon on ink", "#E8E1D4", INK, "text"),
 ("Form success text", "#14281F", "#E3EBDD", "text"), ("Form error text", "#5E2010", "#F6E1D9", "text"),
 ("Admin danger button text", "#8A1C0F", W, "text"), ("Admin danger hover: white on dark red", W, "#8A1C0F", "text"), ("Toast white on ink", W, INK, "text"), ("Admin error toast", W, "#8A1C0F", "text"),
 ("Lightbox white on near-black", W, "#14120F", "text"), ("Calculator output: ochre on spruce", OCH, SPR, "text"),
 ("Form field border (ink-2) vs white", INK2, W, "ui"), ("Focus ring (clay) vs paper", CLAY, P, "ui"), ("Focus ring (ochre) vs spruce", OCH, SPR, "ui"),
 ("Hairline rules/ink borders vs paper", INK, P, "ui"), ("Calc slider ochre vs spruce", OCH, SPR, "ui"),
]
fail = 0
print(f"{'Pair':50s} {'ratio':>6s}  need  result")
for n, f, b, k in pairs:
    r = ratio(f, b); need = 4.5 if k == "text" else 3.0; ok = r >= need; fail += not ok
    print(f"{n:50s} {r:6.2f}  {need:<4}  {'PASS' if ok else 'FAIL'}")
print(f"\n{len(pairs)} pairs, {fail} failing"); sys.exit(1 if fail else 0)
