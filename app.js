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
  view = "Overview",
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
    '" fill="#4875ff" fill-opacity=".67" stroke="#88aeff" stroke-width="2"/>' +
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
    ["Pending", "In progress", "Reviewed", "Finding"]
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
          ...(guidance[
            base.findIndex((x) => x.title === t.title && x.group === t.group)
          ] || []),
        ]
          .join(" ")
          .toLowerCase()
          .includes(term.toLowerCase()),
    );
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
function report(p) {
  const a = p.items;
  return (
    "<article><h2>" +
    esc(p.name) +
    "</h2><p>" +
    esc(
      [p.scope, p.owner, new Date().toLocaleDateString()]
        .filter(Boolean)
        .join(" · "),
    ) +
    "</p><strong>" +
    count(a, done) +
    " / " +
    a.length +
    " reviewed · " +
    count(a, (t) => t.status === 3) +
    " findings</strong>" +
    [...a]
      .sort(
        (a, b) =>
          Number(b.status === 3) - Number(a.status === 3) || b.level - a.level,
      )
      .map(
        (t) =>
          "<section><b>" +
          esc(t.title) +
          "</b><small>" +
          t.group +
          " · " +
          states[t.status] +
          (t.status === 3 ? " · " + levels[t.level] : "") +
          "</small><p>" +
          esc(t.result) +
          "</p></section>",
      )
      .join("") +
    "</article>"
  );
}
function render() {
  const names = categories(project());
  const p = project();
  $("nav").innerHTML = ["Overview", "Checklist", "Notes", "Report"]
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
  $("#workspace").innerHTML =
    icon("FolderOpen") + "Projects" + icon("ChevronDown");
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
  if (view === "Notes")
    content =
      '<label>Private project notes<textarea id="memo" rows="14" placeholder="Keep review notes here. They are excluded from reports.">' +
      esc(p.notes) +
      '</textarea></label><p id="noteStatus">Saved locally as you type. Notes are included in your backup.</p>';
  if (view === "Report") content = report(p);
  main.innerHTML =
    '<div class="heading"><div><div class="context">' +
    (p.sample ? "<span>Sample</span> " : "") +
    esc(p.name) +
    " " +
    btn("edit", "Edit", "Pencil", "plain") +
    "</div><h1>" +
    {
      Overview: "Security overview",
      Checklist: "Checklist",
      Notes: "Notes",
      Report: "Review report",
    }[view] +
    '</h1></div><div class="actions">' +
    actions +
    "</div></div>" +
    content;
}

function modal(title, body, action, save) {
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
  const t = project().items[i];
  modal(
    t.title,
    "<p>" +
      t.group +
      "</p>" +
      guide(t) +
      '<div class="pair"><label>Status<select name="status">' +
      options(states, t.status) +
      '</select></label><label>Severity<select name="level">' +
      options(levels, t.level) +
      "</select></label></div>" +
      area("result", "Review result · included in report", t.result) +
      area("notes", "Private notes", t.notes) +
      '<div class="quick">' +
      [2, 3, 5]
        .map((k) =>
          btn(
            "quick",
            ["", "", "Pass", "Flag finding", "", "Skip"][k],
            "",
            "",
            k,
          ),
        )
        .join("") +
      "</div>",
    "Save check",
    (v) =>
      commit((_, p) =>
        Object.assign(p.items[i], {
          ...v,
          status: +v.status,
          level: +v.level,
          updated: Date.now(),
        }),
      ),
  );
}
function act(key, arg) {
  const names = categories(project());
  const p = project();
  if ($("#memo") && $("#memo").value !== p.notes && !storeNotes()) return;
  switch (key) {
    case "close":
      dlg.close();
      break;
    case "go":
      go(arg);
      break;
    case "list":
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
          .map((q, i) =>
            btn(
              "open",
              q.name + " · " + rate(q.items) + "%",
              i === db.active ? "Check" : "FolderOpen",
              "project",
              i,
            ),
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
          const ok = commit((_, q) => q.items.unshift({ ...base[0], ...v }));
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
        "<p>" +
          (offline
            ? "Offline access ready."
            : "Offline files are not ready yet. Stay online for the first load.") +
          " Install from your browser menu or choose Add to Home Screen.</p><p>Projects live in this browser on this device. Clearing site data removes them. No account, sync or automatic backup.</p><p>JSON backups include private notes in plain text. Keep them somewhere safe. Import adds copies without overwriting existing projects.</p>" +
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
    storeNotes();
    return;
  }
  if (!$("#rows")) return;
  query = $("#search").value;
  filter = +$("#status").value;
  group = $("#category").value;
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
load();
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
