"use strict";
const $ = (s) => document.querySelector(s),
  main = $("main"),
  dlg = $("dialog");
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const icon = (n) =>
  '<svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true">' +
  icons[n] +
  "</svg>";
const btn = (act, label, sym = "", cls = "", arg = "") =>
  '<button type="button" class="' +
  cls +
  '" data-act="' +
  act +
  '" data-arg="' +
  esc(arg) +
  '">' +
  (sym ? icon(sym) : "") +
  esc(label) +
  "</button>";
const legacy = [
  "Inventory",
  "Identity",
  "Database",
  "Rendering",
  "Processes",
  "Uploads",
  "Permissions",
  "Sessions",
  "Configuration",
  "Privacy",
  "API",
];
const categories = (p) => (legacy.includes(p.items[0].group) ? legacy : names);
const names = groups.map((g) => g[0]),
  states = [
    "Pending",
    "In progress",
    "Passed",
    "Finding",
    "False positive",
    "Skipped",
  ],
  levels = ["Info", "Low", "Medium", "High", "Critical"];
const base = groups.flatMap(([group, ...titles]) =>
  titles.map((title) => ({
    group,
    title,
    status: 0,
    level: 2,
    result: "",
    notes: "",
    updated: 0,
  })),
);
const blank = (name) => ({
  name,
  scope: "",
  owner: "",
  notes: "",
  items: structuredClone(base),
});
function example() {
  const p = blank("Atlas storefront");
  p.sample = true;
  p.scope = "Fictional commerce app";
  p.owner = "Review team";
  const codes = [
    2, 2, 2, 2, 3, 2, 2, 1, 0, 2, 2, 3, 1, 2, 0, 2, 2, 0, 2, 3, 2, 2, 2, 1, 2,
    2, 2, 3, 1, 0, 2, 0, 0,
  ];
  const findings = {
    4: "The runtime is past its support date.",
    11: "Recovery delays have no documented limit.",
    19: "The preview component still uses raw HTML for plain text.",
    27: "The release includes a sample landing page.",
  };
  p.items.forEach((t, i) => {
    t.assignee = ["Maya", "Alex", "Sam", "Jules"][i % 4];
    t.priority = [0, 1, 3, 2, 0][i % 5];
    t.due = new Date(Date.now() + 86400000 * ((i % 12) + 1))
      .toISOString()
      .slice(0, 10);
    t.steps = taskSteps(t).map((s, k) => ({
      ...s,
      done: codes[i] >= 2 || (codes[i] === 1 && k === 0),
    }));
    t.status = codes[i];
    if (t.status) t.updated = Date.now() - (((i * 11) % 27) + 1) * 3600000;
    t.result = findings[i] || "";
    t.level = i === 19 ? 3 : i === 11 ? 1 : 2;
  });
  return p;
}
const KEY = "auditdesk.workspace.v1";
let db,
  stored = null,
  view = "Checklist",
  filter = -1,
  group = "",
  query = "",
  timer,
  offline = false,
  blocked = false;
const project = () => db.projects[db.active];
function toast(text) {
  const t = $("#toast");
  t.textContent = text;
  t.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (t.hidden = true), 3400);
}
function validate(x) {
  const str = (s) => typeof s === "string",
    n = (v, len) => Number.isInteger(v) && v >= 0 && v < len;
  if (
    !x ||
    x.version !== 1 ||
    !Array.isArray(x.projects) ||
    !n(x.active, x.projects.length)
  )
    throw Error();
  for (const p of x.projects) {
    if (
      !p ||
      ![p.name, p.owner, p.scope, p.notes].every(str) ||
      !p.name.trim() ||
      !Array.isArray(p.items) ||
      !p.items[0]
    )
      throw Error();
    for (const t of p.items)
      if (
        !t ||
        ![t.title, t.result, t.notes].every(str) ||
        !categories(p).includes(t.group) ||
        (t.priority != null && !n(t.priority, 4)) ||
        ![t.assignee ?? "", t.due ?? ""].every(str) ||
        (t.steps != null &&
          (!Array.isArray(t.steps) ||
            !t.steps.every(
              (s) => s && str(s.title) && typeof s.done === "boolean",
            ))) ||
        (t.files != null &&
          (!Array.isArray(t.files) ||
            !t.files.every(
              (f) =>
                f &&
                str(f.name) &&
                /\.(pdf|png|jpe?g|txt)$/i.test(f.name) &&
                str(f.data) &&
                /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
                  f.data,
                ),
            ))) ||
        (t.comments != null &&
          (!Array.isArray(t.comments) || !t.comments.every(str))) ||
        (t.history != null &&
          (!Array.isArray(t.history) ||
            !t.history.every(
              (h) => h && str(h.message) && Number.isFinite(h.at),
            ))) ||
        !n(t.status, states.length) ||
        !n(t.level, levels.length) ||
        !Number.isFinite(t.updated) ||
        Math.abs(t.updated) > 8e15
      )
        throw Error();
  }
  return x;
}
function load() {
  try {
    stored = localStorage.getItem(KEY);
    db = stored
      ? validate(JSON.parse(stored))
      : { version: 1, active: 0, projects: [example()] };
  } catch {
    blocked = true;
    db = { version: 1, active: 0, projects: [example()] };
  }
}
function commit(fn) {
  try {
    if (blocked || localStorage.getItem(KEY) !== stored) throw Error();
    const copy = structuredClone(db);
    fn(copy, copy.projects[copy.active]);
    const text = JSON.stringify(validate(copy));
    localStorage.setItem(KEY, text);
    stored = text;
    db = copy;
    return true;
  } catch {
    const msg =
      "Could not save. Check device storage or reload if another tab made changes.";
    if (dlg.open) $("#error").textContent = msg;
    else toast(msg);
    return false;
  }
}
function resetFilters() {
  filter = -1;
  group = "";
  query = "";
}
function go(v) {
  view = v;
  resetFilters();
  render();
  window.scrollTo(0, 0);
}
const done = (t) => t.status >= 2,
  count = (a, fn) => a.filter(fn).length,
  rate = (a) => (a.length ? Math.round((100 * count(a, done)) / a.length) : 0);
const chip = (t) =>
  '<span class="chip s' + t.status + '">' + states[t.status] + "</span>";
const label = (title, val) =>
  '<span class="caption">' +
  icon(
    title === "Review progress"
      ? "ChartNoAxesCombined"
      : title === "Passed checks"
        ? "CircleCheck"
        : "CircleAlert",
  ) +
  title +
  '</span><strong class="num">' +
  val +
  "</strong>";
function radar(p) {
  const names = categories(p);
  const axes =
      names !== legacy
        ? [
            "Inventory",
            "Identity",
            "SQL / XSS",
            "Runtime",
            "Access",
            "Data / API",
          ]
        : ["Inventory", "Identity", "Data", "Runtime", "Access", "Privacy"],
    sets = [[0], [1, 7], [2, 3], [4, 5, 8], [6], [9, 10]];
  const points = (i, r) => [
    160 + Math.sin((i * Math.PI) / 3) * r,
    106 - Math.cos((i * Math.PI) / 3) * r,
  ];
  const coords = (r) => axes.map((_, i) => points(i, r).join(",")).join(" ");
  const scores = sets.map((ids) =>
    rate(p.items.filter((t) => ids.includes(names.indexOf(t.group)))),
  );
  const edge = scores.map((s, i) => points(i, s * 0.76));
  return (
    '<svg class="radar" viewBox="0 0 320 214" role="img" aria-label="' +
    axes.map((a, i) => a + " " + scores[i] + "%").join(", ") +
    '">' +
    [19, 38, 57, 76]
      .map(
        (r) =>
          '<polygon points="' + coords(r) + '" fill="none" stroke="#393d47"/>',
      )
      .join("") +
    axes
      .map((a, i) => {
        let [x, y] = points(i, 94);
        return (
          '<path d="M160 106L' +
          points(i, 76).join(" ") +
          '" stroke="#393d47"/><text x="' +
          x +
          '" y="' +
          (y + 4) +
          '" text-anchor="' +
          (i % 3 === 0 ? "middle" : i < 3 ? "start" : "end") +
          '" fill="#ebedf6" font-size="11">' +
          a +
          "</text>"
        );
      })
      .join("") +
    '<polygon points="' +
    edge.map((p) => p.join(",")).join(" ") +
    '" fill="#8165d9" fill-opacity=".67" stroke="#baaaff" stroke-width="2"/>' +
    edge
      .map(
        ([x, y], i) =>
          '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="3.5" fill="white"><title>' +
          axes[i] +
          " " +
          scores[i] +
          "%</title></circle>",
      )
      .join("") +
    "</svg>"
  );
}
function dashboard(p) {
  const names = categories(p);
  const a = p.items,
    d = count(a, done),
    f = a.filter((t) => t.status === 3),
    max = Math.max(3, ...names.map((g) => count(a, (t) => t.group === g)));
  const stack = names
    .map((g, i) => {
      const all = a.filter((t) => t.group === g);
      return (
        '<button class="column" data-act="group" data-arg="' +
        g +
        '" title="' +
        g +
        " · " +
        count(all, done) +
        " of " +
        all.length +
        ' reviewed"><span>' +
        [2, 3, 1, 0]
          .map(
            (k) =>
              '<i class="c' +
              k +
              '" style="height:' +
              (100 *
                count(all, (t) =>
                  k === 2 ? done(t) && t.status !== 3 : t.status === k,
                )) /
                max +
              '%"></i>',
          )
          .join("") +
        "</span><small>" +
        (names === legacy
          ? g.slice(0, 3)
          : [
              "IG",
              "Auth",
              "SQL",
              "XSS",
              "Cmd",
              "File",
              "ACL",
              "Ses",
              "Cfg",
              "Data",
              "API",
            ][i]) +
        "</small></button>"
      );
    })
    .join("");
  const recent = a
    .map((t, i) => ({ ...t, i }))
    .filter((t) => t.updated)
    .sort((a, b) => b.updated - a.updated)
    .slice(0, 4);
  return (
    '<div class="grid"><button class="card metric" data-act="list" data-arg="-1">' +
    label("Review progress", rate(a) + "%") +
    '<div class="track"><i style="width:' +
    rate(a) +
    '%"></i></div><small>' +
    d +
    " of " +
    a.length +
    " checks reviewed</small></button>" +
    '<button class="card metric" data-act="list" data-arg="2">' +
    label(
      "Passed checks",
      count(a, (t) => t.status === 2),
    ) +
    '<div class="tiles">' +
    a.map((t) => '<i class="c' + (t.status === 2 ? 2 : 0) + '"></i>').join("") +
    "</div></button>" +
    '<button class="card metric" data-act="list" data-arg="3">' +
    label("Open findings", f.length) +
    '<div class="risk">' +
    [4, 3, 2, 1, 0]
      .map(
        (k) =>
          "<span><b>" +
          count(f, (t) => t.level === k) +
          "</b>" +
          levels[k].slice(0, 3) +
          "</span>",
      )
      .join("") +
    "</div></button>" +
    '<section class="card recent"><h2>Recent updates</h2>' +
    (recent
      .map((t) => btn("task", t.title, "", "recentItem s" + t.status, t.i))
      .join("") || "<p>Updates appear when you save a check.</p>") +
    "</section>" +
    '<section class="card dark"><h2>Review coverage</h2>' +
    radar(p) +
    '</section><section class="card bars"><h2>Checks by category</h2><div class="legend">' +
    ["Pending", "In progress", "Closed", "Finding"]
      .map((v, i) => '<span><i class="c' + i + '"></i>' + v + "</span>")
      .join("") +
    '</div><div class="columns">' +
    stack +
    "</div></section></div>" +
    '<div class="subhead"><h2>Findings</h2>' +
    btn("list", "View all", "ArrowRight", "plain", 3) +
    "</div>" +
    rows(a, 3, "", "")
  );
}
let layout = "Board",
  ordering = 0,
  dragId = null;
const priorities = ["Normal", "High", "Urgent", "Low"],
  lanes = ["To do", "In progress", "Findings", "Reviewed"],
  laneIds = [0, 1, 3, 2];
function taskSteps(t) {
  if (t.steps) return t.steps;
  const g =
    guidance[base.findIndex((x) => x.title === t.title && x.group === t.group)];
  if (!g) return [];
  return [
    g[0],
    g[2].split(". ")[0],
    "Document the result and any follow-up",
  ].map((title) => ({ title, done: false }));
}
const dateLabel = (d) =>
  d
    ? new Date(d + "T12:00:00").toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      })
    : "";
function sidebar(p) {
  const list = p.items;
  $("#side").innerHTML =
    '<button class="dismiss" data-act="menu">Close menu ' +
    icon("X") +
    "</button><small>Task status</small>" +
    states
      .map(
        (n, i) =>
          `<button data-act="list" data-arg="${i}" class="${view === "Checklist" && filter === i ? "on" : ""}"><i class="dot d${i}"></i>${n}<em>${count(list, (t) => t.status === i)}</em></button>`,
      )
      .join("") +
    "<small>Categories</small>" +
    categories(p)
      .map((n) => {
        let a = list.filter((t) => t.group === n);
        return `<button data-act="section" data-arg="${n}" class="${group === n ? "on" : ""}"><span>${n}</span><em>${count(a, done)}/${a.length}</em></button>`;
      })
      .join("");
}
function tile(t) {
  const steps = taskSteps(t),
    num = count(steps, (s) => s.done),
    user = t.assignee || "",
    priority = t.priority || 0;
  return `<button draggable="true" class="tile line" data-act="task" data-arg="${t.i}">
 <span class="tilehead"><span class="tag tag${categories(project()).indexOf(t.group) % 5}">${esc(t.group)}</span><span class="ref">#${String(t.i + 1).padStart(2, "0")}</span></span>
 <b>${esc(t.title)}</b>${t.status === 3 ? '<strong class="severity">' + levels[t.level] + " severity</strong>" : t.status > 3 ? chip(t) : ""}
 <span class="meta"><span class="pr pr${priority}" title="${priorities[priority]} priority" aria-label="${priorities[priority]} priority">⚑</span>
 ${t.due ? "<span>" + dateLabel(t.due) + "</span>" : ""}
 ${steps.length ? icon("ClipboardCheck") + num + "/" + steps.length : ""}${t.comments?.length ? icon("NotebookPen") + t.comments.length : ""}
 ${user ? '<span class="avatar" title="' + esc(user) + '">' + esc(user.slice(0, 2).toUpperCase()) + "</span>" : ""}</span></button>`;
}
function board(items) {
  return (
    '<div class="board">' +
    lanes
      .map((name, i) => {
        let a = items.filter((t) =>
          i === 3 ? done(t) && t.status !== 3 : t.status === laneIds[i],
        );
        if (filter >= 0 && !a.length) return "";
        return `<section class="lane" data-lane="${laneIds[i]}"><div class="lanehead"><i class="dot d${laneIds[i]}"></i>${name}<em>${a.length}</em><button data-act="custom" data-arg="${laneIds[i]}" aria-label="Add check to ${name}">${icon("Plus")}</button></div>${a.map(tile).join("") || '<div class="drop">No checks</div>'}</section>`;
      })
      .join("") +
    "</div>"
  );
}
main.ondragstart = (e) => {
  const card = e.target.closest(".tile");
  if (!card) return;
  dragId = +card.dataset.arg;
  e.dataTransfer.setData("text/plain", card.innerText.split("\n")[0]);
};
main.ondragover = (e) => {
  const lane = e.target.closest(".lane");
  if (lane && dragId !== null) {
    e.preventDefault();
    main.querySelectorAll(".over").forEach((x) => x.classList.remove("over"));
    lane.classList.add("over");
  }
};
main.ondragend = () => {
  dragId = null;
  main.querySelectorAll(".over").forEach((x) => x.classList.remove("over"));
};
main.ondrop = (e) => {
  const lane = e.target.closest(".lane");
  if (!lane || dragId === null) return;
  e.preventDefault();
  const i = dragId,
    s = +lane.dataset.lane;
  main.ondragend();
  const t = project().items[i];
  if (s === t.status || (s === 2 && t.status > 3)) return;
  if (commit((_, p) => updateTask(p.items[i], { status: s }))) {
    render();
    toast("Moved to " + states[s]);
  }
};
function updateTask(t, data) {
  const at = Date.now(),
    message =
      data.status !== t.status
        ? states[t.status] + " → " + states[data.status]
        : "Updated task";
  Object.assign(t, data, {
    updated: at,
    history: [{ at, message }, ...(t.history || [])].slice(0, 40),
  });
}

function rows(items, status, category, term) {
  const res = items
    .map((t, i) => ({ ...t, i }))
    .filter(
      (t) =>
        (status < 0 || status === t.status) &&
        (!category || category === t.group) &&
        [
          t.title,
          t.group,
          t.result,
          t.notes,
          t.assignee,
          ...(t.comments || []),
          ...(t.steps || []).map((s) => s.title),
          ...(guidance[
            base.findIndex((x) => x.title === t.title && x.group === t.group)
          ] || []),
        ]
          .join(" ")
          .toLowerCase()
          .includes(term.toLowerCase()),
    );
  if (view === "Checklist") {
    if (ordering === 1)
      res.sort((a, b) => (a.due || "z").localeCompare(b.due || "z"));
    if (ordering === 2) {
      const rank = [2, 1, 0, 3];
      res.sort((a, b) => rank[a.priority || 0] - rank[b.priority || 0]);
    }
    if (ordering === 3) res.sort((a, b) => b.updated - a.updated);
    if (layout === "Board" && res.length) return board(res);
  }
  return (
    res
      .map(
        (t) =>
          '<button class="line" data-act="task" data-arg="' +
          t.i +
          '"><span><b>' +
          esc(t.title) +
          "</b><small>" +
          t.group +
          (t.status === 3 ? " · " + levels[t.level] + " severity" : "") +
          "</small></span>" +
          chip(t) +
          icon("ArrowUpRight") +
          "</button>",
      )
      .join("") ||
    '<p class="empty">' +
      (status === 3 && !term && !category
        ? "No open findings."
        : "No checks match this selection.") +
      "</p>"
  );
}
const options = (a, val) =>
  a
    .map(
      (s, i) =>
        '<option value="' +
        i +
        '" ' +
        (i === val ? "selected" : "") +
        ">" +
        s +
        "</option>",
    )
    .join("");
function notesPage(p) {
  const notes = p.items
    .map((t, i) => ({ ...t, i }))
    .filter((t) => t.notes.trim())
    .sort((a, b) => b.updated - a.updated);
  return `<div class="notebook">
 <section class="paper"><div class="sheetTitle">${icon("NotebookPen")}<label for="memo">Project notes</label><small id="words">${words(p.notes)}</small></div>
 <textarea id="memo" placeholder="Write down decisions, open questions and next steps…">${esc(p.notes)}</textarea>
 <p id="noteStatus" role="status">${blocked ? "Device storage unavailable" : "Saves automatically on this device"}</p></section>
 <aside class="linked"><div class="sheetTitle">${icon("ClipboardCheck")}<h2>Task notes</h2><em>${notes.length}</em></div>
 ${notes.map((t) => `<button data-act="task" data-arg="${t.i}"><span class="tag tag${categories(p).indexOf(t.group) % 5}">${t.group}</span><b>${esc(t.title)}</b><p>${esc(t.notes)}</p></button>`).join("") || `<div class="hint">Add a private note to any check and it will appear here.${btn("go", "Open checklist", "ArrowRight", "plain", "Checklist")}</div>`}
 <div class="privacy">${icon("ShieldCheck")}<p>Private notes stay out of reports. Device backups include them.</p></div></aside></div>`;
}
function words(s) {
  const n = s.trim().split(/\s+/).filter(Boolean).length;
  return n + (n === 1 ? " word" : " words");
}
function printSummary(p) {
  const items = p.items,
    reviewed = count(items, done);
  const date = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return `<div class="paperOnly">
 <div class="mast"><img src="mark.svg" width="26" height="26" alt="">AuditDesk <span>${p.sample ? "Sample · " : ""}Security review &nbsp; / &nbsp; ${date}</span></div>
 <h1>${esc(p.name)}</h1>
 <div class="byline">${p.scope ? "<b>Scope</b> " + esc(p.scope) : ""} ${p.owner ? "<b>Reviewer</b> " + esc(p.owner) : ""}</div>
 <div class="stats">${[
   [rate(items) + "%", "Reviewed"],
   [count(items, (t) => t.status === 2), "Passed"],
   [count(items, (t) => t.status === 3), "Findings"],
   [items.length - reviewed, "Still to review"],
 ]
   .map(([n, l]) => `<div><b>${n}</b>${l}</div>`)
   .join("")}</div>
 <h3>Category coverage <span>${reviewed} of ${items.length} reviewed</span></h3>
 <div class="coverage">${categories(p)
   .map((g) => {
     const a = items.filter((t) => t.group === g);
     return `<div><span>${esc(g)}</span><i><u style="width:${rate(a)}%"></u></i><b>${count(a, done)}/${a.length}</b></div>`;
   })
   .join("")}</div>
 <p class="key">Reviewed includes passed checks, findings, false positives and skipped checks.</p>
 <h3>Findings <span>Highest severity first</span></h3>
 ${items.some((t) => t.status === 3) ? "" : "<p>No findings recorded.</p>"}
 </div>`;
}
function report(p) {
  const a = p.items,
    findings = count(a, (t) => t.status === 3);
  return `<article>${printSummary(p)}<div class="summary">
 <div><h2>${esc(p.name)}</h2><p>${esc([p.scope, p.owner, new Date().toLocaleDateString()].filter(Boolean).join(" · "))}</p></div>
 <div class="totals">${[
   [count(a, done) + "/" + a.length, "Reviewed"],
   [count(a, (t) => t.status === 2), "Passed"],
   [findings, "Findings"],
 ]
   .map(([n, title]) => `<div><b>${n}</b>${title}</div>`)
   .join("")}</div></div>
 <div class="switches">${btn("subset", "All checks", "ClipboardCheck", "chosen", "all")}${btn("subset", "Findings", "CircleAlert", "", "findings")}<small>Exports include all checks</small></div>
 ${!findings ? '<p class="noIssues">No findings recorded.</p>' : ""}
 ${a
   .map((t, i) => ({ ...t, i }))
   .sort(
     (a, b) =>
       Number(b.status === 3) - Number(a.status === 3) ||
       (a.status === 3 ? b.level - a.level : 0),
   )
   .map(
     (
       t,
       j,
     ) => `${j === findings ? '<div class="paperOnly ledger"><h3>' + (findings ? "Remaining checks" : "Checklist results") + " <span>" + esc(p.name) + '</span></h3><div class="labels"><b>Check</b><b>Category</b><b>Status</b></div></div>' : ""}<section class="reportRow ${t.status === 3 ? "issue" : ""}">
 <div><small>${esc(t.group)}</small><b>${esc(t.title)}</b>${t.result ? "<p>" + esc(t.result) + "</p>" : ""}</div>
 <div class="outcome">${chip(t)}${t.status === 3 ? "<small>" + levels[t.level] + " severity</small>" : ""}</div>
 <button data-act="task" data-arg="${t.i}" aria-label="Open ${esc(t.title)}">${icon("ArrowUpRight")}</button></section>`,
   )
   .join("")}</article>`;
}
const pages = ["Overview", "Checklist", "Notes", "Report"];
function restorePage() {
  const saved = history.state?.auditdesk;
  if (!saved || !pages.includes(saved.view)) return;
  view = saved.view;
  if (saved.layout === "List") layout = "List";
  if (view === "Checklist" && saved.active === db.active) {
    if (categories(project()).includes(saved.group)) group = saved.group;
    if (Number.isInteger(saved.filter) && states[saved.filter])
      filter = saved.filter;
    if ([1, 2, 3].includes(saved.ordering)) ordering = saved.ordering;
  }
}
function rememberPage() {
  try {
    history.replaceState(
      {
        ...history.state,
        auditdesk: {
          view,
          layout,
          active: db.active,
          filter,
          group,
          ordering,
          issues: !!$("article.onlyIssues"),
        },
      },
      "",
    );
  } catch {}
}
function applyTheme(dark) {
  document.documentElement.classList.toggle("night", dark);
  const label = dark ? "Light mode" : "Dark mode";
  const b = $("#theme");
  b.innerHTML =
    '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">' +
    (dark
      ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>'
      : '<path d="M20.6 14a9 9 0 0 1-10.7-10.7A9 9 0 1 0 20.6 14Z"/>') +
    "</svg><span>" +
    label +
    "</span>";
  b.title = label;
  b.setAttribute("aria-label", label);
  $('meta[name="theme-color"]').content = dark ? "#121318" : "#ffffff";
}
function setSubset(issues) {
  $("article").classList.toggle("onlyIssues", issues);
  document
    .querySelectorAll("[data-act=subset]")
    .forEach((b) =>
      b.classList.toggle("chosen", (b.dataset.arg === "findings") === issues),
    );
}
function render() {
  const names = categories(project());
  const p = project();
  sidebar(p);
  document.body.classList.toggle("checking", view === "Checklist");
  $("nav").innerHTML = pages
    .map((n, i) =>
      btn(
        "go",
        n,
        ["LayoutDashboard", "ClipboardCheck", "NotebookPen", "FileText"][i],
        view === n ? "active" : "",
        n,
      ),
    )
    .join("");
  document
    .querySelectorAll("nav button")
    .forEach((b) => (b.title = b.dataset.arg));
  $("#workspace").setAttribute("aria-label", "Projects · " + p.name);
  $("#workspace").innerHTML =
    icon("FolderOpen") +
    "<span>" +
    esc(p.name) +
    "</span>" +
    icon("ChevronDown");
  $("#device").innerHTML =
    icon("HardDrive") +
    "<span>" +
    (blocked ? "Storage error" : "Local data") +
    "</span>";
  $("#device").setAttribute("aria-label", "Local data and backups");
  const actions =
    view === "Overview"
      ? btn("new", "New project", "Plus", "black")
      : view === "Checklist"
        ? btn("custom", "Add check", "Plus", "black")
        : view === "Report"
          ? btn("text", "Export", "Download") +
            btn("print", "Print / PDF", "Printer", "black")
          : btn("notes", "Save notes", "Save", "black");
  let content;
  if (view === "Overview") content = dashboard(p);
  if (view === "Checklist")
    content =
      (names === legacy
        ? '<div class="legacy">This project uses the previous checklist. Keep its results and start the updated 33 checks in a separate project.' +
          btn("new", "New project", "Plus") +
          "</div>"
        : "") +
      '<div class="switches">' +
      btn(
        "layout",
        "Board",
        "LayoutDashboard",
        layout === "Board" ? "chosen" : "",
        "Board",
      ) +
      btn(
        "layout",
        "List",
        "ListFilter",
        layout === "List" ? "chosen" : "",
        "List",
      ) +
      '<select aria-label="Order checks" id="order">' +
      options(
        ["Default order", "Due date", "Priority", "Last updated"],
        ordering,
      ) +
      "</select></div>" +
      '<div class="filters"><label>' +
      icon("Search") +
      '<input id="search" aria-label="Search checks" placeholder="Search checks or notes" value="' +
      esc(query) +
      '"></label><select aria-label="Category" id="category"><option value="">All categories</option>' +
      names
        .map((n) => {
          const items = p.items.filter((t) => t.group === n);
          return `<option value="${n}" ${group === n ? "selected" : ""}>${n} · ${count(items, done)}/${items.length}</option>`;
        })
        .join("") +
      '</select><select id="status" aria-label="Status"><option value="-1">All statuses</option>' +
      options(states, filter) +
      '</select></div><div id="rows">' +
      rows(p.items, filter, group, query) +
      "</div>";
  if (view === "Notes") content = notesPage(p);
  if (view === "Report") content = report(p);
  main.innerHTML =
    '<div class="heading"><div><div class="context">' +
    (p.sample ? "<span>Sample</span> " : "") +
    esc(p.name) +
    " " +
    btn("edit", "Edit", "Pencil", "plain") +
    "</div><h1>" +
    {
      Overview: "Overview",
      Checklist: "Checklist",
      Notes: "Notes",
      Report: "Review report",
    }[view] +
    '</h1></div><div class="actions">' +
    actions +
    "</div></div>" +
    content;
  if (
    view === "Report" &&
    history.state?.auditdesk?.view === "Report" &&
    history.state.auditdesk.issues &&
    history.state.auditdesk.active === db.active
  )
    setSubset(true);
  rememberPage();
}

function modal(title, body, action, save) {
  dlg.classList.add("drawer");
  dlg.classList.toggle("confirm", title === "Delete project?");
  dlg.innerHTML =
    '<form><div class="subhead"><h2>' +
    esc(title) +
    '</h2><button type="button" data-act="close" aria-label="Close">' +
    icon("X") +
    "</button></div>" +
    body +
    '<div id="error" role="alert"></div>' +
    (save ? '<button class="black">' + esc(action) + "</button>" : "") +
    "</form>";
  $("form").onsubmit = (e) => {
    e.preventDefault();
    if (!save) return;
    const form = new FormData(e.currentTarget);
    if (save(Object.fromEntries(form))) {
      dlg.close();
      render();
      toast("Saved on this device");
    }
  };
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
const field = (k, label, value = "", required = false) =>
  "<label>" +
  label +
  '<input name="' +
  k +
  '" value="' +
  esc(value) +
  '" maxlength="140" ' +
  (required ? 'required pattern=".*\\S.*"' : "") +
  "></label>";
const area = (k, label, v) =>
  "<label>" +
  label +
  '<textarea rows="3" name="' +
  k +
  '">' +
  esc(v) +
  "</textarea></label>";
function download(file, text, type) {
  const a = document.createElement("a");
  a.download = file;
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function storeNotes() {
  const str = $("#memo").value;
  const saved = commit((_, p) => (p.notes = str));
  $("#noteStatus").textContent = saved
    ? "Saved on this device · Excluded from reports"
    : "Not saved. Copy these notes before leaving.";
  return saved;
}
function guide(t) {
  const i = base.findIndex((x) => x.group === t.group && x.title === t.title);
  if (i < 0) return "";
  const [goal, expected, fix, source = "OWASP ASVS 5.0.0"] = guidance[i];
  return `<details class="guide" open><summary>Review guide</summary><p>${goal}</p><h3>Expected result</h3><p>${expected}</p><h3>Evidence and remediation</h3><p>${fix}</p><small>${source}</small></details>`;
}
function editTask(i) {
  const t = project().items[i],
    steps = structuredClone(taskSteps(t)),
    files = [...(t.files || [])],
    comments = [...(t.comments || [])];
  let reading = false;
  modal(
    t.title,
    `<div class="topic">${esc(t.group)}</div>
 <div class="pair"><label>Status<select name="status">${options(states, t.status)}</select></label><label>Priority<select name="priority">${options(priorities, t.priority || 0)}</select></label></div>
 <div class="pair"><label>Severity<select name="level">${options(levels, t.level)}</select></label><label>Due date<input type="date" name="due" value="${esc(t.due)}"></label></div>
 ${field("assignee", "Assigned to", t.assignee)}
 <div class="progress"></div>${guide(t)}
 <details><summary id="fileLabel"></summary><div id="fileList"></div><input type="file" aria-label="Attach file" accept=".pdf,.png,.jpg,.jpeg,.txt" id="attach"><small>PDF, image or text up to 512 KB. Included in backups.</small></details>
 <div class="tabs">${["Subtasks", "Comments", "Activity"].map((x, j) => btn("tab", x, "", j ? "" : "chosen", j)).join("")}</div>
 <section id="steps"><div></div><div class="pair"><input aria-label="New subtask" placeholder="New subtask" maxlength="180">${btn("addStep", "Add")}</div></section>
 <section id="comments" hidden><div></div><div class="pair"><input aria-label="Comment" placeholder="Add a local comment" maxlength="600">${btn("comment", "Add")}</div></section>
 <section hidden id="activity">${(t.history || []).map((x) => "<p>" + esc(x.message) + " · " + new Date(x.at).toLocaleString() + "</p>").join("") || (t.updated ? "Last updated " + new Date(t.updated).toLocaleString() : "No changes yet")}</section>
 ${area("result", "Review result · included in report", t.result)}${area("notes", "Private notes", t.notes)}
 <div class="quick">${[2, 3, 5].map((k) => btn("quick", states[k] === "Passed" ? "Pass" : k === 3 ? "Flag finding" : "Skip", "", "", k)).join("")}</div>`,
    "Save check",
    (v) => {
      if (reading) return false;
      append("steps");
      append("comments");
      return commit((_, p) =>
        updateTask(p.items[i], {
          ...v,
          status: +v.status,
          level: +v.level,
          priority: +v.priority,
          steps,
          comments,
          files,
        }),
      );
    },
  );
  function append(id) {
    const el = $("#" + id + " input:not([type=checkbox])"),
      val = el.value.trim();
    if (val)
      id === "steps"
        ? steps.push({ title: val, done: false })
        : comments.push(val);
    el.value = "";
  }
  function progress() {
    const n = count(steps, (x) => x.done);
    $(".progress").innerHTML =
      `Subtask progress <progress value="${n}" max="${steps.length || 1}"></progress>${n}/${steps.length}`;
  }
  function paint() {
    progress();
    $("#fileLabel").textContent = "Attachments · " + files.length;
    $("#fileList").innerHTML = files
      .map(
        (f, j) =>
          '<div class="pair">' +
          btn("getFile", f.name, "Download", "", j) +
          btn("detach", "Remove", "", "", j) +
          "</div>",
      )
      .join("");
    $("#steps div").innerHTML = steps
      .map(
        (s, j) =>
          `<div class="step"><label><input type="checkbox" data-step="${j}" ${s.done ? "checked" : ""}>${esc(s.title)}</label><button type="button" data-act="removeStep" data-arg="${j}" aria-label="Remove subtask">${icon("X")}</button></div>`,
      )
      .join("");
    $("#comments div").innerHTML = comments
      .map((x) => "<p>" + esc(x) + "</p>")
      .join("");
  }
  paint();
  const form = $("form");
  $("#attach").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const error = $("#error"),
      label = $("#fileLabel");
    e.target.value = "";
    if (file.size > 524288 || !/[.](pdf|png|jpe?g|txt)$/i.test(file.name)) {
      label.textContent = "Choose PDF, PNG, JPG or TXT up to 512 KB";
      return;
    }
    reading = true;
    try {
      const data = await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result.split(",").pop());
        r.onerror = reject;
        r.readAsDataURL(file);
      });
      if (form.isConnected) {
        files.push({ name: file.name, data });
        paint();
      }
    } catch {
      error.textContent = "Unable to read attachment";
    } finally {
      reading = false;
    }
  };
  form.onchange = (e) => {
    if (e.target.dataset.step != null) {
      steps[e.target.dataset.step].done = e.target.checked;
      progress();
    }
  };
  form.onkeydown = (e) => {
    if (
      e.key === "Enter" &&
      e.target.closest("#steps,#comments") &&
      e.target.tagName === "INPUT"
    ) {
      e.preventDefault();
      append(e.target.closest("section").id);
      paint();
    }
  };
  form.onclick = (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const { act, arg } = b.dataset;
    if (act === "detach") {
      files.splice(+arg, 1);
      paint();
      return;
    }
    if (act === "getFile") {
      const f = files[arg];
      download(
        f.name,
        Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0)),
        "application/octet-stream",
      );
      return;
    }
    if (act === "tab") {
      form
        .querySelectorAll("section")
        .forEach((el, j) => (el.hidden = j !== +arg));
      form
        .querySelectorAll(".tabs button")
        .forEach((el) => el.classList.toggle("chosen", el === b));
      return;
    }
    if (act === "removeStep") steps.splice(+arg, 1);
    else if (act === "addStep" || act === "comment")
      append(act === "addStep" ? "steps" : "comments");
    else return;
    paint();
  };
}
function menu(open) {
  document.body.classList.toggle("showMenu", open);
  $("#menu").setAttribute("aria-expanded", String(open));
  if (open) $("#side button")?.focus({ preventScroll: true });
  else $("#menu").focus({ preventScroll: true });
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.body.classList.contains("showMenu"))
    menu(false);
});
matchMedia("(min-width:921px)").addEventListener("change", () => {
  if (document.body.classList.contains("showMenu")) menu(false);
});
function act(key, arg) {
  const names = categories(project());
  const p = project();
  if ($("#memo") && $("#memo").value !== p.notes && !storeNotes()) return;
  if (key === "menu") {
    menu(!document.body.classList.contains("showMenu"));
    return;
  }
  if (document.body.classList.contains("showMenu")) menu(false);
  switch (key) {
    case "theme": {
      const dark = !document.documentElement.classList.contains("night");
      applyTheme(dark);
      try {
        localStorage.setItem("auditdesk.theme", dark ? "dark" : "light");
      } catch {
        toast("Theme changed for this visit only");
      }
      break;
    }
    case "subset":
      setSubset(arg === "findings");
      rememberPage();
      break;
    case "collapse":
      const compact = document.body.classList.toggle("compact");
      $("[data-act=collapse]").setAttribute("aria-expanded", String(!compact));
      break;
    case "layout":
      layout = arg;
      render();
      break;
    case "close":
      dlg.close();
      break;
    case "go":
      go(arg);
      break;
    case "list":
    case "section":
    case "group":
      resetFilters();
      view = "Checklist";
      if (key === "list") filter = +arg;
      else group = arg;
      render();
      window.scrollTo(0, 0);
      break;
    case "task":
      editTask(+arg);
      break;
    case "quick":
      $('select[name="status"]').value = arg;
      $("form").requestSubmit();
      break;
    case "projects":
      modal(
        "Projects",
        db.projects
          .map(
            (q, i) =>
              `<button type="button" data-act="open" class="project ${i === db.active ? "activeProject" : ""}" data-arg="${i}">${icon(i === db.active ? "Check" : "FolderOpen")}<span>${esc(q.name)}<small>${q.sample ? "Sample · " : ""}${count(q.items, done)} of ${q.items.length} reviewed</small></span><strong>${rate(q.items)}%</strong></button>`,
          )
          .join("") +
          btn("new", "New project", "Plus", "black") +
          btn("storage", "Backups and offline access", "HardDrive"),
      );
      break;
    case "open":
      if (commit((x) => (x.active = +arg))) {
        dlg.close();
        go("Overview");
      }
      break;
    case "new":
    case "edit": {
      const editing = key === "edit",
        v = editing ? p : {};
      modal(
        editing ? "Project settings" : "New project",
        field("name", "Project name", v.name, true) +
          field("scope", "Scope or reference", v.scope) +
          field("owner", "Reviewer", v.owner) +
          (editing ? btn("delete", "Delete project", "Trash2", "danger") : ""),
        editing ? "Save changes" : "Create project",
        (data) => {
          const ok = commit((x, q) => {
            if (editing) Object.assign(q, data);
            else {
              x.projects.push(Object.assign(blank(data.name), data));
              x.active = x.projects.length - 1;
            }
          });
          if (ok && !editing) {
            view = "Overview";
            resetFilters();
          }
          return ok;
        },
      );
      break;
    }
    case "delete":
      modal(
        "Delete project?",
        "<p>This removes " +
          esc(p.name) +
          " and its notes from this browser. This cannot be undone.</p>" +
          btn("storage", "Back up first", "Download"),
        "Delete permanently",
        () => {
          const ok = commit((x) => {
            x.projects.splice(x.active, 1);
            if (!x.projects.length) x.projects.push(blank("Untitled project"));
            x.active = 0;
          });
          if (ok) {
            view = "Overview";
            resetFilters();
          }
          return ok;
        },
      );
      break;
    case "custom":
      modal(
        "Add a check",
        field("title", "Check title", "", true) +
          '<label>Category<select name="group">' +
          names
            .map(
              (n) =>
                "<option " +
                (n === group ? "selected" : "") +
                ">" +
                n +
                "</option>",
            )
            .join("") +
          "</select></label>",
        "Add check",
        (v) => {
          const ok = commit((_, q) =>
            q.items.unshift({
              ...base[0],
              ...v,
              status: +arg || 0,
              updated: Date.now(),
            }),
          );
          if (ok) resetFilters();
          return ok;
        },
      );
      break;
    case "notes":
      if (storeNotes()) toast("Notes saved");
      break;
    case "print":
      window.print();
      break;
    case "text":
      download(
        "review.txt",
        [
          p.name,
          p.scope,
          p.owner,
          new Date().toLocaleDateString(),
          ...p.items.map((t) =>
            [
              t.group,
              t.title,
              states[t.status],
              t.status === 3 ? levels[t.level] : "",
              t.result,
            ]
              .filter(Boolean)
              .join(" · "),
          ),
        ].join("\n\n"),
        "text/plain",
      );
      break;
    case "storage":
      modal(
        "Local data",
        `<div class="storageBox"><h3>${icon("HardDrive")}${db.projects.length} project${db.projects.length === 1 ? "" : "s"} on this device</h3><p>${db.projects.reduce((sum, q) => sum + q.items.length, 0)} checks across all projects. Clearing this browser’s site data removes your work.</p></div>
 <div class="storageBox"><h3>${icon("ShieldCheck")}${offline ? "Offline access ready" : "Offline files pending"}</h3><p>${offline ? "Use your browser’s Add to Home Screen option for quick access." : "Stay connected until the app finishes its first load."}</p></div>
 <h2>Backups</h2><p>Backups include notes, comments and files without encryption. Keep the JSON file private. Importing creates separate copies.</p>` +
          btn("backup", "Download backup", "Download", "black") +
          btn("import", "Import backup", "Upload"),
      );
      break;
    case "backup":
      download(
        "auditdesk-backup.json",
        JSON.stringify(db, null, 2),
        "application/json",
      );
      break;
    case "import":
      $("#restore").click();
      break;
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (b) act(b.dataset.act, b.dataset.arg);
});
main.addEventListener("input", (e) => {
  if (e.target.id === "memo") {
    $("#words").textContent = words(e.target.value);
    storeNotes();
    return;
  }
  if (!$("#rows")) return;
  ordering = +$("#order").value;
  query = $("#search").value;
  filter = +$("#status").value;
  group = $("#category").value;
  rememberPage();
  sidebar(project());
  $("#rows").innerHTML = rows(project().items, filter, group, query);
});
$("#restore").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = "";
  try {
    if (file.size > 12000000) throw Error();
    const incoming = validate(JSON.parse(await file.text()));
    modal(
      "Import backup?",
      "<p>Add " +
        incoming.projects.length +
        " project(s) as separate copies. Your current projects will stay in place.</p>",
      "Import copies",
      () => {
        const ok = commit((x) => {
          x.active = x.projects.length + incoming.active;
          x.projects = x.projects.concat(incoming.projects);
        });
        if (ok) {
          view = "Overview";
          resetFilters();
        }
        return ok;
      },
    );
  } catch {
    $("#error").textContent = "Choose a valid AuditDesk backup under 12 MB.";
  }
};
$(".logo").insertAdjacentHTML("beforeend", btn("collapse", "", "ArrowLeft"));
$("[data-act=collapse]").title = "Toggle sidebar";
$("#menu").setAttribute("aria-expanded", "false");
$("#menu").setAttribute("aria-controls", "side");
$("[data-act=collapse]").setAttribute("aria-expanded", "true");
$("#workspace").title = "Projects";
load();
restorePage();
let night = false;
try {
  night = localStorage.getItem("auditdesk.theme") === "dark";
} catch {}
applyTheme(night);
render();
if (blocked)
  toast("Local data unavailable. Enable browser storage and reload.");
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js")
    .then(() => navigator.serviceWorker.ready)
    .then(() => {
      offline = true;
    })
    .catch(() =>
      toast("Offline installation unavailable. Check browser settings."),
    );
