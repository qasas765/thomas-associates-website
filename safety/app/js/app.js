/* Safety Management by Thomas Associates LLC
   Static, browser-only app. All records are saved in this browser
   (localStorage, plus IndexedDB for SDS files). Nothing is sent to a server. */
(function () {
  "use strict";

  var LIB = window.SM_LIB;
  var KEY = "safetyManagement.v1";
  var APP_NAME = "Safety Management by Thomas Associates LLC";
  var view = document.getElementById("view");
  var nav = document.getElementById("app-nav");
  var switcher = document.getElementById("company-switcher");
  var ui = { editCell: null, keepScroll: 0 };

  /* ---------- storage ---------- */
  function blank() { return { version: 1, companies: [], activeId: null }; }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.companies)) return s;
    } catch (e) { /* ignore */ }
    return blank();
  }
  var state = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
    catch (e) { toast("This device's storage is full. Use a smaller logo, or export a backup and remove old records."); return false; }
  }

  var dbp = null;
  function db() {
    if (!dbp) dbp = new Promise(function (res, rej) {
      if (!window.indexedDB) { rej(new Error("no indexeddb")); return; }
      var r = indexedDB.open("safetyManagementFiles", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("files"); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  function fileOp(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var tx = d.transaction("files", mode), st = tx.objectStore("files"), out = fn(st);
        tx.oncomplete = function () { res(out && out.result !== undefined ? out.result : undefined); };
        tx.onerror = function () { rej(tx.error); };
      });
    });
  }
  function putFile(id, obj) { return fileOp("readwrite", function (s) { s.put(obj, id); }); }
  function getFile(id) { return fileOp("readonly", function (s) { return s.get(id); }); }
  function delFile(id) { return fileOp("readwrite", function (s) { s.delete(id); }); }
  function allFiles() {
    return db().then(function (d) {
      return new Promise(function (res) {
        var out = [], tx = d.transaction("files", "readonly"), cur = tx.objectStore("files").openCursor();
        cur.onsuccess = function () { var c = cur.result; if (c) { out.push({ id: c.key, file: c.value }); c.continue(); } };
        tx.oncomplete = function () { res(out); };
      });
    }).catch(function () { return []; });
  }
  function clearFiles() { return fileOp("readwrite", function (s) { s.clear(); }).catch(function () {}); }

  /* ---------- helpers ---------- */
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function iso(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
  function today() { return iso(new Date()); }
  function parse(s) { if (!s) return null; var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return iso(d); }
  function addMonths(s, n) {
    var d = parse(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n);
    var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return iso(d);
  }
  function diffDays(a, b) { return Math.round((parse(b) - parse(a)) / 86400000); }
  function fmt(s) {
    if (!s) return "";
    return parse(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }
  function toast(msg) {
    var t = document.getElementById("toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, 4200);
  }
  function co() { return state.companies.find(function (c) { return c.id === state.activeId; }) || null; }
  function byId(list, id) { return (list || []).find(function (x) { return x.id === id; }) || null; }
  function go(h) { if (location.hash === h) render(); else location.hash = h; }
  function val(form, name) { var el = form.elements[name]; return el ? String(el.value || "").trim() : ""; }
  function ph(v, label) { return v ? esc(v) : '<span class="ph">' + esc(label) + "</span>"; }

  function newCompany() {
    return {
      id: uid(), createdAt: today(), isExample: false, name: "", logo: "", address: "", phone: "",
      safetyManager: "", smEmail: "", smPhone: "", notes: "", profiles: ["general"], intervals: {},
      sites: [], people: [], equipment: [], chemicals: [], records: [], actions: [], incidents: []
    };
  }
  function hasProfile(c, item) {
    if (c.profiles.indexOf(item.profile) >= 0) return true;
    return (item.alsoProfiles || []).some(function (p) { return c.profiles.indexOf(p) >= 0; });
  }
  function templates(c) { return LIB.TEMPLATES.filter(function (t) { return hasProfile(c, t); }); }
  function programs(c) { return LIB.TRAINING.filter(function (t) { return hasProfile(c, t); }); }
  function tpl(id) { return byId(LIB.TEMPLATES, id); }
  function prog(id) { return byId(LIB.TRAINING, id); }
  function items(t) {
    var out = [];
    t.groups.forEach(function (g, gi) { g.items.forEach(function (text, ii) { out.push({ id: "g" + gi + "i" + ii, section: g.section, text: text, ref: (g.refs && g.refs[ii]) || "" }); }); });
    return out;
  }
  function refTag(ref) { return ref ? '<span class="item-ref"><span class="item-ref-lbl">Ref:</span> ' + esc(ref) + "</span>" : ""; }
  var REF_NOTE = "Each line cites the federal OSHA rule (29 CFR) or consensus standard it comes from. NFPA, ANSI, and ASME paragraph numbers follow the editions in common use (NFPA 70E-2024), and lines marked best practice have no specific standard. Confirm state-plan, local, and customer requirements.";
  function companyName(c) { return c && c.name ? c.name : "Your Company"; }
  function siteName(c, id) { var s = byId(c.sites, id); return s ? s.name : ""; }

  /* ---------- status logic ---------- */
  function freqLabel(f) {
    return f === 0 ? "As needed" : f === 1 ? "Before each use" : f === 7 ? "Weekly" : f === 30 ? "Monthly" : f === 365 ? "Annual" : "Every " + f + " days";
  }
  function lastRecord(c, tid) {
    return c.records.filter(function (r) { return r.templateId === tid; }).sort(function (a, b) { return b.date.localeCompare(a.date); })[0] || null;
  }
  function inspStatus(c, t) {
    var last = lastRecord(c, t.id);
    if (t.freq <= 1) return { key: "info", label: last ? "Last " + fmt(last.date) : "None on file", next: "", last: last };
    if (!last) return { key: "due", label: "Not started", next: "", last: null };
    var next = addDays(last.date, t.freq), d = diffDays(today(), next);
    if (d < 0) return { key: "bad", label: "Overdue " + (-d) + " day" + (d === -1 ? "" : "s"), next: next, last: last };
    if (d <= 7) return { key: "warn", label: "Due " + fmt(next), next: next, last: last };
    return { key: "ok", label: "Next " + fmt(next), next: next, last: last };
  }
  function interval(c, p) { var v = c.intervals && c.intervals[p.id]; return v ? +v : p.months; }
  function trainStatus(c, person, p) {
    var t = (person.training || {})[p.id];
    if (!t || !t.required) return { key: "na", label: "Not required" };
    var base = (p.eval && t.evalDate) ? t.evalDate : t.date;
    if (!base) return { key: "blue", label: "Not trained" };
    if (p.once) return { key: "ok", label: "Complete" };
    var exp = addMonths(base, interval(c, p)), d = diffDays(today(), exp);
    if (d < 0) return { key: "bad", label: "Lapsed", exp: exp };
    if (d <= 30) return { key: "warn", label: "Due soon", exp: exp };
    return { key: "ok", label: "Current", exp: exp };
  }
  function badge(key, label) { return '<span class="badge b-' + key + '">' + esc(label) + "</span>"; }
  function baseline(c) {
    return [
      { label: "Company profile", done: !!(c.name && c.address && c.safetyManager), step: 1 },
      { label: "Type of work", done: c.profiles.length > 1, step: 2 },
      { label: "Sites", done: c.sites.length > 0, step: 3 },
      { label: "Equipment", done: c.equipment.length > 0, step: 4 },
      { label: "Chemicals and SDS", done: c.chemicals.length > 0, step: 5 },
      { label: "People and training needs", done: c.people.length > 0, step: 6 }
    ];
  }

  /* ---------- shell ---------- */
  var NAV = [
    ["dashboard", "Dashboard"], ["inspections", "Inspections"], ["training", "Training"],
    ["equipment", "Equipment"], ["chemicals", "Chemicals & SDS"], ["actions", "Actions"],
    ["incidents", "Incidents"], ["company", "Company"], ["backup", "Backup"]
  ];
  var NAV_ALIAS = { inspect: "inspections", record: "inspections", blank: "inspections", "print-training": "training", "print-sds": "chemicals", "print-actions": "actions" };
  function renderShell(route) {
    var c = co(), cur = NAV_ALIAS[route] || route;
    nav.hidden = !c || route === "start"; document.getElementById("app-bar-pad").hidden = !nav.hidden;
    nav.innerHTML = c ? NAV.map(function (n) {
      return '<a href="#/' + n[0] + '"' + (cur === n[0] ? ' aria-current="page"' : "") + ">" + n[1] + "</a>";
    }).join("") : "";
    switcher.innerHTML = '<option value="">Companies…</option>' + state.companies.map(function (x) {
      return '<option value="' + x.id + '"' + (x.id === state.activeId && route !== "start" ? " selected" : "") + ">" + esc(x.name || "Unnamed company") + (x.isExample ? " (example)" : "") + "</option>";
    }).join("") + '<option value="__new">+ Start with a new company</option><option value="__home">All companies</option>';
    document.getElementById("example-banner").hidden = !(c && c.isExample && route !== "start");
  }
  switcher.addEventListener("change", function () {
    var v = switcher.value;
    if (v === "__new") return startNew();
    if (v === "__home") return go("#/start");
    if (v) { state.activeId = v; save(); go("#/dashboard"); }
  });
  function startNew() {
    var c = newCompany(); state.companies.push(c); state.activeId = c.id; save(); go("#/setup/1");
  }

  /* ---------- router ---------- */
  function render() {
    var parts = (location.hash || "#/start").replace(/^#\/?/, "").split("/");
    var route = parts[0] || "start", c = co();
    if (route !== "start" && !c) route = "start";
    var key = location.hash, html;
    renderShell(route);
    switch (route) {
      case "setup": html = vSetup(c, Math.min(7, Math.max(1, +parts[1] || 1))); break;
      case "dashboard": html = vDashboard(c); break;
      case "inspections": html = vInspections(c); break;
      case "inspect": html = vInspect(c, tpl(parts[1])); break;
      case "record": html = vRecord(c, byId(c.records, parts[1])); break;
      case "blank": html = vBlank(c, tpl(parts[1])); break;
      case "training": html = vTraining(c); break;
      case "print-training": html = vPrintTraining(c, prog(parts[1])); break;
      case "equipment": html = vEquipment(c); break;
      case "chemicals": html = vChemicals(c); break;
      case "print-sds": html = vPrintSds(c); break;
      case "actions": html = vActions(c); break;
      case "print-actions": html = vPrintActions(c); break;
      case "incidents": html = vIncidents(c); break;
      case "company": html = vCompany(c); break;
      case "backup": html = vBackup(c); break;
      default: html = vStart();
    }
    view.innerHTML = html;
    mountPads();
    window.scrollTo(0, render.lastKey === key ? ui.keepScroll : 0);
    ui.keepScroll = 0; render.lastKey = key;
    var h = view.querySelector("h1"); if (h) document.title = h.textContent + " | Safety Management";
  }
  function rerender() { ui.keepScroll = window.scrollY; render(); }
  window.addEventListener("hashchange", function () { ui.editCell = null; render(); });

  /* ---------- views: start / onboarding ---------- */
  function vStart() {
    var list = state.companies.map(function (c) {
      var b = baseline(c), done = b.filter(function (x) { return x.done; }).length;
      return '<li class="co-row"><div class="co-logo">' + logoHtml(c, true) + '</div><div class="co-main"><strong>' + esc(c.name || "Unnamed company") + "</strong>" +
        (c.isExample ? " " + badge("blue", "Example data") : "") + '<span class="muted block">Baseline ' + done + " of " + b.length + " done · created " + fmt(c.createdAt) + "</span></div>" +
        '<button class="btn btn-navy btn-sm" data-act="open-co" data-id="' + c.id + '">Open</button></li>';
    }).join("");
    return '<section class="hero-card"><p class="eyebrow">Safety Management by Thomas Associates LLC</p>' +
      "<h1>Set up a safety program for a company</h1>" +
      '<p class="lede">Start with the company profile, build its safety baseline, then run inspections, training, SDS, and corrective actions from one place. It works on a phone, tablet, or computer, and every form prints with signature lines.</p>' +
      '<div class="actions-row"><button class="btn btn-gold" data-act="new-co">Start with a new company</button>' +
      '<button class="btn btn-ghost" data-act="load-example">Load example company</button>' +
      '<label class="btn btn-ghost file-btn">Restore a backup<input type="file" accept="application/json,.json" data-change="import" hidden></label></div>' +
      '<p class="fine">The example company is made-up demo data so you can see how the app works. You can delete it anytime.</p></section>' +
      '<section class="panel"><h2>How it works</h2><ol class="steps">' +
      "<li><strong>Company profile.</strong> Name, logo, address, and safety manager. Anything you skip shows as a placeholder like [Company Logo].</li>" +
      "<li><strong>Safety baseline.</strong> Type of work, sites, equipment, chemicals and SDS, and who needs which training.</li>" +
      "<li><strong>Inspections and trackers.</strong> Daily, weekly, monthly, and annual inspections, training status, and corrective actions.</li>" +
      "<li><strong>Print and sign.</strong> Every form prints at 12 pt with lines for the inspector and the safety manager.</li></ol></section>" +
      (list ? '<section class="panel"><h2>Your companies</h2><ul class="co-list">' + list + "</ul></section>" : "") +
      deviceNote();
  }
  function deviceNote() {
    return '<aside class="device-note"><strong>Your data stays on this device.</strong> Records are saved only in this browser on this phone or computer. Nothing is sent to Thomas Associates or anyone else. Other people cannot see it, and clearing your browser data erases it. Use <a href="#/backup">Backup</a> to save a copy you can restore or move to another device.</aside>';
  }

  var STEPS = ["Company profile", "Type of work", "Sites", "Equipment", "Chemicals & SDS", "People & training", "Review"];
  function vSetup(c, step) {
    var bar = '<ol class="wizard-bar">' + STEPS.map(function (s, i) {
      var n = i + 1; return '<li class="' + (n === step ? "cur" : n < step ? "done" : "") + '"><a href="#/setup/' + n + '"><span>' + n + "</span>" + s + "</a></li>";
    }).join("") + "</ol>";
    var body = "";
    if (step === 1) body = '<h1>Company profile</h1><p class="muted">Fill in what you know. Blank fields print as placeholders.</p>' + fProfile(c);
    if (step === 2) body = '<h1>What kind of work does the company do?</h1><p class="muted">This picks the inspections and training programs that apply. You can change it later.</p>' + fProfiles(c);
    if (step === 3) body = '<h1>Sites</h1><p class="muted">Buildings, shops, yards, or job sites. Inspections are recorded by site.</p>' + fSites(c);
    if (step === 4) body = '<h1>Equipment</h1><p class="muted">Forklifts, cranes, lifts, vehicles, extinguishers, eyewash stations, and other items that get inspected.</p>' + fEquipment(c);
    if (step === 5) body = '<h1>Chemicals and SDS</h1><p class="muted">List each hazardous chemical on site and whether its Safety Data Sheet is on file.</p>' + fChemicals(c);
    if (step === 6) body = '<h1>People and training needs</h1><p class="muted">Add employees and check which training each person needs. Dates can be added now or later on the Training page.</p>' + fPeople(c);
    if (step === 7) body = vReview(c);
    var navBtns = '<div class="wizard-nav">' + (step > 1 ? '<a class="btn btn-ghost" href="#/setup/' + (step - 1) + '">Back</a>' : "<span></span>") +
      (step < 7 ? '<a class="btn btn-navy" href="#/setup/' + (step + 1) + '">' + (step === 1 ? "Save and continue" : "Continue") + "</a>" : '<a class="btn btn-gold" href="#/dashboard">Go to the dashboard</a>') + "</div>";
    return '<p class="eyebrow">Start with a new company · Step ' + step + " of 7</p>" + bar + '<section class="panel">' + body + "</section>" + navBtns;
  }
  function vReview(c) {
    var b = baseline(c);
    return '<h1>Safety baseline review</h1><p class="muted">Here is what is set up for ' + esc(companyName(c)) + ". Open items can be finished anytime.</p>" +
      '<ul class="checklist">' + b.map(function (x) {
        return "<li>" + (x.done ? badge("ok", "Done") : badge("warn", "Open")) + ' <a href="#/setup/' + x.step + '">' + x.label + "</a></li>";
      }).join("") + "</ul>" +
      '<h2>Programs that apply</h2><div class="two-col"><div><h3>Inspections</h3><ul>' + templates(c).map(function (t) { return "<li>" + esc(t.title) + ' <span class="muted">(' + freqLabel(t.freq) + ")</span></li>"; }).join("") + "</ul></div>" +
      "<div><h3>Training</h3><ul>" + programs(c).map(function (p) { return "<li>" + esc(p.label) + "</li>"; }).join("") + "</ul></div></div>";
  }

  /* ---------- form fragments (used in setup and in the main pages) ---------- */
  function logoHtml(c, small) {
    if (c && c.logo) return '<img class="logo-img' + (small ? " sm" : "") + '" src="' + c.logo + '" alt="' + esc(companyName(c)) + ' logo">';
    return '<div class="logo-ph' + (small ? " sm" : "") + '">[Company Logo]</div>';
  }
  function field(name, label, value, placeholder, cls, type) {
    return '<label class="' + (cls || "") + '">' + label + '<input name="' + name + '" type="' + (type || "text") + '" value="' + esc(value) + '" placeholder="' + esc(placeholder || "") + '"></label>';
  }
  function fProfile(c) {
    return '<form class="grid-form" data-form="profile">' +
      '<div class="logo-field wide">' + logoHtml(c) + '<div><label class="btn btn-ghost btn-sm file-btn">Upload logo<input type="file" accept="image/*" data-change="logo" hidden></label>' +
      (c.logo ? ' <button type="button" class="btn btn-ghost btn-sm" data-act="rm-logo">Remove logo</button>' : "") + '<p class="fine">PNG or JPG. It is resized to fit and stored on this device.</p></div></div>' +
      field("name", "Company name", c.name, "Your Company") + field("phone", "Main phone", c.phone, "[Phone]") +
      field("address", "Address", c.address, "[Street, City, State ZIP]", "wide") +
      field("safetyManager", "Safety manager", c.safetyManager, "[Safety Manager]") + field("smEmail", "Safety manager email", c.smEmail, "[Email]", "", "email") +
      field("smPhone", "Safety manager phone", c.smPhone, "[Phone]") +
      '<label class="wide">Notes<textarea name="notes" rows="2" placeholder="Anything that helps describe the company">' + esc(c.notes) + "</textarea></label>" +
      '<div class="wide"><button class="btn btn-navy">Save company profile</button></div></form>';
  }
  function fProfiles(c) {
    return '<div class="profile-grid">' + LIB.PROFILES.map(function (p) {
      var on = c.profiles.indexOf(p.id) >= 0;
      return '<label class="profile-card' + (on ? " on" : "") + '"><input type="checkbox" data-change="profile" value="' + p.id + '"' + (on ? " checked" : "") + (p.locked ? " disabled" : "") + ">" +
        "<span><strong>" + esc(p.label) + "</strong><small>" + esc(p.note) + "</small></span></label>";
    }).join("") + "</div>";
  }
  function siteOptions(c, sel) {
    return '<option value="">' + (c.sites.length ? "Select a site" : "[Site]") + "</option>" +
      c.sites.map(function (s) { return '<option value="' + s.id + '"' + (s.id === sel ? " selected" : "") + ">" + esc(s.name) + "</option>"; }).join("");
  }
  function table(heads, rows, empty) {
    return '<div class="table-wrap"><table class="data"><thead><tr>' + heads.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr></thead><tbody>" +
      (rows || '<tr><td colspan="' + heads.length + '" class="empty">' + empty + "</td></tr>") + "</tbody></table></div>";
  }
  function rmBtn(list, id) { return '<button class="link-btn" data-act="rm" data-list="' + list + '" data-id="' + id + '">Remove</button>'; }
  function fSites(c) {
    var rows = c.sites.map(function (s) {
      return "<tr><td>" + esc(s.name) + "</td><td>" + ph(s.address, "[Address]") + "</td><td>" + esc(s.type || "") + '</td><td class="num">' + rmBtn("sites", s.id) + "</td></tr>";
    }).join("");
    return table(["Site", "Address", "Type", ""], rows, "No sites yet.") +
      '<form class="inline-form" data-form="site"><input name="name" placeholder="Site name, e.g. Main Shop" required><input name="address" placeholder="Address"><select name="type"><option>Building / shop</option><option>Warehouse</option><option>Office</option><option>Laboratory</option><option>Field / job site</option><option>Yard</option></select><button class="btn btn-navy btn-sm">Add site</button></form>';
  }
  function fEquipment(c) {
    var rows = c.equipment.map(function (e) {
      return "<tr><td>" + esc(e.name) + "</td><td>" + esc(e.type) + "</td><td>" + ph(e.serial, "[Serial]") + "</td><td>" + ph(siteName(c, e.siteId), "[Site]") + '</td><td class="num">' + rmBtn("equipment", e.id) + "</td></tr>";
    }).join("");
    return table(["Equipment ID", "Type", "Serial / unit #", "Site", ""], rows, "No equipment yet.") +
      '<form class="inline-form" data-form="equipment"><input name="name" placeholder="ID or name, e.g. Forklift 1" required><select name="type">' +
      LIB.EQUIPMENT_TYPES.map(function (t) { return "<option>" + t + "</option>"; }).join("") + '</select><input name="serial" placeholder="Serial or unit #"><select name="siteId">' + siteOptions(c) + '</select><button class="btn btn-navy btn-sm">Add equipment</button></form>';
  }
  function fChemicals(c) {
    var rows = c.chemicals.map(function (x) {
      return "<tr><td>" + esc(x.name) + '<span class="muted block">' + esc(x.manufacturer || "") + "</span></td><td>" + ph(x.location, "[Location]") + "</td><td>" + esc(x.hazards || "") + "</td><td>" +
        (x.sdsOnFile ? badge("ok", "On file") + (x.sdsDate ? '<span class="muted block">Rev. ' + fmt(x.sdsDate) + "</span>" : "") : badge("bad", "Missing")) + "</td><td>" +
        (x.fileId ? '<button class="link-btn" data-act="view-sds" data-id="' + x.id + '">Open SDS</button> ' : "") +
        '<label class="link-btn file-btn">' + (x.fileId ? "Replace" : "Attach SDS") + '<input type="file" accept="application/pdf,image/*" data-change="sds" data-id="' + x.id + '" hidden></label></td>' +
        '<td class="num"><button class="link-btn" data-act="toggle-sds" data-id="' + x.id + '">' + (x.sdsOnFile ? "Mark missing" : "Mark on file") + "</button> " + rmBtn("chemicals", x.id) + "</td></tr>";
    }).join("");
    return table(["Product", "Location", "Hazards", "SDS", "File", ""], rows, "No chemicals yet.") +
      '<form class="inline-form" data-form="chemical"><input name="name" placeholder="Product name" required><input name="manufacturer" placeholder="Manufacturer"><input name="location" placeholder="Where it is stored"><input name="hazards" placeholder="Hazards, e.g. Flammable, Irritant">' +
      '<label class="check"><input type="checkbox" name="sdsOnFile"> SDS on file</label><label class="mini">SDS revision<input type="date" name="sdsDate"></label><button class="btn btn-navy btn-sm">Add chemical</button></form>' +
      '<p class="fine">When the company buys a new hazardous chemical, request the SDS from the supplier and send it to the safety manager so it can be added here and to the binder. Attached SDS files stay on this device.</p>';
  }
  function fPeople(c) {
    var ps = programs(c);
    var rows = c.people.map(function (p) {
      var req = ps.filter(function (x) { return p.training && p.training[x.id] && p.training[x.id].required; }).map(function (x) { return x.label; }).join(", ");
      return "<tr><td>" + esc(p.name) + "</td><td>" + esc(p.role || "") + "</td><td>" + ph(siteName(c, p.siteId), "[Site]") + "</td><td>" + (req ? esc(req) : '<span class="muted">None</span>') + '</td><td class="num">' + rmBtn("people", p.id) + "</td></tr>";
    }).join("");
    return table(["Name", "Role", "Site", "Training needed", ""], rows, "No people yet.") +
      '<form class="stack-form" data-form="person"><div class="inline-form flat"><input name="name" placeholder="Full name" required><input name="role" placeholder="Role or department"><select name="siteId">' + siteOptions(c) + "</select></div>" +
      '<fieldset><legend>Training this person needs</legend><div class="check-grid">' + ps.map(function (x) {
        return '<label class="check"><input type="checkbox" name="req" value="' + x.id + '"' + (x.id === "hazcom" ? " checked" : "") + "> " + esc(x.label) + "</label>";
      }).join("") + '</div></fieldset><button class="btn btn-navy btn-sm">Add person</button></form>';
  }

  /* ---------- dashboard ---------- */
  function vDashboard(c) {
    var ts = templates(c), overdue = ts.filter(function (t) { var s = inspStatus(c, t); return s.key === "bad" || s.key === "due"; });
    var openA = c.actions.filter(function (a) { return !a.closed; }), pastA = openA.filter(function (a) { return a.due && a.due < today(); });
    var ps = programs(c), lapsed = [], soon = [];
    c.people.forEach(function (p) { ps.forEach(function (x) { var s = trainStatus(c, p, x); if (s.key === "bad" || s.key === "blue") lapsed.push([p, x, s]); if (s.key === "warn") soon.push([p, x, s]); }); });
    var noSds = c.chemicals.filter(function (x) { return !x.sdsOnFile; });
    var b = baseline(c), done = b.filter(function (x) { return x.done; }).length;
    function card(href, n, label, hint, tone) { return '<a class="kpi ' + tone + '" href="' + href + '"><span class="kpi-n">' + n + '</span><span class="kpi-l">' + label + '</span><span class="kpi-h">' + hint + "</span></a>"; }
    var due = ts.map(function (t) { return [t, inspStatus(c, t)]; }).filter(function (x) { return x[1].key !== "ok"; });
    var attn = lapsed.concat(soon);
    return '<div class="co-head">' + logoHtml(c) + '<div><p class="eyebrow">Dashboard</p><h1>' + esc(companyName(c)) + '</h1><p class="muted">' + ph(c.address, "[Company Address]") + " · Safety manager: " + ph(c.safetyManager, "[Safety Manager]") + "</p></div></div>" +
      '<div class="kpis">' +
      card("#/actions", openA.length, "Open actions", pastA.length ? pastA.length + " past target date" : "None past target", pastA.length ? "bad" : openA.length ? "warn" : "ok") +
      card("#/inspections", overdue.length, "Inspections due", overdue.length ? "Overdue or not started" : "All on schedule", overdue.length ? "bad" : "ok") +
      card("#/training", lapsed.length, "Training lapsed or missing", soon.length + " due within 30 days", lapsed.length ? "bad" : soon.length ? "warn" : "ok") +
      card("#/chemicals", noSds.length, "Chemicals missing SDS", c.chemicals.length + " chemicals listed", noSds.length ? "bad" : "ok") + "</div>" +
      (done < b.length ? '<section class="panel"><h2>Finish the safety baseline (' + done + " of " + b.length + ')</h2><ul class="checklist">' + b.map(function (x) {
        return "<li>" + (x.done ? badge("ok", "Done") : badge("warn", "Open")) + ' <a href="#/setup/' + x.step + '">' + x.label + "</a></li>";
      }).join("") + "</ul></section>" : "") +
      '<div class="two-col"><section class="panel"><h2>Inspections</h2><ul class="due-list">' + (due.length ? due.map(function (x) {
        return '<li><a href="#/inspect/' + x[0].id + '">' + esc(x[0].title) + "</a> " + badge(x[1].key, x[1].label) + "</li>";
      }).join("") : "<li>All scheduled inspections are current.</li>") + "</ul></section>" +
      '<section class="panel"><h2>Training needing attention</h2><ul class="due-list">' + (attn.length ? attn.slice(0, 12).map(function (x) {
        return "<li>" + esc(x[0].name) + " · " + esc(x[1].label) + " " + badge(x[2].key, x[2].label + (x[2].exp ? " " + fmt(x[2].exp) : "")) + "</li>";
      }).join("") : "<li>No training is lapsed, missing, or due soon.</li>") + "</ul></section></div>" + deviceNote();
  }

  /* ---------- inspections ---------- */
  function countRes(r) {
    var o = { pass: 0, fail: 0, na: 0 }; Object.keys(r.results || {}).forEach(function (k) { o[r.results[k]] = (o[r.results[k]] || 0) + 1; }); return o;
  }
  function vInspections(c) {
    var ts = templates(c);
    var groups = [[1, "Before each use"], [7, "Weekly"], [30, "Monthly"], [365, "Annual"], [0, "As needed"]];
    var cards = groups.map(function (g) {
      var list = ts.filter(function (t) { return t.freq === g[0]; });
      if (!list.length) return "";
      return "<h2>" + g[1] + '</h2><div class="insp-grid">' + list.map(function (t) {
        var s = inspStatus(c, t), n = c.records.filter(function (r) { return r.templateId === t.id; }).length;
        return '<article class="insp-card"><p class="code">' + t.code + "</p><h3>" + esc(t.title) + "</h3><p>" + badge(s.key, s.label) + ' <span class="muted">' + n + " record" + (n === 1 ? "" : "s") + "</span></p>" +
          '<div class="actions-row"><a class="btn btn-navy btn-sm" href="#/inspect/' + t.id + '">Start inspection</a><a class="btn btn-ghost btn-sm" href="#/blank/' + t.id + '">Blank form</a></div></article>';
      }).join("") + "</div>";
    }).join("");
    var recs = c.records.slice().sort(function (a, b) { return b.date.localeCompare(a.date) || (b.created || "").localeCompare(a.created || ""); });
    var rows = recs.slice(0, 100).map(function (r) {
      var t = tpl(r.templateId) || { title: r.templateId }, f = countRes(r);
      return "<tr><td>" + fmt(r.date) + "</td><td>" + esc(t.title) + "</td><td>" + esc(r.inspector) + "</td><td>" + esc(siteName(c, r.siteId)) + "</td><td>" + (f.fail ? badge("bad", f.fail + " fail") : badge("ok", "No fails")) + (r.managerSign ? "" : " " + badge("warn", "Needs review")) +
        '</td><td class="num"><a href="#/record/' + r.id + '">View / print</a></td></tr>';
    }).join("");
    return '<p class="eyebrow">Inspections</p><h1>Inspections for ' + esc(companyName(c)) + '</h1><p class="muted">Programs come from the type of work chosen in <a href="#/setup/2">company setup</a>. Every Fail opens a corrective action.</p>' + cards +
      '<section class="panel"><h2>Completed inspections</h2>' + table(["Date", "Inspection", "Inspector", "Site", "Result", ""], rows, "No inspections recorded yet.") + "</section>";
  }
  function vInspect(c, t) {
    if (!t) return "<h1>Form not found</h1>";
    var eq = c.equipment.filter(function (e) { return !t.equipType || e.type === t.equipType; });
    var its = items(t), last = "";
    var rows = its.map(function (it, i) {
      var head = it.section !== last ? '<h3 class="sec">' + esc(it.section) + "</h3>" : ""; last = it.section;
      return head + '<div class="item" data-item="' + it.id + '"><p class="item-text"><span class="n">' + (i + 1) + ".</span> " + esc(it.text) + refTag(it.ref) + '</p><div class="seg" role="radiogroup" aria-label="Result">' +
        ["pass", "fail", "na"].map(function (v) {
          return '<label class="seg-' + v + '"><input type="radio" name="r_' + it.id + '" value="' + v + '"><span>' + (v === "na" ? "N/A" : v === "pass" ? "Pass" : "Fail") + "</span></label>";
        }).join("") + '</div><textarea class="fail-note" name="n_' + it.id + '" rows="2" placeholder="What failed, and what should happen next"></textarea></div>';
    }).join("");
    var people = '<datalist id="people-list">' + c.people.map(function (p) { return '<option value="' + esc(p.name) + '">'; }).join("") + "</datalist>";
    var equipField = "";
    if (t.equipType) {
      equipField = "<label>" + esc(t.equipType) + (eq.length ? '<select name="equipmentId"><option value="">Select</option>' + eq.map(function (e) { return '<option value="' + e.id + '">' + esc(e.name) + (e.serial ? " (" + esc(e.serial) + ")" : "") + "</option>"; }).join("") + "</select>" : '<input name="equipmentText" placeholder="ID or location">') + "</label>";
    }
    return '<p class="eyebrow">' + t.code + " · " + freqLabel(t.freq) + "</p><h1>" + esc(t.title) + '</h1><p class="muted">' + esc(t.intro) + '</p><p class="fine ref-note">' + esc(REF_NOTE) + "</p>" +
      '<form class="panel insp-form" data-form="inspection" data-tid="' + t.id + '">' + people +
      '<div class="grid-form"><label>Date<input type="date" name="date" value="' + today() + '" required></label>' +
      '<label>Site<select name="siteId">' + siteOptions(c) + "</select></label>" + equipField +
      '<label>Inspector<input name="inspector" list="people-list" required placeholder="Full name"></label>' +
      (t.fields || []).map(function (f) { return "<label>" + esc(f.label) + '<input name="f_' + f.id + '" type="' + (f.type || "text") + '"></label>'; }).join("") + "</div>" +
      '<div class="tool-row"><button type="button" class="btn btn-ghost btn-sm" data-act="mark-pass">Mark unanswered lines Pass</button><span class="muted" id="progress">0 of ' + its.length + " answered</span></div>" +
      rows + (t.kind === "jsa" ? jsaForm() : "") + '<label class="wide notes-lbl">General notes<textarea name="notes" rows="3"></textarea></label>' +
      '<div class="sign-grid"><div><p class="sign-label">' + esc(t.leftSign || "Inspection Conducted By") + ' (signature)</p>' + pad("inspectorSign") + "</div>" +
      '<div><p class="sign-label">Safety Manager Review (optional now, can sign later)</p><input name="managerName" placeholder="Printed name" value="' + esc(c.safetyManager) + '">' + pad("managerSign") + "</div></div>" +
      '<div class="actions-row"><button class="btn btn-gold">Save inspection</button><a class="btn btn-ghost" href="#/inspections">Cancel</a></div></form>';
  }
  function jsaForm() {
    var h = '<h3 class="sec">Job steps, hazards, and controls</h3><p class="fine">List the steps in order. Rows left empty are not saved.</p><div class="jsa-rows">';
    for (var i = 0; i < 8; i++) {
      h += '<div class="jsa-row"><span class="n">' + (i + 1) + '.</span><label>Job step<textarea name="js_' + i + '" rows="2"></textarea></label><label>Hazards<textarea name="jh_' + i + '" rows="2"></textarea></label><label>Controls<textarea name="jc_' + i + '" rows="2"></textarea></label></div>';
    }
    return h + '</div><label class="wide notes-lbl">Crew members (one name per line)<textarea name="crew" rows="4" placeholder="Each person signs the printed form"></textarea></label>';
  }
  function pad(name) {
    return '<div class="pad"><canvas data-pad="' + name + '" width="600" height="160" aria-label="Signature pad"></canvas><button type="button" class="link-btn" data-act="clear-pad" data-pad="' + name + '">Clear</button></div>';
  }
  function mountPads() {
    view.querySelectorAll("canvas[data-pad]").forEach(function (cv) {
      var ctx = cv.getContext("2d"), drawing = false;
      ctx.lineWidth = 2.5; ctx.lineCap = "round"; ctx.strokeStyle = "#0A2540";
      function pt(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; }
      cv.addEventListener("pointerdown", function (e) { drawing = true; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } var p = pt(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); cv.dataset.used = "1"; });
      cv.addEventListener("pointermove", function (e) { if (!drawing) return; var p = pt(e); ctx.lineTo(p.x, p.y); ctx.stroke(); });
      ["pointerup", "pointercancel"].forEach(function (ev) { cv.addEventListener(ev, function () { drawing = false; }); });
    });
  }
  function padData(name) { var cv = view.querySelector('canvas[data-pad="' + name + '"]'); return cv && cv.dataset.used ? cv.toDataURL("image/png") : ""; }

  /* ---------- print sheets ---------- */
  function sheetHead(c, title, code, sub) {
    return '<header class="sheet-head"><div class="sheet-logo">' + (c.logo ? '<img src="' + c.logo + '" alt="">' : '<div class="logo-ph print">[Company Logo]</div>') + "</div>" +
      '<div class="sheet-co"><div class="sheet-name">' + esc(companyName(c)) + "</div><div>" + (c.address ? esc(c.address) : "[Company Address]") + "</div></div>" +
      '<div class="sheet-title"><div class="t">' + esc(title) + "</div><div>" + esc(code || "") + (sub ? " · " + esc(sub) : "") + "</div></div></header>";
  }
  function sheetFoot(code) { return '<footer class="sheet-foot">' + esc(code || "") + " · Printed " + fmt(today()) + " · Safety Management by Thomas Associates LLC</footer>"; }
  function signBlock(inspector, insSign, insDate, manager, mgrSign, mgrDate, leftTitle) {
    function col(title, name, sig, date) {
      return '<div class="sb"><div class="sb-title">' + title + '</div><div class="sb-line"><span>Printed name</span><b>' + esc(name || "") + '</b></div><div class="sb-line sig"><span>Signature</span><b>' + (sig ? '<img src="' + sig + '" alt="signature">' : "") + '</b></div><div class="sb-line"><span>Date</span><b>' + esc(date ? fmt(date) : "") + "</b></div></div>";
    }
    return '<div class="sign-block">' + col(leftTitle || "Inspection Conducted By", inspector, insSign, insDate) + col("Safety Manager Review", manager, mgrSign, mgrDate) + "</div>";
  }
  function inspSheet(c, t, r) {
    var its = items(t), last = "", res = (r && r.results) || {}, notes = (r && r.itemNotes) || {};
    var eqName = r ? ((byId(c.equipment, r.equipmentId) || {}).name || r.equipmentText || "") : "";
    var info = [["Date", r ? fmt(r.date) : ""], ["Site", r ? siteName(c, r.siteId) : ""]];
    if (t.equipType) info.push([t.equipType, eqName]);
    info.push(["Inspector", r ? r.inspector : ""]);
    (t.fields || []).forEach(function (f) { var v = r && r.fields ? r.fields[f.id] : ""; info.push([f.label, f.type === "date" ? fmt(v) : v]); });
    var warn = "";
    if (t.id === "elevator-monthly" && r && r.fields && r.fields.certExp && diffDays(today(), r.fields.certExp) <= 30) warn = '<p class="sheet-warn">Certificate expires ' + fmt(r.fields.certExp) + ". Schedule the state inspection.</p>";
    var rows = its.map(function (it, i) {
      var head = it.section !== last ? '<tr class="sec"><td colspan="5">' + esc(it.section) + "</td></tr>" : ""; last = it.section;
      var v = res[it.id] || "";
      return head + '<tr><td class="c-n">' + (i + 1) + "</td><td>" + esc(it.text) + (it.ref ? '<div class="it-ref">Ref: ' + esc(it.ref) + "</div>" : "") + (notes[it.id] ? '<div class="it-note">Note: ' + esc(notes[it.id]) + "</div>" : "") + '</td><td class="c-x">' + (v === "pass" ? "X" : "") + '</td><td class="c-x">' + (v === "fail" ? "X" : "") + '</td><td class="c-x">' + (v === "na" ? "X" : "") + "</td></tr>";
    }).join("");
    var jsa = "";
    if (t.kind === "jsa") {
      var jr = (r && r.jsaRows) || [], crew = (r && r.crew) || [], n = Math.max(6, jr.length), k, jrows = "", crows = "";
      for (k = 0; k < n; k++) jrows += '<tr class="tall"><td class="c-n">' + (k + 1) + "</td><td>" + esc(jr[k] ? jr[k].step : "") + "</td><td>" + esc(jr[k] ? jr[k].hazard : "") + "</td><td>" + esc(jr[k] ? jr[k].control : "") + "</td></tr>";
      for (k = 0; k < Math.max(6, crew.length); k++) crows += '<tr class="tall"><td class="c-n">' + (k + 1) + "</td><td>" + esc(crew[k] || "") + '</td><td class="sig-cell"></td></tr>';
      jsa = '<table class="sheet-table jsa"><thead><tr><th class="c-n">#</th><th>Job step</th><th>Hazards</th><th>Controls</th></tr></thead><tbody>' + jrows + "</tbody></table>" +
        '<table class="sheet-table"><thead><tr><th class="c-n">#</th><th>Crew member (print)</th><th>Signature (I reviewed this JSA)</th></tr></thead><tbody>' + crows + "</tbody></table>";
    }
    return '<article class="sheet">' + sheetHead(c, t.title, t.code, freqLabel(t.freq)) +
      '<div class="sheet-info">' + info.map(function (x) { return "<div><span>" + esc(x[0]) + "</span><b>" + esc(x[1] || "") + "</b></div>"; }).join("") + "</div>" + warn +
      '<p class="sheet-intro">' + esc(t.intro) + "</p>" +
      '<table class="sheet-table"><thead><tr><th class="c-n">#</th><th>Item</th><th class="c-x">Pass</th><th class="c-x">Fail</th><th class="c-x">N/A</th></tr></thead><tbody>' + rows + "</tbody></table>" + jsa +
      '<div class="sheet-notes"><span>Notes / corrective actions</span><div class="notes-box">' + esc(r ? r.notes : "") + "</div></div>" +
      signBlock(r ? r.inspector : "", r ? r.inspectorSign : "", r ? r.date : "", r ? (r.managerName || "") : (c.safetyManager || ""), r ? r.managerSign : "", r ? r.managerDate : "", t.leftSign) +
      '<div class="sheet-refs"><span>References</span><ul>' + t.refs.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + '</ul><p class="sheet-edition">' + esc(REF_NOTE) + "</p></div>" +
      sheetFoot(t.code) + "</article>";
  }
  function printBar(back, extra) {
    return '<div class="print-bar no-print"><a class="btn btn-ghost btn-sm" href="' + back + '">Back</a><button class="btn btn-navy btn-sm" data-act="print">Print or save as PDF</button>' + (extra || "") + '<span class="muted">Prints on US Letter at 12 pt with signature lines.</span></div>';
  }
  function vBlank(c, t) { if (!t) return "<h1>Form not found</h1>"; return '<h1 class="visually-hidden">' + esc(t.title) + " (blank)</h1>" + printBar("#/inspections") + inspSheet(c, t, null); }
  function vRecord(c, r) {
    if (!r) return "<h1>Record not found</h1>";
    var t = tpl(r.templateId);
    var review = r.managerSign ? "" : '<form class="panel no-print" data-form="review" data-id="' + r.id + '"><h2>Safety manager review</h2><div class="grid-form"><label>Printed name<input name="managerName" value="' + esc(r.managerName || c.safetyManager) + '" required></label><label>Date<input type="date" name="managerDate" value="' + today() + '"></label></div>' + pad("reviewSign") + '<button class="btn btn-navy btn-sm">Save review signature</button></form>';
    return '<h1 class="visually-hidden">' + esc(t.title) + " record</h1>" + printBar("#/inspections", '<button class="btn btn-ghost btn-sm" data-act="rm-record" data-id="' + r.id + '">Delete record</button>') + review + inspSheet(c, t, r);
  }

  /* ---------- training ---------- */
  function vTraining(c) {
    var ps = programs(c), editor = "";
    if (ui.editCell) {
      var person = byId(c.people, ui.editCell.pid), p = prog(ui.editCell.tid);
      if (person && p) {
        var t = (person.training || {})[p.id] || {};
        editor = '<form class="panel editor" data-form="train"><h2>' + esc(person.name) + " · " + esc(p.label) + '</h2><p class="fine">' + esc(p.ref) + "</p>" +
          '<div class="grid-form"><label class="check wide"><input type="checkbox" name="required"' + (t.required ? " checked" : "") + "> Required for this person</label>" +
          '<label>Training date<input type="date" name="date" value="' + esc(t.date || "") + '"></label>' + (p.eval ? '<label>Evaluation date<input type="date" name="evalDate" value="' + esc(t.evalDate || "") + '"></label>' : "") +
          '<label>Trainer / evaluator<input name="trainer" value="' + esc(t.trainer || "") + '"></label>' + (p.siteField ? '<label>Customer / mine / plant<input name="where" value="' + esc(t.where || "") + '" placeholder="Customer or site name"></label>' : "") + '<label class="wide">Notes<input name="notes" value="' + esc(t.notes || "") + '"></label></div>' +
          '<div class="actions-row"><button class="btn btn-navy btn-sm">Save</button><button type="button" class="btn btn-ghost btn-sm" data-act="cancel-edit">Cancel</button></div></form>';
      }
    }
    var head = "<tr><th>Person</th>" + ps.map(function (p) { return "<th><span>" + esc(p.label) + "</span></th>"; }).join("") + "</tr>";
    var body = c.people.map(function (person) {
      return '<tr><th scope="row">' + esc(person.name) + '<span class="muted block">' + esc(person.role || "") + "</span></th>" + ps.map(function (p) {
        var s = trainStatus(c, person, p);
        return '<td><button class="cell b-' + s.key + '" data-act="edit-train" data-pid="' + person.id + '" data-tid="' + p.id + '" title="' + esc(person.name + " · " + p.label) + '">' + esc(s.label) + (s.exp ? "<small>" + fmt(s.exp) + "</small>" : "") + "</button></td>";
      }).join("") + "</tr>";
    }).join("");
    var progRows = ps.map(function (p) {
      if (p.once) return "<tr><td>" + esc(p.label) + '</td><td class="nowrap">One time</td><td class="fine">' + esc(p.ref) + '</td><td class="num"><a href="#/print-training/' + p.id + '">Print roster</a></td></tr>';
      return "<tr><td>" + esc(p.label) + '</td><td class="nowrap"><input class="mini-num" type="number" min="1" max="120" value="' + interval(c, p) + '" data-change="interval" data-tid="' + p.id + '" aria-label="Months"> mo' + (p.companySet ? ' <span class="muted block">company-set</span>' : "") + '</td><td class="fine">' + esc(p.ref) + '</td><td class="num"><a href="#/print-training/' + p.id + '">Print roster</a></td></tr>';
    }).join("");
    return '<p class="eyebrow">Training</p><h1>Training and certification status</h1><p class="muted">Tap a cell to record training or an evaluation. Due soon means within 30 days.</p>' +
      '<p class="legend">' + badge("ok", "Current") + badge("warn", "Due soon") + badge("bad", "Lapsed") + badge("blue", "Not trained") + badge("na", "Not required") + "</p>" + editor +
      (c.people.length ? '<div class="table-wrap"><table class="matrix"><thead>' + head + "</thead><tbody>" + body + "</tbody></table></div>" : '<p class="empty-box">Add people below to start tracking training.</p>') +
      '<section class="panel"><h2>People</h2>' + fPeople(c) + "</section>" +
      '<section class="panel"><h2>Programs and retraining intervals</h2>' + table(["Program", "Interval", "Reference", ""], progRows, "") + "</section>";
  }
  function vPrintTraining(c, p) {
    if (!p) return "<h1>Program not found</h1>";
    var rows = c.people.filter(function (x) { return x.training && x.training[p.id] && x.training[p.id].required; }).map(function (x) {
      var t = x.training[p.id], s = trainStatus(c, x, p);
      return "<tr><td>" + esc(x.name) + "</td><td>" + fmt(t.date) + "</td>" + (p.eval ? "<td>" + fmt(t.evalDate) + "</td>" : "") + "<td>" + (s.exp ? fmt(s.exp) : "") + "</td><td>" + esc(s.label) + "</td><td>" + esc(t.trainer || "") + "</td>" + (p.siteField ? "<td>" + esc(t.where || "") + "</td>" : "") + '<td class="sig-cell"></td></tr>';
    }).join("");
    for (var i = 0; i < 4; i++) rows += "<tr><td>&nbsp;</td><td></td>" + (p.eval ? "<td></td>" : "") + '<td></td><td></td><td></td>' + (p.siteField ? "<td></td>" : "") + '<td class="sig-cell"></td></tr>';
    var code = "TRN-" + p.id.toUpperCase();
    return '<h1 class="visually-hidden">' + esc(p.label) + " roster</h1>" + printBar("#/training") + '<article class="sheet">' + sheetHead(c, p.label + " Training Roster", code, (p.once ? "One-time training" : "Interval " + interval(c, p) + " months")) +
      '<p class="sheet-intro">' + esc(p.ref) + "</p>" +
      '<table class="sheet-table"><thead><tr><th>Name</th><th>Trained</th>' + (p.eval ? "<th>Evaluated</th>" : "") + "<th>Expires</th><th>Status</th><th>Trainer</th>" + (p.siteField ? "<th>Customer / site</th>" : "") + "<th>Employee signature</th></tr></thead><tbody>" + rows + "</tbody></table>" +
      signBlock("", "", "", c.safetyManager, "", "", "Trained / Evaluated By") + sheetFoot(code) + "</article>";
  }

  /* ---------- equipment / chemicals ---------- */
  function vEquipment(c) {
    return '<p class="eyebrow">Equipment</p><h1>Equipment</h1><p class="muted">Items listed here show up in the matching inspection forms.</p><section class="panel">' + fEquipment(c) + "</section>";
  }
  function vChemicals(c) {
    var miss = c.chemicals.filter(function (x) { return !x.sdsOnFile; }).length;
    return '<p class="eyebrow">Hazard communication</p><h1>Chemicals and Safety Data Sheets</h1><p class="muted">' + c.chemicals.length + " chemicals · " + miss + ' missing SDS · <a href="#/print-sds">Print the SDS index for the binder</a></p><section class="panel">' + fChemicals(c) + "</section>";
  }
  function vPrintSds(c) {
    var rows = c.chemicals.map(function (x, i) {
      return '<tr><td class="c-n">' + (i + 1) + "</td><td>" + esc(x.name) + "</td><td>" + esc(x.manufacturer || "") + "</td><td>" + esc(x.location || "") + "</td><td>" + esc(x.hazards || "") + "</td><td>" + (x.sdsOnFile ? "Yes" : "No") + "</td><td>" + fmt(x.sdsDate) + "</td></tr>";
    }).join("") || '<tr><td colspan="7">No chemicals listed.</td></tr>';
    return '<h1 class="visually-hidden">SDS index</h1>' + printBar("#/chemicals") + '<article class="sheet">' + sheetHead(c, "Hazardous Chemical List and SDS Index", "HAZCOM-01", "29 CFR 1910.1200(e)(1)(i)") +
      '<table class="sheet-table"><thead><tr><th class="c-n">#</th><th>Product</th><th>Manufacturer</th><th>Location</th><th>Hazards</th><th>SDS on file</th><th>SDS rev.</th></tr></thead><tbody>' + rows + "</tbody></table>" +
      '<p class="sheet-intro">New hazardous chemicals: request the SDS from the supplier and send it to the safety manager before the product is used.</p>' +
      signBlock("", "", "", c.safetyManager, "", "", "Reviewed By") + sheetFoot("HAZCOM-01") + "</article>";
  }

  /* ---------- actions ---------- */
  function vActions(c) {
    var open = c.actions.filter(function (a) { return !a.closed; }), closed = c.actions.filter(function (a) { return a.closed; });
    var rowsOpen = open.map(function (a) {
      var late = a.due && a.due < today();
      return "<tr><td>" + fmt(a.opened) + "</td><td>" + esc(a.desc) + (a.note ? '<span class="muted block">' + esc(a.note) + "</span>" : "") + '</td><td><input class="mini-in" value="' + esc(a.owner || "") + '" placeholder="Owner" data-change="a-owner" data-id="' + a.id + '" aria-label="Owner"></td><td><input class="mini-in" type="date" value="' + esc(a.due || "") + '" data-change="a-due" data-id="' + a.id + '" aria-label="Target date">' + (late ? " " + badge("bad", "Past due") : "") + '</td><td class="num"><button class="btn btn-ghost btn-sm" data-act="close-action" data-id="' + a.id + '">Close</button></td></tr>';
    }).join("");
    var rowsClosed = closed.map(function (a) { return "<tr><td>" + fmt(a.opened) + "</td><td>" + esc(a.desc) + "</td><td>" + esc(a.owner || "") + "</td><td>" + fmt(a.closed) + "</td><td>" + esc(a.closeNote || "") + "</td></tr>"; }).join("");
    return '<p class="eyebrow">Corrective actions</p><h1>Actions</h1><p class="muted">Every Fail on an inspection opens an action here with a 14-day target. <a href="#/print-actions">Print the open list</a></p>' +
      '<section class="panel"><h2>Open (' + open.length + ")</h2>" + table(["Opened", "Finding", "Owner", "Target", ""], rowsOpen, "No open actions.") +
      '<form class="inline-form" data-form="action"><input name="desc" placeholder="Add a finding from a walkthrough" required><input name="owner" placeholder="Owner"><input type="date" name="due" value="' + addDays(today(), 14) + '"><button class="btn btn-navy btn-sm">Add action</button></form></section>' +
      '<section class="panel"><h2>Closed (' + closed.length + ")</h2>" + table(["Opened", "Finding", "Owner", "Closed", "How it was fixed"], rowsClosed, "Nothing closed yet.") + "</section>";
  }
  function vPrintActions(c) {
    var rows = c.actions.filter(function (a) { return !a.closed; }).map(function (a, i) {
      return '<tr><td class="c-n">' + (i + 1) + "</td><td>" + fmt(a.opened) + "</td><td>" + esc(a.desc) + "</td><td>" + esc(a.owner || "") + "</td><td>" + fmt(a.due) + '</td><td class="sig-cell"></td></tr>';
    }).join("") || '<tr><td colspan="6">No open actions.</td></tr>';
    return '<h1 class="visually-hidden">Open actions</h1>' + printBar("#/actions") + '<article class="sheet">' + sheetHead(c, "Open Corrective Actions", "CA-01", fmt(today())) +
      '<table class="sheet-table"><thead><tr><th class="c-n">#</th><th>Opened</th><th>Finding</th><th>Owner</th><th>Target</th><th>Closed (date / initials)</th></tr></thead><tbody>' + rows + "</tbody></table>" +
      signBlock("", "", "", c.safetyManager, "", "", "Prepared By") + sheetFoot("CA-01") + "</article>";
  }

  /* ---------- incidents ---------- */
  function vIncidents(c) {
    var rows = c.incidents.slice().sort(function (a, b) { return b.date.localeCompare(a.date); }).map(function (x) {
      return "<tr><td>" + fmt(x.date) + "</td><td>" + esc(x.type) + "</td><td>" + esc(x.person || "") + "</td><td>" + esc(siteName(c, x.siteId)) + "</td><td>" + esc(x.what) + (x.fix ? '<span class="muted block">Fix: ' + esc(x.fix) + "</span>" : "") + '</td><td class="num">' + rmBtn("incidents", x.id) + "</td></tr>";
    }).join("");
    return '<p class="eyebrow">Incidents</p><h1>Incident and near-miss log</h1><p class="muted">A company record of near misses, first aid cases, and injuries. It is not the OSHA 300 log. Work-related injuries that meet the recording criteria in 29 CFR 1904 go on the OSHA 300 log as well.</p>' +
      '<section class="panel">' + table(["Date", "Type", "Person", "Site", "What happened", ""], rows, "No incidents recorded.") +
      '<form class="stack-form" data-form="incident"><div class="inline-form flat"><input type="date" name="date" value="' + today() + '" required><select name="type"><option>Near miss</option><option>First aid</option><option>Injury (may be recordable)</option><option>Property damage</option><option>Environmental release</option></select><input name="person" placeholder="Person involved"><select name="siteId">' + siteOptions(c) + "</select></div>" +
      '<textarea name="what" rows="2" placeholder="What happened" required></textarea><textarea name="fix" rows="2" placeholder="Corrective action"></textarea><button class="btn btn-navy btn-sm">Add to log</button></form></section>';
  }

  /* ---------- company / backup ---------- */
  function vCompany(c) {
    return '<p class="eyebrow">Company</p><h1>Company profile</h1><section class="panel">' + fProfile(c) + '</section><section class="panel"><h2>Type of work</h2>' + fProfiles(c) + '</section><section class="panel"><h2>Sites</h2>' + fSites(c) + "</section>";
  }
  function vBackup(c) {
    return '<p class="eyebrow">Backup</p><h1>Backup and device storage</h1>' + deviceNote() +
      '<section class="panel"><h2>Save a backup</h2><p>Downloads one file with every company, record, and attached SDS on this device. Keep it somewhere safe, or open it on another device with Restore.</p><button class="btn btn-navy" data-act="export">Download backup file</button></section>' +
      '<section class="panel"><h2>Restore a backup</h2><p>Replaces everything on this device with the backup file.</p><label class="btn btn-ghost file-btn">Choose backup file<input type="file" accept="application/json,.json" data-change="import" hidden></label></section>' +
      '<section class="panel danger"><h2>Remove data</h2><p>Delete <strong>' + esc(companyName(c)) + '</strong> and all of its records from this device.</p><div class="actions-row"><button class="btn btn-ghost" data-act="rm-company">Delete this company</button><button class="btn btn-ghost" data-act="rm-all">Erase everything on this device</button></div></section>';
  }

  /* ---------- example company (made-up demo data) ---------- */
  function exampleCompany() {
    var c = newCompany(), t = today();
    c.isExample = true; c.name = "Example Company (Demo)"; c.address = "123 Example Street, Anytown, ST 00000"; c.phone = "(000) 000-0000";
    c.safetyManager = "Example Safety Manager"; c.smEmail = "safety@example.com"; c.notes = "Made-up demo data. Not a real company.";
    c.profiles = ["general", "forklift", "crane", "electrical", "construction"];
    var s1 = { id: uid(), name: "Main Shop (example)", address: "123 Example Street", type: "Building / shop" };
    var s2 = { id: uid(), name: "Field Job Site (example)", address: "Example Road", type: "Field / job site" };
    c.sites = [s1, s2];
    c.equipment = [
      { id: uid(), name: "Forklift 1 (example)", type: "Forklift", serial: "EXAMPLE-0001", siteId: s1.id },
      { id: uid(), name: "Overhead Crane 1 (example)", type: "Overhead crane / hoist", serial: "EXAMPLE-0002", siteId: s1.id },
      { id: uid(), name: "Scissor Lift 1 (example)", type: "Aerial lift / MEWP", serial: "EXAMPLE-0003", siteId: s2.id },
      { id: uid(), name: "Flammable Cabinet A (example)", type: "Flammable cabinet", serial: "", siteId: s1.id },
      { id: uid(), name: "Eyewash Station 1 (example)", type: "Eyewash station", serial: "", siteId: s1.id }
    ];
    c.chemicals = [
      { id: uid(), name: "Propane (LPG) forklift cylinders", manufacturer: "Example Supplier", location: "Outdoor cage", hazards: "Flammable gas", sdsOnFile: true, sdsDate: addMonths(t, -14) },
      { id: uid(), name: "Isopropyl alcohol", manufacturer: "Example Supplier", location: "Flammable Cabinet A", hazards: "Flammable, eye irritant", sdsOnFile: true, sdsDate: addMonths(t, -8) },
      { id: uid(), name: "Spray paint, aerosol", manufacturer: "Example Supplier", location: "Flammable Cabinet A", hazards: "Flammable aerosol", sdsOnFile: false, sdsDate: "" },
      { id: uid(), name: "Hydraulic oil", manufacturer: "Example Supplier", location: "Maintenance shelf", hazards: "Combustible", sdsOnFile: true, sdsDate: addMonths(t, -20) }
    ];
    function person(name, role, site, tr) { return { id: uid(), name: name, role: role, siteId: site, training: tr }; }
    c.people = [
      person("Example Employee A", "Shop lead", s1.id, { hazcom: { required: true, date: addMonths(t, -3) }, forklift: { required: true, date: addDays(addMonths(t, -36), 20), evalDate: addDays(addMonths(t, -36), 20), trainer: "Example Trainer" }, crane: { required: true, date: addMonths(t, -4), evalDate: addMonths(t, -4) }, loto: { required: true, date: addMonths(t, -13) } }),
      person("Example Employee B", "Electrician", s2.id, { hazcom: { required: true, date: addMonths(t, -6) }, nfpa70e: { required: true, date: addMonths(t, -10) }, loto: { required: true, date: addMonths(t, -2) }, mewp: { required: true, date: addMonths(t, -12), evalDate: addMonths(t, -12) }, fall: { required: true } }),
      person("Example Employee C", "Field technician", s2.id, { hazcom: { required: true, date: addMonths(t, -13) }, fall: { required: true, date: addMonths(t, -5) }, silica: { required: true, date: addDays(addMonths(t, -12), 15) }, heat: { required: true } })
    ];
    var ft = tpl("forklift-daily"), res = {}, its = items(ft);
    its.forEach(function (it) { res[it.id] = "pass"; });
    res[its[4].id] = "fail";
    var r = { id: uid(), templateId: ft.id, date: addDays(t, -1), created: new Date().toISOString(), siteId: s1.id, equipmentId: c.equipment[0].id, inspector: "Example Employee A", fields: { hours: "1234" }, results: res, itemNotes: {}, notes: "Example record.", inspectorSign: "", managerSign: "", managerName: "" };
    r.itemNotes[its[4].id] = "Left fork heel worn. Tagged out of service until replaced.";
    c.records = [r];
    c.actions = [{ id: uid(), recordId: r.id, desc: ft.title + " (Forklift 1 (example)): " + its[4].text, note: r.itemNotes[its[4].id], opened: r.date, due: addDays(r.date, 14), owner: "Example Employee A", closed: "" }];
    var fm = tpl("facility-monthly"), res2 = {}; items(fm).forEach(function (it) { res2[it.id] = "pass"; });
    c.records.push({ id: uid(), templateId: fm.id, date: addDays(t, -40), created: new Date().toISOString(), siteId: s1.id, inspector: "Example Safety Manager", results: res2, itemNotes: {}, notes: "", inspectorSign: "", managerSign: "", managerName: "" });
    c.incidents = [{ id: uid(), date: addDays(t, -9), type: "Near miss", person: "Example Employee C", siteId: s2.id, what: "Example: extension cord across a walkway caused a stumble. No injury.", fix: "Cord rerouted overhead." }];
    return c;
  }

  /* ---------- events ---------- */
  function saveProfileFrom(f) {
    var c = co(); ["name", "phone", "address", "safetyManager", "smEmail", "smPhone", "notes"].forEach(function (k) { c[k] = val(f, k); }); save();
  }
  function updateProgress() {
    var p = document.getElementById("progress"); if (!p) return;
    var all = view.querySelectorAll(".item"), n = 0;
    all.forEach(function (it) { var v = it.querySelector("input:checked"); if (v) n++; it.classList.toggle("is-fail", !!(v && v.value === "fail")); });
    p.textContent = n + " of " + all.length + " answered";
  }
  var ACT = {
    "new-co": function () { startNew(); },
    "open-co": function (el) { state.activeId = el.dataset.id; save(); go("#/dashboard"); },
    "load-example": function () {
      var c = exampleCompany(); state.companies.push(c); state.activeId = c.id; save(); toast("Example company loaded. It is made-up demo data."); go("#/dashboard");
    },
    "rm-logo": function () { co().logo = ""; save(); rerender(); },
    rm: function (el) {
      var list = co()[el.dataset.list]; if (!confirm("Remove this item?")) return;
      var i = list.findIndex(function (x) { return x.id === el.dataset.id; });
      if (i >= 0) { var it = list.splice(i, 1)[0]; if (it.fileId) delFile(it.fileId).catch(function () {}); }
      save(); rerender();
    },
    "toggle-sds": function (el) { var x = byId(co().chemicals, el.dataset.id); x.sdsOnFile = !x.sdsOnFile; save(); rerender(); },
    "view-sds": function (el) {
      var x = byId(co().chemicals, el.dataset.id); if (!x || !x.fileId) return;
      var w = window.open("", "_blank");
      getFile(x.fileId).then(function (f) {
        if (!f) { toast("That file is not on this device."); if (w) w.close(); return; }
        return fetch(f.data).then(function (r) { return r.blob(); }).then(function (b) { var u = URL.createObjectURL(b); if (w) w.location = u; else location.href = u; });
      }).catch(function () { toast("That file could not be opened."); });
    },
    "mark-pass": function () {
      view.querySelectorAll(".item").forEach(function (it) { if (!it.querySelector("input:checked")) it.querySelector('input[value="pass"]').checked = true; });
      updateProgress();
    },
    "clear-pad": function (el) { var cv = view.querySelector('canvas[data-pad="' + el.dataset.pad + '"]'); cv.getContext("2d").clearRect(0, 0, cv.width, cv.height); delete cv.dataset.used; },
    print: function () { window.print(); },
    "rm-record": function (el) {
      if (!confirm("Delete this inspection record? Actions it opened stay on the Actions page.")) return;
      var c = co(); c.records = c.records.filter(function (r) { return r.id !== el.dataset.id; }); save(); go("#/inspections");
    },
    "edit-train": function (el) {
      ui.editCell = { pid: el.dataset.pid, tid: el.dataset.tid }; rerender();
      var f = view.querySelector(".editor"); if (f) f.scrollIntoView({ block: "center" });
    },
    "cancel-edit": function () { ui.editCell = null; rerender(); },
    "close-action": function (el) {
      var a = byId(co().actions, el.dataset.id), note = prompt("How was it fixed? (optional)", "");
      if (note === null) return; a.closed = today(); a.closeNote = note; save(); rerender();
    },
    export: function () {
      allFiles().then(function (files) {
        var blob = new Blob([JSON.stringify({ app: APP_NAME, format: 1, exportedAt: new Date().toISOString(), data: state, files: files })], { type: "application/json" });
        var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "safety-management-backup-" + today() + ".json";
        document.body.appendChild(a); a.click(); a.remove(); toast("Backup downloaded.");
      });
    },
    "rm-company": function () {
      var c = co(); if (!confirm("Delete " + companyName(c) + " and all its records from this device? This cannot be undone unless you have a backup.")) return;
      c.chemicals.forEach(function (x) { if (x.fileId) delFile(x.fileId).catch(function () {}); });
      state.companies = state.companies.filter(function (x) { return x.id !== c.id; }); state.activeId = state.companies[0] ? state.companies[0].id : null; save(); go("#/start");
    },
    "rm-all": function () {
      if (!confirm("Erase every company and record on this device? This cannot be undone unless you have a backup.")) return;
      state = blank(); save(); clearFiles(); go("#/start");
    }
  };
  view.addEventListener("click", function (e) {
    var w = e.target.closest(".wizard-nav a, .wizard-bar a");
    if (w) { var pf = view.querySelector('form[data-form="profile"]'); if (pf) saveProfileFrom(pf); return; }
    var el = e.target.closest("[data-act]"); if (!el || !ACT[el.dataset.act]) return;
    e.preventDefault(); ACT[el.dataset.act](el, e);
  });

  function readImage(file, max) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () {
        var img = new Image();
        img.onload = function () {
          var s = Math.min(1, max / Math.max(img.width, img.height)), cv = document.createElement("canvas");
          cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
          cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
          res(cv.toDataURL(file.type === "image/jpeg" ? "image/jpeg" : "image/png", 0.85));
        };
        img.onerror = rej; img.src = fr.result;
      };
      fr.onerror = rej; fr.readAsDataURL(file);
    });
  }
  function readData(file) { return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = rej; fr.readAsDataURL(file); }); }

  view.addEventListener("change", function (e) {
    var el = e.target, ch = el.dataset.change, c = co();
    if (el.closest(".insp-form")) updateProgress();
    if (!ch) return;
    if (ch === "logo" && el.files[0]) {
      var pf = view.querySelector('form[data-form="profile"]'); if (pf) saveProfileFrom(pf);
      readImage(el.files[0], 480).then(function (d) { c.logo = d; if (save()) toast("Logo saved."); rerender(); }).catch(function () { toast("That image could not be read."); });
    }
    if (ch === "profile") {
      c.profiles = c.profiles.filter(function (p) { return p !== el.value; }); if (el.checked) c.profiles.push(el.value);
      save(); rerender();
    }
    if (ch === "sds" && el.files[0]) {
      var f = el.files[0], x = byId(c.chemicals, el.dataset.id);
      if (f.size > 8 * 1024 * 1024) { toast("That file is over 8 MB. Use a smaller PDF."); return; }
      readData(f).then(function (d) {
        var fid = x.fileId || uid();
        return putFile(fid, { name: f.name, type: f.type, data: d }).then(function () { x.fileId = fid; x.fileName = f.name; x.sdsOnFile = true; save(); toast("SDS attached and saved on this device."); rerender(); });
      }).catch(function () { toast("This browser could not store the file."); });
    }
    if (ch === "interval") { c.intervals[el.dataset.tid] = Math.max(1, +el.value || 12); save(); rerender(); }
    if (ch === "a-owner") { byId(c.actions, el.dataset.id).owner = el.value.trim(); save(); }
    if (ch === "a-due") { byId(c.actions, el.dataset.id).due = el.value; save(); rerender(); }
    if (ch === "import" && el.files[0]) {
      el.files[0].text().then(function (txt) {
        var j = JSON.parse(txt), d = j && j.data;
        if (!d || !Array.isArray(d.companies)) throw new Error("bad");
        if (!confirm("Replace everything on this device with this backup (" + d.companies.length + " compan" + (d.companies.length === 1 ? "y" : "ies") + ")?")) return;
        state = d; if (!byId(state.companies, state.activeId)) state.activeId = state.companies[0] ? state.companies[0].id : null; save();
        return clearFiles().then(function () { return Promise.all((j.files || []).map(function (f) { return putFile(f.id, f.file); })); })
          .then(function () { toast("Backup restored."); go(state.activeId ? "#/dashboard" : "#/start"); });
      }).catch(function () { toast("That file is not a Safety Management backup."); });
    }
  });

  var FORMS = {
    profile: function (f) {
      saveProfileFrom(f); toast("Company profile saved.");
      if (/^#\/setup\/1/.test(location.hash)) go("#/setup/2"); else rerender();
    },
    site: function (f) { co().sites.push({ id: uid(), name: val(f, "name"), address: val(f, "address"), type: val(f, "type") }); save(); rerender(); },
    equipment: function (f) { co().equipment.push({ id: uid(), name: val(f, "name"), type: val(f, "type"), serial: val(f, "serial"), siteId: val(f, "siteId") }); save(); rerender(); },
    chemical: function (f) {
      co().chemicals.push({ id: uid(), name: val(f, "name"), manufacturer: val(f, "manufacturer"), location: val(f, "location"), hazards: val(f, "hazards"), sdsOnFile: f.elements.sdsOnFile.checked, sdsDate: val(f, "sdsDate") });
      save(); rerender();
    },
    person: function (f) {
      var tr = {}; f.querySelectorAll('input[name="req"]:checked').forEach(function (i) { tr[i.value] = { required: true }; });
      co().people.push({ id: uid(), name: val(f, "name"), role: val(f, "role"), siteId: val(f, "siteId"), training: tr }); save(); rerender();
    },
    train: function (f) {
      var p = byId(co().people, ui.editCell.pid); p.training = p.training || {};
      p.training[ui.editCell.tid] = { required: f.elements.required.checked, date: val(f, "date"), evalDate: val(f, "evalDate"), trainer: val(f, "trainer"), where: val(f, "where"), notes: val(f, "notes") };
      ui.editCell = null; save(); toast("Training saved."); rerender();
    },
    inspection: function (f) {
      var c = co(), t = tpl(f.dataset.tid), its = items(t), res = {}, notes = {}, missing = 0, noNote = 0;
      its.forEach(function (it) {
        var v = f.querySelector('input[name="r_' + it.id + '"]:checked'), n = val(f, "n_" + it.id);
        if (!v) missing++; else res[it.id] = v.value;
        if (n) notes[it.id] = n;
        if (v && v.value === "fail" && !n) noNote++;
      });
      var jsaRows = [], crew = [];
      if (t.kind === "jsa") {
        for (var q = 0; q < 8; q++) {
          var row = { step: val(f, "js_" + q), hazard: val(f, "jh_" + q), control: val(f, "jc_" + q) };
          if (row.step || row.hazard || row.control) jsaRows.push(row);
        }
        crew = val(f, "crew").split(/\n/).map(function (x) { return x.trim(); }).filter(Boolean);
        if (!jsaRows.length) { toast("Add at least one job step with its hazards and controls."); return; }
        if (jsaRows.some(function (x) { return !x.step || !x.hazard || !x.control; })) { toast("Each job step needs a step, a hazard, and a control."); return; }
      }
      if (missing) { toast("Every line needs Pass, Fail, or N/A. " + missing + " left."); return; }
      if (noNote) { toast("Add a note to each Fail so the action says what to fix."); return; }
      var fields = {}; (t.fields || []).forEach(function (x) { fields[x.id] = val(f, "f_" + x.id); });
      var ms = padData("managerSign");
      var r = {
        id: uid(), templateId: t.id, date: val(f, "date"), created: new Date().toISOString(), siteId: val(f, "siteId"),
        equipmentId: val(f, "equipmentId"), equipmentText: val(f, "equipmentText"), inspector: val(f, "inspector"), fields: fields,
        results: res, itemNotes: notes, jsaRows: jsaRows, crew: crew, notes: val(f, "notes"), inspectorSign: padData("inspectorSign"),
        managerName: ms ? val(f, "managerName") : "", managerSign: ms, managerDate: ms ? today() : ""
      };
      var before = c.actions.length;
      c.records.push(r);
      var eqn = (byId(c.equipment, r.equipmentId) || {}).name || r.equipmentText;
      its.forEach(function (it) {
        if (res[it.id] === "fail") c.actions.push({ id: uid(), recordId: r.id, desc: t.title + (eqn ? " (" + eqn + ")" : "") + ": " + it.text, note: notes[it.id] || "", opened: r.date, due: addDays(r.date, 14), owner: "", closed: "" });
      });
      if (!save()) { c.records.pop(); c.actions.length = before; return; }
      var fails = c.actions.length - before;
      toast(fails ? "Saved. " + fails + " action" + (fails === 1 ? "" : "s") + " opened." : "Saved. No fails on this inspection.");
      go("#/record/" + r.id);
    },
    review: function (f) {
      var r = byId(co().records, f.dataset.id), s = padData("reviewSign");
      if (!s) { toast("Sign in the box first."); return; }
      r.managerName = val(f, "managerName"); r.managerDate = val(f, "managerDate"); r.managerSign = s; save(); toast("Review signature saved."); rerender();
    },
    action: function (f) { co().actions.push({ id: uid(), desc: val(f, "desc"), owner: val(f, "owner"), due: val(f, "due"), opened: today(), closed: "" }); save(); rerender(); },
    incident: function (f) { co().incidents.push({ id: uid(), date: val(f, "date"), type: val(f, "type"), person: val(f, "person"), siteId: val(f, "siteId"), what: val(f, "what"), fix: val(f, "fix") }); save(); rerender(); }
  };
  view.addEventListener("submit", function (e) {
    var f = e.target, fn = FORMS[f.dataset.form]; if (!fn) return; e.preventDefault(); fn(f);
  });

  render();
})();
