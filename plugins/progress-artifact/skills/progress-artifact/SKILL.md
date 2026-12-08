---
name: progress-artifact
description: Use when making, updating, upgrading or converting a progress page (a claude.ai Artifact) for engineering work split across several Claude sessions or tracks, the "engineering sheet" with a deliverables bar, a schematic, one card per track (its state, session and handoff), the reader's to-do list and per-track timelines. Triggers — "progress artifact", "progress page", "현황판", "진행 현황 아티팩트 만들어줘", "status page for this project", "update the progress page", "upgrade the progress page", "현황판 업그레이드", "현황판에 메모 넣어줘", "현황판 한국어로", or a session that owns a lane on an existing progress page and has news to post.
disable-model-invocation: false
argument-hint: "<현황판 URL 또는 프로젝트 이름> [할 일: 만들기 | 업데이트 | 업그레이드 | 한국어]"
allowed-tools: Bash, Read, Write, Edit, Glob, Grep
---

# progress-artifact

One engineering sheet per project. A fixed backbone (`index.html`, `style.css`, `render.js`) draws the page from
JSON data files published beside it. Sessions change data, never HTML or CSS, so every page looks the same and the
renderer does the arithmetic (bar segments, jump buttons, legend, collapsed history, "now" rule).

- Field reference: `schema.md`. Every field filled in: `example/`.
- Checks and local preview: `node "${CLAUDE_SKILL_DIR}/tool.mjs" check|stamp|preview <dir>`.

## Which page is this?

List the artifact's files (`Artifact` `action: "list"`, `scope: "files"`, `url`).

- `backbone.json` is there: a data page. Use the flows below.
- No `backbone.json` (one HTML file): a legacy page. A routine update follows `legacy-html.md`. Only an explicit
  request to upgrade it converts it ("Convert a legacy page").

## Files

| File | Owner | Holds |
| --- | --- | --- |
| `index.html`, `style.css`, `render.js`, `backbone.json` | this skill | The backbone. Never edited per page. |
| `progress.json` | whoever moves page-level facts | Header, deliverables bar, Shared row, kit, page sections, shape caption, `more`. |
| `track-<letter>.json` | that track's session | Its track card (session, strip, handoff), its "your part" row, lane, its sections. |
| `shape.svg`, other `*.svg` | the page | Diagrams. |
| `*.ko.json` | written only on request | Korean summary (`progress.ko.json` with `layout`) or Korean copies of data files. |

All files sit in one flat folder; there are no subfolders. A session edits its own track file. It touches
`progress.json` only when a deliverable, the Shared row or a page-level fact changes.

## Make a new page

1. `mkdir <scratchpad>/<project-slug>` and copy the backbone and the example into it:
   `cp "${CLAUDE_SKILL_DIR}"/{index.html,style.css,render.js,backbone.json} "${CLAUDE_SKILL_DIR}"/example/* <dir>/`
2. Fill the data with real content (`schema.md`). No example text may remain. Drop what doesn't apply: tracks you
   don't have, `deliverables` when every track is one deliverable, `shape` when there is no flow, `session` when a
   track has no live session.
3. `node "${CLAUDE_SKILL_DIR}/tool.mjs" check <dir>` until it prints `ok`.
4. Publish: `file_path` = `<dir>/index.html`, `files` = every other file in `<dir>`, `title` = the project name,
   `icon: "status"`, a one-sentence `description`.
5. Write the URL where the sessions will find it: each handoff file, and the plan if there is one.

## Update a page (routine news)

1. List the files, then `Artifact` `action: "read"`, `url`, `paths`: every listed file except `style.css` and
   `render.js` (so `index.html`, `backbone.json`, all `*.json` and `*.svg`; `check` needs them all). The files are
   saved to the artifact's scratchpad folder; work there.
2. Edit your own `track-<letter>.json`:
   - `asOf` = the current KST time as you write the update. When something happened goes in its step's `when`.
   - A finished plan step moves to the end of `lane.done` (oldest first; the renderer collapses history and draws
     `now`). A step that has started but not finished stays in `plan` with `status: "built"`. Add new plans.
   - Remove `yours` items your news settles. If your track has a `session`, rewrite `session.next`
     (`{done, next, status, waits?}`): `done` = the step you just finished, `next` = the first plan step, `status`
     = where the track stands, `waits` only when something blocks. A plain-string `next` (written before backbone
     1.3.0) still renders; convert your own track's when you next update it.
   - Stopping work on the track, or picking a paused track up: see "Pause and resume a track".
3. Edit `progress.json` only for what your news makes wrong at page level: a deliverable's segment, the Shared row,
   a fact, a `more` line, the shape caption or `shape.svg`. Bump its `asOf`.
4. Never edit another track's file. If your news makes a line there wrong, tell the user which line, so that
   track's session fixes it.
5. `tool.mjs check <dir>`. A note that a `*.ko.json` is older is expected after an English update; leave it.
6. Publish with `url`: `file_path` = `<dir>/index.html` (the page must be in every publish; it never changes) and
   `files` = only the data files you changed. No `title`, `description` or `icon` on a routine update. If the
   publish is refused because another session published first, read those files again, merge your edit and
   publish again. Never pass `force`.

## Pause and resume a track

Since backbone 1.4.0 a track's card can say that no session is working on it. Both changes are routine updates of
your own track file.

- **Pause.** When your session stops working on the track and leaves a handoff for a new session, set
  `session.paused` = `{since, resume}` (`since` = now, `resume` = what restarts it, usually the first plan step's
  date or trigger) and point `handoff.path` at that handoff.
- **Resume.** A session that picks the track up removes `paused` and adds its id to `session.id`.
- Leave `paused` out while a session works on the track, and out of a handoff written before `/compact`, where the
  same session goes on.
- **Close.** When the track's work is finished for good (backbone 1.5.0), set `status: "done"` on the strip and on
  the session, with a pill that says when ("Done 12-08"), and leave `paused` out: there is nothing to resume. The
  card is drawn closed (ink edge, ✓ pill, dimmed body) and the sessions eyebrow counts it as done. Add the closing
  step to `lane.done` with what settled it, and remove the track's `yours` items. A page on a backbone before 1.5.0
  refuses `done`: upgrade it first (only when asked).

## Choose what comes under the schematic (`layout`)

The header with the deliverables bar and the schematic are fixed. To choose what follows them, set `layout` in
`progress.json` (or in a Korean summary): module names (`sessions`, `yours`, `tracks`, `more`) and section `id`s, in
order. Without it the page keeps the fixed order. A page whose readers only need the structure (a finished epic, a
summary for another team) lists a few sections and leaves the track modules out.

## Mark what this work removes

In the schematic, a part that is live now and goes away when the work is done is marked `retire` (since 1.6.0):
hatched box and a solid flow in the live background a step darker, `rm` text in a readable shade of that green for part of a box, and the ticket that removes it. Details in
`schema.md` under "SVG files". Don't show it with a dashed line or `temp`: a dash means new, and `temp` is a
stopgap, not something this work deletes.

## Put something in the middle of the page

Use an existing home first:

| The news is | It goes in |
| --- | --- |
| A version, hard date or key number | `progress.json` `facts` |
| Something the reader must do or decide | `yours` (the track's) or `shared` |
| Something that happened, a decision, a measurement | a lane step, detail in its `note` |
| Reference to keep but not read every time | a `more` topic |

Content with no home (a note, a comparison table, an extra diagram) becomes a free section: `{after, title,
eyebrow?, body?, table?, svg?}` in the owning track's file, or in `progress.json` when no track owns it. Put a stamp
in `eyebrow` ("Note · 2026-12-02 14:00 KST"). Free HTML is not allowed. When the section's moment has passed, delete
it or move its text into `more`.

- **Placement.** The page order is header → shape → sessions (one card per track) → yours → tracks → more (the
  schematic sits under the title and deliverables bar since backbone 1.1.0; since 1.2.0 the strip is drawn inside each
  track card, and the slot `strip` is the place between "your part" and the timelines). `after` names the module the
  section follows.
  "Above the timelines" is `after: "strip"`; "under the diagram" is `after: "shape"`; "at the end, before
  Additional information" is `after: "tracks"`.
- **A note about something that already has a home.** Keep one copy. Move the detail into the note and leave a
  pointer at the old home ("the checks are in the note above the tracks"), or keep the detail where it is and
  make the note point to it.

## Korean

Pages are English. Write and update only the English files unless the user asks for Korean.

### Korean summary (the usual request, since backbone 1.6.0)

A summary for Korean readers who want the structure and the state, not every session's detail. The 한국어 button
shows it in place of the English page.

1. Make sure `progress.json` `languages` includes `"ko"`.
2. Write `progress.ko.json` with `"lang": "ko"`: title, eyebrow, summary, facts and deliverables in Korean, `tracks`
   as in English, a `shape` with `file: "shape.ko.svg"` and a Korean legend (name the tracks with `{chip: "A", text}`
   keys), free `sections` with an `id` each, and `layout` listing them in order. Pick the sections the work needs;
   the usual ones are how a request moves through the system (a numbered list), the parts and their state (a table
   with status pills), and what the reader must decide. Add `yours`, `tracks` or `more` to `layout` only if you also
   translate the track files they draw.
3. Copy `shape.svg` to `shape.ko.svg` and translate its labels; identifiers stay in English. Check the width of
   every Korean label against its box.
4. Follow `korean-wording` (and `fluent-korean` if installed). Prose is 합니다체.
5. `tool.mjs stamp <dir> progress.ko.json`, `check`, then publish `progress.ko.json`, `shape.ko.svg` and
   `progress.json` if step 1 changed it.

After an English update the summary stays on screen with a line saying the English page has changed. Rewrite it when
the user asks, or when the news would change what a Korean reader decides.

### Korean translation (full copies)

When asked for a full translation instead:

1. Make sure `progress.json` `languages` includes `"ko"`. Change it before stamping.
2. Translate each requested English file in full into `<name>.ko.json`. Statuses, letters, dates, paths and
   code stay as they are. Add `"lang": "ko"`. If the `korean-wording` or `fluent-korean` skill is installed, follow
   it.
3. `tool.mjs stamp <dir> <name>.ko.json …`, naming only the files you translated in step 2, then `check`, then
   publish those `.ko.json` files (and `progress.json` if step 1 changed it).

A Korean copy shows only while its English file is unchanged. After an English update that part shows in English
with a notice until someone asks for Korean again. `stamp` writes only the files you name, so a copy you did not
retranslate keeps its notice; never name one.

## Upgrade a page (only when asked)

1. Read the page's `backbone.json` (`paths`) and compare its `version` with
   `${CLAUDE_SKILL_DIR}/backbone.json`. Equal: say it is up to date and stop.
2. Copy the skill's backbone files into the artifact's scratchpad folder (publish sources must live in the
   scratchpad). Read each one you will publish in full: the Artifact tool requires it for files not written in
   this session.
3. Run `tool.mjs check` on the folder. A schema problem means the new backbone needs data changes; stop and tell
   the user. A note about a section with `after: "shape"` comes from 1.1.0's new order (the diagram moved to the
   top): re-anchor it to `after: "strip"` if it belongs above the timelines, and include that data file in the
   publish.
4. Publish with `url`: `file_path` = `index.html`, `files` = the other backbone files, any file the new
   `backbone.json` no longer lists mapped to `null`, and `title` = `progress.json` `title`. Data files stay as they are.

## Convert a legacy page (only when asked to upgrade it)

1. Read the whole HTML (`Artifact` `read`). Copy the backbone into a new scratchpad folder.
2. Write `progress.json` and one `track-<letter>.json` per lane from the HTML. Convert `<code>` and `<b>` to marks
   and the You chip to `{you}`. Earlier steps and the last finished step all go in `lane.done`, in order.
3. Move the inline `<svg>` to `shape.svg`, adding `xmlns`. Move page-only CSS rules into a `<style>` inside it.
4. `check`, then `preview` and compare it with the old page, then publish to the same `url` with every file and
   `title` = the old `<title>`. The old HTML stays in the artifact's version history.

## Writing rules

- **One home per fact.** A deliverable's state lives in its bar segment, a track's state in its `strip` (drawn as
  "Running now" in the track card), what a session did and does next in `session` ("Recent" and "Next" in the same card), what the reader must do in `yours`, history and plans in the lane,
  interfaces and records in `more`. Elsewhere, point to the home ("see track B's timeline").
- **Statuses** (pills, bars, dots, diagram nodes): `live` done and running or verified · `built` exists but not live,
  in progress, waiting on someone · `ready` merged into the release branch, waiting for the prod deploy (an open or
  in-review PR is still `built`) · `block` blocked, failed, or a hard date · `todo` not started · `temp` a
  temporary arrangement · `done` finished and closed: nothing left to build, run or watch (since backbone 1.5.0; drawn
  in ink with a ✓). Something still running or still watched stays `live`. Pill text is free and specific ("Waiting for your review"). "Paused" is not a status: whether a
  session is working on a track is `session.paused`, and the pill keeps the work's state.
- A track keeps its letter for the life of the page. List the session chain in `lane.meta`.
- Absolute times only: never "today" or "later". A plan with no date says what it waits on.
- IDs, SHAs, commands, settings and paths go in `` `code` ``.
- A card holds 1–3 sentences; longer detail goes in a step `note` or in `more`. The exception is `session.doing`,
  which starts collapsed: write it as a list of short items, one event each (oldest first), and set `headline` to
  one line that says where the session stands when the first item would not. `next` holds one sentence per field
  (`done`, `next`, `status`, `waits`); the card draws them as a labeled list.
- Plain sentences: no em-dash asides, no "not X but Y".
- No secrets, tokens or passwords. Before the user turns on a share link, point out anything that shouldn't leave the team.

## Changing the backbone (maintaining this skill)

Edit `render.js` / `style.css` / `index.html` here, never on a page. Then bump `backbone.json` `version` (patch: a
fix; minor: a new optional field; a breaking schema change also bumps `schema` and adds a migrate step to
`render.js`, so older data still renders). Run `tool.mjs check example`, then copy the
backbone and `example/` into one folder and run `tool.mjs preview` on it. Pages pick the change up only when someone
asks to upgrade them. In the `tportio/skills` repo, bump the plugin `version` in the same commit (the repo's
`CLAUDE.md` has the release checklist).

## Common mistakes

| Mistake | Instead |
| --- | --- |
| Editing `index.html`, `style.css` or `render.js` for one page | Change data. A visual need on every page is a backbone change. |
| Publishing without `file_path` | The page file goes in every publish; `files` alone is refused. |
| Writing the as-of line, `--segs`, jump buttons or "N earlier steps" by hand | The renderer computes them. |
| Updating `*.ko.json` along with an English update | Korean is updated only on request. |
| Naming a `*.ko.json` in `stamp` that you did not retranslate | The stale Korean would show as current. Name only this round's translations. |
| Dashing a flow, or greying a box, that this work removes | Mark it `retire` (hatched, pale green flow) and name the ticket that removes it. |
| Translating every file when the reader wants a Korean overview | Write a Korean summary: `progress.ko.json` with `layout`. |
| Upgrading a backbone during a routine update | Upgrade only when asked. |
