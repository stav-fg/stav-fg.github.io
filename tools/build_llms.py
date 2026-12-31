"""Build /llms.txt and /llms-full.txt, the plain-text versions of the site for AI tools.

Recruiters often send an AI assistant to read a portfolio. These two files give it the
public text of every page in Markdown, so it doesn't have to dig through HTML.
Format: https://llmstxt.org (H1, a short blockquote summary, then link lists).

Everything comes from the public HTML pages, word for word. The case studies are encrypted,
so only their title, one-line summary and facts from the case list are included.
Nothing here reads private/.

Run after any change to a page (and after tools/lock_cases.py):
    env\\Scripts\\python tools\\build_llms.py
"""
import datetime
import re
from pathlib import Path

from bs4 import BeautifulSoup, NavigableString, Tag

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://stav-fg.github.io"
PAGES = [  # (file, url path, short name)
    ("index.html", "/", "Home"),
    ("about.html", "/about.html", "About me"),
    ("work/index.html", "/work/", "My work"),
    ("cv.html", "/cv.html", "CV"),
]
CV_PDF = "/assets/stav-fisher-gross-cv.pdf"
CONTACT = (f"Email: stav.bsh@gmail.com · LinkedIn: https://linkedin.com/in/stav-bsh · "
           f"CV (PDF): {SITE}{CV_PDF} · Tel Aviv, Israel")


def soup(path):
    return BeautifulSoup((ROOT / path).read_text(encoding="utf-8"), "html.parser")


def absolute(href):
    if href.startswith("mailto:"):
        return href.split("?")[0]
    return SITE + href if href.startswith("/") else href


def squash(s):
    return re.sub(r"\s+", " ", s).strip()


def inline(node):
    """Text of a node with links and bold kept as Markdown. Skips aria-hidden parts."""
    out = []
    for c in node.children:
        if isinstance(c, NavigableString):
            out.append(str(c))
        elif isinstance(c, Tag):
            if c.get("aria-hidden") == "true" or c.name in ("svg", "script", "style"):
                continue
            text = inline(c)
            if c.name == "a" and c.get("href"):
                href = absolute(c["href"])
                label = squash(text)
                out.append(label if href in ("mailto:" + label, label) else f"[{label}]({href})")
            elif c.name in ("strong", "b"):
                out.append(f"**{squash(text)}**")
            elif c.name == "br":
                out.append(" ")
            else:
                out.append(text)
    return re.sub(r"[ \t\r\n]+", " ", "".join(out))


def text(node):
    return squash(inline(node)) if node else ""


def cls(node):
    return node.get("class", []) if isinstance(node, Tag) else []


# ---------- page content as Markdown ----------

def block(node, depth=0):
    """Markdown lines for one element and its children."""
    if not isinstance(node, Tag) or node.get("aria-hidden") == "true":
        return []
    name, c = node.name, cls(node)
    if name in ("script", "style", "svg", "nav", "header") or {"skip", "back-link", "next", "btns"} & set(c):
        return []
    if name == "form" and "gate" in c:
        return ["This case study is password protected. The text is encrypted and is only "
                "decrypted in a browser after the password is entered, so it is not part of this file. "
                "To ask for the password, email stav.bsh@gmail.com.", ""]
    if name in ("h1", "h2", "h3", "h4"):
        return ["#" * int(name[1]) + " " + text(node), ""]
    if name == "p":
        t = text(node)
        return [t, ""] if t else []
    if name == "img":
        alt = squash(node.get("alt", ""))
        return [f"Image: {alt}", ""] if alt else []
    if name == "blockquote":
        return ["> " + text(node), ""]
    if name == "figure" and node.find("blockquote"):
        cap = node.find("figcaption")
        return block(node.find("blockquote")) + ([text(cap), ""] if cap else [])
    if name == "figure":
        img, cap = node.find("img", alt=True) and next((i for i in node.find_all("img") if i.get("alt")), None), node.find("figcaption")
        alt = squash(img.get("alt", "")) if img else ""
        line = f"Image: {alt}" + (f" (caption: {text(cap)})" if cap else "")
        return [line, ""] if alt else []
    if name in ("ul", "ol"):
        if "tags" in c or "skill-tags" in c:
            return [", ".join(text(li) for li in node.find_all("li")), ""]
        if "cv-contact" in c:
            return [" · ".join(text(li) for li in node.find_all("li")), ""]
        lines = []
        for i, li in enumerate(node.find_all("li", recursive=False), 1):
            lines += list_item(li, i if name == "ol" else None, depth)
        return lines + [""]
    lines = []
    for child in node.children:
        lines += block(child, depth)
    return lines


def list_item(li, n, depth):
    c = cls(li)
    if "project" in c:      # a case study card
        title = text(li.find("h3"))
        link = li.find("a", class_="project-link")
        tags = ", ".join(text(t) for t in li.select("ul.tags li"))
        return [f"### {title}", "", text(li.find("p", class_="meta")), "",
                text(li.select_one(".project-text > p:not(.meta)")), "",
                f"Tags: {tags}", "",
                f"Case study (password protected): {absolute(link['href'])}", ""]
    if "stop" in c:         # a stop on the About timeline
        body = li.find("div", class_="stop-body")
        head = [text(li.find("p", class_="stop-date"))]
        h3 = body.find("h3", recursive=False)
        if h3:
            head.append(text(h3))
        sub = [text(p) for p in body.find_all("p", recursive=False)
               if {"stop-tag", "stop-org"} & set(cls(p)) and "stop-tag--inner" not in cls(p)]
        lines = ["### " + " · ".join(head), ""]
        if sub:
            lines += [" · ".join(sub), ""]
        for p in body.find_all("p", recursive=False):
            if "stop-tag--inner" in cls(p):
                lines += [f"**{text(p)}**", ""]
            elif not {"stop-tag", "stop-org"} & set(cls(p)):
                lines += [text(p), ""]
        return lines
    if "role" in c:         # a job on the CV
        h3 = li.find("h3")
        org, job = text(h3.find(class_="org")), text(h3.find(class_="job"))
        return [f"### {org} · {job}", "", text(li.find("p", class_="when")), ""] + \
               [f"- {text(x)}" for x in li.select(".role-body > ul > li")] + [""]
    if li.find(["h3", "h4"]):  # a titled item: strengths, process steps
        lines = []
        for child in li.children:
            lines += block(child, depth)
        return lines
    marker = f"{n}." if n else "-"
    return ["  " * depth + f"{marker} {text(li)}"]


def page_markdown(path):
    s = soup(path)
    lines = []
    for child in s.find("main").children:
        if isinstance(child, Tag) and child.get("id") == "projects" and path != "index.html":
            lines += ["## Case studies", "", "The same five case studies as on the Home page, listed above.", ""]
            continue
        lines += block(child)
    out = "\n".join(lines)
    return re.sub(r"\n{3,}", "\n\n", out).strip()


# ---------- the two files ----------

def cases():
    s = soup("index.html")
    out = []
    for li in s.select("ol.project-list > li.project"):
        out.append({
            "title": text(li.find("h3")),
            "meta": text(li.find("p", class_="meta")),
            "line": text(li.select_one(".project-text > p:not(.meta)")),
            "tags": ", ".join(text(t) for t in li.select("ul.tags li")),
            "href": li.find("a", class_="project-link")["href"],
        })
    return out


def description(path):
    m = soup(path).find("meta", attrs={"name": "description"})
    return m["content"] if m else ""


def build():
    today = datetime.date.today()
    stamp = f"{today.day} {today:%B %Y}"
    cv = soup("cv.html")
    summary = text(cv.find("p", class_="cv-lead"))
    title = text(cv.find("p", class_="title"))
    home = soup("index.html")
    intro = [text(home.find("h1"))] + [text(p) for p in home.select(".landing-text > p:not(.btns)")]
    roles = []
    for li in cv.select("ol.roles > li.role"):
        h3 = li.find("h3")
        roles.append(f"- {text(li.find('p', class_='when'))}: {text(h3.find(class_='org'))}, "
                     f"{text(h3.find(class_='job'))}")
    work = soup("work/index.html")
    strengths = [f"- **{text(li.find('h3'))}.** {text(li.find('p'))}" for li in work.select("ol.strengths > li")]
    process = [f"{i}. **{text(li.find('h3'))}.** {text(li.find('p'))}"
               for i, li in enumerate(home.select("ol.process > li"), 1)]
    edu = text(cv.find("section", attrs={"aria-labelledby": "cv-education"}).find("p"))
    reco = home.select_one("section.reco figure")
    reco_lines = (f"Recommendation, from the Home page:\n\n> {text(reco.find('blockquote'))}\n>\n> {text(reco.find('figcaption'))}\n\n"
                  if reco else "")

    case_list = []
    for c in cases():
        case_list.append(f"- [{c['title']}]({SITE}{c['href']}): {c['meta']}. {c['line']} "
                         f"Tags: {c['tags']}. Password protected.")

    llms = f"""# Stav Fisher Gross

> {summary}

{title}. {CONTACT}

This is the plain-text guide to Stav's portfolio at {SITE}/, for AI tools that read it on someone's behalf. What it says about Stav is taken word for word from the site. The full public text of every page is in {SITE}/llms-full.txt. Last built {stamp}.

{" ".join(intro)}

Experience, from the CV:

{chr(10).join(roles)}

Education: {edu}

{reco_lines}What I’m best at, from the My work page:

{chr(10).join(strengths)}

How I work with AI, from the Home page:

{chr(10).join(process)}

About the case studies: each one is password protected. The case study text is encrypted and is only decrypted in a browser after the password is entered, so a tool that only fetches the HTML sees the title and one-line summary, not the case study. To ask for the password, email stav.bsh@gmail.com.

## Case studies

{chr(10).join(case_list)}

## Pages

""" + "\n".join(f"- [{name}]({SITE}{url}): {description(path)}" for path, url, name in PAGES) + f"""
- [CV as PDF]({SITE}{CV_PDF}): The same CV as a PDF to download.

## Optional

- [Full text of every page]({SITE}/llms-full.txt): The public text of the Home, About me, My work and CV pages, and the open part of each case study page, in Markdown.
"""

    full = [f"# Stav Fisher Gross: the full text of the portfolio", "",
            f"> {summary}", "",
            f"The public text of every page on {SITE}/, word for word, in Markdown. "
            f"Image descriptions are the site's alt text. Last built {stamp}. "
            f"A shorter guide is at {SITE}/llms.txt.", ""]
    for path, url, name in PAGES:
        full += ["---", "", f"Page: {name}. {SITE}{url}", "", page_markdown(path), ""]
    for c in cases():
        path = c["href"].lstrip("/")
        full += ["---", "", f"Page: {c['title']} case study. {SITE}{c['href']}", "", page_markdown(path), ""]
    full += ["---", "", "## Contact", "", CONTACT, ""]

    (ROOT / "llms.txt").write_text(llms, encoding="utf-8", newline="\n")
    (ROOT / "llms-full.txt").write_text(re.sub(r"\n{3,}", "\n\n", "\n".join(full)), encoding="utf-8", newline="\n")
    for f in ("llms.txt", "llms-full.txt"):
        t = (ROOT / f).read_text(encoding="utf-8")
        print(f"{f}: {len(t.split())} words")


if __name__ == "__main__":
    build()
