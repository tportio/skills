/* progress-artifact backbone renderer.
   Browser: reads progress.json and track-<letter>.json published beside the page (and their *.ko.json copies in
   Korean), checks them, and draws the engineering sheet. Nothing here is page-specific; pages change only data files.
   Node: require("./render.js").validate(progress, tracks) runs the same checks tool.mjs runs before a publish. */
(function () {
  "use strict";

  var SCHEMA = 1;
  var STATUSES = ["live", "built", "ready", "block", "todo", "temp", "done"];
  var LETTERS = ["a", "b", "c", "d"];
  var AS_OF = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2} KST$/;
  /* Free sections sit right after one of these modules, in this page order. Since backbone 1.1.0 the schematic comes
     right after the header (it was after the strip), so a section with `after: "shape"` now sits above the sessions.
     Since 1.2.0 the strip is drawn inside each track's card; `after: "strip"` still means between "your part" and the
     timelines. */
  var SLOTS = ["header", "shape", "sessions", "yours", "strip", "tracks"];
  /* Backbone 1.6.0: a page (or its Korean summary) may set `layout`, the list of what comes under the schematic, in
     order. Each item is one of these modules or the `id` of a free section. The header (with the deliverables bar) and
     the schematic always come first. Without `layout` the page keeps the order above and places sections by `after`. */
  var MODULES = ["sessions", "yours", "tracks", "more"];
  var SECTION_ID = /^[a-z0-9][a-z0-9-]*$/;
  /* A session's next, as a labeled list in this order (backbone 1.3.0). `waits` is the only optional one. */
  var NEXT_KEYS = ["done", "next", "status", "waits"];

  /* ---------------------------------------------------------------- validation (shared with tool.mjs) */

  function validate(progress, tracks) {
    var out = [];
    var bad = function (where, msg) { out.push("`" + where + "`: " + msg); };
    var isStr = function (v) { return typeof v === "string" && v.trim() !== ""; };
    var str = function (o, k, where, optional) {
      if (o == null || o[k] == null) { if (!optional) bad(where, "`" + k + "` is missing"); return; }
      if (!isStr(o[k])) bad(where + "." + k, "must be a non-empty string");
    };
    var status = function (v, where, optional) {
      if (v == null) { if (!optional) bad(where, "`status` is missing"); return; }
      if (STATUSES.indexOf(v) < 0) bad(where, "status `" + v + "` is not one of " + STATUSES.join(", "));
    };
    var keys = function (o, allowed, where) {
      if (!o || typeof o !== "object") return;
      Object.keys(o).forEach(function (k) { if (allowed.indexOf(k) < 0) bad(where, "unknown field `" + k + "`"); });
    };
    var list = function (v, where) {
      if (v == null) return [];
      if (!Array.isArray(v)) { bad(where, "must be a list"); return []; }
      return v;
    };
    var asks = function (o, where) {
      if (o == null) return;
      keys(o, ["now", "next", "later"], where);
      ["now", "next", "later"].forEach(function (k) {
        list(o[k], where + "." + k).forEach(function (it, i) {
          var w = where + "." + k + "[" + i + "]";
          keys(it, ["text", "note"], w); str(it, "text", w); str(it, "note", w, true);
        });
      });
    };
    var stamp = function (v, where) { if (!AS_OF.test(v || "")) bad(where, "`asOf` must look like `YYYY-MM-DD HH:MM KST`"); };
    var lines = function (v, where) {
      var ok = typeof v === "string" || (Array.isArray(v) && v.every(function (x) { return typeof x === "string"; }));
      if (!ok) bad(where, "must be a string or a list of lines");
    };
    var table = function (tb, w) {
      keys(tb, ["columns", "rows"], w);
      if (!Array.isArray(tb.columns) || !tb.columns.length) { bad(w, "`columns` must be a non-empty list"); return; }
      list(tb.rows, w + ".rows").forEach(function (r, j) {
        var wr = w + ".rows[" + j + "]";
        if (!Array.isArray(r) || r.length !== tb.columns.length) { bad(wr, "needs " + tb.columns.length + " cells"); return; }
        r.forEach(function (c, k) {
          var wc = wr + "[" + k + "]";
          if (c && typeof c === "object") { keys(c, ["status", "text"], wc); status(c.status, wc); str(c, "text", wc); }
          else if (!isStr(c)) bad(wc, "must be text or `{status, text}`");
        });
      });
    };
    var sectionIds = [];
    var sections = function (v, where, placedByLayout) {
      list(v, where).forEach(function (s, i) {
        var w = where + "[" + i + "]";
        keys(s, ["id", "after", "eyebrow", "title", "body", "table", "svg"], w);
        if (s.id != null) {
          if (typeof s.id !== "string" || !SECTION_ID.test(s.id)) bad(w, "`id` is lowercase letters, digits and hyphens");
          else if (sectionIds.indexOf(s.id) >= 0 || MODULES.indexOf(s.id) >= 0) bad(w, "`id` `" + s.id + "` is used twice or names a module");
          else sectionIds.push(s.id);
        }
        if (s.after != null || !placedByLayout) {
          if (SLOTS.indexOf(s.after) < 0) bad(w, "`after` must be one of " + SLOTS.join(", ") + (placedByLayout ? "" : " (or set `layout` and list the section's `id`)"));
        }
        str(s, "title", w); str(s, "eyebrow", w, true);
        if (s.body == null && s.table == null && s.svg == null) bad(w, "needs at least one of `body`, `table`, `svg`");
        if (s.body != null) lines(s.body, w + ".body");
        if (s.table != null) table(s.table, w + ".table");
        if (s.svg != null && !/^[A-Za-z0-9._-]+\.svg$/.test(s.svg)) bad(w + ".svg", "must be a file name ending in .svg, beside the page");
      });
    };
    var COMMON = ["schema", "lang", "sourceHash"];

    var P = "progress.json";
    if (!progress || typeof progress !== "object") { bad(P, "is not an object"); return out; }
    keys(progress, COMMON.concat(["title", "languages", "eyebrow", "summary", "asOf", "facts", "deliverables",
      "tracks", "shared", "kit", "stripExtra", "sections", "shape", "tracksIntro", "more", "layout"]), P);
    var hasLayout = progress.layout != null;
    if (progress.schema !== SCHEMA) bad(P, "`schema` is " + progress.schema + ", this renderer reads " + SCHEMA);
    str(progress, "title", P); str(progress, "summary", P); str(progress, "eyebrow", P, true);
    str(progress, "tracksIntro", P, true);
    stamp(progress.asOf, P);
    list(progress.languages, P + ".languages").forEach(function (l) {
      if (l !== "en" && l !== "ko") bad(P + ".languages", "`" + l + "` is not `en` or `ko`");
    });
    list(progress.facts, P + ".facts").forEach(function (f, i) { if (!isStr(f)) bad(P + ".facts[" + i + "]", "must be a string"); });
    list(progress.kit, P + ".kit").forEach(function (f, i) { if (!isStr(f)) bad(P + ".kit[" + i + "]", "must be a string"); });

    list(progress.deliverables, P + ".deliverables").forEach(function (d, i) {
      var w = P + ".deliverables[" + i + "]";
      keys(d, ["name", "status", "caption", "done"], w); str(d, "name", w); str(d, "caption", w); status(d.status, w);
      if (d.done != null && (d.status !== "built" || !(d.done >= 0 && d.done <= 100))) {
        bad(w, "`done` is a 0–100 share and only goes on a `built` deliverable");
      }
    });

    var letters = list(progress.tracks, P + ".tracks");
    letters.forEach(function (l, i) {
      if (LETTERS.indexOf(l) < 0) bad(P + ".tracks", "`" + l + "` is not one of a, b, c, d");
      else if (i && LETTERS.indexOf(l) <= LETTERS.indexOf(letters[i - 1])) bad(P + ".tracks", "letters must be unique and in order");
    });

    asks(progress.shared, P + ".shared");

    list(progress.stripExtra, P + ".stripExtra").forEach(function (c, i) {
      var w = P + ".stripExtra[" + i + "]";
      keys(c, ["title", "status", "pill", "eyebrow", "body"], w);
      str(c, "title", w); status(c.status, w); str(c, "pill", w); str(c, "eyebrow", w, true); str(c, "body", w, true);
    });

    sections(progress.sections, P + ".sections", hasLayout);

    if (progress.shape != null) {
      var s = progress.shape, ws = P + ".shape";
      keys(s, ["file", "eyebrow", "title", "caption", "legend"], ws);
      str(s, "title", ws); str(s, "file", ws, true); str(s, "eyebrow", ws, true); str(s, "caption", ws, true);
      list(s.legend, ws + ".legend").forEach(function (it, i) {
        var w = ws + ".legend[" + i + "]";
        keys(it, ["status", "chip", "retire", "text"], w); str(it, "text", w);
        if (it.status != null) status(it.status, w);
        if (it.retire != null && it.retire !== true) bad(w, "`retire` is `true` (a key for parts this work removes)");
        if (it.chip != null && !/^[A-Za-z0-9]{1,2}$/.test(it.chip)) bad(w, "`chip` is one or two letters");
      });
    }

    if (progress.more != null) {
      keys(progress.more, ["hint", "topics"], P + ".more"); str(progress.more, "hint", P + ".more", true);
      list(progress.more.topics, P + ".more.topics").forEach(function (tp, i) {
        var w = P + ".more.topics[" + i + "]";
        keys(tp, ["title", "body"], w); str(tp, "title", w); lines(tp.body, w + ".body");
      });
    }

    letters.forEach(function (l) {
      var t = tracks && tracks[l], T = "track-" + l + ".json";
      if (!t || typeof t !== "object") { bad(T, "is missing"); return; }
      keys(t, COMMON.concat(["letter", "name", "asOf", "asOfNote", "session", "handoff", "yours", "strip", "lane", "sections"]), T);
      sections(t.sections, T + ".sections", hasLayout);
      if (t.schema !== SCHEMA) bad(T, "`schema` is " + t.schema + ", this renderer reads " + SCHEMA);
      if (t.letter !== l) bad(T, "`letter` is `" + t.letter + "`, expected `" + l + "`");
      str(t, "name", T); stamp(t.asOf, T); str(t, "asOfNote", T, true);
      if (t.session != null) {
        var w = T + ".session";
        keys(t.session, ["id", "repo", "status", "pill", "headline", "doing", "next", "paused"], w);
        ["id", "pill"].forEach(function (k) { str(t.session, k, w); });
        /* paused: no session is working on the track until `resume` (backbone 1.4.0). A session that ends with a
           handoff sets it; the session that picks the track up removes it. */
        var pz = t.session.paused;
        if (pz != null) {
          if (typeof pz !== "object" || Array.isArray(pz)) bad(w + ".paused", "must be {since, resume}");
          else {
            keys(pz, ["since", "resume"], w + ".paused");
            if (!AS_OF.test(pz.since || "")) bad(w + ".paused", "`since` must look like `YYYY-MM-DD HH:MM KST`");
            str(pz, "resume", w + ".paused");
          }
        }
        /* next: one sentence (before 1.3.0), or {done, next, status, waits?} drawn as a labeled list (backbone 1.3.0). */
        var nx = t.session.next;
        if (nx == null) bad(w, "`next` is missing");
        else if (nx && typeof nx === "object" && !Array.isArray(nx)) {
          keys(nx, NEXT_KEYS, w + ".next");
          ["done", "next", "status"].forEach(function (k) { str(nx, k, w + ".next"); });
          str(nx, "waits", w + ".next", true);
        } else if (!isStr(nx)) bad(w + ".next", "must be a non-empty string or {done, next, status, waits?}");
        str(t.session, "repo", w, true); str(t.session, "headline", w, true); status(t.session.status, w);
        /* doing: text, or a list of bullet items (backbone 1.1.0). */
        var dg = t.session.doing;
        if (dg == null) bad(w, "`doing` is missing");
        else if (Array.isArray(dg)) {
          if (!dg.length) bad(w + ".doing", "a list needs at least one item");
          dg.forEach(function (it, i) { if (!isStr(it)) bad(w + ".doing[" + i + "]", "must be a non-empty string"); });
        } else if (!isStr(dg)) bad(w + ".doing", "must be a non-empty string or a list of them");
      }
      if (t.handoff != null) {
        keys(t.handoff, ["path", "where"], T + ".handoff");
        str(t.handoff, "path", T + ".handoff"); str(t.handoff, "where", T + ".handoff", true);
      }
      asks(t.yours, T + ".yours");
      if (!t.strip) bad(T, "`strip` is missing");
      else {
        keys(t.strip, ["status", "pill", "eyebrow", "body"], T + ".strip");
        status(t.strip.status, T + ".strip"); str(t.strip, "pill", T + ".strip");
        str(t.strip, "eyebrow", T + ".strip", true);
        /* body: text, or a list of bullet items (backbone 1.2.0, drawn as "Running now" in the track card). */
        var sb = t.strip.body;
        if (sb == null) bad(T + ".strip", "`body` is missing");
        else if (Array.isArray(sb)) {
          if (!sb.length) bad(T + ".strip.body", "a list needs at least one item");
          sb.forEach(function (it, i) { if (!isStr(it)) bad(T + ".strip.body[" + i + "]", "must be a non-empty string"); });
        } else if (!isStr(sb)) bad(T + ".strip.body", "must be a non-empty string or a list of them");
      }
      if (!t.lane) bad(T, "`lane` is missing");
      else {
        var wl = T + ".lane";
        keys(t.lane, ["meta", "now", "done", "plan"], wl); str(t.lane, "meta", wl, true); str(t.lane, "now", wl, true);
        ["done", "plan"].forEach(function (k) {
          if (!Array.isArray(t.lane[k])) { bad(wl, "`" + k + "` must be a list"); return; }
          t.lane[k].forEach(function (st, i) {
            var w2 = wl + "." + k + "[" + i + "]";
            keys(st, ["title", "note", "when", "status"], w2);
            str(st, "title", w2); str(st, "note", w2, true); str(st, "when", w2); status(st.status, w2, true);
          });
        });
      }
    });

    if (hasLayout) {
      var seen = [];
      list(progress.layout, P + ".layout").forEach(function (it, i) {
        var w = P + ".layout[" + i + "]";
        if (typeof it !== "string" || (MODULES.indexOf(it) < 0 && sectionIds.indexOf(it) < 0)) {
          bad(w, "`" + it + "` is not one of " + MODULES.join(", ") + " or a section `id`");
        } else if (seen.indexOf(it) >= 0) bad(w, "`" + it + "` is listed twice");
        else seen.push(it);
      });
    }
    return out;
  }

  /* Every svg file the page draws: the schematic and each free section's diagram. */
  function svgFiles(progress, tracks) {
    var out = [];
    var add = function (f) { if (f && out.indexOf(f) < 0) out.push(f); };
    if (progress && progress.shape) add(progress.shape.file || "shape.svg");
    var all = [].concat((progress && progress.sections) || []);
    LETTERS.forEach(function (l) { if (tracks && tracks[l]) all = all.concat(tracks[l].sections || []); });
    all.forEach(function (s) { if (s) add(s.svg); });
    return out;
  }

  var api = { validate: validate, svgFiles: svgFiles, SCHEMA: SCHEMA, STATUSES: STATUSES, LETTERS: LETTERS, SLOTS: SLOTS, MODULES: MODULES };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window === "undefined" || typeof document === "undefined") return;

  /* ---------------------------------------------------------------- strings */

  var STR = {
    en: {
      loadFailed: "The page could not load its data:",
      problems: function (n) { return "This page's data has " + n + (n === 1 ? " problem" : " problems") + ". The page shows what it could read."; },
      stale: "Korean is missing or older than the English for these parts, so they show in English:",
      pagePart: "page",
      summaryStale: function (at) { return "The English page has changed since this summary was written (" + at + ")."; },
      trackN: function (L) { return "Track " + L; },
      asOf: "As of",
      asOfPage: "page",
      asOfTrack: function (L) { return "track " + L; },
      deliverables: "Deliverables, in delivery order",
      language: "Language",
      sessEyebrow: "Tracks now", sessTitle: "Where each track stands, who is on it, and where to resume",
      runningNow: "Running now", recent: "Recent",
      session: "session", next: "Next",
      nextDone: "Done", nextNext: "Next", nextStatus: "Status", nextWaits: "Waits on",
      paused: "Paused",
      pausedLine: function (since, resume) { return "since " + since + " · resumes " + resume; },
      sessCount: function (a, p, d) { return [a + " active"].concat(p ? [p + " paused"] : [], d ? [d + " done"] : []).join(" · "); },
      doingMore: function (n) { return "+" + n + " more"; }, doingHide: "Hide",
      handoff: "Latest handoff",
      handoffIn: function (w) { return "Handoff, resume in <code>" + esc(w) + "</code>"; },
      yoursEyebrow: "Your part", yoursTitle: "What needs you, track by track",
      track: "Track", now: "Now", later: "Later", shared: "Shared",
      stripEyebrow: "Status by track", stripTitle: "Where each track stands", owner: "Owner",
      shapeEyebrow: "The shape", legend: "Legend",
      tracksEyebrow: "Tracks", tracksTitle: "Who builds what, and where each one stands",
      aboveNow: "Lines above “now” are done.", jump: "Jump to", timelines: "Track timelines",
      earlier: function (n) { return n + (n === 1 ? " earlier step" : " earlier steps"); },
      nowRule: "now",
      more: "Additional information",
      you: "You"
    },
    ko: {
      loadFailed: "페이지 데이터를 불러오지 못했습니다:",
      problems: function (n) { return "이 페이지 데이터에 문제가 " + n + "개 있습니다. 읽을 수 있는 부분만 보여 줍니다."; },
      stale: "다음 부분은 한국어 번역이 없거나 영어 원문보다 오래되어 영어로 보여 줍니다:",
      pagePart: "페이지 공통",
      summaryStale: function (at) { return "이 요약을 쓴 뒤(" + at + ") 영문 페이지가 바뀌었습니다. 최신 내용은 EN 에서 봅니다."; },
      trackN: function (L) { return "트랙 " + L; },
      asOf: "기준 시각:",
      asOfPage: "페이지",
      asOfTrack: function (L) { return "트랙 " + L; },
      deliverables: "산출물, 전달 순서대로",
      language: "언어",
      sessEyebrow: "트랙 현황", sessTitle: "각 트랙은 어디까지 왔고, 누가 맡고 있고, 어디서 이어 가는가",
      runningNow: "지금 돌아가는 것", recent: "최근",
      session: "세션", next: "다음",
      nextDone: "완료", nextNext: "다음", nextStatus: "상태", nextWaits: "기다리는 것",
      paused: "멈춤",
      pausedLine: function (since, resume) { return since + "부터 · 재개: " + resume; },
      sessCount: function (a, p, d) { return ["진행 중 " + a].concat(p ? ["멈춤 " + p] : [], d ? ["완료 " + d] : []).join(" · "); },
      doingMore: function (n) { return "외 " + n + "개"; }, doingHide: "접기",
      handoff: "최근 핸드오프",
      handoffIn: function (w) { return "핸드오프: <code>" + esc(w) + "</code> 에서 이어서 진행"; },
      yoursEyebrow: "내가 할 일", yoursTitle: "트랙별로 나에게 필요한 일",
      track: "트랙", now: "지금", later: "나중", shared: "공통",
      stripEyebrow: "트랙별 상태", stripTitle: "각 트랙은 어디까지 왔는가", owner: "담당",
      shapeEyebrow: "구조", legend: "범례",
      tracksEyebrow: "트랙", tracksTitle: "누가 무엇을 만들고, 각자 어디까지 왔는가",
      aboveNow: "‘지금’ 선 위는 끝난 일입니다.", jump: "바로 가기", timelines: "트랙 타임라인",
      earlier: function (n) { return "이전 단계 " + n + "개"; },
      nowRule: "지금",
      more: "추가 정보",
      you: "나"
    }
  };

  var lang = "en";
  function t(k) {
    var v = (STR[lang] || STR.en)[k];
    if (v === undefined) v = STR.en[k];
    return typeof v === "function" ? v.apply(null, Array.prototype.slice.call(arguments, 1)) : v;
  }

  /* ---------------------------------------------------------------- text: escape, inline marks, blocks */

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* Inline marks: `code`, **bold**, {you}. Everything else is escaped text. */
  function inl(s) {
    if (s == null) return "";
    var codes = [];
    var h = esc(s).replace(/`([^`]+)`/g, function (_, c) { codes.push(c); return "\u0000" + (codes.length - 1) + "\u0000"; });
    h = h.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/\{you\}/g, '<span class="own own-you">' + esc(t("you")) + "</span>");
    return h.replace(/\u0000(\d+)\u0000/g, function (_, i) { return "<code>" + codes[+i] + "</code>"; });
  }

  /* Blocks for "more" topics: paragraphs split by blank lines, "- " and "1. " lists nested by two spaces,
     and ``` fences for preformatted text. */
  function blocks(body) {
    var src = Array.isArray(body) ? body : String(body).split("\n");
    var html = "", para = [], stack = [], fence = null;
    var flush = function () { if (para.length) { html += "<p>" + inl(para.join(" ")) + "</p>"; para = []; } };
    var close = function (depth) { while (stack.length > depth) html += "</li></" + stack.pop() + ">"; };
    src.forEach(function (line) {
      if (fence !== null) {
        if (/^```/.test(line)) { html += "<pre>" + esc(fence.join("\n")) + "</pre>"; fence = null; } else fence.push(line);
        return;
      }
      if (/^```/.test(line)) { flush(); close(0); fence = []; return; }
      var m = /^(\s*)(-|\d+\.)\s+(.*)$/.exec(line);
      if (m) {
        flush();
        var depth = Math.min(Math.floor(m[1].length / 2) + 1, stack.length + 1);
        if (depth > stack.length) { var tag = m[2] === "-" ? "ul" : "ol"; html += "<" + tag + "><li>"; stack.push(tag); }
        else { close(depth); html += "</li><li>"; }
        html += inl(m[3]);
        return;
      }
      if (line.trim() === "") { flush(); close(0); return; }
      close(0); para.push(line.trim());
    });
    if (fence !== null) html += "<pre>" + esc(fence.join("\n")) + "</pre>";
    flush(); close(0);
    return html;
  }

  /* ---------------------------------------------------------------- pieces */

  /* A track is finished when its session says `done`, or it has no session and its strip does (backbone 1.5.0). */
  function isDoneTrack(tr) { return (tr.session ? tr.session.status : tr.strip && tr.strip.status) === "done"; }
  function pill(st, text) { return '<span class="pill p-' + st + '">' + inl(text) + "</span>"; }
  function chip(l) { return '<span class="own own-' + l + '">' + l.toUpperCase() + "</span>"; }
  function open(id, eyebrow, title, after) {
    return '<section aria-labelledby="' + id + '"><div class="section-head">' +
      (eyebrow ? '<span class="eyebrow">' + eyebrow + "</span>" : "") +
      '<h2 id="' + id + '">' + title + "</h2>" + (after || "") + "</div>";
  }
  function handoff(hd) {
    return '<span class="label">' + (hd.where ? t("handoffIn", hd.where) : esc(t("handoff"))) + "</span>" +
      '<span class="path">' + esc(hd.path) + "</span>";
  }
  function hasAsks(a) { return !!a && ["now", "next", "later"].some(function (k) { return a[k] && a[k].length; }); }

  /* ---------------------------------------------------------------- sections */

  function renderHeader(P, T, L, languages) {
    var sw = "";
    if (languages.indexOf("ko") >= 0) {
      sw = '<div class="lang" role="group" aria-label="' + esc(t("language")) + '">' +
        '<button type="button" data-lang="en" aria-pressed="' + (lang === "en") + '">EN</button>' +
        '<button type="button" data-lang="ko" aria-pressed="' + (lang === "ko") + '">한국어</button></div>';
    }
    var h = '<header><div class="head-top"><span class="eyebrow">' + inl(P.eyebrow || "") + "</span>" + sw + "</div>";
    h += "<h1>" + inl(P.title) + "</h1><p>" + inl(P.summary) + "</p>";
    var stamps = [esc(t("asOfPage")) + " <b>" + esc(P.asOf) + "</b>"];
    L.forEach(function (l) {
      var tr = T[l];
      stamps.push(esc(t("asOfTrack", l.toUpperCase())) + " <b>" + esc(tr.asOf) + "</b>" + (tr.asOfNote ? " (" + inl(tr.asOfNote) + ")" : ""));
    });
    h += '<div class="facts"><span>' + esc(t("asOf")) + " " + stamps.join(" · ") + "</span>";
    (P.facts || []).forEach(function (f) { h += "<span>" + inl(f) + "</span>"; });
    h += "</div>";
    var ds = P.deliverables || [];
    if (ds.length) {
      h += '<ol class="progress" style="--segs:' + ds.length + '" aria-label="' + esc(t("deliverables")) + '">';
      ds.forEach(function (d) {
        var done = d.status === "built" && d.done != null ? ' style="--done:' + Math.round(d.done) + '%"' : "";
        h += '<li class="seg"><span class="bar b-' + d.status + '"' + done + '></span><span class="lab"><b>' +
          inl(d.name) + "</b>" + inl(d.caption) + "</span></li>";
      });
      h += "</ol>";
    }
    return h + "</header>";
  }

  /* Backbone 1.2.0: one card per track, with the strip merged in (the separate "Status by track" section repeated
     every track). Top: name and pill (the session's, else the strip's), the strip's eyebrow, the session line. Then a
     collapsed block whose preview is the headline (else the first item, else the start of the text) and which opens to
     "Running now" (the strip's body) and "Recent" (session.doing); the preview reads dimmed while it is closed (1.3.0).
     Next (a labeled list since 1.3.0) and the handoff stay outside it. A track with no
     session still gets a card from its strip, and progress.json's stripExtra cards join the same grid. */
  function renderSessions(P, T, L) {
    var ls = L.filter(function (l) { return T[l].session || T[l].strip; });
    var extra = P.stripExtra || [];
    if (!ls.length && !extra.length) return "";
    var latest = ls.map(function (l) { return T[l].asOf; }).sort().pop() || P.asOf;
    /* Backbone 1.4.0: a track whose session is paused (no session working on it until `resume`) gets a dimmed, dashed
       card with a ⏸ line under its title; the eyebrow counts active and paused tracks when any is paused. */
    /* Backbone 1.5.0: a finished track (status `done` on its session, else its strip) gets a closed card: a ✓ pill, a
       solid accent edge and a dimmed body. Done wins over paused, and the eyebrow counts it apart from active tracks. */
    var isDone = function (l) { return isDoneTrack(T[l]); };
    var isPaused = function (l) { return !isDone(l) && !!(T[l].session && T[l].session.paused); };
    var nPaused = ls.filter(isPaused).length, nDone = ls.filter(isDone).length;
    var count = nPaused || nDone ? " · " + esc(t("sessCount", ls.length - nPaused - nDone, nPaused, nDone)) : "";
    var h = open("h-sess", esc(t("sessEyebrow")) + " · " + esc(latest) + count, esc(t("sessTitle")));
    h += '<div class="cards sessions" style="--cols:' + Math.min(ls.length + extra.length, 3) + '">';
    var list = function (items) { return "<ul>" + items.map(function (it) { return "<li>" + inl(it) + "</li>"; }).join("") + "</ul>"; };
    /* Backbone 1.3.0: Next is a list. {done, next, status, waits?} gets one labeled item per field; a plain sentence
       (data written before 1.3.0) stays one unlabeled item. */
    var nextPart = function (n) {
      var lab = { done: "nextDone", next: "nextNext", status: "nextStatus", waits: "nextWaits" };
      var items = n && typeof n === "object" ? NEXT_KEYS.filter(function (k) { return n[k]; }).map(function (k) {
        return '<li><b class="k">' + esc(t(lab[k])) + ":</b> " + inl(n[k]) + "</li>";
      }) : ["<li>" + inl(n) + "</li>"];
      return '<div class="next-part"><span class="label">' + esc(t("next")) + '</span><ul class="next-list">' + items.join("") + "</ul></div>";
    };
    var block = function (preview, more, running, items, text) {
      var body = "";
      if (running) body += '<div class="doing-part"><span class="label">' + esc(t("runningNow")) + "</span>" +
        (Array.isArray(running) ? list(running) : "<p>" + inl(running) + "</p>") + "</div>";
      if (items || text) {
        body += '<div class="doing-part">' + (running ? '<span class="label">' + esc(t("recent")) + "</span>" : "") +
          (items ? list(items) : blocks(text)) + "</div>";
      }
      return '<details class="doing"><summary><span class="gist">' + inl(preview) + "</span>" + more +
        '<span class="fold">' + esc(t("doingHide")) + "</span></summary>" + '<div class="doing-body">' + body + "</div></details>";
    };
    ls.forEach(function (l) {
      var tr = T[l], s = tr.session, st = tr.strip, dn = isDone(l), pz = !dn && s && s.paused;
      h += '<div class="card' + (dn ? " done" : pz ? " paused" : "") + '"><div class="top"><h3>' + chip(l) + inl(tr.name) + "</h3>" +
        (s ? pill(s.status, s.pill) : pill(st.status, st.pill)) + "</div>";
      // since is "YYYY-MM-DD HH:MM KST"; the card shows "MM-DD HH:MM" (the section eyebrow carries the year)
      if (pz) h += '<div class="paused-line"><span class="ptag">⏸ ' + esc(t("paused")) + "</span> " +
        t("pausedLine", esc(String(pz.since).slice(5, 16)), inl(pz.resume)) + "</div>";
      if (st && st.eyebrow) h += '<span class="eyebrow">' + inl(st.eyebrow) + "</span>";
      if (s) {
        h += '<span class="label">' + esc(t("session")) + " " + esc(s.id) + (s.repo ? " · <code>" + esc(s.repo) + "</code>" : "") + "</span>";
        var items = Array.isArray(s.doing) ? s.doing : null;
        var more = items && !s.headline && items.length > 1 ? '<span class="more-n">' + esc(t("doingMore", items.length - 1)) + "</span>" : "";
        h += block(s.headline || (items ? items[0] : s.doing), more, st && st.body, items, items ? null : s.doing);
        h += nextPart(s.next);
      } else if (st) {
        var sItems = Array.isArray(st.body) ? st.body : null;
        h += block(sItems ? sItems[0] : st.body, "", null, sItems, sItems ? null : st.body);
      }
      if (tr.handoff) h += '<div class="handoff">' + handoff(tr.handoff) + "</div>";
      h += "</div>";
    });
    extra.forEach(function (c) {
      h += '<div class="card"><div class="top"><h3>' + inl(c.title) + "</h3>" + pill(c.status, c.pill) + "</div>" +
        (c.eyebrow ? '<span class="eyebrow">' + inl(c.eyebrow) + "</span>" : "") + (c.body ? "<p>" + inl(c.body) + "</p>" : "") + "</div>";
    });
    return h + "</div></section>";
  }

  function renderYours(P, T, L) {
    var cell = function (items, when) {
      if (!items || !items.length) return '<td data-when="' + esc(when) + '" class="empty">—</td>';
      return '<td data-when="' + esc(when) + '"><ul>' + items.map(function (it) {
        return "<li>" + inl(it.text) + (it.note ? "<small>" + inl(it.note) + "</small>" : "") + "</li>";
      }).join("") + "</ul></td>";
    };
    var row = function (head, a) {
      return '<tr><th scope="row"><span class="track">' + head + "</span></th>" +
        cell(a.now, t("now")) + cell(a.next, t("next")) + cell(a.later, t("later")) + "</tr>";
    };
    var rows = "", stamps = [];
    L.forEach(function (l) {
      if (!hasAsks(T[l].yours)) return;
      stamps.push(T[l].asOf); rows += row(chip(l) + inl(T[l].name), T[l].yours);
    });
    if (hasAsks(P.shared)) { stamps.push(P.asOf); rows += row('<span class="own own-shared"></span>' + esc(t("shared")), P.shared); }
    if (!rows) return "";
    var h = open("h-yours", esc(t("yoursEyebrow")) + " · " + esc(stamps.sort().pop()), esc(t("yoursTitle")));
    h += '<div class="table-scroll"><table class="ask"><thead><tr><th scope="col">' + esc(t("track")) + "</th>" +
      '<th scope="col">' + esc(t("now")) + '</th><th scope="col">' + esc(t("next")) + '</th><th scope="col">' + esc(t("later")) +
      "</th></tr></thead><tbody>" + rows + "</tbody></table></div>";
    if (P.kit && P.kit.length) h += '<div class="kit">' + P.kit.map(function (k) { return "<span>" + inl(k) + "</span>"; }).join("") + "</div>";
    return h + "</section>";
  }

  function tableHtml(tb) {
    var h = '<div class="table-scroll"><table><thead><tr>' + tb.columns.map(function (c) { return "<th>" + inl(c) + "</th>"; }).join("") + "</tr></thead><tbody>";
    (tb.rows || []).forEach(function (r) {
      h += "<tr>" + r.map(function (c) { return "<td>" + (c && typeof c === "object" ? pill(c.status, c.text) : inl(c)) + "</td>"; }).join("") + "</tr>";
    });
    return h + "</tbody></table></div>";
  }

  /* Free sections: content no module owns, placed right after the module named in `after`.
     The page's own sections come first, then each track's in letter order. */
  var sectionCount = 0;
  function renderSections(slot, P, T, L) {
    var all = (P.sections || []).slice();
    L.forEach(function (l) { all = all.concat(T[l].sections || []); });
    return all.filter(function (s) { return s.after === slot; }).map(renderSection).join("");
  }
  function renderSection(s) {
    var id = "h-sec-" + (++sectionCount);
    var h = open(id, s.eyebrow ? inl(s.eyebrow) : "", inl(s.title));
    if (s.body != null) h += '<div class="section-body">' + blocks(s.body) + "</div>";
    if (s.table) h += tableHtml(s.table);
    if (s.svg) h += '<figure><div class="diagram-scroll free" data-svg="' + esc(s.svg) + '"></div></figure>';
    return h + "</section>";
  }
  /* Backbone 1.6.0: what comes under the schematic when the page sets `layout`. */
  function renderLayout(P, T, L) {
    var all = (P.sections || []).slice();
    L.forEach(function (l) { all = all.concat(T[l].sections || []); });
    var byId = {};
    all.forEach(function (s) { if (s && s.id) byId[s.id] = s; });
    return (P.layout || []).map(function (it) {
      if (it === "sessions") return renderSessions(P, T, L);
      if (it === "yours") return renderYours(P, T, L);
      if (it === "tracks") return renderTracks(P, T, L);
      if (it === "more") return renderMore(P);
      return byId[it] ? renderSection(byId[it]) : "";
    }).join("");
  }

  function renderShape(P, T, L) {
    var s = P.shape;
    if (!s) return "";
    var h = open("h-shape", s.eyebrow ? inl(s.eyebrow) : esc(t("shapeEyebrow")), inl(s.title));
    h += '<figure><div class="diagram-scroll" data-svg="' + esc(s.file || "shape.svg") + '"></div>';
    var leg = s.legend || [], items = [];
    leg.filter(function (i) { return i.status; }).forEach(function (i) { items.push('<span class="item">' + pill(i.status, i.text) + "</span>"); });
    leg.filter(function (i) { return i.retire; }).forEach(function (i) {
      items.push('<span class="item"><span class="retire-key" aria-hidden="true"></span>' + inl(i.text) + "</span>");
    });
    /* A `{chip, text}` key that names a track letter replaces that track's generated chip (1.6.0), so a Korean
       summary can name the tracks without translating their files. */
    var named = function (l) { return leg.some(function (i) { return i.chip && i.chip.toLowerCase() === l; }); };
    L.forEach(function (l) { if (!named(l)) items.push('<span class="item">' + chip(l) + " " + inl(T[l].name) + "</span>"); });
    leg.filter(function (i) { return !i.status && !i.retire; }).forEach(function (i) {
      var own = i.chip && L.indexOf(i.chip.toLowerCase()) >= 0 ? chip(i.chip.toLowerCase()) : i.chip ? '<span class="own own-key">' + esc(i.chip) + "</span>" : "";
      items.push('<span class="item">' + (own ? own + " " : "") + inl(i.text) + "</span>");
    });
    h += '<div class="legend" aria-label="' + esc(t("legend")) + '">' + items.join("") + "</div>";
    if (s.caption) h += "<figcaption>" + inl(s.caption) + "</figcaption>";
    return h + "</figure></section>";
  }

  function step(st, fallback) {
    return '<li><span class="dot d-' + (st.status || fallback) + '"></span><span class="what">' + inl(st.title) +
      (st.note ? "<small>" + inl(st.note) + "</small>" : "") + '</span><span class="when">' + inl(st.when) + "</span></li>";
  }

  function lane(l, tr) {
    var ln = tr.lane, done = ln.done || [], plan = ln.plan || [];
    var h = '<div class="lane' + (isDoneTrack(tr) ? " done" : "") + '" id="lane-' + l + '"><div class="lane-head">' + chip(l) + "<div><h3>" + inl(tr.name) + "</h3>" +
      (ln.meta ? "<p>" + inl(ln.meta) + "</p>" : "") + (tr.handoff && !tr.session ? handoff(tr.handoff) : "") + "</div></div>";
    if (done.length >= 2) {
      var early = done.slice(0, -1), first = early[0].when, last = early[early.length - 1].when;
      h += '<details class="earlier"><summary><b>' + esc(t("earlier", early.length)) + '</b><span class="when">' +
        inl(first === last ? first : first + " → " + last) + '</span></summary><ol class="steps">' +
        early.map(function (s) { return step(s, "live"); }).join("") + "</ol></details>";
      done = done.slice(-1);
    }
    h += '<ol class="steps">' + done.map(function (s) { return step(s, "live"); }).join("") +
      '<li class="now">' + esc(t("nowRule")) + " · " + esc(ln.now || tr.asOf) + "</li>" +
      plan.map(function (s) { return step(s, "todo"); }).join("") + "</ol>";
    return h + "</div>";
  }

  function renderTracks(P, T, L) {
    var ls = L.filter(function (l) { return T[l].lane; });
    if (!ls.length) return "";
    var jump = '<div class="jump" hidden><span class="label">' + esc(t("jump")) + "</span>" + ls.map(function (l) {
      return '<button type="button" class="own own-' + l + '" data-lane="lane-' + l + '" aria-label="' + esc(t("trackN", l.toUpperCase())) + '">' + l.toUpperCase() + "</button>";
    }).join("") + "</div>";
    var h = '<section aria-labelledby="h-tracks"><div class="section-head"><span class="eyebrow">' + esc(t("tracksEyebrow")) + "</span>" +
      '<div class="head-row"><h2 id="h-tracks">' + esc(t("tracksTitle")) + "</h2>" + jump + "</div>" +
      '<p class="muted">' + (P.tracksIntro ? inl(P.tracksIntro) + " " : "") + esc(t("aboveNow")) + "</p></div>";
    h += '<div class="lanes" aria-label="' + esc(t("timelines")) + '">' + ls.map(function (l) { return lane(l, T[l]); }).join("") + "</div>";
    return h + "</section>";
  }

  function renderMore(P) {
    var m = P.more;
    if (!m || !(m.topics || []).length) return "";
    return '<section aria-labelledby="h-more"><details class="more"><summary><h2 id="h-more">' + esc(t("more")) + "</h2>" +
      (m.hint ? "<span>" + inl(m.hint) + "</span>" : "") + '</summary><div class="more-body">' +
      m.topics.map(function (tp) { return '<div class="topic"><h3>' + inl(tp.title) + "</h3>" + blocks(tp.body) + "</div>"; }).join("") +
      "</div></details></section>";
  }

  function banner(problems, notices, summaryStale) {
    var h = "";
    if (summaryStale) h += '<div class="notice">' + esc(t("summaryStale", summaryStale)) + "</div>";
    if (problems.length) {
      h += '<div class="problems" role="alert"><b>' + esc(t("problems", problems.length)) + "</b><ul>" +
        problems.map(function (p) { return "<li>" + inl(p) + "</li>"; }).join("") + "</ul></div>";
    }
    if (notices.length) h += '<div class="notice">' + esc(t("stale")) + " " + notices.map(esc).join(", ") + "</div>";
    return h;
  }

  /* ---------------------------------------------------------------- loading */

  var cache = {};
  function fetchFile(name, optional) {
    if (cache[name] !== undefined) return Promise.resolve(cache[name]);
    return fetch(name, { cache: "no-store" }).then(function (res) {
      if (!res.ok) {
        if (optional) return (cache[name] = null);
        throw new Error("`" + name + "` answered HTTP " + res.status);
      }
      return res.arrayBuffer().then(function (buf) {
        return (cache[name] = { bytes: buf, text: new TextDecoder().decode(buf) });
      });
    });
  }
  function parse(name, f) {
    try { return JSON.parse(f.text); } catch (e) { throw new Error("`" + name + "` is not valid JSON: " + e.message); }
  }
  function hash(buf) {
    return crypto.subtle.digest("SHA-256", buf).then(function (d) {
      return Array.prototype.map.call(new Uint8Array(d).slice(0, 8), function (b) { return (b < 16 ? "0" : "") + b.toString(16); }).join("");
    });
  }

  function load() {
    var problems = [], notices = [], summaryStale = null;
    return fetchFile("progress.json").then(function (pf) {
      var progress = parse("progress.json", pf);
      var letters = Array.isArray(progress.tracks) ? progress.tracks.filter(function (l) { return LETTERS.indexOf(l) >= 0; }) : [];
      var languages = Array.isArray(progress.languages) ? progress.languages : ["en"];
      var files = {}, tracks = {};
      return Promise.all(letters.map(function (l) {
        var name = "track-" + l + ".json";
        return fetchFile(name).then(function (f) { files[l] = f; tracks[l] = parse(name, f); })
          .catch(function (e) { problems.push(e.message); });
      })).then(function () {
        var view = { progress: progress, tracks: tracks };
        if (lang !== "ko" || languages.indexOf("ko") < 0) return view;
        /* Korean: use a *.ko.json copy only when its sourceHash matches the English file it was made from.
           Backbone 1.6.0: a progress.ko.json with `layout` is a summary, not a translation. It is shown even when the
           English has moved on, with one line saying so, and Korean copies of tracks it does not draw are not needed. */
        view = { progress: progress, tracks: Object.assign({}, tracks) };
        var koOf = function (f) {
          if (!f) return null;
          try { return JSON.parse(f.text); } catch (e) { return null; }
        };
        return Promise.all([fetchFile("progress.ko.json", true), hash(pf.bytes)]).then(function (r) {
          var ko = koOf(r[0]), shown = true;
          if (ko && ko.layout != null) {
            view.progress = ko;
            if (ko.sourceHash !== r[1]) summaryStale = ko.asOf || "?";
            shown = ko.layout.some(function (it) { return ["sessions", "yours", "tracks"].indexOf(it) >= 0; });
          } else if (ko && ko.sourceHash === r[1]) view.progress = ko;
          else notices.push(t("pagePart"));
          return Promise.all(letters.filter(function (l) { return files[l]; }).map(function (l) {
            return Promise.all([fetchFile("track-" + l + ".ko.json", true), hash(files[l].bytes)]).then(function (rt) {
              var kt = koOf(rt[0]);
              if (kt && kt.sourceHash === rt[1]) { view.tracks[l] = kt; return null; }
              return shown ? t("trackN", l.toUpperCase()) : null;
            });
          }));
        }).then(function (labels) {
          labels.forEach(function (x) { if (x) notices.push(x); });
          return view;
        });
      }).then(function (view) {
        return { view: view, letters: letters, languages: languages, problems: problems, notices: notices, summaryStale: summaryStale };
      });
    });
  }

  /* SVG files are drawn into the page (not as <img>) so the page's colour tokens and theme reach them. Scripts and
     event attributes are dropped, and every id gets the file's name as a prefix, so two files that both define a
     marker called "ah" do not collide. */
  function loadSvg(file) {
    return fetchFile(file).then(function (f) {
      var doc = new DOMParser().parseFromString(f.text, "image/svg+xml");
      var svg = doc.documentElement;
      if (!svg || svg.nodeName.toLowerCase() !== "svg" || doc.getElementsByTagName("parsererror").length) {
        throw new Error("`" + file + "` is not a valid SVG (it needs xmlns=\"http://www.w3.org/2000/svg\")");
      }
      Array.prototype.slice.call(svg.querySelectorAll("script, foreignObject")).forEach(function (n) { n.parentNode.removeChild(n); });
      var els = [svg].concat(Array.prototype.slice.call(svg.querySelectorAll("*")));
      var prefix = file.replace(/[^A-Za-z0-9]/g, "-") + "-", ids = {};
      els.forEach(function (el) { if (el.id) { ids[el.id] = prefix + el.id; el.id = ids[el.id]; } });
      els.forEach(function (el) {
        Array.prototype.slice.call(el.attributes).forEach(function (a) {
          if (/^on/i.test(a.name) || (/href$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) { el.removeAttributeNode(a); return; }
          var v = a.value.replace(/url\(#([^)\s]+)\)/g, function (m, x) { return ids[x] ? "url(#" + ids[x] + ")" : m; });
          if (/href$/i.test(a.name) && v.charAt(0) === "#" && ids[v.slice(1)]) v = "#" + ids[v.slice(1)];
          if (v !== a.value) a.value = v;
        });
      });
      markRetired(svg, doc, prefix);
      return document.importNode(svg, true);
    });
  }

  /* Backbone 1.6.0: parts this work removes. A node group with class `retire` keeps its status colours and gets a
     hatch drawn over its box; a `flow retire` path is drawn in the retire colour with its own arrowhead. The pattern
     and the marker are added here so a diagram only has to name the class. */
  function markRetired(svg, doc, prefix) {
    var retired = Array.prototype.slice.call(svg.querySelectorAll(".retire"));
    if (!retired.length) return;
    var NS = "http://www.w3.org/2000/svg";
    var el = function (name, attrs) {
      var n = doc.createElementNS(NS, name);
      Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
      return n;
    };
    var defs = svg.querySelector("defs");
    if (!defs) defs = svg.insertBefore(el("defs", {}), svg.firstChild);
    var hid = prefix + "retire-hatch", mid = prefix + "retire-ah";
    var pat = el("pattern", { id: hid, patternUnits: "userSpaceOnUse", width: "7", height: "7", patternTransform: "rotate(45)" });
    pat.appendChild(el("line", { "class": "retire-hatch", x1: "0", y1: "0", x2: "0", y2: "7" }));
    var mk = el("marker", { id: mid, viewBox: "0 0 8 8", refX: "7.5", refY: "4", markerWidth: "8", markerHeight: "8", orient: "auto-start-reverse" });
    mk.appendChild(el("path", { "class": "retire-head", d: "M0,0 L8,4 L0,8 z" }));
    defs.appendChild(pat); defs.appendChild(mk);
    retired.forEach(function (n) {
      var cls = " " + (n.getAttribute("class") || "") + " ";
      if (cls.indexOf(" flow ") >= 0) {
        ["marker-end", "marker-start"].forEach(function (a) { if (n.getAttribute(a)) n.setAttribute(a, "url(#" + mid + ")"); });
        return;
      }
      var box = n.querySelector(".box");
      if (!box) return;
      var over = box.cloneNode(false);
      over.setAttribute("class", "retire-fill");
      over.setAttribute("fill", "url(#" + hid + ")");
      over.removeAttribute("id");
      box.parentNode.insertBefore(over, box.nextSibling);
    });
  }

  /* ---------------------------------------------------------------- boot */

  var chosen = null;
  function pickLang() {
    if (chosen) return chosen;
    var h = (location.hash || "").slice(1);
    if (h === "ko" || h === "en") return h;
    try { var s = localStorage.getItem("progress-lang"); if (s === "ko" || s === "en") return s; } catch (e) { /* storage may be blocked */ }
    return "en";
  }

  function settle() {
    var row = document.querySelector(".lanes"), jump = document.querySelector(".jump");
    if (!row) return;
    var over = row.scrollWidth > row.clientWidth + 1;
    if (jump) jump.hidden = !over;
    if (over) row.tabIndex = 0; else row.removeAttribute("tabindex");
  }

  function wire(page) {
    Array.prototype.forEach.call(page.querySelectorAll(".lang button"), function (b) {
      b.addEventListener("click", function () {
        if (b.dataset.lang === lang) return;
        chosen = b.dataset.lang;
        try { localStorage.setItem("progress-lang", chosen); } catch (e) { /* storage may be blocked */ }
        boot();
      });
    });
    var row = page.querySelector(".lanes"), jump = page.querySelector(".jump");
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (row && jump) jump.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-lane]"), ln = b && document.getElementById(b.dataset.lane);
      if (ln) row.scrollTo({ left: ln.offsetLeft, behavior: reduce ? "auto" : "smooth" });
    });
    settle();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(settle);
  }

  function boot() {
    var page = document.getElementById("page");
    lang = pickLang();
    return load().then(function (st) {
      if (lang === "ko" && st.languages.indexOf("ko") < 0) lang = "en";
      document.documentElement.lang = lang;
      var P = st.view.progress, T = st.view.tracks;
      var L = st.letters.filter(function (l) { return T[l]; });
      var problems = st.problems.concat(validate(P, T));
      var files = svgFiles(P, T);
      return Promise.all(files.map(function (f) {
        return loadSvg(f).catch(function (e) { problems.push(e.message); return null; });
      })).then(function (nodes) {
        var svgs = {};
        files.forEach(function (f, i) { svgs[f] = nodes[i]; });
        if (P.title) document.title = P.title;
        sectionCount = 0;
        var after = function (slot) { return renderSections(slot, P, T, L); };
        if (P.layout) {
          /* 1.6.0: the header and the schematic are fixed; `layout` decides everything under them. */
          page.innerHTML = banner(problems, st.notices, st.summaryStale) +
            renderHeader(P, T, L, st.languages) + renderShape(P, T, L) + renderLayout(P, T, L);
        } else page.innerHTML = banner(problems, st.notices, st.summaryStale) +
          renderHeader(P, T, L, st.languages) + after("header") +
          renderShape(P, T, L) + after("shape") +
          renderSessions(P, T, L) + after("sessions") +
          renderYours(P, T, L) + after("yours") +
          after("strip") + /* 1.2.0: the strip is drawn inside each track's card; its slot stays for free sections */
          renderTracks(P, T, L) + after("tracks") +
          renderMore(P);
        Array.prototype.forEach.call(page.querySelectorAll("[data-svg]"), function (slot) {
          var n = svgs[slot.getAttribute("data-svg")];
          if (n) slot.appendChild(n.cloneNode(true));
        });
        wire(page);
      });
    }).catch(function (e) {
      page.innerHTML = '<div class="problems" role="alert"><b>' + esc(t("loadFailed")) + "</b> " + inl(e.message) + "</div>";
    });
  }

  window.addEventListener("resize", settle);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
