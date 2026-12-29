/* CORE: pure helpers shared by app.js and tools/check.js (no DOM). */
var CORE = (function () {
  "use strict";

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  /* Inline markup: `code` and **bold**. Code spans are protected first. */
  function inl(s) {
    var codes = [];
    var t = esc(s).replace(/`([^`]+)`/g, function (_, c) { codes.push(c); return "\u0000" + (codes.length - 1) + "\u0000"; });
    t = t.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
    return t.replace(/\u0000(\d+)\u0000/g, function (_, i) { return "<code>" + codes[+i] + "</code>"; });
  }

  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }

  /* Lesson renderer. Line kinds:
     "## h"  heading         "- x"  bullet          "|a\tb" table row (first row = header)
     "$ cmd  # note" command  "> line" script/file line (no prompt)
     "!! x"  remember box    "?? x" flag box        anything else: paragraph */
  function md(lines) {
    var out = [], i = 0;
    function kind(l) {
      if (l.indexOf("## ") === 0) return "h";
      if (l.indexOf("- ") === 0) return "li";
      if (l.charAt(0) === "|") return "tr";
      if (l.indexOf("$ ") === 0 || l.indexOf("> ") === 0) return "code";
      if (l.indexOf("!! ") === 0) return "note";
      if (l.indexOf("?? ") === 0) return "flag";
      return "p";
    }
    while (i < lines.length) {
      var l = lines[i], k = kind(l);
      if (k === "h") { var h = l.slice(3); out.push('<h2 id="' + slug(h) + '">' + inl(h) + "</h2>"); i++; continue; }
      if (k === "note") { out.push('<div class="note"><b>Remember:</b> ' + inl(l.slice(3)) + "</div>"); i++; continue; }
      if (k === "flag") { out.push('<div class="flag">' + inl(l.slice(3)) + "</div>"); i++; continue; }
      if (k === "p") { out.push("<p>" + inl(l) + "</p>"); i++; continue; }
      var group = [];
      while (i < lines.length && kind(lines[i]) === k) { group.push(lines[i]); i++; }
      if (k === "li") out.push("<ul>" + group.map(function (g) { return "<li>" + inl(g.slice(2)) + "</li>"; }).join("") + "</ul>");
      else if (k === "tr") {
        var rows = group.map(function (g) { return g.slice(1).split("\t"); });
        var head = "<tr>" + rows[0].map(function (c) { return "<th>" + inl(c) + "</th>"; }).join("") + "</tr>";
        var body = rows.slice(1).map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + inl(c) + "</td>"; }).join("") + "</tr>"; }).join("");
        out.push('<div class="tablewrap"><table>' + head + body + "</table></div>");
      } else {
        out.push('<pre class="code">' + group.map(function (g) {
          if (g.charAt(0) === ">") return esc(g.slice(2));
          var body = g.slice(2), cut = body.search(/\s{2,}# /), cm = "";
          if (cut > 0) { cm = body.slice(cut); body = body.slice(0, cut); }
          return '<span class="pr">$ </span>' + esc(body) + (cm ? '<span class="cm">' + esc(cm) + "</span>" : "");
        }).join("\n") + "</pre>");
      }
    }
    return out.join("\n");
  }

  /* Plain text of a lesson (for search). */
  function plain(lines) { return lines.map(function (l) { return l.replace(/^(## |- |\$ |> |!! |\?\? |\|)/, "").replace(/[`*]/g, "").replace(/\t/g, " · "); }); }

  /* Fill-in answers: ignore case, spaces, quotes, hyphens between letters and a final full stop. */
  function normFill(s) {
    var t = String(s).toLowerCase().trim().replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, "'");
    t = t.replace(/^["'`]+|["'`]+$/g, "");
    t = t.replace(/([a-z])-(?=[a-z])/g, "$1");
    t = t.replace(/\s+/g, "");
    if (/[a-z]/.test(t)) t = t.replace(/\.$/, "");
    return t;
  }
  function fillMatch(given, alts) {
    var g = normFill(given);
    if (!g) return false;
    return alts.some(function (a) { return normFill(a) === g; });
  }

  /* Commands: compare token by token after light normalisation.
     Single-letter flags of common commands may be combined or reordered (ls -lh = ls -hl = ls -l -h). */
  var FLAGCMDS = { ls: 1, grep: 1, rm: 1, cp: 1, mkdir: 1, ps: 1, df: 1, du: 1, sort: 1, uniq: 1, wc: 1, ss: 1, free: 1, uname: 1, lsblk: 1, chmod: 0 };
  function canonCmd(s) {
    var t = String(s).trim().replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, "'");
    t = t.replace(/^\$\s+/, "").replace(/;\s*$/, "").replace(/'/g, '"').replace(/\s+/g, " ").trim();
    t = t.replace(/"([^"\s]*)"/g, "$1"); /* quotes around a single word are optional: grep "linux" = grep linux */
    var sudo = false;
    if (/^sudo\s/.test(t)) { sudo = true; t = t.replace(/^sudo\s+/, ""); }
    var toks = t.split(" ").map(function (x) { return x.length > 1 && /\/$/.test(x) && !/^\/+$/.test(x) && x.indexOf(":") < 0 ? x.replace(/\/+$/, "") : x; });
    if (FLAGCMDS[toks[0]]) {
      var letters = [], rest = [];
      toks.slice(1).forEach(function (x) {
        if (/^-[A-Za-z]+$/.test(x)) x.slice(1).split("").forEach(function (c) { if (letters.indexOf(c) < 0) letters.push(c); });
        else rest.push(x);
      });
      letters.sort();
      toks = [toks[0]].concat(letters.length ? ["-" + letters.join("")] : [], rest);
    }
    return { cmd: toks.join(" "), sudo: sudo };
  }
  /* Returns {ok, note} */
  function cmdMatch(given, alts) {
    if (!String(given).trim()) return { ok: false, note: "" };
    var g = canonCmd(given);
    for (var i = 0; i < alts.length; i++) {
      var a = canonCmd(alts[i]);
      if (a.cmd === g.cmd) {
        var note = "";
        if (a.sudo && !g.sudo) note = "Correct command, but it needs root privileges: in the exam write sudo in front.";
        else if (!a.sudo && g.sudo) {
          var anyPlain = alts.some(function (x) { var c = canonCmd(x); return !c.sudo && c.cmd === g.cmd; });
          var anySudo = alts.some(function (x) { var c = canonCmd(x); return c.sudo && c.cmd === g.cmd; });
          if (anyPlain && !anySudo) note = "Correct. sudo is not needed for this one.";
        }
        return { ok: true, note: note };
      }
    }
    return { ok: false, note: "" };
  }

  /* Definitions: each key group is a list of alternatives; a group is hit when any alternative appears. */
  function defScore(given, keys) {
    var g = " " + String(given).toLowerCase().replace(/\s+/g, " ") + " ";
    var hits = keys.map(function (grp) { return grp.some(function (k) { return g.indexOf(String(k).toLowerCase()) >= 0; }); });
    var n = hits.filter(Boolean).length;
    var need = Math.max(1, Math.ceil(keys.length * 0.6));
    return { hits: hits, n: n, total: keys.length, need: need, ok: n >= need, frac: keys.length ? n / keys.length : 0 };
  }

  /* Seeded RNG (mulberry32) and Fisher–Yates shuffle. */
  function rng(seed) {
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function shuffle(arr, r) {
    var a = arr.slice(), rnd = r || Math.random;
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }

  /* Give every question a stable id: topic.m1, topic.f1, topic.c1, topic.d1 */
  function indexQuestions(topics) {
    var all = [], byId = {};
    topics.forEach(function (t, ti) {
      [["mcq", "m"], ["fill", "f"], ["cmd", "c"], ["def", "d"]].forEach(function (p) {
        (t[p[0]] || []).forEach(function (q, i) {
          q.id = t.id + "." + p[1] + (i + 1); q.topic = t.id; q.ti = ti;
          if (q.retired) return; /* kept in the data so later ids do not shift */
          all.push(q); byId[q.id] = q;
        });
      });
    });
    return { all: all, byId: byId };
  }

  /* Hide a term inside its own definition, so "which term is this?" does not give itself away. */
  function maskTerm(def, term) {
    var parts = String(term).split(/\s*[()\/,]\s*/).map(function (x) { return x.trim(); }).filter(function (x) { return x.length >= 2; });
    var out = def;
    parts.forEach(function (p) {
      var re = new RegExp("(^|[^A-Za-z0-9])" + p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(e?s)?(?![A-Za-z0-9])", "gi");
      out = out.replace(re, "$1___");
    });
    return out;
  }

  /* Turn a definition into a multiple-choice question.
     pool: all definitions; r: random function (seeded for mock papers).
     Distractors come from the same topic first, so they are near-misses. */
  function defMcq(q, pool, r) {
    r = r || Math.random;
    var seen = {}; seen[q.term.toLowerCase()] = 1;
    var near = shuffle(pool.filter(function (d) { return d.topic === q.topic; }), r);
    var far = shuffle(pool.filter(function (d) { return d.topic !== q.topic; }), r);
    var picks = near.concat(far).filter(function (d) { var k = d.term.toLowerCase(); if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 3);
    var masked = maskTerm(q.def, q.term);
    if (r() < 0.5) {
      return { q: "Which term is defined as: \u201c" + masked + "\u201d?", a: q.term,
        wrong: picks.map(function (d) { return [d.term, "**" + d.term + "** is: " + d.def]; }),
        ex: "**" + q.term + ":** " + q.def };
    }
    return { q: "Which of these best defines **" + q.term + "**?", a: q.def,
      wrong: picks.map(function (d) { return [d.def, "That is the definition of **" + d.term + "**."]; }),
      ex: "Learn the key words of the definition, not just the general idea." };
  }

  /* Count blanks (___) in a fill question. */
  function blanks(q) { return (q.match(/_{3,}/g) || []).length; }

  return { esc: esc, inl: inl, md: md, plain: plain, slug: slug, normFill: normFill, fillMatch: fillMatch, canonCmd: canonCmd, cmdMatch: cmdMatch, defScore: defScore, rng: rng, shuffle: shuffle, indexQuestions: indexQuestions, blanks: blanks, maskTerm: maskTerm, defMcq: defMcq };
})();
if (typeof module !== "undefined") module.exports = CORE;
