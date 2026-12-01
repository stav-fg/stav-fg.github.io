"""Build the password-protected parts of the site: every case study, and the project list on the
My work page.

This repo is public, so nothing can be protected by hiding a form over plain HTML. Each protected
part is published as ciphertext and decrypted in the browser once the right password is typed.

    private/cases/<slug>.html      plaintext body of a case study (gitignored)
    private/assets/<slug>/*        its images (gitignored)
    private/home-work.html         the project list shown on My work (gitignored)
    private/assets/cards/*         each project's visual: the device on its line and the shape behind
                                   it, *-visual.webp for My work and *-hero.webp for its case study
    private/passwords.json         {"<slug>": "<password>", "home": "<password>"} (gitignored)

        env\\Scripts\\python tools\\lock_cases.py

writes work/<slug>.html with only the title, the one-line summary and a password form in the
clear, puts the encrypted project list into work/index.html between its <!--locked:home--> markers, and
writes every image they use to assets/locked/<id>.bin. Images are encrypted with the same key as
their page, so they are useless without the password too.

Crypto: PBKDF2-SHA256 (250,000 rounds, random salt per page) to an AES-256-GCM key. The browser
side is js/unlock.js, which uses WebCrypto with the same parameters. A password typed on one page
is kept for the browser session, so the other pages open without asking again as long as they use
the same password.

A case study fragment: the first top-level <div class="hero-visual"> (the project's visual, the same
one as on My work) goes into the tinted hero under the title, and everything after it goes below. Image paths are written as the public page would use them
(../assets/<slug>/name.jpg) and are rewritten to the encrypted files here.
"""

import base64
import hashlib
import html
import json
import os
import re
from pathlib import Path

from bs4 import BeautifulSoup, Comment, Tag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ROOT = Path(__file__).resolve().parent.parent
PRIVATE = ROOT / "private"
LOCKED = ROOT / "assets" / "locked"
ROUNDS = 250_000
CSS_VERSION = "43"
JS_VERSION = "9"

# Public parts of each page, in My work order. "next" goes round the listed pages in this order.
# A page with listed=False is still built, but nothing links to it and its "next" is the first
# listed page. Record Companions left the site on 9 November 2026; Drill Management joined it.
CASES = [
    dict(slug="service-reply-email", tint="--tint-email",
         title="AI Email Reply",
         meta="Salesforce · Service Cloud · 2025-2026",
         lead="One click drafts a reply to every question in a customer’s email."),
    dict(slug="real-time-classification", tint="--tint-rtc", facts="--lavender",
         title="Real-Time Classification",
         meta="Salesforce · Service Cloud · 2025-2026",
         lead="A model that fills in a support case’s fields as soon as the case comes in."),
    dict(slug="clinic-management", tint="--tint-clinic",
         title="Clinic Management",
         meta="Asperii, for a top US healthcare enterprise (S&P 500) · 2020-2021",
         lead="The clinic management system is used to plan and follow treatment plans, schedules and resource allocation."),
    dict(slug="aircraft-maintenance", tint="--tint-aircraft",
         title="Aircraft Maintenance",
         meta="Webiks, for the Israeli Air Force · 2018",
         lead="A tablet app that replaced paper reporting in Air Force aircraft maintenance."),
    dict(slug="drill-management", tint="--tint-drill",
         title="Drill Management",
         meta="Webiks, for the Israel Defense Forces · 2017-2018",
         lead="The system is used for management, simulation and research of large-scale military drills."),
]

# Hides the password form while a password from earlier in the session is being tried, so a
# signed-in visitor does not see the form flash on every page. The same line is in work/index.html.
NO_FLASH = ('<script>try{if(sessionStorage.getItem("unlock:pw"))'
            'document.documentElement.className="unlocking"}catch(e){}</script>')

PAGE = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta content="width=device-width, initial-scale=1" name="viewport"/>
<meta content="noindex, nofollow" name="robots"/>
<title>{title} · Stav Fisher Gross</title>
<meta content="{lead}" name="description"/>
<link href="/favicon.svg?v=2" rel="icon" type="image/svg+xml"/>
<link href="https://stav-fg.github.io/work/{slug}.html" rel="canonical"/>
<meta content="article" property="og:type"/>
<meta content="Stav Fisher Gross" property="og:site_name"/>
<meta content="{title} · Stav Fisher Gross" property="og:title"/>
<meta content="{lead}" property="og:description"/>
<meta content="https://stav-fg.github.io/work/{slug}.html" property="og:url"/>
<meta content="https://stav-fg.github.io/assets/og-card.png?v=2" property="og:image"/>
<meta content="1200" property="og:image:width"/>
<meta content="630" property="og:image:height"/>
<meta content="Stav Fisher Gross, Lead Product Designer" property="og:image:alt"/>
<meta content="summary_large_image" name="twitter:card"/>
<link href="/apple-touch-icon.png?v=2" rel="apple-touch-icon"/>
<link href="https://fonts.googleapis.com" rel="preconnect"/>
<link crossorigin="" href="https://fonts.gstatic.com" rel="preconnect"/>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&amp;family=Plus+Jakarta+Sans:wght@500;600;700&amp;display=swap" rel="stylesheet"/>
<link href="/css/site.css?v={css}" rel="stylesheet"/>
{no_flash}
<script data-goatcounter="https://stavfg.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
<script defer src="/js/alerts.js?v={js}"></script>
<script defer src="/js/unlock.js?v={js}"></script>
<script defer src="/js/zoom.js?v={js}"></script>
<script defer src="/js/on-page.js?v={js}"></script>
</head>
<body style="--tint: var({tint})">
<a class="skip" href="#main">Skip to content</a>
<header class="site-head site-head--case">
<div class="wrap">
<a class="wordmark" href="/">Stav Fisher Gross</a>
<nav aria-label="Primary" class="site-nav">
<a href="/about.html">About</a>
<a aria-current="page" href="/work/">Work</a>
<a href="/cv.html">CV</a>
</nav>
</div>
</header>
<main id="main">
<section aria-labelledby="case-title" class="case-hero">
<div class="case-intro">
<a class="back-link" href="/work/#projects"><span aria-hidden="true">←</span>&nbsp; All work</a>
<p class="meta">{meta}</p>
<h1 id="case-title">{title}</h1>
<p class="lead">{lead}</p>
</div>
<div class="case-stage">
<form class="gate" data-slug="{slug}" autocomplete="off">
<p class="gate-intro">This case study is password protected.</p>
<label for="pw">To view it, please enter the password.</label>
<div class="gate-row">
<input id="pw" name="pw" type="password" placeholder="Password" required/>
<button type="submit">View</button>
</div>
<p class="gate-msg" role="status" aria-live="polite"></p>
<p class="gate-ask">Don’t have it? Email <a href="mailto:stav.bsh@gmail.com?subject=Portfolio%20password">stav.bsh@gmail.com</a> for the password.</p>
</form>
</div>
</section>
<script type="application/json" id="locked">{payload}</script>
<section class="next">
<p class="label">Next case study</p>
<a class="next-title" href="/work/{next_slug}.html">{next_title} <span aria-hidden="true">→</span></a>
<p class="next-lead">{next_lead}</p>
<p class="next-all"><a href="/work/#projects">All work</a></p>
</section>
</main>
<footer class="site-foot site-foot--case" id="contact">
<div class="wrap">
<h2>Let’s talk</h2>
<p class="contact"><a href="mailto:stav.bsh@gmail.com">stav.bsh@gmail.com</a><span aria-hidden="true">·</span><a href="https://linkedin.com/in/stav-bsh">LinkedIn</a><span aria-hidden="true">·</span><a download="" href="/assets/stav-fisher-gross-cv.pdf">Download CV</a><span aria-hidden="true">·</span><span>Tel Aviv, Israel</span></p>
</div>
</footer>
</body>
</html>
"""

IMG_SRC = re.compile(r"(?:\.\./|/)?assets/([^/]+)/(.+)$")
INCLUDE = re.compile(r"<!--include:([\w.-]+)(?:#([\w-]+))?-->")
HOME_SLOT = re.compile(r"(<!--locked:home-->).*?(<!--/locked:home-->)", re.S)


def b64(b):
    return base64.b64encode(b).decode("ascii")


def derive(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, ROUNDS, dklen=32)


def new_key(password):
    salt = os.urandom(16)
    return salt, derive(password, salt)


def seal(key, data):
    """iv (12 bytes) followed by AES-GCM ciphertext and tag."""
    iv = os.urandom(12)
    return iv + AESGCM(key).encrypt(iv, data, None)


TYPES = {".png": "image/png", ".webp": "image/webp", ".mp4": "video/mp4"}


def lock_file(path, key, used):
    """Encrypt one private asset into assets/locked; returns its public path and media type."""
    m = IMG_SRC.match(path)
    if not m:
        return None, None
    src = PRIVATE / "assets" / m.group(1) / m.group(2)
    data = src.read_bytes()
    # Name by a keyed hash, so file names say nothing about what is inside.
    name = hashlib.sha256(key + data).hexdigest()[:20] + ".bin"
    (LOCKED / name).write_bytes(seal(key, data))
    used.add(name)
    return f"/assets/locked/{name}", TYPES.get(src.suffix.lower(), "image/jpeg")


def lock_images(soup, key, used):
    """Encrypt every local image and video the fragment uses and point the element at the encrypted
    file. js/unlock.js decrypts images and a video's poster at once, and the video itself only when
    its play button is pressed, because it is large (30 Nov 2026: the AI Email Reply walk-through)."""
    for img in soup.find_all("img", src=True):
        locked, kind = lock_file(img["src"], key, used)
        if locked:
            img["data-locked"], img["data-type"] = locked, kind
            del img["src"]
    for video in soup.find_all("video", src=True):
        locked, kind = lock_file(video["src"], key, used)
        if locked:
            video["data-locked"], video["data-type"] = locked, kind
            del video["src"]
        if video.get("poster"):
            locked, kind = lock_file(video["poster"], key, used)
            if locked:
                video["data-poster"], video["data-poster-type"] = locked, kind
                del video["poster"]


def payload(salt, key, hero, body):
    """What js/unlock.js reads: `hero` takes the form's place, `body` goes after the hero."""
    blob = seal(key, json.dumps({"hero": hero, "body": body}).encode("utf-8"))
    return json.dumps({"salt": b64(salt), "rounds": ROUNDS, "data": b64(blob)})


def include(m):
    """<!--include:_name.svg--> pulls in a diagram kept in its own file next to the fragment.
    A second copy on the same page is written <!--include:_name.svg#hero-->, which adds -hero to
    every id in it so the two copies do not share ids."""
    text = (PRIVATE / "cases" / m.group(1)).read_text(encoding="utf-8")
    if m.group(2):
        for name in set(re.findall(r'\bid="([^"]+)"', text)):
            text = re.sub(rf"\b{re.escape(name)}\b", f"{name}-{m.group(2)}", text)
    return text


def zoomable(soup):
    """Every picture in a case study (screens, charts, photos) is wrapped in a button that opens it
    full size in the same tab (js/zoom.js). Stav asked for this on every case study image (30 Nov 2026).
    On a phone a 2400 px screen shrinks to about 335 px, so its details only show when enlarged."""
    for img in soup.select("figure img"):
        if img.find_parent("button"):
            continue
        button = soup.new_tag("button", attrs={"type": "button", "class": "zoom-open"})
        hint = soup.new_tag("span", attrs={"class": "vh"})
        hint.string = "Enlarge: "
        img.wrap(button)
        img.insert_before(hint)


def facts_beside(soup, rest, colour=None):
    """Figma (FB case frames, 26 Nov 2026): the facts box sits on the right, level with The Product, and
    runs down beside The Challenge. So the Product band, the box and the Challenge band share a wrapper
    (css: .intro): a grid on wide screens, plain flow on narrow ones, where the box follows The Product.
    The box takes the case's tint; `colour` names another colour variable (Real-Time Classification
    keeps lavender, as in Figma)."""
    bands = [t for t in rest if t.name == "section" and "band" in (t.get("class") or [])]
    if len(bands) < 2 or not bands[0].select_one(".overview dl.facts"):
        return rest
    product, challenge = bands[0], bands[1]
    facts = product.select_one(".overview dl.facts").extract()
    aside = soup.new_tag("div", attrs={"class": "intro-facts"})
    if colour:
        aside["style"] = f"--facts-bg: var({colour})"
    aside.append(facts)
    intro = soup.new_tag("div", attrs={"class": "intro"})
    product.insert_before(intro)
    intro.append(product.extract())
    intro.append(aside)
    intro.append(challenge.extract())
    return [intro if t is product else t for t in rest if t is not challenge]


SECTIONS = [("product", "Product"), ("challenge", "Challenge"), ("process", "Process"), ("solution", "Solution"), ("outcome", "Outcome")]


def on_this_page(soup, rest):
    """Give the main bands an id, and put a short list of links to them first in the body. It shows on
    phones only (css: .on-page): a case study is a long scroll there, and in-page links help.

    The links stay pinned under the header while the case study scrolls (js/on-page.js marks the
    section being read). The "On this page" label sits outside the pinned part, so it scrolls away
    with the hero, and the links and bands share a wrapper, so the pin ends with the last band."""
    found = []
    # Bands sit at the top level, or two of them inside the .intro wrapper (facts_beside).
    bands = [b for t in rest for b in ([t] if t.name == "section" else t.select(":scope > section"))]
    for band in bands:
        if "band" not in (band.get("class") or []):
            continue
        h2 = band.find("h2")
        key = next((k for k, label in SECTIONS if h2 and label.lower() in h2.get_text().lower()), None)
        if key and key not in found:
            band["id"] = key
            found.append(key)
    if len(found) < 2:
        return rest
    nav = BeautifulSoup('<nav aria-label="On this page" class="on-page"><ul>' +
                        "".join(f'<li><a href="#{k}">{label}</a></li>' for k, label in SECTIONS if k in found) +
                        "</ul></nav>", "html.parser").nav
    # Built inside `soup`, and the bands are moved, not copied, so lock_images still finds their images.
    label = soup.new_tag("p", attrs={"aria-hidden": "true", "class": "label on-page-label"})
    label.string = "On this page"
    body = soup.new_tag("div", attrs={"class": "case-body"})
    rest[0].insert_before(label)
    rest[0].insert_before(body)
    body.append(nav)
    for band in rest:
        body.append(band.extract())
    return [label, body]


def split_fragment(text):
    soup = BeautifulSoup(text, "html.parser")
    # Comments stay in the source only (figures hidden in Figma are kept there as comments).
    for note in soup.find_all(string=lambda s: isinstance(s, Comment)):
        note.extract()
    tops = [c for c in soup.children if isinstance(c, Tag)]
    hero = next((t for t in tops if "hero-visual" in (t.get("class") or [])), None)
    if hero is None:
        raise SystemExit("fragment has no top-level <div class=\"hero-visual\">")
    rest = [t for t in tops if t is not hero]
    return soup, hero, rest


def build(case, nxt, password, used):
    slug = case["slug"]
    text = (PRIVATE / "cases" / f"{slug}.html").read_text(encoding="utf-8")
    text = INCLUDE.sub(include, text)
    soup, hero, rest = split_fragment(text)
    zoomable(soup)
    rest = facts_beside(soup, rest, case.get("facts"))
    rest = on_this_page(soup, rest)
    salt, key = new_key(password)
    lock_images(soup, key, used)

    out = PAGE.format(slug=slug, tint=case["tint"], meta=html.escape(case["meta"], quote=False),
                      title=case["title"], lead=html.escape(case["lead"]),
                      payload=payload(salt, key, str(hero), "\n".join(str(t) for t in rest)),
                      css=CSS_VERSION, js=JS_VERSION, no_flash=NO_FLASH,
                      next_slug=nxt["slug"], next_title=nxt["title"], next_lead=html.escape(nxt["lead"]))
    (ROOT / "work" / f"{slug}.html").write_text(out, encoding="utf-8")


def build_home(password, used):
    """Encrypt the project list into work/index.html, when the page still has the locked slot.

    Since 18 November 2026 the project list is public on the landing and on My work (only the case
    studies are locked), so the slot is gone and this does nothing."""
    if not HOME_SLOT.search((ROOT / "work" / "index.html").read_text(encoding="utf-8")):
        print("home list is public: nothing to lock")
        return
    soup = BeautifulSoup((PRIVATE / "home-work.html").read_text(encoding="utf-8"), "html.parser")
    salt, key = new_key(password)
    lock_images(soup, key, used)
    script = f'<script type="application/json" id="locked">{payload(salt, key, "", str(soup))}</script>'
    page = ROOT / "work" / "index.html"
    text = page.read_text(encoding="utf-8")
    if not HOME_SLOT.search(text):
        raise SystemExit("work/index.html has no <!--locked:home--> ... <!--/locked:home--> markers")
    page.write_text(HOME_SLOT.sub(lambda m: f"{m.group(1)}\n{script}\n{m.group(2)}", text), encoding="utf-8")


def main():
    passwords = json.loads((PRIVATE / "passwords.json").read_text(encoding="utf-8"))
    LOCKED.mkdir(parents=True, exist_ok=True)
    used = set()
    listed = [c for c in CASES if c.get("listed", True)]
    for case in CASES:
        nxt = listed[(listed.index(case) + 1) % len(listed)] if case in listed else listed[0]
        build(case, nxt, passwords[case["slug"]], used)
        print("locked", case["slug"], "->", nxt["slug"])
    build_home(passwords["home"], used)
    print("locked home")
    for stale in LOCKED.glob("*.bin"):
        if stale.name not in used:
            stale.unlink()


if __name__ == "__main__":
    main()
