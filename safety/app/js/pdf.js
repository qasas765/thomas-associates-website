/* Safety Management — one-tap branded PDFs.
   Navy #0A2540 and gold #C9A227. Company name and logo come from the record.
   Built-in Helvetica is used so a PDF can be made with no extra font files. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SM_PDF = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var NAVY = [10, 37, 64];
  var GOLD = [201, 162, 39];
  var INK = [30, 41, 59];
  var MUTED = [71, 85, 105];

  function jsPDF() {
    var lib = (typeof window !== "undefined" && window.jspdf && window.jspdf.jsPDF) ||
      (typeof globalThis !== "undefined" && globalThis.jspdf && globalThis.jspdf.jsPDF);
    if (!lib) throw new Error("PDF library is not loaded.");
    return new lib({ unit: "pt", format: "letter", compress: true });
  }

  function doc() {
    var d = jsPDF();
    d.setProperties({ title: "Safety Management", creator: "Safety Management by Thomas Associates LLC" });
    return d;
  }

  function wrap(d, text, x, y, width, size, color) {
    d.setFont("helvetica", "normal");
    d.setFontSize(size || 10);
    d.setTextColor.apply(d, color || INK);
    var lines = d.splitTextToSize(String(text == null ? "" : text), width);
    d.text(lines, x, y);
    return lines.length * ((size || 10) + 2);
  }

  function need(d, y, h) {
    if (y + h < 740) return y;
    d.addPage();
    return 54;
  }

  function header(d, company, kicker, title) {
    d.setFillColor.apply(d, NAVY);
    d.rect(0, 0, 612, 78, "F");
    d.setFillColor.apply(d, GOLD);
    d.rect(0, 78, 612, 5, "F");
    var x = 36;
    if (company.logo && /^data:image\/(png|jpeg|jpg)/i.test(company.logo)) {
      try {
        var fmt = /png/i.test(company.logo) ? "PNG" : "JPEG";
        d.addImage(company.logo, fmt, 36, 14, 70, 48);
        x = 116;
      } catch (e) { /* logo skipped if the file cannot be drawn */ }
    }
    d.setTextColor(255, 255, 255);
    d.setFont("helvetica", "bold");
    d.setFontSize(15);
    d.text(company.name || "Your Company", x, 32);
    d.setFont("helvetica", "normal");
    d.setFontSize(9);
    d.text(company.address || "[Company Address]", x, 48);
    d.setTextColor.apply(d, GOLD);
    d.setFont("helvetica", "bold");
    d.setFontSize(9);
    d.text("SAFETY MANAGEMENT", 400, 28);
    d.setTextColor(255, 255, 255);
    d.setFont("helvetica", "normal");
    d.setFontSize(8);
    var sub = d.splitTextToSize(title, 176);
    d.text(sub, 400, 42);
    d.setTextColor.apply(d, GOLD);
    d.setFontSize(8);
    d.text(kicker, 36, 104);
    d.setTextColor.apply(d, NAVY);
    d.setFont("helvetica", "bold");
    d.setFontSize(16);
    var titleLines = d.splitTextToSize(title, 540);
    d.text(titleLines, 36, 124);
    return 124 + titleLines.length * 18 + 8;
  }

  function footer(d, code) {
    var n = d.getNumberOfPages();
    for (var i = 1; i <= n; i++) {
      d.setPage(i);
      d.setDrawColor.apply(d, GOLD);
      d.setLineWidth(1);
      d.line(36, 760, 576, 760);
      d.setFont("helvetica", "normal");
      d.setFontSize(8);
      d.setTextColor.apply(d, MUTED);
      d.text((code ? code + "  ·  " : "") + "Safety Management by Thomas Associates LLC", 36, 774);
      d.text("Page " + i + " of " + n, 540, 774);
    }
  }

  function metaGrid(d, y, pairs) {
    var col = 0;
    pairs.forEach(function (p) {
      var x = 36 + (col % 2) * 270;
      if (col % 2 === 0) y = need(d, y, 28);
      d.setFont("helvetica", "bold");
      d.setFontSize(8);
      d.setTextColor.apply(d, MUTED);
      d.text(String(p[0]).toUpperCase(), x, y);
      d.setFont("helvetica", "normal");
      d.setFontSize(10);
      d.setTextColor.apply(d, INK);
      d.text(d.splitTextToSize(String(p[1] || "—"), 250).slice(0, 2), x, y + 12);
      col++;
      if (col % 2 === 0) y += 32;
    });
    if (col % 2) y += 32;
    return y + 4;
  }

  function addPhoto(d, y, dataUrl, caption) {
    y = need(d, y, 170);
    if (dataUrl && /^data:image\/(png|jpeg|jpg)/i.test(dataUrl)) {
      try {
        var fmt = /png/i.test(dataUrl) ? "PNG" : "JPEG";
        d.addImage(dataUrl, fmt, 36, y, 160, 120);
      } catch (e) { /* skip a photo that will not draw */ }
    }
    d.setFontSize(8);
    d.setTextColor.apply(d, MUTED);
    d.text(d.splitTextToSize(caption || "Photo", 160), 36, y + 134);
    return y + 150;
  }

  function signatures(d, y, leftTitle, leftName, leftSign, leftDate, rightName, rightSign, rightDate) {
    y = need(d, y, 110);
    function col(x, title, name, sign, date) {
      d.setFont("helvetica", "bold");
      d.setFontSize(9);
      d.setTextColor.apply(d, NAVY);
      d.text(title, x, y);
      d.setDrawColor(180);
      d.line(x, y + 36, x + 240, y + 36);
      d.line(x, y + 58, x + 240, y + 58);
      if (sign && /^data:image\//.test(sign)) {
        try { d.addImage(sign, "PNG", x, y + 8, 140, 26); } catch (e) { /* blank line stays */ }
      }
      d.setFont("helvetica", "normal");
      d.setFontSize(8);
      d.setTextColor.apply(d, MUTED);
      d.text("Printed name: " + (name || ""), x, y + 48);
      d.text("Date: " + (date || ""), x, y + 70);
    }
    col(36, leftTitle || "Inspection conducted by", leftName, leftSign, leftDate);
    col(320, "Safety manager review", rightName, rightSign, rightDate);
    return y + 86;
  }

  function inspection(input) {
    var d = doc();
    var c = input.company || {};
    var t = input.template || { title: "Inspection", code: "", refs: [], groups: [] };
    var r = input.record || {};
    var y = header(d, c, t.code || "Inspection", t.title || "Inspection");
    y = metaGrid(d, y, [
      ["Date", input.dateText || r.date || ""],
      ["Site", input.siteName || ""],
      ["Inspector", r.inspector || ""],
      ["Equipment", input.equipmentName || ""]
    ].filter(function (p) { return p[0] !== "Equipment" || p[1]; }));
    if (t.intro) y += wrap(d, t.intro, 36, y, 540, 9, MUTED) + 8;

    var items = input.items || [];
    var results = r.results || {};
    var notes = r.itemNotes || {};
    var photos = input.photos || [];
    var last = "";
    items.forEach(function (it, i) {
      if (it.section !== last) {
        last = it.section;
        y = need(d, y, 22);
        d.setFont("helvetica", "bold");
        d.setFontSize(11);
        d.setTextColor.apply(d, NAVY);
        d.text(it.section, 36, y);
        y += 14;
      }
      var mark = results[it.id] === "pass" ? "PASS" : results[it.id] === "fail" ? "FAIL" : results[it.id] === "na" ? "N/A" : "";
      y = need(d, y, 36);
      d.setFont("helvetica", "bold");
      d.setFontSize(9);
      d.setTextColor.apply(d, mark === "FAIL" ? [185, 28, 28] : mark === "PASS" ? [21, 128, 61] : MUTED);
      d.text(mark || "—", 36, y);
      y += wrap(d, (i + 1) + ". " + it.text, 80, y - 11, 460, 10, INK) - 2;
      if (it.ref) y += wrap(d, "Ref: " + it.ref, 80, y, 460, 8, MUTED);
      if (notes[it.id]) y += wrap(d, "Note: " + notes[it.id], 80, y, 460, 9, INK);
      photos.filter(function (p) { return p.itemId === it.id && p.dataUrl; }).forEach(function (p) {
        y = addPhoto(d, y, p.dataUrl, p.caption || "Finding photo");
      });
      y += 6;
    });

    if (r.notes) {
      y = need(d, y, 30);
      d.setFont("helvetica", "bold");
      d.setFontSize(11);
      d.setTextColor.apply(d, NAVY);
      d.text("Notes", 36, y);
      y += 6 + wrap(d, r.notes, 36, y + 12, 540, 10, INK);
    }
    y = signatures(d, y + 12, t.leftSign, r.inspector, r.inspectorSign, input.dateText || r.date, r.managerName, r.managerSign, input.managerDateText || r.managerDate);
    if (t.refs && t.refs.length) {
      y = need(d, y, 24);
      d.setFont("helvetica", "bold");
      d.setFontSize(10);
      d.setTextColor.apply(d, NAVY);
      d.text("References", 36, y);
      y += 14;
      t.refs.forEach(function (ref) { y += wrap(d, "• " + ref, 36, y, 540, 8, MUTED); });
    }
    if (input.refNote) y += wrap(d, input.refNote, 36, y + 6, 540, 8, MUTED);
    footer(d, t.code || "");
    return d.output("blob");
  }

  function incident(input) {
    var d = doc();
    var c = input.company || {};
    var x = input.incident || {};
    var y = header(d, c, "Incident", "Incident and near-miss record");
    y = metaGrid(d, y, [
      ["Date", input.dateText || x.date || ""],
      ["Type", x.type || ""],
      ["Person", x.person || ""],
      ["Site", input.siteName || ""]
    ]);
    d.setFont("helvetica", "bold");
    d.setFontSize(11);
    d.setTextColor.apply(d, NAVY);
    d.text("What happened", 36, y);
    y += 8 + wrap(d, x.what || "", 36, y + 8, 540, 10, INK);
    d.setFont("helvetica", "bold");
    d.setFontSize(11);
    d.setTextColor.apply(d, NAVY);
    y = need(d, y + 8, 20);
    d.text("Corrective action", 36, y);
    y += 8 + wrap(d, x.fix || "", 36, y + 8, 540, 10, INK);
    (input.photos || []).forEach(function (p) {
      if (p.dataUrl) y = addPhoto(d, y + 8, p.dataUrl, p.caption || "Incident photo");
    });
    y = signatures(d, y + 16, "Recorded by", input.recorder || "", "", input.dateText || x.date, c.safetyManager, "", "");
    y += wrap(d, "This is the company's own log. It is not the OSHA 300 log. Work-related injuries that meet 29 CFR 1904 are recorded there as well.", 36, y, 540, 8, MUTED);
    footer(d, "INC");
    return d.output("blob");
  }

  function summary(input) {
    var d = doc();
    var c = input.company || {};
    var y = header(d, c, "Summary", "Safety program summary");
    y = metaGrid(d, y, [
      ["Prepared", input.prepared || ""],
      ["Safety manager", c.safetyManager || "[Safety Manager]"],
      ["Open actions", String(input.openActions || 0)],
      ["Inspections overdue", String(input.overdue || 0)],
      ["Training lapsed or missing", String(input.trainingGaps || 0)],
      ["Chemicals missing SDS", String(input.missingSds || 0)]
    ]);
    function section(title, lines) {
      y = need(d, y, 28);
      d.setFont("helvetica", "bold");
      d.setFontSize(12);
      d.setTextColor.apply(d, NAVY);
      d.text(title, 36, y);
      y += 16;
      if (!lines.length) {
        y += wrap(d, "None.", 36, y, 540, 10, MUTED);
        y += 8;
        return;
      }
      lines.forEach(function (line) {
        y = need(d, y, 16);
        y += wrap(d, "• " + line, 36, y, 540, 10, INK);
        y += 2;
      });
      y += 6;
    }
    section("Open corrective actions", input.actionLines || []);
    section("Inspections that need attention", input.inspectionLines || []);
    section("Recent incidents", input.incidentLines || []);
    y += wrap(d, "This summary helps organize a safety program. It does not determine regulatory compliance. Confirm current OSHA, state, and local requirements.", 36, y + 6, 540, 8, MUTED);
    footer(d, "SUM");
    return d.output("blob");
  }

  return { inspection: inspection, incident: incident, summary: summary };
});
