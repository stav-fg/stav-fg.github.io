"""Lock all five case studies with Change-password.cmd: for one main password, and for the personal
passwords in private/viewers.csv (tools/viewers.py), so Stav can see who opened what.

Keep the original fragments in private/cases and their media in private/assets.
Only encrypted payloads and media leave private/. The public work index is independent.
Each page is encrypted once with its own random key (AES-256-GCM). That key is then wrapped once per
password, with a PBKDF2-SHA256 key from the password and the page's random salt, as in js/unlock.js. Changing local files cannot revoke copies of previous publications.
"""

import base64
import getpass
import hashlib
import html
import json
import os
import re
import secrets
import shutil
import sys
import tempfile
import warnings
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from bs4 import BeautifulSoup, Comment, Tag
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))  # python -I leaves it out

import viewers  # noqa: E402

PRIVATE = ROOT / "private"
LOCKED = ROOT / "assets" / "locked"
ROUNDS = 600_000
CSS_VERSION = "69"
JS_VERSION = "29"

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

PAGE = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; connect-src 'self' https://stavfg.goatcounter.com; base-uri 'none'; form-action 'none'; object-src 'none'"/>
<meta name="referrer" content="no-referrer"/>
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
<link rel="preload" href="/assets/fonts/inter-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin/>
<link rel="preload" href="/assets/fonts/plus-jakarta-sans-latin-600-normal.woff2" as="font" type="font/woff2" crossorigin/>
<link href="/css/site.css?v={css}" rel="stylesheet"/>
<script defer src="/js/unlock.js?v={js}"></script>
<script defer src="/js/zoom.js?v={js}"></script>
<script defer src="/js/on-page.js?v={js}"></script>
<script defer src="/js/motion.js?v={js}"></script>
<link href="/css/refinements.css?v=6" rel="stylesheet"/>
<script defer src="/js/refinements.js?v=2"></script>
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
<div class="case-gate">
<div class="lock"><img alt="" height="401" src="/assets/site/lock.svg" width="520"/></div>
<form class="gate" data-slug="{slug}" autocomplete="off">
<p class="gate-intro">This case study is password protected.</p>
<label for="pw">To view it, please enter the password.</label>
<div class="gate-row">
<input id="pw" type="password" autocomplete="current-password" disabled placeholder="Password" required/>
<button type="submit" disabled>View</button>
</div>
<p class="gate-msg" role="status" aria-live="polite"></p>
<p class="gate-ask">Don’t have it? Email <a href="mailto:stav.bsh@gmail.com?subject=Portfolio%20password">stav.bsh@gmail.com</a> for the password.</p>
</form>
</div>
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
<a class="return-top" href="#top" aria-label="Back to top"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M10 17V3m-6 6 6-6 6 6"/></svg></a>
</div>
</footer>
</body>
</html>
"""

IMG_SRC = re.compile(r"(?:\.\./|/)?assets/([^/]+)/(.+)$")
INCLUDE = re.compile(r"<!--include:([\w.-]+)(?:#([\w-]+))?-->")
GENERATED = re.compile(r"[0-9a-f]{20}\.bin")


class BuildError(ValueError):
    """A fixed message safe to display in the launcher."""


def original(folder, name):
    base = PRIVATE / folder
    path = (base / name).resolve(strict=True)
    if not path.is_relative_to(base) or not path.is_file() or not path.stat().st_size:
        raise BuildError("Missing or invalid original case or asset.")
    return path


def decrypt(key, blob):
    return AESGCM(key).decrypt(blob[:12], blob[12:], None)


def b64(b):
    return base64.b64encode(b).decode("ascii")


def derive(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, ROUNDS, dklen=32)


def seal(key, data):
    """iv (12 bytes) followed by AES-GCM ciphertext and tag."""
    iv = os.urandom(12)
    return iv + AESGCM(key).encrypt(iv, data, None)


TYPES = {".png": "image/png", ".webp": "image/webp", ".mp4": "video/mp4"}


def lock_file(path, key, stage, image=None):
    """Encrypt one private asset into assets/locked; returns its public path and media type."""
    m = IMG_SRC.match(path)
    if not m:
        return None, None
    src = original("assets", path[m.start(1):])
    if image is not None and not (image.get("width") and image.get("height")):
        with Image.open(src) as source:
            image["width"], image["height"] = map(str, source.size)
    data = src.read_bytes()
    # Name by a keyed hash, so file names say nothing about what is inside.
    name = hashlib.sha256(key + data).hexdigest()[:20] + ".bin"
    target = stage / "locked" / name
    target.write_bytes(seal(key, data))
    if decrypt(key, target.read_bytes()) != data:
        raise BuildError("Encrypted asset verification failed.")
    return f"/assets/locked/{name}", TYPES.get(src.suffix.lower(), "image/jpeg")


def lock_images(soup, key, stage):
    """Encrypt every local image and video the fragment uses and point the element at the encrypted
    file. js/unlock.js decrypts images and a video's poster at once, and the video itself only when
    its play button is pressed, because it is large (30 Nov 2026: the AI Email Reply walk-through)."""
    for img in soup.find_all("img", src=True):
        locked, kind = lock_file(img["src"], key, stage, img)
        if locked:
            img["data-locked"], img["data-type"] = locked, kind
            del img["src"]
    for video in soup.find_all("video", src=True):
        locked, kind = lock_file(video["src"], key, stage)
        if locked:
            video["data-locked"], video["data-type"] = locked, kind
            del video["src"]
        if video.get("poster"):
            locked, kind = lock_file(video["poster"], key, stage, video)
            if locked:
                video["data-poster"], video["data-poster-type"] = locked, kind
                del video["poster"]


def payload(salt, key, wraps, hero, body):
    """What js/unlock.js reads: `hero` takes the form's place, `body` goes after the hero. Each slot
    holds the page's key and a viewer number, sealed with one password. Slots are shuffled, so their
    order says nothing."""
    slots = [b64(seal(wrap, json.dumps({"k": b64(key), "n": n}).encode("ascii"))) for n, wrap in wraps]
    secrets.SystemRandom().shuffle(slots)
    blob = seal(key, json.dumps({"hero": hero, "body": body}).encode("utf-8"))
    return json.dumps({"salt": b64(salt), "rounds": ROUNDS, "slots": slots, "data": b64(blob)})


def unwrap(packet, password):
    """What the browser does with a typed password: (page key, viewer number), or None."""
    wrap = derive(password, base64.b64decode(packet["salt"]))
    if "slots" not in packet:  # pages built before 23 December 2026: one password, no numbers
        try:
            decrypt(wrap, base64.b64decode(packet["data"]))
            return wrap, 0
        except InvalidTag:
            return None
    for slot in packet["slots"]:
        try:
            opened = json.loads(decrypt(wrap, base64.b64decode(slot, validate=True)))
        except InvalidTag:
            continue
        return base64.b64decode(opened["k"]), opened["n"]
    return None


def include(m):
    """<!--include:_name.svg--> pulls in a diagram kept in its own file next to the fragment.
    A second copy on the same page is written <!--include:_name.svg#hero-->, which adds -hero to
    every id in it so the two copies do not share ids."""
    text = original("cases", m.group(1)).read_text(encoding="utf-8")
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
        raise BuildError("fragment has no top-level <div class=\"hero-visual\">")
    rest = [t for t in tops if t is not hero]
    return soup, hero, rest


def build(case, nxt, passwords, stage):
    slug = case["slug"]
    text = original("cases", f"{slug}.html").read_text(encoding="utf-8")
    text = INCLUDE.sub(include, text)
    soup, hero, rest = split_fragment(text)
    zoomable(soup)
    rest = facts_beside(soup, rest, case.get("facts"))
    rest = on_this_page(soup, rest)
    salt, key = os.urandom(16), os.urandom(32)
    with ThreadPoolExecutor() as pool:
        wraps = list(pool.map(lambda p: (p[0], derive(p[1], salt)), passwords))
    lock_images(soup, key, stage)

    content = {"hero": str(hero), "body": "\n".join(str(t) for t in rest)}
    out = PAGE.format(slug=slug, tint=case["tint"], meta=html.escape(case["meta"], quote=False),
                      title=case["title"], lead=html.escape(case["lead"]),
                      payload=payload(salt, key, wraps, **content),
                      css=CSS_VERSION, js=JS_VERSION,
                      next_slug=nxt["slug"], next_title=nxt["title"], next_lead=html.escape(nxt["lead"]))
    page = stage / "work" / f"{slug}.html"
    page.write_text(out, encoding="utf-8")
    script = BeautifulSoup(page.read_bytes(), "html.parser", from_encoding="utf-8").find(id="locked")
    if not script or not script.string:
        raise BuildError("Missing encrypted case payload.")
    packet = json.loads(script.string)
    # Every password must open the page through its own slot, and report its own number.
    blobs = [base64.b64decode(slot, validate=True) for slot in packet["slots"]]
    found = {}
    for number, wrap in wraps:
        for blob in blobs:
            try:
                found[number] = json.loads(decrypt(wrap, blob))
            except InvalidTag:
                continue
    if (packet["salt"] != b64(salt) or packet["rounds"] != ROUNDS or len(blobs) != len(passwords) or
            found != {number: {"k": b64(key), "n": number} for number, _ in passwords} or
            json.loads(decrypt(key, base64.b64decode(packet["data"], validate=True))) != content):
        raise BuildError("Encrypted case verification failed.")


class RecoveryRequired(Exception):
    """Keep the backups if the filesystem also refuses a rollback."""


def publish(stage):
    """Install media before pages, then retire previous generated media."""
    backup = stage / "backup"
    backup.mkdir()
    work = ROOT / "work"
    media = stage / "locked"
    changes = [(src, LOCKED / src.name) for src in media.iterdir()]
    changes.extend((src, work / src.name) for src in (stage / "work").iterdir())
    changes.extend((None, old) for old in LOCKED.glob("*.bin")
                   if GENERATED.fullmatch(old.name) and not (media / old.name).exists())

    journal = []
    created = []
    try:
        for folder in (work, LOCKED.parent, LOCKED):
            if not folder.exists():
                folder.mkdir()
                created.append(folder)
        for source, target in changes:
            if target.is_symlink() or (target.exists() and not target.is_file()):
                raise BuildError("Unexpected file in the output location.")
            saved = None
            if target.exists():
                saved = backup / target.name
                target.replace(saved)
            journal.append((target, saved))
            if source:
                source.replace(target)
    except BaseException:
        try:
            for target, saved in reversed(journal):
                if saved:
                    saved.replace(target)
                else:
                    target.unlink(missing_ok=True)
            for folder in reversed(created):
                folder.rmdir()
        except OSError as error:
            raise RecoveryRequired from error
        raise


def validate(password):
    if len(password.strip()) < 16:
        raise BuildError("Use at least 16 characters, excluding surrounding spaces.")


def is_current(password):
    """Does this password open the pages as they are now?"""
    try:
        page = (ROOT / "work" / f"{CASES[0]['slug']}.html").read_bytes()
        packet = json.loads(BeautifulSoup(page, "html.parser", from_encoding="utf-8").find(id="locked").string)
        return unwrap(packet, password) is not None
    except (OSError, AttributeError, ValueError, KeyError, TypeError):
        return False


def rebuild(password):
    """The main password is viewer number 0. The others come from private/viewers.csv."""
    validate(password)
    people = viewers.topped_up(viewers.load())
    passwords = [(0, password), *viewers.active(people)]
    if len({p for _, p in passwords}) != len(passwords):
        raise BuildError("The main password is also on the viewer list. Choose another.")
    for folder in (PRIVATE, PRIVATE / "cases", PRIVATE / "assets"):
        if not folder.is_dir() or folder.resolve() != folder:
            raise BuildError("Restore the original private/cases and private/assets folders first.")
    for folder in (ROOT / "work", LOCKED.parent, LOCKED):
        if folder.resolve() != folder:
            raise BuildError("Output folders must be local directories.")
    stage = Path(tempfile.mkdtemp(prefix="rotation-", dir=PRIVATE))
    try:
        (stage / "locked").mkdir()
        (stage / "work").mkdir()
        listed = [c for c in CASES if c.get("listed", True)]
        for case in CASES:
            nxt = listed[(listed.index(case) + 1) % len(listed)] if case in listed else listed[0]
            build(case, nxt, passwords, stage)
        viewers.save(people)  # before the pages, so no page ever has a password the list lost
        publish(stage)
    except RecoveryRequired:
        raise
    except BaseException:
        shutil.rmtree(stage, ignore_errors=True)
        raise
    else:
        try:
            shutil.rmtree(stage)
        except OSError:
            raise BuildError("Cases updated. Remove the leftover private/rotation-* backup.") from None


def read_hidden(prompt):
    value = getpass.getpass(prompt)
    # Windows getwch can return UTF-16 surrogate pairs for non-BMP characters.
    try:
        return value.encode("utf-16-le", "surrogatepass").decode("utf-16-le")
    except UnicodeError:
        raise BuildError("Incomplete Unicode character. Please retype the password.") from None


def prompt_password():
    if not all(stream and stream.isatty() for stream in (sys.stdin, sys.stderr)):
        raise BuildError("Open a terminal to enter the password privately.")
    with warnings.catch_warnings():
        warnings.simplefilter("error", getpass.GetPassWarning)
        password = read_hidden("Main password for all five cases (16+ characters; type the current one to keep it): ")
        validate(password)
        if password != read_hidden("Repeat it: "):
            raise BuildError("Passwords did not match.")
    return password


def main():
    try:
        password = prompt_password()
        same = is_current(password)
        print("This is your current password. It stays." if same else
              "This is a new main password. The previous one will stop working once you publish.")
        print("Locking the cases. This takes up to a minute.", flush=True)
        rebuild(password)
    except (KeyboardInterrupt, EOFError):
        sys.exit("Password change cancelled.")
    except getpass.GetPassWarning:
        sys.exit("Hidden input unavailable. Open a terminal and try again.")
    except RecoveryRequired:
        sys.exit("Rollback failed. Keep private/rotation-* intact for recovery. Do not publish.")
    except FileNotFoundError:
        sys.exit("Missing file. Check the original private cases and all referenced assets.")
    except (BuildError, viewers.ListError) as error:
        sys.exit(str(error))
    except Exception:
        sys.exit("Password change failed. Check the original files, disk space and write access.")
    print("All five cases verified and updated locally.")


if __name__ == "__main__":
    main()
