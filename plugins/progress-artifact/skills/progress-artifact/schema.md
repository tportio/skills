# progress-artifact data schema (schema 1)

`render.js` `validate()` is the source of truth; `node tool.mjs check <dir>` runs it. `example/` fills every field.
Unknown fields are reported as problems, so a typo shows up instead of silently disappearing.

## Text marks

Every string is plain text plus three marks: `` `code` ``, `**bold**`, and `{you}` (the reader's chip, for a step
only the reader can take). Nothing else is HTML. A `body` (free sections and `more` topics) is a list of lines:
paragraphs split by `""`, `- ` or `1. ` list items nested by two spaces, and ```` ``` ```` fences for preformatted
text. Statuses are always one of `live`, `built`, `ready`, `block`, `todo`, `temp`, `done` (`done` since backbone 1.5.0). Stamps are
`YYYY-MM-DD HH:MM KST`; `when` columns are `MM-DD` or `MM-DD HH:MM`, or what a plan waits on ("after plan").

## progress.json (page level)

| Field | Required | What it holds |
| --- | --- | --- |
| `schema` | yes | `1` |
| `title` | yes | The project's own name, 2–4 words. Also pass it as the publish `title`. |
| `languages` | no | `["en"]` or `["en", "ko"]`. `"ko"` shows the EN / 한국어 switch. |
| `eyebrow` | no | Where it runs: environment · host · account · epic. |
| `summary` | yes | One paragraph: what the system does, who builds it, which track ships which deliverable. |
| `asOf` | yes | When page-level data (bar, shared row, more) last changed. |
| `facts` | no | Header lines: versions, hard dates, key numbers. The as-of line is generated; don't write one. |
| `deliverables` | no | Progress bar, delivery order: `{name, status, caption, done?}`. `done` (0–100) only on `built`, when a share can be counted. Caption = state in 2–6 words. |
| `tracks` | yes | Track letters in order, e.g. `["a", "b", "c"]`. Each needs `track-<letter>.json`. |
| `shared` | no | The Shared row of "your part": `{now, next, later}`, each a list of `{text, note?}`. |
| `kit` | no | Command kit under "your part", one string per item. |
| `stripExtra` | no | Cards no track owns, drawn after the track cards: `{title, status, pill, eyebrow?, body?}`. |
| `sections` | no | Free sections owned by the page (see below). |
| `shape` | no | `{title, file?, eyebrow?, caption?, legend?}`. `file` defaults to `shape.svg`. `legend`: `{status, text}` pills first, then `{retire: true, text}` (the hatched key for parts this work removes, since 1.6.0), then the track chips (generated), then `{chip: "L", text}` keys and `{text}` notes. A `{chip, text}` key whose chip is a track letter replaces that track's generated chip and shows in its colour (1.6.0), so a Korean summary can name tracks without translating their files. |
| `layout` | no | Since backbone 1.6.0. What comes under the schematic, in order: any of `sessions`, `yours`, `tracks`, `more`, and the `id` of free sections (the page's or a track's). The header (title, facts, deliverables bar) and the schematic always come first. Without `layout` the page uses the fixed order and places sections by `after`. A `progress.ko.json` with `layout` is a Korean summary (below). |
| `tracksIntro` | no | One sentence above the lanes: where the tracks came from. |
| `more` | no | `{hint?, topics: [{title, body}]}`. Collapsed, text only. |

## track-<letter>.json (one track, owned by its session)

| Field | Required | What it holds |
| --- | --- | --- |
| `schema`, `letter` | yes | `1`, and the file's own letter. |
| `name` | yes | The track's name, as on its card and lane. |
| `asOf` | yes | When this track's data last changed. Bump it on every update. |
| `asOfNote` | no | A short note after the stamp ("release facts recorded by track B"). |
| `session` | no | Session card: `{id, repo?, status, pill, headline?, doing, next, paused?}`. Any track with one makes the sessions section appear. `paused` (since backbone 1.4.0) is `{since, resume}`: no session is working on the track. `since` is when the last session stopped (`YYYY-MM-DD HH:MM KST`), `resume` one sentence on what restarts it (a date, a trigger, a person). The card is drawn dimmed and dashed with a ⏸ line under its title, and the section eyebrow counts active and paused tracks. A session that ends with a handoff sets it; the session that picks the track up removes it. The work's own status stays in `status` and `pill`. `doing` is text, or a list of bullet items (one event each, oldest first); the card shows it collapsed, as a two-line preview of `headline`, else the first item, else the start of the text (dimmed while closed, since 1.3.0), and opens to all of it. `next` is `{done, next, status, waits?}` (since backbone 1.3.0), drawn as a labeled list under Next: `done` the last finished step with its time, `next` the one next step (the first plan step), `status` where the track stands in one line, `waits` what the next step waits on (a person, a trigger or a date), left out when nothing blocks. One sentence each. A plain string (data from before 1.3.0) still renders, as one unlabeled item. `next` and the handoff stay outside the collapsed part. |
| `handoff` | no | `{path, where?}`. Drawn on the session card, or in the lane head when there is no card. `where` = the folder to resume the handoff in. |
| `yours` | no | This track's row of "your part": `{now, next, later}` of `{text, note?}`. A filled Now cell is tinted. |
| `strip` | yes | `{status, pill, eyebrow?, body}`: the track's current state; `body` is text or a list of bullet items (one running thing each). Since backbone 1.2.0 it is drawn inside the track's card: `eyebrow` (scope, milestones) under the name, `body` as "Running now" in the collapsed part, `pill` only when the track has no `session`. |
| `lane` | yes | `{meta?, now?, done: [...], plan: [...]}`. Steps are `{when, title, note?, status?}`; `status` defaults to `live` in `done` and `todo` in `plan`. List `done` oldest first: all but the last collapse on their own. `now` defaults to `asOf`. |
| `sections` | no | Free sections owned by this track. |

## Free sections

`{id?, after, title, eyebrow?, body?, table?, svg?}`, with at least one of `body`, `table`, `svg`.

- `id` (since 1.6.0): lowercase letters, digits and hyphens, unique on the page. A page with `layout` places a section
  by listing its `id` there; `after` is then optional and ignored, and a section not listed is not drawn.

- `after`: `header`, `shape`, `sessions`, `yours`, `strip` or `tracks` (the page order since backbone 1.1.0, which moved
  the schematic up from after the strip to right after the header; since 1.2.0 `strip` is the place between "your part"
  and the timelines, as the strip itself is drawn inside the track cards). The section sits right after that module
  (or where it would be, if the page has none). The page's sections come first, then each track's.
- `table`: `{columns: [...], rows: [[...]]}`. A cell is text or `{status, text}` (a pill).
- `svg`: a file name beside the page. Same rules as `shape.svg`.

## SVG files

`shape.svg` and section diagrams: an `<svg xmlns="http://www.w3.org/2000/svg" viewBox="…">` drawn inline, so it
uses the page's classes and tokens (`n-live` … `n-temp` boxes, `chip-a` … `chip-d`, `flow`, `flow todo`, `lbl`,
`col`, `t`, `s`, `m`, `band`). A style only this diagram needs goes in a `<style>` inside the svg, using `var(--…)`
tokens and selectors that start with `svg `. Scripts, `foreignObject` and `on*` attributes are dropped. Ids are
prefixed with the file name, so files can reuse ids such as the `ah` arrow marker. Set `style="min-width:Npx"` on
the schematic near its viewBox width; section diagrams have no minimum unless they set one.

**Parts this work removes** (since 1.6.0). `retire` is not a status: it sits on top of one, because a part that goes
away is usually live until then. It is drawn in `--retire`, the live background a step darker (lighter in the dark theme), and its text in `--retire-ink`.

- A node: add `retire` to its group, `<g class="n-live retire">`. It keeps its status colours and gets a hatch in the
  retire colour over its box.
- A flow: `<path class="flow retire" … marker-end="url(#ah)"/>`. It is drawn solid in the retire colour, with an
  arrowhead in the same colour. Don't dash it: a dash means "new" (`flow todo`) and is easy to miss.
- Part of a box (one input of an operation, one of two limits): write that line as `<text class="rm">`, which draws it
  in `--retire-ink`, a readable shade of the same green.
- Name the ticket that removes it on the node, in an `rm` line ("removed in PPLUS-123" or "→ 123").
- Add `{retire: true, text}` to the legend.

The renderer adds the hatch pattern and the arrowhead; a diagram only names the classes.

## *.ko.json (Korean copies)

**Korean summary (since 1.6.0).** A `progress.ko.json` that sets `layout` is a summary for Korean readers, not a
translation: its own title, summary, facts and deliverables, its own `shape` (usually `file: "shape.ko.svg"`), and
its own free sections, placed by `layout`. The 한국어 button shows it. It needs no `track-*.ko.json` unless its
`layout` draws a track module (`sessions`, `yours`, `tracks`). It is stamped like a translation, but when the English
`progress.json` changes it is still shown, with one line saying the English page has changed since the summary's
`asOf`.

**Korean translation.** A full copy of one English file (`progress.ko.json`, `track-b.ko.json`), text translated, everything else the same,
plus `"lang": "ko"` and the `sourceHash` that `node tool.mjs stamp <dir> <name>.ko.json` writes. The page shows it only while that
hash matches the English file; otherwise that part shows in English with a notice. A Korean diagram is
`shape.ko.svg` named by the Korean copy's `shape.file`.
