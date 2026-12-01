# Next steps for the portfolio

For Stav and her Claude. This file is temporary: delete it when the steps are done.

## What was decided

- Stav is applying for individual-contributor roles. The site calls her a "lead product designer for complex software".
- The AI work is recent proof, not the label. The site should not present her as only a designer of AI features.
- "12 years" of design experience, "UX department" in place of "UX wing", and "Lead Product Designer" as the title label.
- All five case studies stay, and the About page keeps its order.

## For Claude: how to work

- First present this plan to Stav in your own words, as a short numbered list with the time each step takes. Ask her which step to start with.
- Work one step at a time. Show her the result before you publish anything, and stop after each step until she says go.
- Never invent a number, a date or a claim. If a step needs a fact, ask Stav.
- Never commit `private/`, `source-material/`, `notes/`, `drafts/`, `HANDOFF.md`, `env/` or `.confidential-terms`.
- Before each publish: `tools/scan.py`, then `tools/lock_cases.py` if a case study changed, then `tools/build_llms.py`. Use the interpreter in `env/`, as `README.md` says.

## Step 1. Finish what the pull request started (1 hour)

1. In `private/cases/service-reply-email.html` and `private/cases/real-time-classification.html`, change the ROLE text "Product Design Lead" to "Lead Product Designer". Run `tools/lock_cases.py`. The template text and the stylesheet version (42) are already updated.
2. Reprint the CV PDF with the command in `README.md`.
3. Check the new PDF: dump its text with `tools/pdfpages.py`. The four jobs must come right after the "Experience" heading, and "Skills and tools" must have its spaces. If the jobs still come last, tell Ehud: the print fix in `css/site.css` did not work.
4. Run `tools/figma_text_sync.py` as `README.md` describes, and give Stav the list of lines to change in Figma ("Portfolio 26"), so Figma and the site match.
5. Run `tools/build_llms.py`, then publish.

## Step 2. New link-preview image (30 minutes)

`assets/og-card.png` is the picture that shows when the site's link is shared. It is an older design: it has the old headline, the old title and a tagline about AI only, a different typeface from the site, and a purple ellipse that belongs to nothing on the site. Apps that crop the preview to a square cut the headline on both sides.

Stav exports a new one from Figma, 1200 by 630: the home headline, her name and "Lead Product Designer", in the site's typefaces, with all text inside the middle 630 px so square crops stay readable. Replace the file, publish, and check how the link looks when shared in a chat app.

## Step 3. Ask for the numbers (45 minutes, early in the day, because answers take time)

Each case study gets one measured result. The questions for each one are in the work list (see Step 4). Help Stav write short messages to the people who have the numbers. Where exact counts are confidential, a percentage or a range is fine.

## Step 4. Case-study work list (2.5 hours for the screens)

The list is in a Google Doc shared with Stav: "Portfolio case studies: work list for Stav".
https://docs.google.com/document/d/1k0TOmNoKWDfwakZE_mUMwrj_jwdc3_6Mf9ZV81xChKA/edit

Ask Stav to export it as Markdown or paste it for you. For each case study it has the result to add, two decisions to show, and fixes with their exact place.

- Text fixes go in `private/cases/<slug>.html`. You can make these yourself once Stav agrees.
- Screen fixes need a new export from Figma into `private/assets/<slug>/`. List them for Stav by screen, and place the new files when she has them.
- Add a result sentence only when Stav gives you the number.
- After each case study: `tools/lock_cases.py`, `tools/build_llms.py`, check the page locally, publish.

## Step 5. Videos (2 hours), after the screen fixes, because the videos show those screens

**AI Email Reply, export again:**
- Two zooms, not ten: one on the drafted reply (about 0:10 to 0:13), one on the Manage Sources window (about 0:16 to 0:18). Each takes about one second and zooms in about 1.3 times. Full screen the rest of the time.
- Last caption: "The service representative always clicks to send. A person approves every reply."
- Keep the length (44.03 seconds) and the timing of every other caption, so the voice track still fits. Keep the file under 10 MB.

**Real-Time Classification, new, about 40 seconds, six captions:**
1. Filling in a support case's fields by hand takes four to eight minutes.
2. An administrator trains a model in a few steps, with no code.
3. Each field gets two lines. Above the first, the model fills it in. Between them, it suggests. Below, a person decides.
4. Accuracy and coverage change as the lines move.
5. After launch, the monitoring page shows how each field performs.
6. The administrator decides how much the model does on its own.

Same rules for both: at most two gentle zooms, captions that finish their thought, under 10 MB. Check the wording of each caption with Stav.

**Voice track.** Ehud's agent adds the narration. When a video is exported, Stav sends the MP4 file to Ehud, with the caption text and the time each caption appears. His agent returns the same video with the voice on it. Place that file in the case study the way the AI Email Reply video is placed, with a poster image, then run `tools/lock_cases.py`.

## Later: decisions

Each case study should show two real decisions: the options, the choice, the reason and the cost. The work list has the prompts. This is best done the day after, once the numbers have arrived.

## When everything is done

Delete this file and publish.
