"""One case study password per person, and who opened what. Run it with Viewers.cmd.

The list lives in private/viewers.csv: number, name, password, date given, status. It never leaves
this computer. tools/lock_cases.py locks the cases for every password in the list, so a password
given to someone works at once if it was already there the last time the cases were published.
The site reports only a number and a case ("viewer-07-clinic-management") to GoatCounter. Names are
added here, on this computer.
"""

import csv
import datetime as dt
import json
import os
import re
import secrets
import subprocess
import sys
import tempfile
import time
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FILE = ROOT / "private" / "viewers.csv"
KEY = ROOT / "private" / "goatcounter-key.txt"
API = "https://stavfg.goatcounter.com/api/v0"
SITE = "https://stav-fg.github.io"
FIELDS = ["number", "name", "password", "given", "status"]
SPARE = 30  # unassigned passwords kept ready, so giving one out needs no new publish
LETTERS = "abcdefghjkmnpqrstuvwxyz23456789"  # no i, l, o, 0 or 1: easy to read out
CODE = re.compile(r"[a-z2-9]{4}(?:-[a-z2-9]{4}){3}")
STOPPED = "stopped"
DAYS = 90


class ListError(ValueError):
    """A fixed message safe to display in the launcher."""


def new_password():
    """16 random characters, about 79 bits: the encrypted pages are public, so guessing must be hopeless."""
    return "-".join("".join(secrets.choice(LETTERS) for _ in range(4)) for _ in range(4))


def valid(password):
    """A code made here, or one Stav chose herself: 16 or more printable characters, no spaces at the ends."""
    return bool(CODE.fullmatch(password)) or (len(password) >= 16 and password.isprintable())


def load():
    if not FILE.exists():
        return []
    raw = FILE.read_bytes()
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw.decode("cp1255", "replace")  # saved from Excel on a Hebrew Windows
    lines = text.splitlines()
    rows = list(csv.DictReader(lines, delimiter=";" if lines and ";" in lines[0] else ","))
    out, numbers, passwords = [], set(), set()
    for row in rows:
        row = {f: (row.get(f) or "").strip() for f in FIELDS}
        if not any(row.values()):
            continue
        if not row["number"].isdigit() or not valid(row["password"]):
            raise ListError("private/viewers.csv has a damaged line. Nothing was changed.")
        row["number"] = int(row["number"])
        if row["number"] in numbers or row["password"] in passwords:
            raise ListError("private/viewers.csv has a repeated line. Nothing was changed.")
        numbers.add(row["number"])
        passwords.add(row["password"])
        out.append(row)
    return out


def save(rows):
    """Write beside the list, then swap, so a crash never leaves half a list."""
    fd, name = tempfile.mkstemp(prefix="viewers-", suffix=".tmp", dir=FILE.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8-sig", newline="") as fh:
            writer = csv.DictWriter(fh, FIELDS)
            writer.writeheader()
            writer.writerows(rows)
        os.replace(name, FILE)
    except PermissionError:
        Path(name).unlink(missing_ok=True)
        raise ListError("Close private/viewers.csv in Excel first, then try again.") from None
    except BaseException:
        Path(name).unlink(missing_ok=True)
        raise


def is_free(row):
    return not row["name"] and row["status"] != STOPPED


def topped_up(rows):
    """The list with enough unassigned passwords. Numbers are never used twice."""
    rows = list(rows)
    number = max((r["number"] for r in rows), default=0)
    while sum(map(is_free, rows)) < SPARE:
        number += 1
        rows.append(dict(number=number, name="", password=new_password(), given="", status=""))
    return rows


def active(rows):
    return [(r["number"], r["password"]) for r in rows if r["status"] != STOPPED]


def give(rows, name, today):
    row = next((r for r in rows if is_free(r)), None)
    if row is None:
        raise ListError("No spare passwords. Run Change-password.cmd and publish, then try again.")
    row["name"], row["given"] = " ".join(name.split()), today
    return row


def opened(hits, rows):
    """GoatCounter hits -> (last day, name, case, visits), newest first."""
    names = {r["number"]: r["name"] or f"Password {r['number']} (no name yet)" for r in rows}
    names[0] = "The main password"
    out = []
    for hit in hits:
        m = re.fullmatch(r"/?viewer-(\d+)-([a-z-]+)", hit.get("path") or "")
        if not m:
            continue
        days = [d["day"] for d in hit.get("stats") or [] if d.get("daily")]
        number = int(m[1])
        out.append((max(days, default="?"), names.get(number, f"Password {number}"),
                    m[2].replace("-", " ").capitalize(), hit.get("count", 0)))
    return sorted(out, reverse=True)


def ask_counter(path, retry=True, **params):
    """curl, because this computer's Python refuses GoatCounter's certificate chain. The key goes in
    a temporary header file, not on the command line."""
    if not KEY.exists():
        raise ListError("Missing private/goatcounter-key.txt.")
    fd, header = tempfile.mkstemp(suffix=".txt")
    try:
        with os.fdopen(fd, "w", encoding="ascii") as fh:
            fh.write(f"Authorization: Bearer {KEY.read_text(encoding='utf-8-sig').strip()}\n")
        r = subprocess.run(["curl", "-s", "-m", "30", "-H", "@" + header, "-w", "\n%{http_code}",
                            f"{API}{path}?{urllib.parse.urlencode(params)}"],
                           capture_output=True, text=True, encoding="utf-8")
    finally:
        os.remove(header)
    body, _, code = r.stdout.rpartition("\n")
    if code != "200" and retry:  # it sometimes answers with a passing error
        time.sleep(2)
        return ask_counter(path, retry=False, **params)
    if code != "200":
        raise ListError(f"The visitor counter did not answer (code {code or 'none'}). Try again later.")
    return json.loads(body)


def fetch_hits():
    end = dt.date.today()
    # GoatCounter reads the end date as that day's midnight, so today needs tomorrow's date.
    span = {"start": (end - dt.timedelta(days=DAYS - 1)).isoformat(),
            "end": (end + dt.timedelta(days=1)).isoformat()}
    hits = []
    while True:
        seen = {"exclude_paths": ",".join(str(h["path_id"]) for h in hits)} if hits else {}
        page = ask_counter("/stats/hits", limit=100, **seen, **span)
        hits += page.get("hits") or []
        if not page.get("more") or not page.get("hits"):
            return hits


def show_opened():
    found = opened(fetch_hits(), load())
    if not found:
        print(f"\nNobody has opened a case study with a password in the last {DAYS} days.")
        return
    print(f"\nLast {DAYS} days, newest first:\n")
    for day, name, case, visits in found:
        print(f"  {day}   {name}   {case}   {visits} visit{'s' if visits != 1 else ''}")


def give_password():
    rows = load()
    if not rows:
        raise ListError("There is no list yet. Run Change-password.cmd first, and publish.")
    name = input("Who is it for? (name, company): ").strip()
    if not name:
        return
    row = give(rows, name, dt.date.today().isoformat())
    save(rows)
    text = f"{SITE}\nPassword for the case studies: {row['password']}"
    print(f"\nNumber {row['number']}, for {row['name']}:\n\n{text}\n")
    if subprocess.run(["clip"], input=text.encode("utf-16"), check=False).returncode == 0:
        print("Copied. Paste it into your message.")
    print(f"{sum(map(is_free, rows))} spare passwords left.")


def show_people():
    people = [r for r in load() if r["name"]]
    if not people:
        print("\nYou have not given anyone a password yet.")
    for r in people:
        print(f"  {r['number']:>3}   {r['given']}   {r['name']}   {r['password']}   {r['status']}")
    return people


def stop_password():
    if not show_people():
        return
    choice = input("\nNumber to stop (Enter to go back): ").strip()
    rows = load()
    row = next((r for r in rows if str(r["number"]) == choice and r["name"]), None)
    if row is None:
        print("Nothing changed.")
        return
    row["status"] = STOPPED
    save(rows)
    print(f"{row['name']} is marked. It still works until you run Change-password.cmd and publish.")


MENU = [("Give someone a password", give_password), ("See who opened my work", show_opened),
        ("Show the people on my list", show_people), ("Stop a password", stop_password)]


def main():
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(errors="replace")
    while True:
        print()
        for i, (label, _) in enumerate(MENU, 1):
            print(f"  {i}  {label}")
        try:
            choice = input("\nChoose a number (Enter to close): ").strip()
            if not choice:
                return
            if choice in map(str, range(1, len(MENU) + 1)):
                MENU[int(choice) - 1][1]()
        except ListError as error:
            print(error)
        except (EOFError, KeyboardInterrupt):
            return


if __name__ == "__main__":
    main()
