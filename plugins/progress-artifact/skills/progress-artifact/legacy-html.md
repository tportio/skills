# progress-artifact: legacy HTML pages

Use this file only for a page published **before** the data-driven backbone: its file listing has no
`backbone.json`, and the page is one HTML file. Routine updates to such a page follow the sections below.
When the user asks to upgrade the page, convert it instead (SKILL.md, "Convert a legacy page"). New pages are
never made this way.


One engineering sheet per project. Its visual part answers five questions for a reader who opens it cold:
how far the whole project is, which session is doing what, what needs me, where each track stands, and how the system and each track's
history fit together. Everything else (interfaces, documents, notes) is written as plain text in one
collapsed section at the end.

- `legacy-template.html` in this folder: the full stylesheet plus one example of every module. Copy it; don't
  restyle it. Its tokens already meet the Artifact page contract (light and dark, safe-area gutter,
  Google Fonts only, Korean glyphs via IBM Plex Sans KR).

## Make a new page

1. Load `artifact-design` (the page contract). The template already follows it, so skip its design
   process: no new palette, no new fonts.
2. Copy `legacy-template.html` from this skill's folder to `<scratchpad>/<project-slug>.html`.
3. `<title>` = the project's own name, 2–4 words (e.g. "Mini Gateway Pipeline"). No dash and no subtitle.
4. Pick modules from the catalog below. Delete the ones that don't apply, and delete every
   `<!-- MODULE … -->` guide comment.
5. Fill each module with real content. The template's text describes what goes there; none of it may
   be left in the page.
6. Publish: `icon: "status"`, a one-sentence `description`. The page stays private unless the user shares it.
7. Write the URL where the sessions will find it: each handoff file, and the plan if there is one.

## Module catalog

Visual modules, in page order:

| Module     | Keep when                       | Its one job (the home of these facts)                                      |
| ---------- | ------------------------------- | -------------------------------------------------------------------------- |
| `header`   | always                          | name, one-paragraph scope, as-of stamps, versions, hard dates              |
| `progress` | 3–7 deliverables in a fixed order that do not map one-to-one to tracks | how far the whole project is: one bar segment per deliverable |
| `sessions` | 2+ Claude sessions              | what each session does now, its one next step, the handoff path to resume  |
| `yours`    | the reader must decide or act   | a track × Now / Next / Later grid, plus the command kit row                |
| `strip`    | 2+ tracks                       | each track's current state: pill, eyebrow, 1–3 sentences, owner            |
| `table`    | a pick list or comparison helps | ad hoc rows; the last column is a verdict pill                             |
| `shape`    | the system has a flow           | SVG schematic; node colour = status, chip = owner, dashed = not built      |
| `tracks`   | always                          | per-track history and plan; done above the `now` rule (older steps collapsed), plans below |

`progress` in detail: an `<ol class="progress">` that stays inside `<header>`, last, with no section and no
`h2`. One `<li class="seg">` per deliverable in delivery order; `--segs` is their number.

- **Bar class.** On the bar the class answers "is this deliverable delivered?": `b-live` when it has shipped to
  its target, even if a switch keeps it off (the caption says so); `b-ready` when all of it is merged and only the
  deploy is left; `b-built` while it is under way; `b-block`, `b-todo` and `b-temp` as in the status vocabulary.
  The same work may be green here and amber on its track's
  pill, because the pill answers "is it running?".
- **Counted share.** On a `b-built` bar, `style="--done:38%"` draws a counted share (3 of 8 batches), rounded to
  a whole percent. Change it together with the caption. Leave it out when nothing can be counted, and the bar
  stays hatched. Other classes take no `--done`; their caption carries any share.
- **Caption.** The deliverable's name in bold, then its state in 2–6 words, so colour is never the only signal.
  A share inside one deliverable ("3 of 8 batches") belongs here. Write no sentence that counts deliverables
  ("2 of 5 live"): the bar is that tally.
- **Not the strip.** Don't turn the strip into deliverable cards to get this view; the strip stays one card per
  track, and its eyebrow says something the caption does not (scope, the step in flight).
- **Owner and stamp.** A segment has no chip and no stamp. The header paragraph says which track ships which
  deliverable, and the bar is as of the header's stamp, so bump that when a segment changes.
- **Phone.** Below 900 px the segments wrap two to a row, and below 520 px they stack, still in order.
- **Drop it** when every track is exactly one deliverable, because the strip already says it.

`yours` in detail: one row per track in letter order, then a `Shared` row (dashed `own-shared` chip) for
the host, logins and anything no track owns. An empty cell is `<td class="empty">—</td>`; on a phone it
disappears and each row becomes a block of labelled lists. A filled Now cell is tinted amber by the CSS
(the "waiting on someone" colour), so the reader's urgent items stand out without a pill. Bold marks a hard
date. Keep `data-when` on every cell; it is the label a phone shows. Drop a track's row only when that
track has nothing for the reader in any column.

`tracks` in detail: lanes sit side by side in letter order, each half the row wide, and the row scrolls
sideways. Each timeline shows at its full height; nothing scrolls inside a lane. With three or more lanes
each one is 28 px narrower than half, so the edge of the next lane shows. On a phone a lane is 86 % of the
screen. Give each lane `id="lane-<letter>"` and one jump button per lane in the section head (the template
has A–C; a fourth track adds `<button … class="own own-d" data-lane="lane-d" aria-label="Track D">D</button>`). The
template's `<script>` shows the jump buttons only when the row overflows and makes the row
keyboard-scrollable. Keep the script at the end of the page.

Earlier steps collapse, so a long history never makes the lane long. When a lane has two or more finished steps,
every finished step except the most recent goes into a `<details class="earlier">` placed before the lane's
`<ol class="steps">`, closed by default (no `open` attribute). Its `summary` is
`<b>N earlier steps</b><span class="when">MM-DD → MM-DD</span>`: their count, then the first and the last
`.when` among them (one step: `1 earlier step` and its own date). Inside it is an `<ol class="steps">` with those
steps in order, unchanged. So a lane shows, without a click, the summary, its last finished step (whatever its
dot: a failure stays in view if it was the latest), the `now` rule and every plan below it. A lane with only one
finished step has no `details`. (Added 2026-11-30 at Ted's request: the lanes had grown to 40+ steps.)

Then always, and always last:

| Module | Its one job                                                                                   |
| ------ | --------------------------------------------------------------------------------------------- |
| `more` | "Additional information", a `<details>` closed by default. Text only: `h3` topics with paragraphs, lists, `<code>` and `<pre>`. |

Typical `more` topics: interfaces between tracks (what each side expects, whether they match, the PR that
settled it), plans and records (name, state in words, path), measurements, rejected options, commands.
Nothing inside it is drawn: no pills, chips, cards, callouts or diagrams. A fact that needs colour to be
understood belongs in a visual module instead.

Card grids take `style="--cols:N; --min:Wpx"`: N is the most columns, W the narrowest a card may get
before the row wraps. Set `--cols` on the strip to the number of tracks (up to 5).

## Status vocabulary (fixed)

Six classes, with the same meaning on pills (`p-*`), progress bars (`b-*`), timeline dots (`d-*`) and
diagram nodes (`n-*`):

| Class   | Colour            | Means                                                    |
| ------- | ----------------- | -------------------------------------------------------- |
| `live`  | green             | done and running, or verified                            |
| `built` | amber             | exists but not live; in progress; waiting on someone     |
| `ready` | blue              | merged, waiting for the production deploy (Linear "Ready to deploy") |
| `block` | red-orange        | blocked, failed, or a hard date                          |
| `todo`  | grey, dashed edge | not started, planned, deferred                           |
| `temp`  | slate             | a temporary arrangement that will go away                |

The pill's text is free and specific ("Waiting for your review", "S1 passed"). Its class must be one of
the six. Don't add a seventh colour.

`ready` sits between `built` and `live`. Use it only once the work is merged into the release branch; an open PR
or a PR in review is still `built`. A dev check that is still open does not hold it back; say so in the
`<small>` text. When the deploy lands, the item becomes `live`. (Added 2026-11-26 at Ted's request, so a reader
can tell "merged, not shipped" from "still being built" at a glance.)

## Ownership chips

- `own-a` … `own-d` are tracks, with the letter inside. A track keeps its letter for the life of the page,
  even when a new session takes it over. List the session chain in the lane head
  (`0000aaa1` → `0000aaaa`).
- `own-you` is the reader, as an outlined chip with text. Put it on a timeline step only the reader can
  take ("Plan review <You>").
- `own-shared` is an empty dashed circle. It marks the `Shared` row in `yours`.
- The legend under the schematic names every letter in use.

## One home per fact

The page this template came from stated some facts in up to six places. One milestone appeared in the
session card, "Your part", the pick table, the strip, the timeline and "Next", and its three as-of stamps
already disagreed. Every update must touch every copy, and the copies it misses go stale without anyone
noticing. So:

- Whether a deliverable is delivered lives in its **progress** segment. The strip does not repeat the caption.
- A track's current state lives in its **strip** card.
- What a session is doing now, its one next step and where to resume it live in its **sessions** card.
  A step that waits on another session says so there ("after C's contract"). This replaces the old
  "Next" list.
- What the reader must decide lives in **yours**, in that track's row. When a session waits on the
  reader, its session card's "Next" line says "waits on you" and leaves the detail to the row.
- History and the full plan live in the **tracks** timeline, in `<small>`.
- Interfaces, documents and notes live in **more**, as text.

Other sections point to the home ("see track B's timeline") rather than restate it. A card holds 1–3
sentences; anything longer belongs in a timeline `<small>` or in `more`.

## Writing

- Use absolute times: `MM-DD HH:MM` in a timeline's `.when` column, and the full `YYYY-MM-DD HH:MM KST`
  in as-of stamps and in the `now` rule. Don't write "today" or "later". A plan with no date says what it
  waits on ("after plan", "after the contract").
- Put IDs, SHAs, commands, settings and paths in `<code>` (paths in cards use `.path`).
- An `h2` is the question the section answers ("Which session is doing what, and where to resume it").
  The eyebrow carries the module name and, if the section was updated separately, its own as-of stamp.
- Write plain sentences, with no em-dash asides and no "not X but Y". Korean pages follow the
  `korean-wording` skill when it is installed.
- No secrets, tokens or passwords. Internal paths are fine while the page is private. Before the user
  turns on a share link, point out anything that shouldn't leave the team.

## Update an existing page

1. `Artifact` `action: "read"` with the URL, then Read the saved file through its last line. The
   publish is refused until you have.
2. Edit only your own track's session card, `yours` row, strip card and lane, plus `more` topics your
   news changes and the progress segment of a deliverable your news moves. Bump the as-of stamp you touched.
3. Timeline: move finished items above `li.now`, update its date, and add new plans below it. The step that was the
   lane's last finished one moves into `details.earlier`, at its end; bump the summary's count and its last date.
   Then make the session card's "Next" line match the first item below `now`.
4. Publish with `url`. If the publish is refused because another session published first, merge your
   edits onto the version the refusal hands back and publish again. Never pass `force`.

## Before publishing

- Each `<section>` has an `h2` whose `id` its `aria-labelledby` names. `more` is the last section, and
  its `<details>` has no `open` attribute.
- Every `p-*` / `b-*` / `d-*` / `n-*` class is one of the six; the legend matches the letters in use.
- `--segs` equals the number of progress segments, and each caption states the status in words.
- The tracks row has one lane per track and one jump button per lane, and each button's `data-lane`
  names a lane's `id`. The `yours` rows follow the same letters.
- Each lane with 2+ finished steps shows exactly one of them outside `details.earlier`, the most recent; the
  summary's count and dates match the steps inside; no `details.earlier` has `open`.
- No guide comment or template text is left.
- No fact sits in two sections' bodies (spot-check the strip against `sessions`).
- Diagram: labels clear of boxes and arrows, each arrow ends 2 px short of its target box, and the svg
  `min-width` is close to the viewBox width.
