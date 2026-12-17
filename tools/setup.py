#!/usr/bin/env python3
"""
Prepare a machine to continue this project. Works on Windows, macOS and Linux.

    python3 tools/setup.py                       macOS and Linux
    <path-to>\\python.exe tools\\setup.py         Windows

On Windows, call the interpreter by its full path. There is no `py` launcher
on a machine without the python.org installer, and a bare `python` may resolve
to the Microsoft Store stub, which is not an interpreter and fails oddly.

Safe to run more than once. It checks what is present, builds the Python
environment the tools need, and tells you what is still missing.
Run with env/'s Python and --check-deps for an offline, read-only check.
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WIN = os.name == "nt"
VENV = ROOT / "env"
VPY = VENV / ("Scripts/python.exe" if WIN else "bin/python")

ok = warn = 0


def good(msg):
    global ok
    ok += 1
    print(f"  ok    {msg}")


def todo(msg, *hints):
    global warn
    warn += 1
    print(f"  todo  {msg}")
    for h in hints:
        print(f"          {h}")


def have(cmd):
    return shutil.which(cmd) is not None


def run(args, **kw):
    return subprocess.run(args, capture_output=True, text=True, **kw)


def section(title):
    print(f"\n{title}\n")


def check_git():
    if not have("git"):
        todo(
            "git is not installed",
            "Windows: https://git-scm.com/download/win  (installs Git Bash too)",
            "macOS:   xcode-select --install",
        )
        return
    r = run(["git", "--version"])
    if r.returncode != 0:
        todo(
            "git is present but not working",
            "macOS: xcode-select --install. If that seems to do nothing, a stale lock",
            "is the usual cause. See HANDOFF.md.",
        )
        return
    good(r.stdout.strip())


def supported_python():
    # cryptography excludes early 3.9 releases and needs newer cffi on 3.15.
    return (3, 9, 2) <= sys.version_info < (3, 15)


def check_python():
    v = sys.version_info
    if not supported_python():
        todo(f"python {v.major}.{v.minor}.{v.micro} unsupported, need 3.9.2 through 3.14")
    else:
        good(f"python {v.major}.{v.minor}.{v.micro}")


def check_dependencies():
    if not supported_python():
        print("env/ needs Python 3.9.2 through 3.14")
        return 2
    from importlib.metadata import PackageNotFoundError, version

    mismatches = []
    for line in (ROOT / "requirements.txt").read_text(encoding="utf-8").splitlines():
        pin = line.partition("#")[0].strip()
        if not pin:
            continue
        name, expected = pin.split("==")
        try:
            actual = version(name)
        except PackageNotFoundError:
            actual = "missing"
        if actual != expected:
            mismatches.append(f"{pin} (found {actual})")
    if mismatches:
        print(", ".join(mismatches))
        return 1
    try:
        import bs4, fitz, PIL, pymupdf, zstandard
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    except Exception as exc:
        print(f"dependency import failed ({type(exc).__name__})")
        return 1
    return 0


def verify_env():
    return run([str(VPY), "-IB", str(Path(__file__).resolve()), "--check-deps"])


def check_env():
    if VPY.exists():
        r = verify_env()
        if r.returncode == 0:
            good("python environment ready")
            return
        if r.returncode != 1 or not r.stdout.strip():
            todo("could not verify env/", r.stdout.strip() or "check the env/ interpreter")
            return
        print(f"  ...  {r.stdout.strip()}, installing requirements")
    else:
        if not supported_python():
            return
        print("  ...  creating env/")
        r = run([sys.executable, "-m", "venv", str(VENV)])
        if r.returncode != 0:
            todo("could not create env/", r.stderr.strip()[:200])
            return

    pip = VENV / ("Scripts/pip.exe" if WIN else "bin/pip")
    r = run([str(pip), "install", "--quiet", "--disable-pip-version-check",
             "-r", str(ROOT / "requirements.txt")])
    if r.returncode == 0:
        verified = verify_env()
        if verified.returncode == 0:
            good("python environment ready")
        else:
            todo("environment failed verification after installation", verified.stdout.strip())
    else:
        todo("could not install requirements",
             f"try: {pip} install -r requirements.txt",
             r.stderr.strip()[:200])


def check_sources():
    missing = []
    for d in ("carbonmade-originals", "deck-slides", "github-export", "fig-extracts"):
        (good if (ROOT / "source-material" / d).is_dir() else missing.append)(
            f"source-material/{d}" if (ROOT / "source-material" / d).is_dir() else f"source-material/{d}"
        )
    for f in ("handoff-brief-v3.txt", "portfolio-panel-deck.pdf", "carbonmade-copy-pulled.md"):
        p = ROOT / "source-material" / f
        if p.is_file():
            good(f"source-material/{f}")
        else:
            missing.append(f"source-material/{f}")
    for m in missing:
        todo(f"{m} missing")
    if missing:
        print("          All of it is listed in HANDOFF.md section 4, with where to fetch each one.")


def check_site():
    try:
        from urllib.request import urlopen
        with urlopen("https://stav-fg.github.io", timeout=10) as r:
            (good if r.status == 200 else todo)(f"site responding ({r.status})")
    except Exception as e:
        todo(f"could not reach https://stav-fg.github.io ({type(e).__name__})")


def main():
    print(f"\nSetting up in {ROOT}")
    print(f"Platform: {sys.platform}")

    section("Tools")
    check_git()
    check_python()

    section("Python environment")
    check_env()

    section("Source material, gitignored and fetched separately")
    check_sources()

    section("Live site")
    check_site()

    print(f"\n  {ok} ready, {warn} to do\n")
    print("  Next: read HANDOFF.md, then the four files it lists.\n")
    if VPY.exists():
        rel = VPY.relative_to(ROOT)
        print(f"  Run the Figma extractor with:\n    {rel} tools/figextract.py <file.fig> source-material/fig-extracts\n")


if __name__ == "__main__":
    if sys.argv[1:] == ["--check-deps"]:
        sys.exit(check_dependencies())
    main()
