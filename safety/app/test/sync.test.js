/* Offline queue and PDF checks. No network. */
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var vm = require("vm");

function load(file, name) {
  var code = fs.readFileSync(path.join(__dirname, "..", "js", file), "utf8");
  var sandbox = { module: { exports: {} }, exports: {}, self: {}, window: {}, globalThis: {} };
  sandbox.self = sandbox;
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox, { filename: file });
  return sandbox.module.exports && Object.keys(sandbox.module.exports).length ? sandbox.module.exports : sandbox[name];
}

var sync = load("sync.js", "SM_SYNC");

function company() {
  return {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    name: "", address: "", phone: "", safetyManager: "", smEmail: "", smPhone: "", notes: "", logo: "",
    profiles: ["general"], intervals: {}, role: "admin", _ack: {}, _pendingCreate: true,
    sites: [], people: [], equipment: [], chemicals: [], records: [], actions: [], incidents: [], photos: []
  };
}

var fresh = company();
var ops = sync.buildOps(fresh);
assert.strictEqual(ops.length, 0, "a brand-new company has nothing to sync until it exists");

fresh._pendingCreate = false;
sync.noteAck(fresh, "company", fresh.id, 1, fresh, false);
assert.strictEqual(sync.buildOps(fresh).length, 0, "an unchanged empty company does not sync");

fresh.records.push({
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  templateId: "facility-monthly",
  date: "2026-12-09",
  inspector: "Pat Lee",
  results: { g0i0: "fail" },
  itemNotes: { g0i0: "Exit blocked" },
  notes: "Filled with no signal"
});
var queued = sync.buildOps(fresh);
assert.strictEqual(queued.length, 1);
assert.strictEqual(queued[0].kind, "records");
assert.strictEqual(queued[0].op, "upsert");
assert.strictEqual(queued[0].base, null);
assert.strictEqual(queued[0].data.inspector, "Pat Lee");

sync.noteAck(fresh, "records", queued[0].entityId, 1, queued[0].data, false);
assert.strictEqual(sync.buildOps(fresh).length, 0, "acking the inspection clears the queue");

fresh.records[0].notes = "Edited offline";
var edited = sync.buildOps(fresh);
assert.strictEqual(edited.length, 1);
assert.strictEqual(edited[0].base, 1);

var conflict = sync.applyRemoteEntry(fresh, {
  collection: "records",
  id: fresh.records[0].id,
  version: 4,
  deleted_at: null,
  data: { id: fresh.records[0].id, templateId: "facility-monthly", notes: "Server copy", inspector: "Sam" }
});
assert.ok(conflict, "a newer server row is a conflict");
assert.strictEqual(fresh.records[0].notes, "Edited offline", "the local inspection is kept until the user chooses");

sync.stageMine(fresh, Object.assign({ companyId: fresh.id }, conflict));
var forced = sync.buildOps(fresh).filter(function (op) { return op.kind === "records"; });
assert.strictEqual(forced.length, 1);
assert.strictEqual(forced[0].force, true);
assert.strictEqual(forced[0].base, 4);
assert.strictEqual(forced[0].data.notes, "Edited offline");

var pdfCode = fs.readFileSync(path.join(__dirname, "..", "js", "vendor", "jspdf.umd.min.js"), "utf8");
var pdfSandbox = {
  Blob: Blob, URL: URL, atob: atob, btoa: btoa,
  navigator: { userAgent: "node" },
  document: {
    createElement: function () { return { style: {} }; },
    documentElement: { style: {} }
  }
};
pdfSandbox.window = pdfSandbox;
pdfSandbox.self = pdfSandbox;
pdfSandbox.globalThis = pdfSandbox;
vm.runInNewContext(pdfCode, pdfSandbox, { filename: "jspdf.umd.min.js" });
var appPdf = (function () {
  var code = fs.readFileSync(path.join(__dirname, "..", "js", "pdf.js"), "utf8");
  var box = { module: { exports: {} }, exports: {}, self: pdfSandbox, window: pdfSandbox, globalThis: pdfSandbox };
  vm.runInNewContext(code, box, { filename: "pdf.js" });
  return box.module.exports;
})();

function toBuffer(value) {
  if (Buffer.isBuffer(value)) return Promise.resolve(value);
  if (value instanceof Uint8Array) return Promise.resolve(Buffer.from(value));
  if (value && typeof value.arrayBuffer === "function") {
    return Promise.resolve(value.arrayBuffer()).then(function (ab) { return Buffer.from(new Uint8Array(ab)); });
  }
  return Promise.reject(new Error("unknown pdf output"));
}

Promise.resolve().then(function () {
  return toBuffer(appPdf.summary({
    company: { name: "Northwind Shop", address: "1 Main St", safetyManager: "Alex Kim", logo: "" },
    prepared: "Dec 9, 2026",
    openActions: 0, overdue: 0, trainingGaps: 0, missingSds: 0,
    actionLines: [], inspectionLines: [], incidentLines: []
  }));
}).then(function (buf) {
  assert.ok(buf.slice(0, 5).toString().indexOf("%PDF") === 0, "summary PDF should start with %PDF");
  assert.ok(buf.length > 800, "summary PDF should contain a page");
  return toBuffer(appPdf.inspection({
    company: { name: "Northwind Shop", address: "1 Main St", logo: "" },
    template: { code: "INSP-01", title: "Monthly Facility Safety Inspection", intro: "Walk the site.", refs: ["29 CFR 1910.37"], leftSign: "Inspection Conducted By" },
    record: { date: "2026-12-09", inspector: "Pat Lee", results: { a: "fail" }, itemNotes: { a: "Blocked exit" }, notes: "Fix it", inspectorSign: "", managerName: "Alex", managerSign: "" },
    items: [{ id: "a", section: "Exits", text: "Exit routes clear", ref: "29 CFR 1910.37(a)(3)" }],
    photos: [],
    siteName: "Main Shop",
    dateText: "Dec 9, 2026",
    refNote: "Confirm local rules."
  }));
}).then(function (ibuf) {
  assert.ok(ibuf.slice(0, 5).toString().indexOf("%PDF") === 0);
  console.log("sync and pdf tests passed");
}).catch(function (err) {
  console.error(err);
  process.exit(1);
});
