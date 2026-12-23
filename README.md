# Stav Fisher Gross — portfolio and CV

Static site. No build step, no framework, no dependencies. It deploys to GitHub Pages as is.

The design lives in the Figma file "Portfolio 26" and is built here from it.

## Text comes from Figma

Figma is the source for every word on the site. To bring Figma's text over after an edit there:

1. `env\Scripts\python tools\figma_text_sync.py prepare` writes `private/figma-sync/figma_check.js`.
2. Run that code with the Figma tool (use_figma) on "Portfolio 26". It returns, per page, the lines
   that are new in Figma and the numbers of site lines Figma no longer has.
3. `env\Scripts\python tools\figma_text_sync.py show <page> <n> ...` prints those site lines.
4. Change the text where it lives: `index.html`, `about.html`, `cv.html`, `work/index.html`, or for the
   password-protected parts `private/cases/<slug>.html` and `CASES` in
   `tools/lock_cases.py`. Then run `tools/lock_cases.py`, and reprint the CV PDF if the CV changed.

The nav, the footer and the password form always show up as small differences, because Figma splits
them into separate text boxes. Which frame belongs to which page is listed in the script.

The CV PDF is the CV page printed. After changing `cv.html`, run the local server and print it
again (Microsoft Edge, which is on every Windows machine):

```
"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --headless=new --no-pdf-header-footer --print-to-pdf="%CD%\assets\stav-fisher-gross-cv.pdf" http://localhost:8321/cv.html
```

## Change the case study password on Windows

Use your working copy with the original files in `private/cases/` and `private/assets/`.
Keep a separate backup of that folder. The public repository alone cannot rebuild the cases.

1. Save a new, unique password in a password manager. Use at least 16 characters.
2. Double-click **Change-password.cmd** in the project folder. Enter the password twice.
   The window hides what you type. Wait for confirmation that all five cases were verified.
3. Test the site locally in a fresh window. Check the new password, the previous one, images
   and videos. Publish the updated `work/` pages and all `assets/locked/` changes together,
   including removals. The launcher only updates your local files.

The main password opens each study, and so does every personal password (next section).
Visitors enter a password once: the browser keeps it for that
tab's session (sessionStorage, cleared when the tab or browser closes) and opens the other
cases with it. It stays out of URLs and project files. A browser password manager
may offer to remember it. Older copies still accept the password they were built with.
Retire any legacy password file after verifying your backup and the new build.

## One password per person

`Change-password.cmd` also locks the cases for every password in `private/viewers.csv`, a list
that stays on this computer. It keeps 30 spare passwords ready, so after one publish you can
give them out without publishing again.

Double-click **Viewers.cmd** to give someone a password, see who opened which case study, show
the list, or stop a password. Stopping one takes effect after you run `Change-password.cmd` and
publish. Older copies of the pages still accept it.

When a personal password opens a case, the page sends its number and the case name (for example
`viewer-07-clinic-management`) to GoatCounter. It never sends a name or a password, and the main
password is not reported. Names are matched to numbers only in Viewers.cmd. A forwarded password
still shows as the person who first got it. Back up `private/viewers.csv` with the rest of `private/`.

## Python environment

The launcher needs the project's Python environment. To check installed packages offline, run

```
env\Scripts\python -IB tools\setup.py --check-deps
```

To install the pinned versions in an existing environment when needed, run

```
env\Scripts\python -m pip install -r requirements.txt
```

## Editing the project list or a case study

The project list is public in `index.html` and `work/index.html`. Edit case material only in
`private/cases/<slug>.html` and `private/assets/<slug>/`. Add new cases to `CASES` in
`tools/lock_cases.py`. A case marked `listed=False` is omitted from the next-case links.

Run the launcher again after edits, entering the current password twice to keep it.
On macOS or Linux use

```
env/bin/python -IB tools/lock_cases.py
```

The builder encrypts each case and its media with a separate salt and verifies the files
before replacing the public copies. Keep the browser scripts, page template and generated
files together. There is no general visit counting and there are no phone alerts. Only the
personal passwords above are reported.

## Text for AI tools

`llms.txt` and `llms-full.txt` are the site's text in Markdown, for AI assistants that a recruiter
sends to read the portfolio (format: llmstxt.org). They are built from the public pages, never from
`private/`, so the case studies appear only as their title and one-line summary. After any text change,
and before each publish, rebuild them:

```
env\Scripts\python tools\build_llms.py
```

`robots.txt` lets in only assistants that a person sent (Claude-User, ChatGPT-User, Perplexity-User,
MistralAI-User). Search engines and training crawlers are kept out until go-live.

## Deployment

The repo is named `stav-fg.github.io`, so GitHub Pages publishes the default branch at that address.
There is no workflow to configure.

## Layout

Committed, because it is the published website:

```
index.html              the landing page
about.html              about me and the timeline
cv.html                 single column; printed, it is assets/stav-fisher-gross-cv.pdf
work/                   My work (index.html) and one file per case study, encrypted (built, do not edit by hand)
css/site.css            the whole design system, tokenised on :root
js/unlock.js            decrypts a case study in the browser once the password is right
assets/                 web-sized imagery; assets/site/ holds the public images, assets/locked/ the encrypted screens
tools/                  the build and sync scripts
llms.txt, llms-full.txt the site's text for AI tools (built by tools/build_llms.py)
robots.txt              search engines out, AI assistants a person sent allowed
```

Local only, never committed, because a GitHub Pages repo is public:

```
source-material/        every input
private/                original case studies, media and working notes
```
