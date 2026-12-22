/* CSM 255 Tutor: views and state. Data: data/t*.js (TOPICS). Helpers: core.js (CORE). */
(function () {
"use strict";

/* ---------- data index ---------- */
var IX = CORE.indexQuestions(TOPICS), ALL = IX.all, QS = IX.byId;
var TBY = {}; TOPICS.forEach(function (t) { TBY[t.id] = t; });
var inl = CORE.inl, esc = CORE.esc;
var TYPES = { mcq: "MCQ", fill: "Fill-in", cmd: "Command", def: "Definition" };
var TYPES_PL = { all: "All types", mcq: "MCQs", fill: "Fill-ins", cmd: "Commands", def: "Definitions" };
var SOURCE = {
  notes: ["From your notes", "ok"],
  partly: ["Notes + textbook", "acc"],
  outline: ["From the outline (not in your notes)", "warn"]
};

/* ---------- state ---------- */
var KEY = "csm255-v1";
var S = (function () {
  var s = {};
  try { s = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { s = {}; }
  s.q = s.q || {}; s.cards = s.cards || {}; s.mocks = s.mocks || []; s.mockNext = s.mockNext || 1;
  s.mockSet = s.mockSet || { scope: "all", time: 60 }; s.perm = s.perm || { best: 0 };
  return s;
})();
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
function rec(id, ok) {
  var r = S.q[id] || (S.q[id] = { n: 0, c: 0 });
  r.n++; if (ok) r.c++; r.last = ok ? 1 : 0; r.ts = Date.now(); save();
  if (typeof side === "function" && SIDE) side(ACT);
}
function overrule(id, ok) {
  var r = S.q[id]; if (!r) return rec(id, ok);
  if (r.last === 1 && !ok) r.c--; if (r.last !== 1 && ok) r.c++;
  r.last = ok ? 1 : 0; save();
}
function isRight(q) { var r = S.q[q.id]; return !!(r && r.last === 1); }
function isWrong(q) { var r = S.q[q.id]; return !!(r && r.last === 0); }
function tried(q) { return !!S.q[q.id]; }
function pct(x) { return Math.round(100 * x); }
function mastery(qs) { return qs.length ? qs.filter(isRight).length / qs.length : 0; }

/* ---------- scopes ---------- */
function scopeTopics(scope) {
  if (scope === "mid") return TOPICS.filter(function (t) { return t.week <= 5; });
  if (scope === "fin") return TOPICS.filter(function (t) { return t.week >= 7; });
  if (TBY[scope]) return [TBY[scope]];
  return TOPICS;
}
function scopeName(scope) {
  if (scope === "all") return "Whole course";
  if (scope === "mid") return "Weeks 1–5 (midsem topics)";
  if (scope === "fin") return "Weeks 7–10 (after the midsem)";
  if (scope === "revisit") return "Revisit: questions you got wrong";
  if (scope === "new") return "Questions not tried yet";
  if (TBY[scope]) return "Week " + TBY[scope].week + ": " + TBY[scope].title;
  return scope;
}
function scopeQs(scope, type) {
  var qs;
  if (scope === "revisit") qs = ALL.filter(isWrong);
  else if (scope === "new") qs = ALL.filter(function (q) { return !tried(q); });
  else { var ids = {}; scopeTopics(scope).forEach(function (t) { ids[t.id] = 1; }); qs = ALL.filter(function (q) { return ids[q.topic]; }); }
  return type && type !== "all" ? qs.filter(function (q) { return q.type === type; }) : qs;
}
function topicQs(t) { return ALL.filter(function (q) { return q.topic === t.id; }); }

/* ---------- dom helpers ---------- */
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
var MAIN = $("#main"), SIDE = $("#side");
function view(html) { MAIN.innerHTML = html; }
function bar(x) { return '<div class="bar"><i style="width:' + pct(x) + '%"></i></div>'; }
function srcPill(t) { var s = SOURCE[t.source] || SOURCE.notes; return '<span class="pill ' + s[1] + '">' + s[0] + "</span>"; }
function btn(href, label, cls) { return '<a class="btn ' + (cls || "") + '" href="' + href + '">' + label + "</a>"; }
function keyLabel(q, grp) {
  for (var i = 0; i < grp.length; i++) {
    var k = String(grp[i]); if (!/^[a-z]/i.test(k)) continue;
    var m = q.def.match(new RegExp("\\b" + k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[A-Za-z-]*", "i"));
    if (m) return m[0];
  }
  return grp[0];
}
function fmtTime(sec) { sec = Math.max(0, Math.round(sec)); var m = Math.floor(sec / 60), s = sec % 60; return m + ":" + (s < 10 ? "0" : "") + s; }

/* ---------- sidebar ---------- */
var ACT = "#/";
function side(active) {
  ACT = active || ACT; active = ACT;
  var rv = ALL.filter(isWrong).length;
  var h = '<h3>Start</h3>' + link("#/", "Dashboard") + link("#/guide", "Exam guide and study plan");
  h += "<h3>Topics</h3>";
  TOPICS.forEach(function (t) {
    h += link("#/topic/" + t.id, "W" + t.week + " · " + esc(t.short), pct(mastery(topicQs(t))) + "%");
  });
  h += "<h3>Practise</h3>" + link("#/practice/all/all", "Mixed practice") + link("#/practice/mid/all", "Weeks 1–5 mix") + link("#/practice/fin/all", "Weeks 7–10 mix") +
    link("#/practice/revisit/all", "Revisit wrong answers", rv ? String(rv) : "") + link("#/cards/all", "Definition flashcards") + link("#/mock", "Mock exam", S.mockCur ? "in progress" : "");
  h += "<h3>Tools</h3>" + link("#/perm", "Permission lab") + link("#/cheat", "Command cheat sheet") + link("#/glossary", "Glossary") + link("#/progress", "Progress");
  SIDE.innerHTML = h;
  function link(href, label, count) {
    var on = active === href || (active && href !== "#/" && active.indexOf(href) === 0);
    return '<a href="' + href + '"' + (on ? ' class="active"' : "") + "><span>" + label + "</span>" + (count ? '<span class="count">' + count + "</span>" : "") + "</a>";
  }
}

/* ---------- dashboard ---------- */
function dash() {
  var tried_ = ALL.filter(tried).length, right = ALL.filter(isRight).length;
  var acc = (function () { var n = 0, c = 0; Object.keys(S.q).forEach(function (k) { n += S.q[k].n; c += S.q[k].c; }); return n ? c / n : 0; })();
  var best = S.mocks.reduce(function (m, x) { return Math.max(m, x.pct); }, 0);
  var next = TOPICS.filter(function (t) { return mastery(topicQs(t)) < 0.8; })[0];
  var counts = { mcq: 0, fill: 0, cmd: 0, def: 0 }; ALL.forEach(function (q) { counts[q.type]++; });
  var h = "<h1>CSM 255 end-of-semester tutor</h1>" +
    '<p class="muted">Open-Source Operating Systems · lessons for all 10 weeks of the outline, ' + ALL.length + " questions (" + counts.mcq + " MCQs, " + counts.fill + " fill-ins, " + counts.cmd + " commands, " + counts.def + " definitions) and timed mock papers.</p>";
  h += '<div class="card"><b>The exam.</b> The final is <b>70%</b> of the course and covers the whole outline. Your midsem mixed <b>definitions, MCQs, fill-in-the-blanks and commands</b>, so every topic here drills all four. ' +
    btn("#/guide", "Read the exam guide") + "</div>";
  h += '<div class="grid">' +
    statCard("Mastered", right + "<small> / " + ALL.length + "</small>", bar(right / ALL.length) + '<span class="small muted">last answer right</span>') +
    statCard("Tried", tried_ + "<small> questions</small>", '<span class="small muted">accuracy ' + pct(acc) + "%</span>") +
    statCard("Revisit list", ALL.filter(isWrong).length + "<small> to fix</small>", btn("#/practice/revisit/all", "Revisit now")) +
    statCard("Mock exams", S.mocks.length + "<small> taken</small>", '<span class="small muted">' + (S.mocks.length ? "best " + best + "%" : "none yet") + "</span>") +
    "</div>";
  if (next) {
    h += '<div class="card"><b>Next up:</b> Week ' + next.week + " · " + esc(next.title) + " (" + pct(mastery(topicQs(next))) + '% mastered) <div class="toolbar">' +
      btn("#/topic/" + next.id, "Read the lesson", "primary") + btn("#/practice/" + next.id + "/all", "Practise it") + btn("#/cards/" + next.id, "Its flashcards") + "</div></div>";
  } else {
    h += '<div class="card"><b>Every topic is above 80%.</b> Take mock papers and clear the revisit list. ' + btn("#/mock", "Mock exam", "primary") + "</div>";
  }
  h += "<h2>Topics</h2><div class=\"grid\">";
  TOPICS.forEach(function (t) {
    var qs = topicQs(t), m = mastery(qs);
    h += '<a class="card tcard" href="#/topic/' + t.id + '"><span class="wk">Week ' + t.week + (t.week >= 7 ? " · after midsem" : "") + '</span><span class="tt">' + esc(t.title) + "</span>" +
      bar(m) + '<span class="small muted">' + pct(m) + "% of " + qs.length + " questions</span><span>" + srcPill(t) + "</span></a>";
  });
  h += "</div>";
  h += '<h2>Quick practice</h2><div class="toolbar">' + btn("#/practice/fin/all", "Weeks 7–10 (new material)", "primary") + btn("#/practice/mid/all", "Weeks 1–5 (midsem material)") +
    btn("#/practice/all/def", "Definitions") + btn("#/practice/all/cmd", "Commands") + btn("#/practice/all/fill", "Fill-ins") + btn("#/practice/all/mcq", "MCQs") + btn("#/perm", "Permission lab") + "</div>";
  view(h);
  function statCard(label, big, foot) { return '<div class="card"><div class="small muted">' + label + '</div><div class="stat">' + big + "</div>" + foot + "</div>"; }
}

/* ---------- exam guide ---------- */
function guide() {
  var lines = [
    "## What the exam looks like",
    "- The final exam is **70%** of CSM 255 (midsem 15%, quizzes/assignments/labs 15%), according to the course outline.",
    "- Your midsem tested **theory as well as commands**: definitions, multiple-choice questions and fill-in-the-blanks. The final's format has not been announced, so this tutor prepares all four question types.",
    "- The final covers the **whole course**: weeks 1–5 (the midsem topics) and weeks 7–10 (storage, server administration, networking and security, scripting and virtualization).",
    "?? Weeks 5 and 7–10 are not in your notes. Those pages are built from the course outline and its textbooks, and are marked \"From the outline\". When you get the lecture slides, compare them, and add anything the lecturer stressed that is missing.",
    "## How to use this tutor",
    "- 1. **Learn:** read a topic's lesson. Bold words are the likely blanks and the keywords for definitions.",
    "- 2. **Practise:** answer the topic's questions. Every MCQ explains why each wrong option is wrong.",
    "- 3. **Definitions:** go through the flashcards until every card is known, then write them out in Practice → Definitions, which checks your keywords.",
    "- 4. **Revisit:** every question you get wrong goes on the revisit list until you answer it right.",
    "- 5. **Mock exam:** a timed paper with 20 MCQs, 10 fill-ins, 10 commands and 4 definitions (50 marks), marked when you submit.",
    "## Tips for each question type",
    "|Type\tWhat the marker wants\tHow to practise",
    "|Definition\tThe key words. Example: kernel = **core** of the OS that **manages resources** and **mediates access** to hardware\tSay it from the flashcard, then write it",
    "|MCQ\tThe one best answer. Wrong options are near-misses (`-name` vs `-iname`, `>` vs `>>`, start vs enable)\tRead every option and rule each one out with a reason",
    "|Fill-in\tThe exact term or symbol\tLearn the bold words in each lesson",
    "|Command\tExact syntax: command, then options, then arguments, with spaces; `sudo` for admin tasks\tType the command; don't just read it",
    "## How this tutor marks you",
    "- **Fill-ins:** case, spaces and hyphens are ignored (human-readable = human readable). Spelling must be right.",
    "- **Commands:** extra spaces don't matter, and combined flags are accepted (`ls -lh` = `ls -hl` = `ls -l -h`). If a task needs root and you leave out `sudo`, it is still marked right but you get a reminder.",
    "- **Definitions:** the keywords in your answer are counted (you need about 60% of them). The model answer is always shown, and you can overrule the mark.",
    "## Suggested plan",
    "|When\tDo",
    "|First\tWeeks 1–5 quickly (you studied them for the midsem): Practise → Weeks 1–5 mix, then fix the revisit list",
    "|Then, one topic a session\tWeek 7 Storage → Week 8 Server admin → Week 9 Networking & security → Week 10 Scripting & VMs: lesson, flashcards, practice",
    "|Every day\t10 minutes of definition flashcards and the Permission lab drill",
    "|Last days\tOne mock paper a day (Whole course, 60 minutes), then revisit what you missed"
  ];
  var h = '<div class="crumbs"><a href="#/">Dashboard</a> › Exam guide</div><h1>Exam guide and study plan</h1><div class="lesson">' + CORE.md(lines) + "</div>";
  h += "<h2>Topics and where their content comes from</h2><div class=\"tablewrap\"><table class=\"tbl\"><tr><th>Week</th><th>Topic</th><th>Source</th><th>Questions</th></tr>" +
    TOPICS.map(function (t) { return "<tr><td>" + t.week + '</td><td><a href="#/topic/' + t.id + '">' + esc(t.title) + "</a></td><td>" + srcPill(t) + "</td><td>" + topicQs(t).length + "</td></tr>"; }).join("") + "</table></div>";
  if (!/github\.io$/.test(location.hostname)) h += '<p class="small muted">Your midsem game, Linux Quest, is still at <a href="../index.html">Open Source/index.html</a>.</p>';
  view(h);
}

/* ---------- topic lesson ---------- */
function topic(id) {
  var t = TBY[id]; if (!t) return notFound();
  var qs = topicQs(t), i = TOPICS.indexOf(t);
  var cnt = function (k) { return qs.filter(function (q) { return q.type === k; }).length; };
  var heads = t.lesson.filter(function (l) { return l.indexOf("## ") === 0; }).map(function (l) { return l.slice(3); });
  var h = '<div class="crumbs"><a href="#/">Dashboard</a> › Week ' + t.week + "</div><h1>" + esc(t.title) + "</h1>" +
    "<p>" + srcPill(t) + ' <span class="pill">Week ' + t.week + '</span> <span class="pill">' + pct(mastery(qs)) + "% mastered</span></p>" +
    '<div class="' + (t.source === "notes" ? "note" : "flag") + '">' + inl(t.sourceNote) + "</div>" +
    '<div class="toolbar">' + btn("#/practice/" + t.id + "/all", "Practise all " + qs.length, "primary") +
    btn("#/practice/" + t.id + "/mcq", cnt("mcq") + " MCQs") + btn("#/practice/" + t.id + "/fill", cnt("fill") + " fill-ins") +
    btn("#/practice/" + t.id + "/cmd", cnt("cmd") + " commands") + btn("#/practice/" + t.id + "/def", cnt("def") + " definitions") + btn("#/cards/" + t.id, "Flashcards") + "</div>" +
    '<div class="card"><b>On this page</b><ol class="toc">' + heads.map(function (x) { return '<li><a href="#/topic/' + t.id + '" data-jump="' + CORE.slug(x) + '">' + inl(x) + "</a></li>"; }).join("") + "</ol></div>" +
    '<div class="lesson">' + CORE.md(t.lesson) + "</div>";
  h += "<h2>Definitions to know</h2><dl class=\"gloss\">" + t.def.map(function (d) { return "<dt>" + esc(d.term) + "</dt><dd>" + inl(d.def) + "</dd>"; }).join("") + "</dl>";
  h += '<div class="toolbar">' + btn("#/practice/" + t.id + "/all", "Now practise this topic", "primary") + btn("#/cards/" + t.id, "Flashcards") + "</div>";
  h += '<div class="navrow">' + (i > 0 ? btn("#/topic/" + TOPICS[i - 1].id, "← " + esc(TOPICS[i - 1].short)) : "<span></span>") +
    (i < TOPICS.length - 1 ? btn("#/topic/" + TOPICS[i + 1].id, esc(TOPICS[i + 1].short) + " →") : "") + "</div>";
  view(h);
  $$("[data-jump]").forEach(function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); var el = document.getElementById(a.getAttribute("data-jump")); if (el) el.scrollIntoView({ behavior: "smooth" }); });
  });
}

/* ---------- one question (shared by practice and single view) ---------- */
/* renderQ(q, el, done): draws q into el; calls done(ok) once, when it is first marked. */
function renderQ(q, el, done) {
  var t = TBY[q.topic], fired = false;
  function finish(ok) { if (fired) return; fired = true; rec(q.id, ok); if (done) done(ok); }
  var head = '<div class="qhead"><span><span class="pill acc">' + TYPES[q.type] + '</span> <a href="#/topic/' + t.id + '">Week ' + t.week + " · " + esc(t.short) + "</a></span><span>" + q.id + "</span></div>";
  var ex = function () { return q.ex ? '<div class="explain">' + inl(q.ex) + "</div>" : ""; };

  if (q.type === "mcq") {
    var opts = CORE.shuffle([q.a].concat(q.wrong.map(function (w) { return w[0]; })));
    el.innerHTML = head + '<div class="qtext">' + inl(q.q) + '</div><div class="opts">' + opts.map(function (o, i) {
      return '<button class="opt" data-i="' + i + '"><b>' + "ABCDE".charAt(i) + ".</b><span>" + inl(o) + "</span></button>";
    }).join("") + '</div><div class="fb"></div>';
    var pick = function (i) {
      if (fired) return;
      var chosen = opts[i], ok = chosen === q.a;
      $$(".opt", el).forEach(function (b, j) {
        b.disabled = true; var o = opts[j];
        if (o === q.a) b.classList.add("right");
        else {
          if (j === i) b.classList.add("wrong");
          var why = q.wrong.filter(function (w) { return w[0] === o; })[0];
          if (why) b.querySelector("span").insertAdjacentHTML("beforeend", '<span class="why">✗ ' + inl(why[1]) + "</span>");
        }
      });
      $(".fb", el).innerHTML = '<div class="feedback ' + (ok ? "ok" : "bad") + '">' + (ok ? "Correct." : "Not quite. The answer is: " + inl(q.a)) + "</div>" + ex();
      finish(ok);
    };
    $$(".opt", el).forEach(function (b) { b.addEventListener("click", function () { pick(+b.getAttribute("data-i")); }); });
    el._key = function (k) { var i = "1234".indexOf(k); if (i < 0) i = "abcd".indexOf(k.toLowerCase()); if (i >= 0 && i < opts.length) { pick(i); return true; } return false; };
    return;
  }

  if (q.type === "fill") {
    var parts = q.q.split(/_{3,}/);
    el.innerHTML = head + '<div class="qtext">' + parts.map(function (p, i) {
      return inl(p) + (i < parts.length - 1 ? '<input class="blank" data-b="' + i + '" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Blank ' + (i + 1) + '">' : "");
    }).join("") + '</div><div class="toolbar"><button class="btn primary chk">Check</button><button class="btn reveal">Show answer</button></div><div class="fb"></div>';
    var ins = $$("input.blank", el);
    var mark = function (reveal) {
      if (fired) return;
      var res = ins.map(function (inp, i) { return CORE.fillMatch(inp.value, q.a[i]); });
      var ok = !reveal && res.every(Boolean);
      ins.forEach(function (inp, i) { inp.classList.add(res[i] ? "ok" : "bad"); inp.readOnly = true; });
      var ans = q.a.map(function (alts, i) { return (q.a.length > 1 ? "Blank " + (i + 1) + ": " : "") + "<b>" + esc(alts[0]) + "</b>" + (alts.length > 1 ? ' <span class="muted small">(also accepted: ' + alts.slice(1).map(esc).join(", ") + ")</span>" : ""); }).join("<br>");
      $(".fb", el).innerHTML = '<div class="feedback ' + (ok ? "ok" : "bad") + '">' + (ok ? "Correct." : (reveal ? "Answer:" : "Not quite.")) + '</div><div class="model">' + ans + "</div>" + ex();
      $$(".toolbar button", el).forEach(function (b) { b.disabled = true; });
      finish(ok);
    };
    $(".chk", el).addEventListener("click", function () { mark(false); });
    $(".reveal", el).addEventListener("click", function () { mark(true); });
    ins.forEach(function (inp, i) {
      inp.addEventListener("keydown", function (e) {
        if (e.key !== "Enter") return; e.preventDefault(); e.stopPropagation();
        if (fired) { if (el._enter) el._enter(); return; }
        var empty = ins.filter(function (x) { return !x.value.trim(); })[0];
        if (empty && i < ins.length - 1) ins[i + 1].focus(); else mark(false);
      });
    });
    setTimeout(function () { if (ins[0]) ins[0].focus(); }, 0);
    return;
  }

  if (q.type === "cmd") {
    el.innerHTML = head + '<div class="qtext">' + inl(q.q) + '</div><div class="cmdline"><span>$</span><input autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Type the command"></div>' +
      '<div class="toolbar"><button class="btn primary chk">Check</button><button class="btn reveal">Show answer</button></div><div class="fb"></div>';
    var inp = $(".cmdline input", el);
    var markC = function (reveal) {
      if (fired) return;
      var r = reveal ? { ok: false, note: "" } : CORE.cmdMatch(inp.value, q.a);
      $(".cmdline", el).classList.add(r.ok ? "ok" : "bad"); inp.readOnly = true;
      $(".fb", el).innerHTML = '<div class="feedback ' + (r.ok ? (r.note ? "warn" : "ok") : "bad") + '">' + (r.ok ? (r.note || "Correct.") : (reveal ? "Answer:" : "Not quite.")) + "</div>" +
        '<div class="model">' + (q.a.length > 1 ? "Accepted: " : "Answer: ") + q.a.map(function (a) { return "<code>" + esc(a) + "</code>"; }).join(" &nbsp; ") + "</div>" + ex();
      $$(".toolbar button", el).forEach(function (b) { b.disabled = true; });
      finish(r.ok);
    };
    $(".chk", el).addEventListener("click", function () { markC(false); });
    $(".reveal", el).addEventListener("click", function () { markC(true); });
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); if (fired) { if (el._enter) el._enter(); } else markC(false); } });
    setTimeout(function () { inp.focus(); }, 0);
    return;
  }

  /* definition */
  el.innerHTML = head + '<div class="qtext">Define: <b>' + esc(q.term) + '</b></div><textarea class="def" placeholder="Write the definition as you would in the exam…" aria-label="Your definition"></textarea>' +
    '<div class="toolbar"><button class="btn primary chk">Check my keywords</button><button class="btn reveal">Show the answer</button></div><div class="fb"></div>';
  var ta = $("textarea", el);
  var showD = function (reveal) {
    if ($(".fb", el).innerHTML) return;
    var sc = CORE.defScore(ta.value, q.keys), ok = !reveal && sc.ok;
    var chips = q.keys.map(function (g, i) { return '<span class="kw ' + (sc.hits[i] ? "hit" : "miss") + '">' + esc(keyLabel(q, g)) + "</span>"; }).join("");
    $(".fb", el).innerHTML = (reveal ? '<div class="feedback warn">Model answer. How did you do?</div>' :
      '<div class="feedback ' + (ok ? "ok" : "bad") + '">' + sc.n + " of " + sc.total + " keywords (" + sc.need + " needed): " + (ok ? "counted as right." : "counted as not yet.") + "</div>") +
      '<div class="model"><b>' + esc(q.term) + ":</b> " + inl(q.def) + '</div><div class="small">Keywords: ' + chips + "</div>" +
      '<div class="toolbar"><span class="small muted">' + (reveal ? "Mark yourself:" : "Overrule the mark:") + '</span><button class="btn self" data-ok="1">I had it right</button><button class="btn self" data-ok="0">I didn\'t</button></div>';
    $$(".toolbar .chk, .toolbar .reveal", el).forEach(function (b) { b.disabled = true; }); ta.readOnly = true;
    if (!reveal) finish(ok);
    $$(".self", el).forEach(function (b) {
      b.addEventListener("click", function () {
        var v = b.getAttribute("data-ok") === "1";
        if (!fired) finish(v); else overrule(q.id, v);
        $$(".self", el).forEach(function (x) { x.classList.toggle("on", x === b); });
        if (el._rescore) el._rescore(v);
      });
    });
  };
  $(".chk", el).addEventListener("click", function () { if (!ta.value.trim()) { ta.focus(); return; } showD(false); });
  $(".reveal", el).addEventListener("click", function () { showD(true); });
  setTimeout(function () { ta.focus(); }, 0);
}

/* ---------- practice sessions ---------- */
var SES = null;
function practice(scope, type) {
  if (!TYPES_PL[type]) type = "all";
  var key = scope + "/" + type;
  if (!SES || SES.key !== key) newSession(scope, type);
  var h = '<div class="crumbs"><a href="#/">Dashboard</a> › Practice</div><h1>Practice</h1><p class="muted">' + esc(scopeName(scope)) + "</p>" +
    '<div class="toolbar">' + Object.keys(TYPES_PL).map(function (k) {
      var n = scopeQs(scope, k).length;
      return '<a class="btn ' + (k === type ? "on" : "") + '" href="#/practice/' + scope + "/" + k + '">' + TYPES_PL[k] + " (" + n + ")</a>";
    }).join("") + "</div>";
  if (!SES.ids.length) {
    view(h + '<div class="card">' + (scope === "revisit" ? "Nothing to revisit: every question you have tried was last answered right." : "No questions here.") + " " + btn("#/", "Dashboard") + "</div>");
    return;
  }
  if (SES.i >= SES.ids.length) return summary(h);
  var right = SES.res.filter(Boolean).length;
  h += '<div class="qhead"><span>Question ' + (SES.i + 1) + " of " + SES.ids.length + "</span><span>" + right + " right so far</span></div>" + bar(SES.i / SES.ids.length) +
    '<div class="card" id="qcard"></div><div class="toolbar"><button class="btn primary" id="next" disabled>Next →</button><button class="btn" id="skip">Skip</button>' +
    '<span class="small muted">Keys: 1–4 pick an option, Enter = next</span></div>';
  view(h);
  var card = $("#qcard"), nextB = $("#next");
  var q = QS[SES.ids[SES.i]];
  renderQ(q, card, function (ok) { SES.res[SES.i] = ok; nextB.disabled = false; setTimeout(function () { nextB.focus(); }, 0); });
  card._rescore = function (v) { SES.res[SES.i] = v; };
  card._enter = go;
  nextB.addEventListener("click", go);
  $("#skip").addEventListener("click", function () { SES.res[SES.i] = SES.res[SES.i] || false; go(); });
  KEYH = function (e) {
    if (e.target.tagName === "TEXTAREA" || (e.target.tagName === "INPUT" && !e.target.readOnly)) return;
    if (e.key === "Enter" && !nextB.disabled) { e.preventDefault(); go(); return; }
    if (card._key && card._key(e.key)) e.preventDefault();
  };
  function go() { SES.i++; practice(scope, type); window.scrollTo(0, 0); }
}
function newSession(scope, type) {
  var qs = scopeQs(scope, type);
  var ids = CORE.shuffle(qs.map(function (q) { return q.id; }));
  var round = TBY[scope] || scope === "revisit" ? ids.length : 25;
  SES = { key: scope + "/" + type, scope: scope, type: type, ids: ids.slice(0, round), i: 0, res: [] };
}
function summary(h) {
  var n = SES.ids.length, r = SES.res.filter(Boolean).length;
  h += '<div class="card"><div class="stat">' + r + "<small> / " + n + "</small></div>" + bar(r / n) + "<p>" + (r === n ? "Perfect round." : r / n >= 0.7 ? "Good. Fix the misses below, then try another round." : "Read the lesson again for the misses below, then try another round.") + "</p>";
  var miss = SES.ids.filter(function (id, i) { return !SES.res[i]; });
  if (miss.length) h += "<h3>Missed</h3><ul class=\"list\">" + miss.map(function (id) { var q = QS[id]; return '<li><span class="pill">' + TYPES[q.type] + '</span><span class="grow"><a href="#/q/' + id + '">' + inl(q.q || "Define: " + q.term) + "</a></span></li>"; }).join("") + "</ul>";
  h += '<div class="toolbar"><button class="btn primary" id="again">Another round</button>' + btn("#/practice/revisit/all", "Revisit list") + btn("#/", "Dashboard") + "</div></div>";
  view(h);
  $("#again").addEventListener("click", function () { var s = SES.scope, t = SES.type; SES = null; practice(s, t); });
}

/* ---------- single question ---------- */
function single(id) {
  var q = QS[id]; if (!q) return notFound();
  var t = TBY[q.topic];
  view('<div class="crumbs"><a href="#/">Dashboard</a> › <a href="#/topic/' + t.id + '">' + esc(t.short) + "</a> › " + q.id + '</div><div class="card" id="qcard"></div><div class="toolbar">' +
    btn("#/topic/" + t.id, "Read the lesson") + btn("#/practice/" + t.id + "/" + q.type, "Practise more " + TYPES_PL[q.type].toLowerCase() + " on this topic") + btn("#/practice/revisit/all", "Revisit list") + "</div>");
  renderQ(q, $("#qcard"));
}

/* ---------- flashcards ---------- */
var CARD = null;
function cards(scope) {
  var deck = scopeQs(scope, "def");
  if (!CARD || CARD.scope !== scope) {
    var order = CORE.shuffle(deck.map(function (q) { return q.id; })).sort(function (a, b) { return box(a) - box(b); });
    CARD = { scope: scope, order: order, i: 0, shown: false };
  }
  var known = deck.filter(function (q) { return box(q.id) >= 2; }).length;
  var h = '<div class="crumbs"><a href="#/">Dashboard</a> › Flashcards</div><h1>Definition flashcards</h1>' +
    '<div class="toolbar"><select id="fscope" class="btn" aria-label="Choose topic">' + ["all", "mid", "fin"].concat(TOPICS.map(function (t) { return t.id; })).map(function (s) {
      return '<option value="' + s + '"' + (s === scope ? " selected" : "") + ">" + esc(scopeName(s)) + "</option>";
    }).join("") + '</select><span class="small muted">Known (twice in a row): ' + known + " / " + deck.length + "</span></div>" + bar(deck.length ? known / deck.length : 0);
  if (CARD.i >= CARD.order.length) {
    view(h + '<div class="card flash"><div class="term">Deck finished</div><p>' + known + " of " + deck.length + ' cards known.</p><div class="toolbar"><button class="btn primary" id="restart">Go through again (weakest first)</button>' + btn("#/practice/" + scope + "/def", "Write them out") + "</div></div>");
    $("#restart").addEventListener("click", function () { CARD = null; cards(scope); });
    wireScope(); return;
  }
  var q = QS[CARD.order[CARD.i]], t = TBY[q.topic];
  h += '<div class="card flash"><div class="small muted">Card ' + (CARD.i + 1) + " of " + CARD.order.length + " · Week " + t.week + " · " + esc(t.short) + '</div><div class="term">' + esc(q.term) + "</div>";
  if (!CARD.shown) h += '<p class="muted">Say the definition out loud (or write it), then check.</p><button class="btn primary" id="show">Show definition <span class="kbd">Space</span></button>';
  else h += '<div class="defn">' + inl(q.def) + '</div><div class="small">Keywords: ' + q.keys.map(function (g) { return '<span class="kw hit">' + esc(keyLabel(q, g)) + "</span>"; }).join("") + '</div><div class="toolbar"><button class="btn primary" id="knew">I knew it <span class="kbd">1</span></button><button class="btn" id="not">Not yet <span class="kbd">2</span></button></div>';
  h += "</div>";
  view(h); wireScope();
  if (!CARD.shown) $("#show").addEventListener("click", reveal);
  else { $("#knew").addEventListener("click", function () { grade(true); }); $("#not").addEventListener("click", function () { grade(false); }); }
  KEYH = function (e) {
    if (e.target.tagName === "SELECT") return;
    if (!CARD.shown && (e.key === " " || e.key === "Enter")) { e.preventDefault(); reveal(); }
    else if (CARD.shown && e.key === "1") grade(true); else if (CARD.shown && e.key === "2") grade(false);
  };
  function reveal() { CARD.shown = true; cards(scope); }
  function grade(ok) {
    var c = S.cards[q.id] || (S.cards[q.id] = { box: 0 });
    c.box = ok ? Math.min(5, c.box + 1) : 0; save();
    if (!ok) CARD.order.push(q.id);
    CARD.i++; CARD.shown = false; cards(scope);
  }
  function wireScope() { $("#fscope").addEventListener("change", function () { location.hash = "#/cards/" + this.value; }); }
  function box(id) { return (S.cards[id] || { box: 0 }).box; }
}

/* ---------- mock exam ---------- */
var MARKS = { A: 1, B: 1, C: 1, D: 2.5 };
var SIZES = { A: 20, B: 10, C: 10, D: 4 };
var SECT = { A: ["mcq", "Section A · Multiple choice", "1 mark each"], B: ["fill", "Section B · Fill in the blanks", "1 mark each (shared between the blanks)"], C: ["cmd", "Section C · Commands", "1 mark each"], D: ["def", "Section D · Definitions", "2.5 marks each"] };
var TIMER = null;
function makePaper(n, scope) {
  var r = CORE.rng(n * 7919 + (scope === "mid" ? 1 : scope === "fin" ? 2 : 0));
  var tops = scopeTopics(scope);
  function pick(type, count) {
    var pools = tops.map(function (t) { return CORE.shuffle(topicQs(t).filter(function (q) { return q.type === type; }).map(function (q) { return q.id; }), r); }).filter(function (p) { return p.length; });
    var order = CORE.shuffle(pools.map(function (_, i) { return i; }), r), out = [], k = 0;
    while (out.length < count && pools.some(function (p) { return p.length; })) { var p = pools[order[k % order.length]]; if (p.length) out.push(p.shift()); k++; }
    return CORE.shuffle(out, r);
  }
  var paper = { n: n, scope: scope, A: [], B: pick("fill", SIZES.B), C: pick("cmd", SIZES.C), D: pick("def", SIZES.D), opts: {} };
  paper.A = pick("mcq", SIZES.A);
  paper.A.forEach(function (id) { var q = QS[id]; paper.opts[id] = CORE.shuffle([q.a].concat(q.wrong.map(function (w) { return w[0]; })), r); });
  return paper;
}
function totalMarks(p) { return ["A", "B", "C", "D"].reduce(function (s, k) { return s + p[k].length * MARKS[k]; }, 0); }
function mock(sub, arg) {
  if (sub === "run") return mockRun();
  if (sub === "review") return mockReview(+arg);
  var set = S.mockSet;
  var h = '<div class="crumbs"><a href="#/">Dashboard</a> › Mock exam</div><h1>Mock exam</h1>' +
    '<p>One timed paper, marked when you submit: <b>20 MCQs, 10 fill-ins, 10 commands and 4 definitions = 50 marks</b>. Questions are spread across the topics you choose. Paper N is always the same paper, so you can retake it.</p>' +
    '<div class="flag">The real paper\'s length and mix are not announced. This layout follows your midsem\'s question types.</div>';
  if (S.mockCur) h += '<div class="card"><b>Paper ' + S.mockCur.paper.n + " is in progress</b> (" + esc(scopeName(S.mockCur.paper.scope)) + '). <div class="toolbar">' + btn("#/mock/run", "Continue it", "primary") + '<button class="btn" id="abandon">Abandon it</button></div></div>';
  h += '<div class="card"><div class="row"><label class="field">Topics<select id="mscope">' + ["all", "mid", "fin"].map(function (s) { return '<option value="' + s + '"' + (s === set.scope ? " selected" : "") + ">" + scopeName(s) + "</option>"; }).join("") + "</select></label>" +
    '<label class="field">Time limit<select id="mtime">' + [0, 30, 45, 60, 90, 120].map(function (m) { return '<option value="' + m + '"' + (m === set.time ? " selected" : "") + ">" + (m ? m + " minutes" : "No limit") + "</option>"; }).join("") + "</select></label>" +
    '<label class="field">Paper number<input id="mnum" type="number" min="1" value="' + S.mockNext + '" style="width:7em"></label></div>' +
    '<div class="toolbar"><button class="btn primary" id="mstart"' + (S.mockCur ? " disabled" : "") + ">Start the paper</button></div></div>";
  h += "<h2>History</h2>" + (S.mocks.length ? '<div class="tablewrap"><table class="tbl"><tr><th>Date</th><th>Paper</th><th>Topics</th><th>A</th><th>B</th><th>C</th><th>D</th><th>Total</th><th></th></tr>' + S.mocks.map(function (m, i) {
    return "<tr><td>" + new Date(m.date).toLocaleDateString() + "</td><td>" + m.paper.n + "</td><td>" + esc(scopeName(m.paper.scope)) + "</td><td>" + m.sec.A + "</td><td>" + m.sec.B + "</td><td>" + m.sec.C + "</td><td>" + m.sec.D + "</td><td><b>" + m.score + "/" + m.total + "</b> (" + m.pct + '%)</td><td><a href="#/mock/review/' + i + '">Review</a></td></tr>';
  }).join("") + "</table></div>" : '<p class="muted">No papers yet.</p>');
  view(h);
  if ($("#abandon")) $("#abandon").addEventListener("click", function () { if (confirm("Abandon this paper? Your answers on it will be lost.")) { S.mockCur = null; save(); mock(); } });
  $("#mstart").addEventListener("click", function () {
    var scope = $("#mscope").value, time = +$("#mtime").value, n = Math.max(1, Math.floor(+$("#mnum").value || 1));
    S.mockSet = { scope: scope, time: time }; S.mockNext = Math.max(S.mockNext, n + 1);
    S.mockCur = { paper: makePaper(n, scope), ans: {}, t0: Date.now(), limit: time };
    save(); location.hash = "#/mock/run";
  });
}
function mockRun() {
  var cur = S.mockCur; if (!cur) { location.hash = "#/mock"; return; }
  var p = cur.paper, num = 0;
  var h = '<div class="mockbar"><span><b>Paper ' + p.n + "</b> · " + esc(scopeName(p.scope)) + " · " + totalMarks(p) + ' marks</span><span class="timer" id="clock"></span><button class="btn primary" id="submit">Submit</button></div>';
  ["A", "B", "C", "D"].forEach(function (k) {
    h += "<h2>" + SECT[k][1] + ' <span class="small muted">(' + SECT[k][2] + ")</span></h2>";
    p[k].forEach(function (id) {
      var q = QS[id], a = cur.ans[id]; num++;
      h += '<div class="mq" data-id="' + id + '"><span class="num">' + num + ".</span>";
      if (k === "A") h += inl(q.q) + p.opts[id].map(function (o, i) { return '<label class="mo"><input type="radio" name="' + id + '" value="' + i + '"' + (a === o ? " checked" : "") + "> <span>" + "ABCDE".charAt(i) + ". " + inl(o) + "</span></label>"; }).join("");
      else if (k === "B") { var parts = q.q.split(/_{3,}/); h += parts.map(function (s, i) { return inl(s) + (i < parts.length - 1 ? '<input class="blank" data-b="' + i + '" autocomplete="off" spellcheck="false" value="' + esc((a || [])[i] || "") + '">' : ""); }).join(""); }
      else if (k === "C") h += inl(q.q) + '<div class="cmdline"><span>$</span><input autocomplete="off" spellcheck="false" value="' + esc(a || "") + '"></div>';
      else h += "Define: <b>" + esc(q.term) + '</b><textarea class="def">' + esc(a || "") + "</textarea>";
      h += "</div>";
    });
  });
  h += '<div class="toolbar"><button class="btn primary" id="submit2">Submit the paper</button>' + btn("#/mock", "Leave (answers are kept)") + "</div>";
  view(h);
  $$(".mq").forEach(function (box) {
    var id = box.getAttribute("data-id"), q = QS[id];
    box.addEventListener("input", function () {
      if (q.type === "mcq") { var r = $("input:checked", box); cur.ans[id] = r ? p.opts[id][+r.value] : undefined; }
      else if (q.type === "fill") cur.ans[id] = $$("input.blank", box).map(function (x) { return x.value; });
      else if (q.type === "cmd") cur.ans[id] = $("input", box).value;
      else cur.ans[id] = $("textarea", box).value;
      save();
    });
    box.addEventListener("change", function () { box.dispatchEvent(new Event("input")); });
  });
  $$("#submit,#submit2").forEach(function (b) {
    b.addEventListener("click", function () {
      var empty = ALLIDS(p).filter(function (id) { var a = cur.ans[id]; return a === undefined || (Array.isArray(a) ? !a.join("").trim() : !String(a).trim()); }).length;
      if (confirm(empty ? "Submit now? " + empty + " question(s) are still empty." : "Submit the paper for marking?")) submitMock();
    });
  });
  tick(); TIMER = setInterval(tick, 1000);
  function tick() {
    var el = $("#clock"); if (!el || !S.mockCur) { stopTimer(); return; }
    var used = (Date.now() - cur.t0) / 1000;
    if (cur.limit) {
      var left = cur.limit * 60 - used;
      el.textContent = "Time left " + fmtTime(left); el.classList.toggle("low", left < 300);
      if (left <= 0) { stopTimer(); alert("Time is up. The paper will now be marked."); submitMock(); }
    } else el.textContent = "Time " + fmtTime(used);
  }
}
function ALLIDS(p) { return p.A.concat(p.B, p.C, p.D); }
function markOne(q, a) {
  if (q.type === "mcq") return a === q.a ? 1 : 0;
  if (q.type === "fill") { var arr = a || []; return q.a.filter(function (alts, i) { return CORE.fillMatch(arr[i] || "", alts); }).length / q.a.length; }
  if (q.type === "cmd") return CORE.cmdMatch(a || "", q.a).ok ? 1 : 0;
  var sc = CORE.defScore(a || "", q.keys); return Math.round(Math.min(1, sc.n / sc.need) * 2.5 * 2) / 2 / 2.5;
}
function submitMock() {
  var cur = S.mockCur; if (!cur) return;
  stopTimer();
  var p = cur.paper, sec = {}, score = 0, got = {};
  ["A", "B", "C", "D"].forEach(function (k) {
    sec[k] = 0;
    p[k].forEach(function (id) { var f = markOne(QS[id], cur.ans[id]); got[id] = f; sec[k] += f * MARKS[k]; rec(id, f >= 0.999); });
    sec[k] = Math.round(sec[k] * 10) / 10; score += sec[k];
  });
  score = Math.round(score * 10) / 10;
  var total = totalMarks(p);
  S.mocks.unshift({ date: Date.now(), paper: p, ans: cur.ans, got: got, sec: sec, score: score, total: total, pct: Math.round(100 * score / total), secs: Math.round((Date.now() - cur.t0) / 1000) });
  S.mocks = S.mocks.slice(0, 20); S.mockCur = null; save();
  location.hash = "#/mock/review/0";
}
function mockReview(i) {
  var m = S.mocks[i]; if (!m) return notFound();
  var p = m.paper, num = 0;
  var h = '<div class="crumbs"><a href="#/">Dashboard</a> › <a href="#/mock">Mock exam</a> › Review</div><h1>Paper ' + p.n + ": " + m.score + " / " + m.total + " (" + m.pct + "%)</h1>" +
    '<p class="muted">' + esc(scopeName(p.scope)) + " · " + new Date(m.date).toLocaleString() + " · time used " + fmtTime(m.secs) + "</p>" + bar(m.pct / 100) +
    '<div class="tablewrap"><table class="tbl"><tr><th>Section</th><th>Marks</th></tr>' + ["A", "B", "C", "D"].map(function (k) { return "<tr><td>" + SECT[k][1] + "</td><td>" + m.sec[k] + " / " + p[k].length * MARKS[k] + "</td></tr>"; }).join("") + "</table></div>" +
    '<div class="toolbar"><label><input type="checkbox" id="onlymiss"> Show only questions that lost marks</label>' + btn("#/practice/revisit/all", "Practise the misses") + btn("#/mock", "New paper", "primary") + "</div>";
  ["A", "B", "C", "D"].forEach(function (k) {
    h += "<h2>" + SECT[k][1] + "</h2>";
    p[k].forEach(function (id) {
      var q = QS[id], a = m.ans[id], f = m.got[id], full = f >= 0.999; num++;
      h += '<div class="mq' + (full ? " full" : " lost") + '"><span class="mark pill ' + (full ? "ok" : f > 0 ? "warn" : "bad") + '">' + Math.round(f * MARKS[k] * 10) / 10 + " / " + MARKS[k] + '</span><span class="num">' + num + ".</span>";
      if (k === "A") {
        h += inl(q.q) + p.opts[id].map(function (o, j) {
          var cls = o === q.a ? "right" : o === a ? "wrong" : "";
          var why = q.wrong.filter(function (w) { return w[0] === o; })[0];
          return '<label class="mo ' + cls + '"><span>' + "ABCDE".charAt(j) + ". " + inl(o) + (o === a ? " <b>(your answer)</b>" : "") + (cls === "wrong" && why ? '<span class="why small muted"> ✗ ' + inl(why[1]) + "</span>" : "") + "</span></label>";
        }).join("") + (a === undefined ? '<p class="small muted">Not answered.</p>' : "");
      } else if (k === "B") {
        h += inl(q.q.replace(/_{3,}/g, "____")) + '<div class="small">Your answers: ' + q.a.map(function (alts, j) { var g = (a || [])[j] || ""; return '<span class="kw ' + (CORE.fillMatch(g, alts) ? "hit" : "miss") + '">' + esc(g || "(empty)") + "</span>"; }).join("") +
          "</div><div class=\"small\">Correct: " + q.a.map(function (alts) { return "<b>" + esc(alts[0]) + "</b>"; }).join(", ") + "</div>";
      } else if (k === "C") {
        h += inl(q.q) + '<div class="small">Yours: <code>' + esc(a || "(empty)") + "</code><br>Accepted: " + q.a.map(function (x) { return "<code>" + esc(x) + "</code>"; }).join(" ") + "</div>";
      } else {
        var sc = CORE.defScore(a || "", q.keys);
        h += "Define: <b>" + esc(q.term) + '</b><div class="small">Yours: ' + (a ? esc(a) : "(empty)") + '</div><div class="model small"><b>Model:</b> ' + inl(q.def) + "<br>Keywords: " + q.keys.map(function (g, j) { return '<span class="kw ' + (sc.hits[j] ? "hit" : "miss") + '">' + esc(keyLabel(q, g)) + "</span>"; }).join("") + "</div>";
      }
      if (q.ex && k !== "D") h += '<div class="small muted">' + inl(q.ex) + "</div>";
      h += "</div>";
    });
  });
  view(h);
  $("#onlymiss").addEventListener("change", function () { var on = this.checked; $$(".mq.full").forEach(function (x) { x.style.display = on ? "none" : ""; }); });
}
function stopTimer() { if (TIMER) { clearInterval(TIMER); TIMER = null; } }

/* ---------- permission lab ---------- */
var DRILL = null;
function permBits(mode) { return [6, 3, 0].map(function (s) { var d = (mode >> s) & 7; return [d & 4, d & 2, d & 1].map(Boolean); }); }
function permStr(mode) {
  var b = permBits(mode), sp = (mode >> 9) & 7, out = "";
  for (var i = 0; i < 3; i++) {
    out += b[i][0] ? "r" : "-"; out += b[i][1] ? "w" : "-";
    var x = b[i][2], special = i === 0 ? sp & 4 : i === 1 ? sp & 2 : sp & 1, ch = i === 2 ? "t" : "s";
    out += special ? (x ? ch : ch.toUpperCase()) : (x ? "x" : "-");
  }
  return out;
}
function permOct(mode) { var s = (mode & 511).toString(8); while (s.length < 3) s = "0" + s; return ((mode >> 9) & 7 ? ((mode >> 9) & 7).toString() : "") + s; }
function permSym(mode) { return "u=" + part(0) + ",g=" + part(1) + ",o=" + part(2); function part(i) { var b = permBits(mode)[i]; return (b[0] ? "r" : "") + (b[1] ? "w" : "") + (b[2] ? "x" : ""); } }
function strToMode(s) {
  s = s.trim(); if (s.length === 10) s = s.slice(1);
  if (!/^[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-]$/.test(s)) return null;
  var m = 0;
  for (var i = 0; i < 9; i++) { var c = s[i]; if (c !== "-" && c !== "S" && c !== "T") m |= 1 << (8 - i); }
  if (/[sS]/.test(s[2])) m |= 2048; if (/[sS]/.test(s[5])) m |= 1024; if (/[tT]/.test(s[8])) m |= 512;
  return m;
}
function perm() {
  var mode = 493; /* 0755 */
  var h = '<div class="crumbs"><a href="#/">Dashboard</a> › Permission lab</div><h1>Permission lab</h1><p class="muted">Tick boxes or type a value: the octal number, the letters, and the chmod commands update together. Then drill conversions below.</p>' +
    '<div class="card"><div class="tablewrap"><table class="permgrid"><tr><th></th><th>read (4)</th><th>write (2)</th><th>execute (1)</th><th>Digit</th></tr>' +
    ["User (u)", "Group (g)", "Others (o)"].map(function (lab, i) { return "<tr><th>" + lab + "</th>" + [0, 1, 2].map(function (j) { return '<td><input type="checkbox" data-r="' + i + '" data-c="' + j + '" aria-label="' + lab + " " + ["read", "write", "execute"][j] + '"></td>'; }).join("") + '<td class="big" id="d' + i + '"></td></tr>'; }).join("") +
    '</table></div><div class="row"><label><input type="checkbox" id="suid"> SUID (4000)</label><label><input type="checkbox" id="sgid"> SGID (2000)</label><label><input type="checkbox" id="stk"> Sticky bit (1000)</label></div>' +
    '<div class="row" style="margin-top:12px"><label class="field">Octal<input id="oct" maxlength="4" style="width:6em;font-family:var(--mono)"></label><label class="field">Letters (as in ls -l)<input id="str" maxlength="10" style="width:10em;font-family:var(--mono)"></label></div>' +
    '<p>ls -l shows: <span class="big" id="lsl"></span></p><pre class="code" id="cmds"></pre></div>' +
    '<h2>umask calculator</h2><div class="card"><div class="row"><label class="field">umask<input id="um" value="022" maxlength="4" style="width:6em;font-family:var(--mono)"></label><span id="umout"></span></div></div>' +
    '<h2>Conversion drill</h2><div class="card" id="drill"></div>';
  view(h);
  function set(m, from) {
    mode = m;
    $$(".permgrid input").forEach(function (c) { c.checked = permBits(mode)[+c.dataset.r][+c.dataset.c]; });
    [0, 1, 2].forEach(function (i) { $("#d" + i).textContent = (mode >> (6 - 3 * i)) & 7; });
    $("#suid").checked = !!(mode & 2048); $("#sgid").checked = !!(mode & 1024); $("#stk").checked = !!(mode & 512);
    if (from !== "oct") $("#oct").value = permOct(mode);
    if (from !== "str") $("#str").value = permStr(mode);
    $("#lsl").textContent = "-" + permStr(mode);
    var sp = [], o = (mode >> 9) & 7; if (o & 4) sp.push("u+s"); if (o & 2) sp.push("g+s"); if (o & 1) sp.push("+t");
    $("#cmds").innerHTML = '<span class="pr">$ </span>chmod ' + permOct(mode) + ' file<span class="cm">   # octal</span>\n<span class="pr">$ </span>chmod ' + permSym(mode) + ' file<span class="cm">   # symbolic</span>' + (sp.length ? '\n<span class="pr">$ </span>chmod ' + sp.join(",") + ' file<span class="cm">   # special bits</span>' : "");
  }
  $$(".permgrid input").forEach(function (c) { c.addEventListener("change", function () { set(mode ^ (1 << (8 - (3 * +c.dataset.r + +c.dataset.c)))); }); });
  $("#suid").addEventListener("change", function () { set(mode ^ 2048); });
  $("#sgid").addEventListener("change", function () { set(mode ^ 1024); });
  $("#stk").addEventListener("change", function () { set(mode ^ 512); });
  $("#oct").addEventListener("input", function () { var v = this.value.trim(); if (/^[0-7]{3,4}$/.test(v)) set(parseInt(v, 8), "oct"); });
  $("#str").addEventListener("input", function () { var m = strToMode(this.value); if (m !== null) set(m, "str"); });
  function um() {
    var v = $("#um").value.trim();
    if (!/^[0-7]{3,4}$/.test(v)) { $("#umout").textContent = "Type 3 or 4 octal digits, e.g. 022."; return; }
    var u = parseInt(v, 8) & 511, f = 438 & ~u, d = 511 & ~u;
    $("#umout").innerHTML = "New files: <b class=\"big\">" + permOct(f) + "</b> (" + permStr(f) + ") &nbsp; New directories: <b class=\"big\">" + permOct(d) + "</b> (" + permStr(d) + ")";
  }
  $("#um").addEventListener("input", um); um();
  set(mode); drill();
}
function newDrill() {
  var digits = [7, 6, 5, 4, 0, 1, 2, 3], R = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var m = (R([7, 7, 6, 6, 5, 4]) << 6) | (R(digits) << 3) | R(digits), kind = Math.floor(Math.random() * 5);
  if (kind === 0) return { q: "Write <b>" + permOct(m) + "</b> as the 9 permission letters (e.g. rwxr-xr--).", a: permStr(m), mono: true };
  if (kind === 1) return { q: "What is <code>" + permStr(m) + "</code> in octal?", a: permOct(m), mono: true };
  if (kind === 2) { var who = R([["the group", 1], ["others", 2], ["the owner", 0]]); return { q: "After <code>chmod " + permOct(m) + " file</code>, what may " + who[0] + " do? Answer as three letters with dashes (e.g. r-x).", a: permStr(m).substr(3 * who[1], 3), mono: true }; }
  if (kind === 3) { var u = R(["022", "002", "027", "077", "007"]), f = 438 & ~parseInt(u, 8); return { q: "With <code>umask " + u + "</code>, what octal permissions does a new <b>file</b> get?", a: permOct(f), mono: true }; }
  var u2 = R(["022", "002", "027", "077"]), d = 511 & ~parseInt(u2, 8);
  return { q: "With <code>umask " + u2 + "</code>, what octal permissions does a new <b>directory</b> get?", a: permOct(d), mono: true };
}
function drill() {
  var el = $("#drill"); if (!el) return;
  if (!DRILL) DRILL = { cur: newDrill(), streak: 0, n: 0, c: 0 };
  var d = DRILL;
  el.innerHTML = '<div class="qhead"><span>Streak ' + d.streak + " · best " + S.perm.best + "</span><span>" + d.c + " / " + d.n + ' right</span></div><div class="qtext">' + d.cur.q + '</div><div class="cmdline"><span>?</span><input id="dans" autocomplete="off" spellcheck="false" aria-label="Your answer"></div><div class="toolbar"><button class="btn primary" id="dchk">Check</button></div><div id="dfb"></div>';
  var inp = $("#dans"), done = false;
  inp.focus();
  function check() {
    if (done) { DRILL.cur = newDrill(); drill(); return; }
    if (!inp.value.trim()) return;
    done = true; d.n++;
    var ok = inp.value.trim().toLowerCase() === d.cur.a.toLowerCase();
    if (ok) { d.c++; d.streak++; if (d.streak > S.perm.best) { S.perm.best = d.streak; save(); } } else d.streak = 0;
    $("#dfb").innerHTML = '<div class="feedback ' + (ok ? "ok" : "bad") + '">' + (ok ? "Correct." : "Answer: <code>" + esc(d.cur.a) + "</code>") + ' <span class="small muted">(Enter for the next one)</span></div>';
    $("#dchk").textContent = "Next →";
  }
  $("#dchk").addEventListener("click", check);
  inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); check(); } });
}

/* ---------- cheat sheet ---------- */
function cheatRows(t) {
  var rows = [];
  t.lesson.forEach(function (l) {
    if (l.charAt(0) === "|") {
      var c = l.slice(1).split("\t");
      if (c.length >= 2 && /^`[^`]+`/.test(c[0]) && !/^`\//.test(c[0])) rows.push([c[0], c.slice(1).join(" · ")]);
    } else if (l.indexOf("$ ") === 0 && /\s{2,}# /.test(l)) {
      var body = l.slice(2), cut = body.search(/\s{2,}# /);
      rows.push(["`" + body.slice(0, cut).trim() + "`", body.slice(cut).replace(/^\s+#\s*/, "")]);
    }
  });
  return rows;
}
function cheat() {
  var h = '<div class="crumbs"><a href="#/">Dashboard</a> › Cheat sheet</div><h1>Command cheat sheet</h1><p class="muted">Every command from the lessons, in course order. Type to filter. Print it with Ctrl+P.</p>' +
    '<div class="toolbar"><input id="cf" class="btn" style="min-width:260px" placeholder="Filter: tar, chmod, systemctl…" aria-label="Filter commands"></div><div id="cs">';
  TOPICS.forEach(function (t) {
    var rows = cheatRows(t); if (!rows.length) return;
    h += '<section data-t="' + t.id + '"><h2>Week ' + t.week + " · " + esc(t.title) + '</h2><div class="tablewrap"><table class="tbl">' + rows.map(function (r) { return '<tr data-s="' + esc((r[0] + " " + r[1]).toLowerCase()) + '"><td style="width:45%">' + inl(r[0]) + "</td><td>" + inl(r[1]) + "</td></tr>"; }).join("") + "</table></div></section>";
  });
  view(h + "</div>");
  $("#cf").addEventListener("input", function () {
    var f = this.value.toLowerCase().trim();
    $$("#cs tr").forEach(function (tr) { tr.style.display = !f || tr.getAttribute("data-s").indexOf(f) >= 0 ? "" : "none"; });
    $$("#cs section").forEach(function (s) { s.style.display = $$("tr", s).some(function (tr) { return tr.style.display !== "none"; }) ? "" : "none"; });
  });
}

/* ---------- glossary ---------- */
function glossary() {
  var defs = ALL.filter(function (q) { return q.type === "def"; }).slice().sort(function (a, b) { return a.term.toLowerCase().localeCompare(b.term.toLowerCase()); });
  var h = '<div class="crumbs"><a href="#/">Dashboard</a> › Glossary</div><h1>Glossary</h1><p class="muted">All ' + defs.length + ' definitions, A–Z. ' + btn("#/cards/all", "Flashcards") + " " + btn("#/practice/all/def", "Write them out") + '</p><div class="toolbar"><input id="gf" class="btn" style="min-width:260px" placeholder="Filter…" aria-label="Filter definitions"></div><dl class="gloss" id="gl">' +
    defs.map(function (q) { var t = TBY[q.topic]; return '<div data-s="' + esc((q.term + " " + q.def).toLowerCase()) + '"><dt>' + esc(q.term) + ' <a class="small" href="#/topic/' + t.id + '">W' + t.week + " " + esc(t.short) + "</a></dt><dd>" + inl(q.def) + "</dd></div>"; }).join("") + "</dl>";
  view(h);
  $("#gf").addEventListener("input", function () { var f = this.value.toLowerCase().trim(); $$("#gl > div").forEach(function (d) { d.style.display = !f || d.getAttribute("data-s").indexOf(f) >= 0 ? "" : "none"; }); });
}

/* ---------- progress ---------- */
function progress() {
  var h = '<div class="crumbs"><a href="#/">Dashboard</a> › Progress</div><h1>Progress</h1><p class="muted">Mastered = your last answer to the question was right. Saved in this browser only.</p>' +
    '<div class="tablewrap"><table class="tbl"><tr><th>Week</th><th>Topic</th><th>MCQ</th><th>Fill-in</th><th>Command</th><th>Definition</th><th>Mastered</th><th>To revisit</th></tr>';
  TOPICS.forEach(function (t) {
    var qs = topicQs(t);
    h += "<tr><td>" + t.week + '</td><td><a href="#/topic/' + t.id + '">' + esc(t.short) + "</a></td>" + ["mcq", "fill", "cmd", "def"].map(function (k) {
      var s = qs.filter(function (q) { return q.type === k; }); return '<td><a href="#/practice/' + t.id + "/" + k + '">' + s.filter(isRight).length + "/" + s.length + "</a></td>";
    }).join("") + "<td>" + pct(mastery(qs)) + "%" + bar(mastery(qs)) + "</td><td>" + qs.filter(isWrong).length + "</td></tr>";
  });
  h += "</table></div>";
  var defs = ALL.filter(function (q) { return q.type === "def"; });
  h += "<p>Flashcards known (twice in a row): " + defs.filter(function (q) { return (S.cards[q.id] || {}).box >= 2; }).length + " / " + defs.length + " · Permission drill best streak: " + S.perm.best + "</p>";
  h += '<div class="toolbar"><button class="btn" id="reset">Reset all progress…</button></div>';
  view(h);
  $("#reset").addEventListener("click", function () {
    if (!confirm("Delete all progress, flashcard boxes and mock history in this browser? This cannot be undone.")) return;
    var theme = S.theme; localStorage.removeItem(KEY); S = { q: {}, cards: {}, mocks: [], mockNext: 1, mockSet: { scope: "all", time: 60 }, perm: { best: 0 }, theme: theme }; save(); SES = null; CARD = null; route();
  });
}

/* ---------- search ---------- */
function search(qstr) {
  var q = (qstr || "").trim().toLowerCase();
  var h = '<div class="crumbs"><a href="#/">Dashboard</a> › Search</div><h1>Search: ' + esc(qstr || "") + "</h1>";
  if (q.length < 2) { view(h + "<p>Type at least 2 characters in the search box.</p>"); return; }
  var hl = function (s) { var e = inl(s), i = e.toLowerCase().indexOf(esc(q)); return i < 0 ? e : e.slice(0, i) + "<mark>" + e.slice(i, i + esc(q).length) + "</mark>" + e.slice(i + esc(q).length); };
  var tops = [];
  TOPICS.forEach(function (t) {
    var lines = CORE.plain(t.lesson).filter(function (l) { return l.toLowerCase().indexOf(q) >= 0; });
    if (lines.length || t.title.toLowerCase().indexOf(q) >= 0) tops.push('<li><span class="grow"><a href="#/topic/' + t.id + '"><b>Week ' + t.week + " · " + esc(t.title) + "</b></a>" + lines.slice(0, 3).map(function (l) { return '<div class="small muted">' + hl(l) + "</div>"; }).join("") + "</span></li>");
  });
  var qs = ALL.filter(function (x) { return [x.q, x.term, x.def, x.a && x.a.join ? x.a.join(" ") : x.a, x.ex].join(" ").toLowerCase().indexOf(q) >= 0; }).slice(0, 60);
  h += "<h2>Lessons (" + tops.length + ")</h2>" + (tops.length ? '<ul class="list">' + tops.join("") + "</ul>" : '<p class="muted">No lesson mentions it.</p>');
  h += "<h2>Questions (" + qs.length + (qs.length === 60 ? "+" : "") + ")</h2>" + (qs.length ? '<ul class="list">' + qs.map(function (x) { return '<li><span class="pill">' + TYPES[x.type] + '</span><span class="grow"><a href="#/q/' + x.id + '">' + hl(x.q || "Define: " + x.term) + "</a></span></li>"; }).join("") + "</ul>" : '<p class="muted">No questions match.</p>');
  view(h);
}

function notFound() { view('<h1>Not found</h1><p><a href="#/">Back to the dashboard</a></p>'); }

/* ---------- router ---------- */
var KEYH = null;
function route() {
  stopTimer(); KEYH = null;
  var raw = location.hash.replace(/^#\/?/, ""), p = raw.split("/").map(function (x) { try { return decodeURIComponent(x); } catch (e) { return x; } });
  var v = p[0] || "";
  switch (v) {
    case "": dash(); break;
    case "guide": guide(); break;
    case "topic": topic(p[1]); break;
    case "practice": practice(p[1] || "all", p[2] || "all"); break;
    case "q": single(p[1]); break;
    case "cards": cards(p[1] || "all"); break;
    case "mock": mock(p[1], p[2]); break;
    case "perm": perm(); break;
    case "cheat": cheat(); break;
    case "glossary": glossary(); break;
    case "progress": progress(); break;
    case "search": search(p.slice(1).join("/")); break;
    default: notFound();
  }
  var act = "#/" + (v === "practice" ? "practice/" + (p[1] || "all") + "/all" : v === "q" ? "" : v === "mock" ? "mock" : v === "cards" ? "cards/all" : raw);
  if (v === "topic") act = "#/topic/" + p[1];
  if (v === "q" && QS[p[1]]) act = "#/topic/" + QS[p[1]].topic;
  side(v === "" ? "#/" : act);
  SIDE.classList.remove("open");
  if (v !== "practice") window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
document.addEventListener("keydown", function (e) { if (KEYH && !e.ctrlKey && !e.metaKey && !e.altKey) KEYH(e); });
$("#menuBtn").addEventListener("click", function () { SIDE.classList.toggle("open"); });
$("#themeBtn").addEventListener("click", function () {
  var dark = document.documentElement.getAttribute("data-theme") === "dark";
  if (dark) document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", "dark");
  S.theme = dark ? "light" : "dark"; save();
});
var st = null;
$("#search").addEventListener("input", function () { var v = this.value; clearTimeout(st); st = setTimeout(function () { if (v.trim()) location.hash = "#/search/" + encodeURIComponent(v.trim()); }, 300); });
$("#search").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); location.hash = "#/search/" + encodeURIComponent(this.value.trim()); } });
route();
})();
