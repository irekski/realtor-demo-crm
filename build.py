#!/usr/bin/env python3
"""Assembles the static pages of the Larchmere Realty demo into site/ (generated; edit src/ and this file, not site/)."""
import json, math, os, random, shutil, html

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC, OUT = f"{ROOT}/src", f"{ROOT}/site"
BASE = os.environ.get("SITE_BASE", "http://localhost:8787")
BIZ, AGENT, PHONE, PHONE_TEL, EMAIL = "Larchmere Realty", "Tamsin Rivard", "555-010-0142", "+15550100142", "tamsin@example.com"

LOGO = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 29V15a11 11 0 0 1 22 0v14M5 29h22M16 4v25M5 16h22"/></svg>'
ARROW = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 10h13m-5-5 5 5-5 5"/></svg>'
NAV = [("/listings/", "Listings"), ("/neighbourhoods/", "Neighbourhoods"), ("/sell/", "Selling"), ("/about/", "About"), ("/contact/", "Contact")]
NBH = ["Cobble Yard", "Willowreach", "Foundry Row", "Thornwick Village", "Northmere", "Merrow Heights", "Saltwharf", "Fernmoor"]

def head(title, desc, path, extra="", og="/img/craftsman-1600.webp", robots=True):
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">
<meta name="robots" content="noindex, nofollow, noarchive">
<meta name="theme-color" content="#F4EFE6">
<link rel="canonical" href="{BASE}{path}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website"><meta property="og:site_name" content="{BIZ} (demo)">
<meta property="og:title" content="{html.escape(title)}"><meta property="og:description" content="{html.escape(desc)}"><meta property="og:image" content="{BASE}{og}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/fonts/InstrumentSerif.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/SchibstedGrotesk.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/site.css?v=1">
<script src="/js/boot.js"></script>
{extra}</head>
'''

def header(cur=""):
    links = "".join(f'<a href="{h}"{" aria-current=\"page\"" if h == cur else ""}>{t}</a>' for h, t in NAV)
    return f'''<body{{BODYATTR}}>
<a class="skip" href="#main">Skip to content</a>
<div class="progress" aria-hidden="true"><i></i></div>
<div class="demo-ribbon">Demo website: {BIZ} and everything on it is fictional.</div>
<header class="hdr"><div class="wrap">
<a class="brand" href="/" aria-label="{BIZ}, home">{LOGO}<div><span>Larchmere</span><small>Realty · Wrenfield</small></div></a>
<button class="burger" type="button" aria-expanded="false" aria-controls="nav">Menu</button>
<nav class="nav" id="nav" aria-label="Main">{links}<a class="tel" href="tel:{PHONE_TEL}">{PHONE}</a></nav>
</div></header>
<main id="main">
'''

def footer():
    nb = "".join(f'<li><a href="/neighbourhoods/#{n.lower().replace(" ","-").replace("é","e")}">{n}</a></li>' for n in NBH[:5])
    return f'''</main>
<footer class="ftr"><div class="wrap">
<div class="ftr-grid">
<div class="big"><span class="wm">Larchmere</span><p>{BIZ}, Brokerage<br><small>A fictional brokerage for a demo website. Homes, prices, people and reviews on this site are invented.</small></p></div>
<div><h4>Explore</h4><ul><li><a href="/listings/">All listings</a></li><li><a href="/sell/">Sell with Tamsin</a></li><li><a href="/neighbourhoods/">Neighbourhood guides</a></li><li><a href="/about/">About</a></li></ul></div>
<div><h4>Areas</h4><ul>{nb}</ul></div>
<div><h4>Talk to me</h4><ul><li><a href="tel:{PHONE_TEL}">{PHONE}</a></li><li><a href="mailto:{EMAIL}">{EMAIL}</a></li><li>Mon–Sat, 8 am–7 pm</li><li><a href="/contact/">Book a showing</a></li></ul></div>
</div>
<div class="ftr-base"><span>© 2026 {BIZ} (fictional). Preview only; not indexed.</span><span>Demo site · <a href="/admin/">Agent sign-in</a> · <a href="/CREDITS.txt">Photo credits</a></span></div>
</div></footer>
<script src="/js/site.js?v=1" defer></script>
{{SCRIPTS}}</body></html>
'''

def page(path, title, desc, body, cur="", scripts=(), extra="", bodyattr="", og="/img/craftsman-1600.webp"):
    out = head(title, desc, path, extra, og) + header(cur).replace("{BODYATTR}", bodyattr) + body + footer().replace("{SCRIPTS}", "".join(f'<script src="/js/{s}?v=1" defer></script>' for s in scripts))
    d = os.path.join(OUT, path.strip("/")); os.makedirs(d, exist_ok=True)
    open(os.path.join(d, "index.html"), "w").write(out)

def field(label, name, typ="text", req=False, opt=False, ac="", extra=""):
    r = " required" if req else ""
    o = ' <span class="opt">(optional)</span>' if opt else ""
    a = f' autocomplete="{ac}"' if ac else ""
    return f'<div class="field"><label for="{name}-{{id}}">{label}{o}</label><input id="{name}-{{id}}" name="{name}" type="{typ}"{r}{a} {extra}></div>'

def lead_form(kind, fid, button, ok, fields_html, hidden=""):
    return f'''<form data-lead="{kind}" data-ok="{html.escape(ok)}" novalidate-off id="{fid}">
<div class="form-msg" aria-live="polite"></div>{hidden}
{fields_html.replace("{id}", fid)}
<div class="hp" aria-hidden="true"><label>Leave this empty <input name="website" tabindex="-1" autocomplete="off"></label></div>
<button class="btn clay" type="submit">{button} {ARROW}</button>
<p class="demo-note">Demo form: please don’t enter real personal details. Nothing is emailed; it lands in a demo inbox.</p>
</form>'''.replace(' novalidate-off', '')

NAME_EMAIL_PHONE = (field("Your name", "name", req=True, ac="name") + '<div class="row2">' + field("Email", "email", "email", req=True, ac="email") + field("Phone", "phone", "tel", opt=True, ac="tel") + '</div>')

def ld_agent(url_path="/"):
    return '<script type="application/ld+json">' + json.dumps({
        "@context": "https://schema.org", "@type": "RealEstateAgent", "name": BIZ + " (fictional demo)", "url": BASE + url_path,
        "image": BASE + "/img/craftsman-1600.webp", "telephone": PHONE, "email": EMAIL, "priceRange": "$$",
        "address": {"@type": "PostalAddress", "addressLocality": "Wrenfield", "addressRegion": "ZZ", "addressCountry": "CA"},
        "areaServed": [{"@type": "City", "name": "Wrenfield"}, {"@type": "Place", "name": "Thornwick Village"}, {"@type": "Place", "name": "Northmere"}],
        "employee": {"@type": "Person", "name": AGENT, "jobTitle": "Sales representative (fictional)"},
        "description": "Fictional demo website for a small Wrenfield real estate practice.",
        "openingHoursSpecification": [{"@type": "OpeningHoursSpecification", "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], "opens": "08:00", "closes": "19:00"}],
    }, ensure_ascii=False) + '</script>\n'

# ---------------------------------------------------------------- HOME
def home():
    mq = "".join(f"<li>{n}</li>" for n in NBH)
    body = f'''
<section class="hero"><div class="wrap">
<div class="hero-grid">
<div>
<p class="eyebrow"><b>{AGENT}</b> Residential real estate · Wrenfield</p>
<h1 data-split>A calmer way to <em>buy and sell</em> a home here.</h1>
<p class="lede">One agent, a short list of homes, and straight answers. I’d rather show you four good houses than forty maybes.</p>
</div>
<div class="hero-art"><div class="sun" aria-hidden="true"></div>
<div class="arch" data-reveal="mask"><img data-parallax src="/img/craftsman-800.webp" srcset="/img/craftsman-800.webp 800w, /img/craftsman-1600.webp 1600w" sizes="(min-width:56rem) 36vw, 90vw" alt="A 1920s craftsman bungalow with a deep porch, autumn trees behind" width="1600" height="1067" fetchpriority="high"></div>
<a class="stamp" href="/listings/">New this week<b>See the homes</b></a></div>
</div>
<form class="search" action="/listings/" method="get" role="search" aria-label="Search homes">
<label>Where<select id="s-n" name="n"><option value="">Anywhere I serve</option></select></label>
<label>Type<select name="t"><option value="">Any home</option><option>House</option><option>Condo</option><option>Townhome</option><option>Cottage</option></select></label>
<label>Up to<select name="max"><option value="">Any price</option><option value="500000">$500,000</option><option value="750000">$750,000</option><option value="1000000">$1,000,000</option><option value="1250000">$1,250,000</option><option value="1500000">$1,500,000</option></select></label>
<label>Bedrooms<select name="beds"><option value="">Any</option><option value="2">2+</option><option value="3">3+</option><option value="4">4+</option></select></label>
<div class="go"><button class="btn clay" type="submit">See homes {ARROW}</button></div>
</form>
</div></section>
<div class="marquee" aria-label="Areas served"><div class="marquee-track"><ul>{mq}</ul><ul aria-hidden="true">{mq}</ul></div></div>

<section class="sec" id="featured-sec"><div class="wrap">
<div class="sec-head split"><div><p class="eyebrow"><b>01</b> On the market</p><h2 data-reveal>Featured <em>homes</em></h2></div>
<p data-reveal data-d="1">A handful I’m proud to show right now. <span id="n-active">Several</span> homes are active; the full list has filters and sorting.</p></div>
<div class="feat-grid" id="featured" aria-busy="true" aria-live="polite"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div>
<noscript><p>The home list loads with JavaScript. Please enable it to browse the demo listings.</p></noscript>
<p data-reveal style="margin-top:2.5rem"><a class="link-arrow" href="/listings/">All listings {ARROW}</a></p>
</div></section>

<section class="sec band-dark"><div class="wrap">
<div class="sec-head"><p class="eyebrow"><b>02</b> How it works</p><h2 data-reveal>Fewer showings. <em>Better</em> ones.</h2></div>
<div class="steps">
<article data-reveal><span class="n">i.</span><h3>We start with your week</h3><p>Before any listing, we talk about commute, school, noise, budget and the one thing you won’t compromise on. That conversation is the search.</p></article>
<article data-reveal data-d="1"><span class="n">ii.</span><h3>I show you the real numbers</h3><p>Recent sales nearby, what the roof and furnace cost to replace, what the condo fund looks like. If a home is overpriced I’ll say so and tell you why.</p></article>
<article data-reveal data-d="2"><span class="n">iii.</span><h3>I stay until the keys change hands</h3><p>Offers, inspections, lawyers, movers. One phone number the whole way, answered by me.</p></article>
</div></div></section>

<section class="sec"><div class="wrap">
<div class="sec-head split"><div><p class="eyebrow"><b>03</b> Where I work</p><h2 data-reveal>Eight neighbourhoods, <em>known well</em></h2></div>
<p data-reveal data-d="1">I’d rather know a few places deeply than claim the whole city. Here is what it’s like to live in each.</p></div>
<ul class="nb-list" data-reveal>
<li><a href="/neighbourhoods/#cobble-yard"><h3>Cobble Yard</h3><span class="arr" aria-hidden="true">→</span><p>River-side streets, porches, a main street you walk to.</p></a></li>
<li><a href="/neighbourhoods/#willowreach"><h3>Willowreach</h3><span class="arr" aria-hidden="true">→</span><p>Infill and character homes near the river path and the shops on Market Row.</p></a></li>
<li><a href="/neighbourhoods/#thornwick-village"><h3>Thornwick Village</h3><span class="arr" aria-hidden="true">→</span><p>Village life on the river, with real lots and a bit of quiet.</p></a></li>
<li><a href="/neighbourhoods/#fernmoor"><h3>Fernmoor</h3><span class="arr" aria-hidden="true">→</span><p>Trees, trails and a short drive to the city.</p></a></li>
</ul>
<p data-reveal style="margin-top:2rem"><a class="link-arrow" href="/neighbourhoods/">All eight guides {ARROW}</a></p>
</div></section>

<section class="sec band-sand"><div class="wrap">
<div class="sec-head"><p class="eyebrow"><b>04</b> Kind words</p><h2 data-reveal>What clients <em>say</em></h2></div>
<div class="quotes">
<figure class="quote" data-reveal><p>“She told us to skip the house we were in love with, and she was right. Then she found us the one we actually live in.”</p><cite>Priya &amp; Marc · bought in Willowreach</cite></figure>
<figure class="quote" data-reveal data-d="1"><p>“Three offers in nine days, and I never once had to chase an update. It was almost suspiciously calm.”</p><cite>Denise L. · sold in Northmere</cite></figure>
<figure class="quote" data-reveal data-d="2"><p>“First-time buyers with a thin budget. Tamsin never made us feel small, and never let us overpay.”</p><cite>Jonah &amp; Aïcha · bought in Foundry Row</cite></figure>
</div>
<p class="demo-note" style="margin-top:2rem">Sample testimonials for a demo site.</p>
</div></section>

<section class="sec"><div class="wrap"><div class="cta">
<div><p class="eyebrow"><b>05</b> Selling?</p><h2 data-reveal style="margin-top:1rem">Curious what your home is <em>worth?</em></h2></div>
<div class="btns" data-reveal data-d="1"><a class="btn clay" href="/sell/#evaluation">Get a home evaluation {ARROW}</a><a class="btn ghost" href="/contact/">Say hello</a></div>
</div></div></section>
'''
    # CSP forbids style attributes; swap the few inline ones for classes
    body = body.replace(' style="margin-top:2.5rem"', ' class="mt-l"').replace(' style="margin-top:2rem"', ' class="mt-m"').replace(' style="margin-top:1rem"', ' class="mt-s"')
    body = body.replace('<p data-reveal class="mt-l">', '<p class="mt-l" data-reveal>').replace('<p data-reveal class="mt-m">', '<p class="mt-m" data-reveal>')
    body = body.replace('<p class="demo-note" class="mt-m">', '<p class="demo-note mt-m">').replace('<h2 data-reveal class="mt-s">', '<h2 class="mt-s" data-reveal>')
    page("/", f"{BIZ} | Wrenfield homes (fictional demo)", "A calmer way to buy and sell a home in Wrenfield. Fictional demo site: sample listings, guides and an admin demo.", body, scripts=["home.js"], extra=ld_agent("/"))

# ---------------------------------------------------------------- LISTINGS
def listings():
    body = f'''
<section class="page-head"><div class="wrap"><p class="eyebrow"><b>Listings</b> Wrenfield</p>
<h1 data-split>Homes <em>to look at</em></h1>
<p class="lede" data-reveal>Filter by area, type, price and bedrooms. Sold homes are tucked away unless you want to see how they went.</p></div></section>
<form class="filters" aria-label="Filter listings"><div class="wrap">
<label>Neighbourhood<select id="f-n"><option value="">All</option></select></label>
<label>Type<select id="f-t"><option value="">Any</option><option>House</option><option>Condo</option><option>Townhome</option><option>Cottage</option></select></label>
<label>Max price<select id="f-max"><option value="">Any</option><option value="500000">$500,000</option><option value="750000">$750,000</option><option value="1000000">$1,000,000</option><option value="1250000">$1,250,000</option><option value="1500000">$1,500,000</option></select></label>
<label>Bedrooms<select id="f-beds"><option value="">Any</option><option value="2">2+</option><option value="3">3+</option><option value="4">4+</option></select></label>
<label>Sort<select id="f-sort"><option value="new">Newest</option><option value="price-asc">Price, low to high</option><option value="price-desc">Price, high to low</option><option value="beds">Most bedrooms</option></select></label>
<label class="chk"><input type="checkbox" id="f-sold"> Include sold</label>
<button type="button" class="btn ghost sm" id="f-reset">Reset</button>
</div></form>
<section class="sec tight"><div class="wrap">
<div class="count" id="count" aria-live="polite"></div>
<div class="card-grid" id="grid" aria-busy="true"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div>
<noscript><p>The listings load with JavaScript. Please enable it to browse the demo listings.</p></noscript>
</div></section>
'''
    page("/listings/", f"Listings | {BIZ} (demo)", "Browse sample homes for sale in Wrenfield. Filter by neighbourhood, type, price and bedrooms. Fictional demo listings.", body, cur="/listings/", scripts=["listings.js"])

# ---------------------------------------------------------------- LISTING DETAIL (template; Worker injects meta + JSON-LD per listing)
def listing_detail():
    body = f'''
<div id="detail" aria-busy="true">
<div class="wrap"><nav class="crumbs" id="d-crumb" aria-label="Breadcrumb"></nav>
<div class="d-head"><div><div id="d-badges"></div><h1 id="d-title" class="mt-s">Loading…</h1></div><div class="price" id="d-price"></div><p class="tagline" id="d-tag"></p></div>
<div class="gallery" id="gallery" aria-label="Photos"></div></div>
<div class="wrap d-body">
<div>
<section class="desc" aria-labelledby="h-about"><h2 id="h-about">About this home</h2><div id="d-desc"></div></section>
<section class="blk" aria-labelledby="h-facts" data-reveal><h2 id="h-facts">Key facts</h2><dl class="facts-table" id="d-facts"></dl></section>
<section class="blk" id="feat-sec" aria-labelledby="h-feat" data-reveal><h2 id="h-feat">What’s special</h2><ul class="ticks" id="d-feat"></ul></section>
<section class="calc blk" aria-labelledby="h-calc" data-reveal><h2 id="h-calc">What would it cost <em>monthly?</em></h2>
<div class="calc-grid"><div>
<div class="f"><label for="c-price">Price</label><input id="c-price" type="number" min="50000" step="1000" inputmode="numeric"></div>
<div class="f"><label for="c-down">Down payment <output id="c-down-v"></output></label><input id="c-down" type="range" min="5" max="60" step="1" value="20"></div>
<div class="f"><label for="c-rate">Interest rate <output id="c-rate-v"></output></label><input id="c-rate" type="range" min="2" max="9" step="0.05" value="4.79"></div>
<div class="f"><label for="c-am">Amortization</label><select id="c-am"><option value="15">15 years</option><option value="20">20 years</option><option value="25" selected>25 years</option><option value="30">30 years</option></select></div>
</div><div class="out"><div class="eyebrow">Mortgage payment, monthly</div><div class="big" id="c-pay" aria-live="polite">$0</div>
<dl><dt>Mortgage amount</dt><dd id="c-loan"></dd><dt>Property tax</dt><dd id="c-tax"></dd><dt>Condo fee</dt><dd id="c-fee"></dd><dt><b>Monthly total</b></dt><dd><b id="c-total"></b></dd></dl>
<div class="bar" aria-hidden="true"><i id="c-b1"></i><i id="c-b2"></i></div>
<p class="small">Estimate only. Uses semi-annual compounding, like Canadian fixed-rate mortgages. <span id="c-ins" hidden>With under 20% down, mortgage default insurance applies and isn’t included here.</span> Rates shown are examples, not an offer.</p></div></div></section>
</div>
<aside class="aside" aria-labelledby="aside-h"><div class="panel"><h2 id="aside-h">Book a showing</h2><p id="aside-note">Pick a day that works; I’ll confirm by the next morning.</p>
{lead_form("showing", "showing-form", "Request a showing", "I’ll confirm a time soon.",
  field("Preferred date", "preferredDate", "date", req=True) + '<div class="field"><label for="preferredTime-{id}">Time of day</label><select id="preferredTime-{id}" name="preferredTime"><option>Morning</option><option>Afternoon</option><option>Evening</option></select></div>' + NAME_EMAIL_PHONE + '<div class="field"><label for="message-{id}">Anything I should know? <span class="opt">(optional)</span></label><textarea id="message-{id}" name="message" maxlength="1000"></textarea></div>',
  '<input type="hidden" name="listing"><input type="hidden" name="listingTitle">')}
</div></aside>
</div>
<section class="sec band-sand"><div class="wrap"><div class="sec-head"><p class="eyebrow"><b>More</b> Nearby and similar</p><h2>You might also <em>like</em></h2></div><div class="card-grid" id="more"></div></div></section>
</div>
<dialog class="lightbox" id="lightbox" aria-label="Photo viewer"><div class="lb"><img alt=""><div class="bar"><span class="cap" aria-live="polite"></span><span><button type="button" class="prev">Previous</button> <button type="button" class="next">Next</button> <button type="button" class="close">Close</button></span></div></div></dialog>
<noscript><div class="wrap"><p>This page needs JavaScript to show the listing. <a href="/listings/">Back to listings</a>.</p></div></noscript>
'''
    body = body.replace('<h1 id="d-title" class="mt-s">', '<h1 id="d-title" class="mt-s">')
    page("/listing/", f"Listing | {BIZ} (demo)", "Fictional demo listing in Wrenfield.", body, cur="/listings/", scripts=["detail.js"])

# ---------------------------------------------------------------- ABOUT
def about():
    body = f'''
<section class="page-head"><div class="wrap"><p class="eyebrow"><b>About</b> {AGENT}</p>
<h1 data-split>Hello, I’m <em>Tamsin.</em></h1></div></section>
<section class="sec tight"><div class="wrap two">
<div><div class="portrait arch" data-reveal="mask" role="img" aria-label="Placeholder portrait: the initials T R"><span>T<small>Portrait placeholder · demo</small></span></div></div>
<div class="prose">
<p class="lede-l" data-reveal>I grew up in a house with a porch, in a city that kept hiding its best streets. I’ve spent the years since showing people where those streets are.</p>
<p data-reveal>I’m a one-person practice, which is the point. You get me at the first call, at the showing at 8 pm, and at the lawyer’s office. Behind me is a small bench I trust: an inspector who explains things in plain words, a stager who owns a lot of lamps, a mortgage broker who answers texts.</p>
<p data-reveal>I work across Wrenfield and the villages around it. I keep my client list short enough to remember everyone’s kids’ names.</p>
<ol class="values" data-reveal>
<li><b>Say the quiet part</b><span>If a house has a problem, you’ll hear it from me before you hear it from the inspector.</span></li>
<li><b>Price it honestly</b><span>An overpriced home sits and loses. I’ll show you the comparables, not a wish.</span></li>
<li><b>Be reachable</b><span>One number. I call back the same day, including Saturdays.</span></li>
</ol>
</div></div></section>
<section class="sec band-dark"><div class="wrap">
<div class="stats on-dark" data-reveal>
<div><b data-count="9" data-suffix=" days">9 days</b><span>typical time to a firm offer on my last twelve sales</span></div>
<div><b data-count="12">12</b><span>homes sold last year; I keep a small book</span></div>
<div><b data-count="1">1</b><span>phone number, and I answer it</span></div>
</div>
<p class="demo-note mt-m on-dark">Demo figures for a fictional agent.</p>
</div></section>
<section class="sec"><div class="wrap"><div class="cta"><div><h2 data-reveal>Let’s have a <em>coffee,</em> not a pitch.</h2></div><div class="btns"><a class="btn clay" href="/contact/">Get in touch {ARROW}</a></div></div></div></section>
'''
    body = body.replace('<p class="demo-note mt-m on-dark">', '<p class="demo-note mt-m dim">')
    page("/about/", f"About {AGENT} | {BIZ} (demo)", "Meet Tamsin Rivard, a fictional one-person real estate practice serving Wrenfield. Demo site.", body, cur="/about/", extra=ld_agent("/about/"), og="/img/farmhouse-1600.webp")

# ---------------------------------------------------------------- NEIGHBOURHOODS
def contour(seed, n=9):
    rnd = random.Random(seed); ph = [rnd.uniform(0, 6.28) for _ in range(3)]; paths = []
    for k in range(n):
        y0 = 12 + k * (76 / n); pts = []
        for x in range(0, 101, 4):
            y = y0 + 6 * math.sin(x / 13 + ph[0] + k * .35) + 4 * math.sin(x / 7 + ph[1]) * (1 - k / n) + 3 * math.cos(x / 21 + ph[2])
            pts.append(f"{x},{y:.1f}")
        paths.append(f'<polyline points="{" ".join(pts)}" fill="none" stroke="#4A433B" stroke-opacity="{.25 + .05 * (k % 3)}" stroke-width=".35"/>')
    cx, cy = rnd.randint(30, 70), rnd.randint(35, 60)
    street = f'<path d="M{rnd.randint(0,20)} {rnd.randint(70,90)} Q{cx} {cy+20} {cx+10} {cy} T100 {rnd.randint(10,40)}" fill="none" stroke="#9E3F26" stroke-width=".9"/><circle cx="{cx+10}" cy="{cy}" r="2.2" fill="#9E3F26"/>'
    return f'<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Abstract map-style illustration">{"".join(paths)}{street}</svg>'

GUIDES = [
 ("Cobble Yard", "Porches, the river path and a main street you can walk to.", "Wrenfield", "Walkers, families, people who like a neighbour wave.", "Early-1900s brick and craftsman houses, newer infill, a few low-rise condos.", "Walk, bike, and the river path; short transit ride to downtown.", "Streets here are narrow and tree-lined, and houses sit close enough to say hello across the porch. Residents tend to be loyal: homes turn over slowly and good ones go fast. Expect older systems under beautiful trim, so a good inspection matters."),
 ("Willowreach", "River path, coffee shops, and a lot of good infill.", "Wrenfield", "Cyclists, young families, anyone who wants shops without a car.", "Mid-century bungalows being replaced by modern infill; condos along the main road.", "Bike lanes, buses on the main road, and an easy run to downtown.", "Willowreach has changed quickly. Narrow lots give way to architect-designed infill beside original bungalows. It is one of the pricier parts of town, and you pay for walkability and the river path. Lots are small, so a tall house with a roof terrace is common."),
 ("Foundry Row", "Creative, walkable, and gently scruffy in the right ways.", "Wrenfield", "First-time buyers, artists, people who like a lively street.", "Century-old workers’ cottages, new townhomes and mid-rise condos.", "Buses, bikes, and your feet.", "Foundry Row is where you find the small bakery, the record store and the neighbour with a very nice garden. Condos here are popular with first-time buyers; the older cottages need love but reward it."),
 ("Thornwick Village", "A village on the river, with real lots and a bit of quiet.", "Wrenfield", "Families wanting space, boaters, people who work from home.", "Larger family houses, farmhouse-style builds, a few riverfront estates.", "You’ll want a car; downtown is about twenty-five minutes by road.", "Thornwick Village keeps a small-town centre with a mill, shops and a Saturday market, and the lots get bigger as you head out. Expect wells and septic on some properties, which I’ll explain properly before you fall for a house."),
 ("Northmere", "Family streets, trails and a long run of good schools.", "Wrenfield", "Growing families, first-time buyers who need a yard.", "Two-storey family homes, townhomes and some newer builds.", "Buses and the highway.", "Northmere is a big, practical neighbourhood with a lot of parks, rinks and trails. It’s often better value per square foot than closer-in areas, which is why many families land here and stay."),
 ("Merrow Heights", "Newer builds, trails, and an easy-to-live-in layout.", "Wrenfield", "Families, commuters to the west-end business park.", "Newer detached homes and townhomes built over the last twenty years.", "Mostly by car; some transit and trails.", "Quiet streets, newer systems, and parks everywhere. If you’d rather not renovate, this is where I look first. You’ll pay a premium for newer construction, and you’ll get it back in fewer surprises."),
 ("Saltwharf", "A river, a lively main street and good prices.", "Wrenfield", "Buyers who want river views and room to spread out.", "Townhomes, bungalows, and riverside houses of all ages.", "Car, buses, and the river path.", "Saltwharf sits on the river, with its own main street, restaurants and a long riverside path. Prices are often gentler than in the busier parts of town, and the drive in is easy outside rush hour."),
 ("Fernmoor", "Trees, trails and a short drive to the city.", "Wrenfield", "Weekenders, skiers, people who want space and quiet.", "Cottages, timber-frame homes and rural properties on large lots.", "Car; about thirty minutes to downtown.", "The wooded edge of town is for people who want trees at the back door. Many properties have wells and septic, wood stoves and long driveways. Winter driving matters, and so does a good roofer."),
]
def slug(n): return n.lower().replace(" ", "-").replace("é", "e")

def neighbourhoods():
    jump = "".join(f'<a href="#{slug(g[0])}">{g[0]}</a>' for g in GUIDES)
    blocks = ""
    for i, (n, k, city, good, housing, move, text) in enumerate(GUIDES):
        blocks += f'''<article class="guide" id="{slug(n)}"><div class="map" data-reveal="mask">{contour(i + 3)}</div>
<div><p class="eyebrow"><b>{i + 1:02d}</b> {city}</p><h2 data-reveal>{n}</h2><p class="kicker">{k}</p><p>{text}</p>
<dl><dt>Good for</dt><dd>{good}</dd><dt>Homes</dt><dd>{housing}</dd><dt>Getting around</dt><dd>{move}</dd></dl>
<a class="link-arrow" href="/listings/?n={n.replace(" ", "%20")}">See homes in {n} {ARROW}</a></div></article>
'''
    body = f'''
<section class="page-head"><div class="wrap"><p class="eyebrow"><b>Guides</b> Eight places, in my words</p>
<h1 data-split>Where you <em>might live</em></h1>
<p class="lede" data-reveal>Honest, opinionated notes, not a brochure. These are general impressions for a fictional demo; always walk a street at two different times of day.</p>
<div class="jump" data-reveal>{jump}</div></div></section>
<section class="wrap">{blocks}</section>
<section class="sec band-sand"><div class="wrap"><div class="cta"><div><h2 data-reveal>Not sure <em>where?</em></h2><p>Tell me your commute and budget. I’ll tell you where to look.</p></div><div class="btns"><a class="btn clay" href="/contact/">Ask Tamsin {ARROW}</a></div></div></div></section>
'''
    page("/neighbourhoods/", f"Neighbourhood guides | {BIZ} (demo)", "Plain-spoken guides to Cobble Yard, Willowreach, Foundry Row, Thornwick Village, Northmere, Merrow Heights, Saltwharf and Fernmoor. Fictional demo.", body, cur="/neighbourhoods/", og="/img/traditional-1600.webp")

# ---------------------------------------------------------------- SELL
def sell():
    ev = lead_form("evaluation", "eval-form", "Request my evaluation", "I’ll be in touch within one business day.",
        NAME_EMAIL_PHONE + field("Home address", "address", req=True, ac="street-address") +
        '<div class="row2"><div class="field"><label for="propertyType-{id}">Type of home</label><select id="propertyType-{id}" name="propertyType"><option>House</option><option>Condo</option><option>Townhome</option><option>Cottage</option><option>Other</option></select></div><div class="field"><label for="timeline-{id}">When are you thinking?</label><select id="timeline-{id}" name="timeline"><option>Just curious</option><option>In the next 3 months</option><option>In 3 to 6 months</option><option>This year</option></select></div></div>' +
        '<div class="row2">' + field("Bedrooms", "beds", "number", opt=True, extra='min="0" max="20" inputmode="numeric"') + field("Bathrooms", "baths", "number", opt=True, extra='min="0" max="20" inputmode="numeric"') + '</div>' +
        '<div class="field"><label for="message-{id}">Anything I should know? <span class="opt">(updates, quirks, deadlines)</span></label><textarea id="message-{id}" name="message" maxlength="1500"></textarea></div>')
    body = f'''
<section class="page-head"><div class="wrap"><p class="eyebrow"><b>Selling</b> Evaluations and plans</p>
<h1 data-split>Sell for <em>more,</em> with less stress.</h1>
<p class="lede" data-reveal>A good sale is mostly preparation. Here’s how I work, and a free evaluation form to get started.</p></div></section>
<section class="sec tight"><div class="wrap two rev">
<div><h2 class="sub" data-reveal>Four steps, <em>no surprises</em></h2>
<ol class="process" data-reveal>
<li><b>Walk-through</b><span>I visit, we talk, and I tell you what to fix and what not to bother with.</span></li>
<li><b>Price &amp; plan</b><span>A written comparison of recent nearby sales, a target price, and a timeline you can hold me to.</span></li>
<li><b>Photograph &amp; launch</b><span>Professional photos, honest copy, and an open house that fits your life.</span></li>
<li><b>Offers &amp; close</b><span>I manage showings and negotiation, and I’m beside you until the keys change hands.</span></li></ol></div>
<div class="panel" id="evaluation"><h2>Free home evaluation</h2><p>Tell me about the home. I’ll come back with a range and what’s driving it.</p>{ev}</div>
</div></section>
<section class="sec band-dark"><div class="wrap"><div class="sec-head"><p class="eyebrow"><b>Included</b> With every listing</p><h2 data-reveal>What you <em>get</em></h2></div>
<div class="steps"><article data-reveal><span class="n">·</span><h3>Pre-sale advice</h3><p>A short list of what to repair, what to paint and what to leave alone.</p></article><article data-reveal data-d="1"><span class="n">·</span><h3>Photos &amp; floor plan</h3><p>A professional photographer, a measured floor plan and a considered description.</p></article><article data-reveal data-d="2"><span class="n">·</span><h3>One point of contact</h3><p>Me. From the first conversation to the final signature.</p></article></div></div></section>
'''
    body = body.replace('<h2 class="sub" data-reveal>', '<h2 class="sub" data-reveal>')
    page("/sell/", f"Sell your home | {BIZ} (demo)", "Selling in Wrenfield? Request a free home evaluation. Fictional demo site.", body, cur="/sell/", og="/img/infill-1600.webp")

# ---------------------------------------------------------------- CONTACT
def contact():
    cf = lead_form("contact", "contact-form", "Send message", "I’ll reply within a day.",
        NAME_EMAIL_PHONE + '<div class="field"><label for="topic-{id}">What’s this about?</label><select id="topic-{id}" name="topic"><option>Buying</option><option>Selling</option><option>Just saying hello</option></select></div><div class="field"><label for="message-{id}">Message</label><textarea id="message-{id}" name="message" maxlength="1500" required></textarea></div>')
    body = f'''
<section class="page-head"><div class="wrap"><p class="eyebrow"><b>Contact</b> Say hello</p><h1 data-split>Let’s <em>talk.</em></h1></div></section>
<section class="sec tight"><div class="wrap two">
<div><ul class="contact-list" data-reveal>
<li><b>Phone</b><a href="tel:{PHONE_TEL}">{PHONE}</a></li>
<li><b>Email</b><a href="mailto:{EMAIL}">{EMAIL}</a></li>
<li><b>Office</b><span>By appointment · Wrenfield</span></li>
<li><b>Hours</b><span>Mon–Sat, 8 am–7 pm</span></li></ul>
<p class="demo-note">Phone, email and address are placeholders for this demo website.</p></div>
<div class="panel"><h2>Send a note</h2>{cf}</div>
</div></section>
'''
    page("/contact/", f"Contact | {BIZ} (demo)", "Contact Tamsin Rivard of Larchmere Realty, a fictional Wrenfield real estate demo site.", body, cur="/contact/", extra=ld_agent("/contact/"))

def notfound():
    body = f'<section class="nf"><div class="wrap"><h1>404</h1><p>That page has moved out. <a href="/">Back home</a> or <a href="/listings/">see the listings</a>.</p></div></section>'
    out = head(f"Page not found | {BIZ} (demo)", "Page not found", "/404.html") + header().replace("{BODYATTR}", "") + body + footer().replace("{SCRIPTS}", "")
    open(f"{OUT}/404.html", "w").write(out)

if __name__ == "__main__":
    shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT)
    for d in ("css", "js", "img", "fonts"): shutil.copytree(f"{SRC}/{d}", f"{OUT}/{d}")
    for f in ("favicon.svg", "robots.txt", "_headers", "CREDITS.txt"):
        if os.path.exists(f"{SRC}/{f}"): shutil.copy(f"{SRC}/{f}", f"{OUT}/{f}")
    if os.path.isdir(f"{SRC}/admin"): shutil.copytree(f"{SRC}/admin", f"{OUT}/admin")
    home(); listings(); listing_detail(); about(); neighbourhoods(); sell(); contact(); notfound()
    print("built", sum(len(f) for _, _, f in os.walk(OUT)), "files")
