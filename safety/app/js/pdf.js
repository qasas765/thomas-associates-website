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
  var RULE = [203, 213, 225];
  var ROW = [248, 250, 252];
  var FAIL = [185, 28, 28];
  var PASS = [21, 128, 61];
  var PAGE_W = 612;
  var PAGE_H = 792;
  var LEFT = 40;
  var RIGHT = 572;
  var WIDTH = RIGHT - LEFT;
  var BOTTOM = 748;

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

  function lineH(size) { return Math.round((size || 10) * 1.22); }

  function setFill(d, rgb) { d.setFillColor(rgb[0], rgb[1], rgb[2]); }
  function setDraw(d, rgb) { d.setDrawColor(rgb[0], rgb[1], rgb[2]); }
  function setInk(d, rgb) { d.setTextColor(rgb[0], rgb[1], rgb[2]); }

  function wrapLines(d, text, width, size, style) {
    d.setFont("helvetica", style || "normal");
    d.setFontSize(size || 10);
    return d.splitTextToSize(String(text == null ? "" : text), width);
  }

  function contHeader(d) {
    var meta = d._sm || {};
    setFill(d, NAVY);
    d.rect(0, 0, PAGE_W, 36, "F");
    setFill(d, GOLD);
    d.rect(0, 36, PAGE_W, 3, "F");
    d.setFont("helvetica", "bold");
    d.setFontSize(9);
    d.setTextColor(255, 255, 255);
    d.text(meta.companyName || "Safety Management", LEFT, 22);
    d.setFont("helvetica", "normal");
    d.setFontSize(8);
    setInk(d, GOLD);
    var title = d.splitTextToSize(meta.title || "", 250);
    d.text(title[0] || "", RIGHT, 22, { align: "right" });
    return 56;
  }

  function need(d, y, h) {
    if (y + h <= BOTTOM) return y;
    d.addPage();
    return contHeader(d);
  }

  function drawLines(d, lines, x, y, size, color, style) {
    var lh = lineH(size);
    d.setFont("helvetica", style || "normal");
    d.setFontSize(size);
    setInk(d, color || INK);
    for (var i = 0; i < lines.length; i++) {
      y = need(d, y, lh);
      d.setFont("helvetica", style || "normal");
      d.setFontSize(size);
      setInk(d, color || INK);
      d.text(lines[i], x, y);
      y += lh;
    }
    return y;
  }

  function header(d, company, kicker, title) {
    d._sm = { companyName: company.name || "Your Company", title: title, kicker: kicker };
    setFill(d, NAVY);
    d.rect(0, 0, PAGE_W, 78, "F");
    setFill(d, GOLD);
    d.rect(0, 78, PAGE_W, 5, "F");
    var x = LEFT;
    if (company.logo && /^data:image\/(png|jpeg|jpg)/i.test(company.logo)) {
      try {
        var fmt = /png/i.test(company.logo) ? "PNG" : "JPEG";
        d.addImage(company.logo, fmt, LEFT, 14, 70, 48);
        x = 122;
      } catch (e) { /* logo skipped if the file cannot be drawn */ }
    }
    d.setTextColor(255, 255, 255);
    d.setFont("helvetica", "bold");
    d.setFontSize(15);
    d.text(company.name || "Your Company", x, 32);
    d.setFont("helvetica", "normal");
    d.setFontSize(9);
    d.text(company.address || "[Company Address]", x, 48);
    setInk(d, GOLD);
    d.setFont("helvetica", "bold");
    d.setFontSize(9);
    d.text("SAFETY MANAGEMENT", RIGHT, 28, { align: "right" });
    d.setTextColor(255, 255, 255);
    d.setFont("helvetica", "normal");
    d.setFontSize(8);
    var sub = d.splitTextToSize(title, 200);
    d.text(sub, RIGHT, 42, { align: "right" });
    setInk(d, GOLD);
    d.setFont("helvetica", "bold");
    d.setFontSize(8);
    d.text(String(kicker || "").toUpperCase(), LEFT, 100);
    setInk(d, NAVY);
    d.setFont("helvetica", "bold");
    d.setFontSize(15);
    var titleLines = d.splitTextToSize(title, WIDTH);
    d.text(titleLines, LEFT, 118);
    return 118 + titleLines.length * 16 + 6;
  }

  function footer(d, code) {
    var n = d.getNumberOfPages();
    for (var i = 1; i <= n; i++) {
      d.setPage(i);
      setDraw(d, GOLD);
      d.setLineWidth(1.25);
      d.line(LEFT, 756, RIGHT, 756);
      d.setFont("helvetica", "normal");
      d.setFontSize(8);
      setInk(d, MUTED);
      d.text((code ? code + "   ·   " : "") + "Safety Management by Thomas Associates LLC", LEFT, 772);
      d.text("Page " + i + " of " + n, RIGHT, 772, { align: "right" });
    }
  }

  function metaGrid(d, y, pairs) {
    var rows = Math.ceil(pairs.length / 2);
    var blockH = rows * 28 + 8;
    y = need(d, y, blockH + 8);
    setFill(d, ROW);
    setDraw(d, RULE);
    d.setLineWidth(0.6);
    d.roundedRect(LEFT, y - 10, WIDTH, blockH, 3, 3, "FD");
    var col = 0;
    var top = y;
    pairs.forEach(function (p) {
      var x = LEFT + 12 + (col % 2) * (WIDTH / 2);
      var rowY = top + Math.floor(col / 2) * 28;
      d.setFont("helvetica", "bold");
      d.setFontSize(7.5);
      setInk(d, MUTED);
      d.text(String(p[0]).toUpperCase(), x, rowY);
      d.setFont("helvetica", "normal");
      d.setFontSize(10);
      setInk(d, INK);
      d.text(d.splitTextToSize(String(p[1] || "—"), WIDTH / 2 - 28).slice(0, 2), x, rowY + 12);
      col++;
    });
    return top + blockH + 6;
  }

  function sectionHead(d, y, title) {
    y = need(d, y, 28);
    y += 4;
    setFill(d, NAVY);
    d.rect(LEFT, y - 10, WIDTH, 16, "F");
    d.setFont("helvetica", "bold");
    d.setFontSize(9);
    d.setTextColor(255, 255, 255);
    d.text(String(title || "").toUpperCase(), LEFT + 8, y + 1);
    return y + 14;
  }

  function addPhoto(d, y, dataUrl, caption) {
    y = need(d, y, 168);
    if (dataUrl && /^data:image\/(png|jpeg|jpg)/i.test(dataUrl)) {
      try {
        var fmt = /png/i.test(dataUrl) ? "PNG" : "JPEG";
        d.addImage(dataUrl, fmt, LEFT, y, 160, 120);
      } catch (e) { /* skip a photo that will not draw */ }
    }
    d.setFontSize(8);
    setInk(d, MUTED);
    d.text(d.splitTextToSize(caption || "Photo", 160), LEFT, y + 134);
    return y + 150;
  }

  function signatures(d, y, leftTitle, leftName, leftSign, leftDate, rightName, rightSign, rightDate) {
    y = need(d, y + 4, 84);
    function col(x, title, name, sign, date) {
      d.setFont("helvetica", "bold");
      d.setFontSize(9);
      setInk(d, NAVY);
      d.text(title, x, y);
      if (sign && /^data:image\//.test(sign)) {
        try { d.addImage(sign, "PNG", x, y + 4, 150, 24); } catch (e) { /* blank line stays */ }
      }
      setDraw(d, NAVY);
      d.setLineWidth(0.8);
      d.line(x, y + 30, x + 230, y + 30);
      d.setFont("helvetica", "normal");
      d.setFontSize(8);
      setInk(d, MUTED);
      d.text("Signature", x, y + 42);
      d.setFont("helvetica", "normal");
      d.setFontSize(9);
      setInk(d, INK);
      d.text("Printed name: " + (name || ""), x, y + 56);
      d.text("Date: " + (date || ""), x, y + 70);
    }
    col(LEFT, leftTitle || "Inspection conducted by", leftName, leftSign, leftDate);
    col(LEFT + 276, "Safety manager review", rightName, rightSign, rightDate);
    return y + 80;
  }

  function refColWidth() { return (WIDTH - 16) / 2; }

  function refsHeight(d, refs, refNote) {
    var h = 0;
    var colW = refColWidth();
    if (refs && refs.length) {
      h += 20;
      for (var i = 0; i < refs.length; i += 2) {
        var leftLines = wrapLines(d, "•  " + refs[i], colW, 8, "normal").length;
        var rightLines = refs[i + 1] ? wrapLines(d, "•  " + refs[i + 1], colW, 8, "normal").length : 0;
        h += Math.max(leftLines, rightLines, 1) * lineH(8) + 2;
      }
    }
    if (refNote) h += 6 + wrapLines(d, refNote, WIDTH, 8, "normal").length * lineH(8);
    return h;
  }

  function drawRefs(d, y, refs, refNote) {
    var colW = refColWidth();
    if (refs && refs.length) {
      y = sectionHead(d, y, "References");
      for (var i = 0; i < refs.length; i += 2) {
        var leftLines = wrapLines(d, "•  " + refs[i], colW, 8, "normal");
        var rightLines = refs[i + 1] ? wrapLines(d, "•  " + refs[i + 1], colW, 8, "normal") : [];
        var rowH = Math.max(leftLines.length, rightLines.length, 1) * lineH(8) + 2;
        if (y + rowH > BOTTOM) {
          d.addPage();
          y = contHeader(d);
          y = sectionHead(d, y, "References");
        }
        drawLines(d, leftLines, LEFT, y + 2, 8, MUTED, "normal");
        if (rightLines.length) drawLines(d, rightLines, LEFT + colW + 16, y + 2, 8, MUTED, "normal");
        y += rowH;
      }
    }
    if (refNote) {
      var noteLines = wrapLines(d, refNote, WIDTH, 8, "normal");
      y = need(d, y + 4, noteLines.length * lineH(8) + 4);
      y = drawLines(d, noteLines, LEFT, y, 8, MUTED, "normal");
    }
    return y;
  }

  function startClose(d, y, closeH) {
    if (y + closeH <= BOTTOM) return y;
    if (y < 120) return y;
    d.addPage();
    return contHeader(d);
  }

  function markLabel(v) {
    return v === "pass" ? "PASS" : v === "fail" ? "FAIL" : v === "na" ? "N/A" : "—";
  }

  function markColor(v) {
    return v === "fail" ? FAIL : v === "pass" ? PASS : MUTED;
  }

  function drawItemLines(d, lines, x, y, size, color, style) {
    var lh = lineH(size);
    d.setFont("helvetica", style || "normal");
    d.setFontSize(size);
    setInk(d, color || INK);
    for (var i = 0; i < lines.length; i++) {
      d.text(lines[i], x, y);
      y += lh;
    }
    return y;
  }

  function drawItem(d, y, index, it, result, note, photos) {
    var textLines = wrapLines(d, (index + 1) + ".  " + it.text, WIDTH - 78, 10, "normal");
    var refLines = it.ref ? wrapLines(d, "Ref: " + it.ref, WIDTH - 78, 8, "normal") : [];
    var noteLines = note ? wrapLines(d, "Note: " + note, WIDTH - 78, 9, "italic") : [];
    var contentH = textLines.length * lineH(10) + refLines.length * lineH(8) + noteLines.length * lineH(9);
    var h = 12 + contentH;
    var keepTogether = h <= BOTTOM - 64;
    if (keepTogether) y = need(d, y, h);
    else y = need(d, y, 36);
    var top = y;
    if (index % 2 === 0) {
      setFill(d, ROW);
      d.rect(LEFT, top - 1, WIDTH, Math.max(h, 22), "F");
    }
    d.setFont("helvetica", "bold");
    d.setFontSize(8);
    setInk(d, markColor(result));
    d.text(markLabel(result), LEFT + 8, top + 11);
    var textY;
    if (keepTogether) {
      textY = drawItemLines(d, textLines, LEFT + 58, top + 11, 10, INK, "normal");
      if (refLines.length) textY = drawItemLines(d, refLines, LEFT + 58, textY, 8, MUTED, "normal");
      if (noteLines.length) textY = drawItemLines(d, noteLines, LEFT + 58, textY, 9, INK, "italic");
    } else {
      textY = drawLines(d, textLines, LEFT + 58, top + 11, 10, INK, "normal");
      if (refLines.length) textY = drawLines(d, refLines, LEFT + 58, textY, 8, MUTED, "normal");
      if (noteLines.length) textY = drawLines(d, noteLines, LEFT + 58, textY, 9, INK, "italic");
    }
    y = Math.max(top + h, textY + 2);
    setDraw(d, RULE);
    d.setLineWidth(0.4);
    d.line(LEFT, y, RIGHT, y);
    y += 1;
    (photos || []).filter(function (p) { return p.itemId === it.id && p.dataUrl; }).forEach(function (p) {
      y = addPhoto(d, y + 6, p.dataUrl, p.caption || "Finding photo");
    });
    return y;
  }

  function drawSimpleTable(d, y, headers, rows, colWidths) {
    var x0 = LEFT;
    function drawHead(yy) {
      setFill(d, NAVY);
      d.rect(LEFT, yy, WIDTH, 18, "F");
      d.setFont("helvetica", "bold");
      d.setFontSize(8);
      d.setTextColor(255, 255, 255);
      var x = LEFT + 6;
      headers.forEach(function (h, i) {
        d.text(h, x, yy + 12);
        x += colWidths[i];
      });
      return yy + 18;
    }
    y = need(d, y, 28);
    y = drawHead(y);
    rows.forEach(function (row, ri) {
      var cellLines = row.map(function (cell, i) {
        return wrapLines(d, cell || " ", colWidths[i] - 10, 9, "normal");
      });
      var maxLines = cellLines.reduce(function (m, lines) { return Math.max(m, lines.length); }, 1);
      var h = Math.max(20, maxLines * lineH(9) + 8);
      if (y + h > BOTTOM) {
        d.addPage();
        y = contHeader(d);
        y = drawHead(y);
      }
      if (ri % 2 === 0) {
        setFill(d, ROW);
        d.rect(LEFT, y, WIDTH, h, "F");
      }
      setDraw(d, RULE);
      d.setLineWidth(0.4);
      d.rect(LEFT, y, WIDTH, h, "S");
      var x = LEFT + 6;
      cellLines.forEach(function (lines, i) {
        d.setFont("helvetica", "normal");
        d.setFontSize(9);
        setInk(d, INK);
        d.text(lines, x, y + 13);
        x += colWidths[i];
      });
      y += h;
    });
    return y + 8;
  }

  function inspection(input) {
    var d = doc();
    var c = input.company || {};
    var t = input.template || { title: "Inspection", code: "", refs: [], groups: [], fields: [] };
    var r = input.record || {};
    var y = header(d, c, t.code || "Inspection", t.title || "Inspection");
    var pairs = [
      ["Date", input.dateText || r.date || ""],
      ["Site", input.siteName || ""],
      ["Inspector", r.inspector || ""]
    ];
    if (input.equipmentName) pairs.push(["Equipment", input.equipmentName]);
    (t.fields || []).forEach(function (f) {
      var v = r.fields ? r.fields[f.id] : "";
      pairs.push([f.label, v || ""]);
    });
    y = metaGrid(d, y, pairs);
    if (t.intro) {
      y = drawLines(d, wrapLines(d, t.intro, WIDTH, 9, "normal"), LEFT, y + 4, 9, MUTED, "normal") + 6;
    }

    var items = input.items || [];
    var results = r.results || {};
    var notes = r.itemNotes || {};
    var photos = input.photos || [];
    var last = "";
    items.forEach(function (it, i) {
      if (it.section !== last) {
        last = it.section;
        y = sectionHead(d, y, it.section);
      }
      y = drawItem(d, y, i, it, results[it.id], notes[it.id], photos);
    });

    if (t.kind === "jsa") {
      y = sectionHead(d, y + 6, "Job steps, hazards, and controls");
      var jr = r.jsaRows || [];
      var jsaRows = [];
      var jn = Math.max(jr.length, 1);
      for (var j = 0; j < jn; j++) {
        var row = jr[j] || {};
        jsaRows.push([String(j + 1), row.step || "", row.hazard || "", row.control || ""]);
      }
      y = drawSimpleTable(d, y, ["#", "Job step", "Hazards", "Controls"], jsaRows, [28, 168, 168, 168]);
      y = sectionHead(d, y, "Crew review");
      var crew = r.crew || [];
      var crewRows = [];
      var cn = Math.max(crew.length, 1);
      for (var k = 0; k < cn; k++) crewRows.push([String(k + 1), crew[k] || "", ""]);
      y = drawSimpleTable(d, y, ["#", "Crew member", "Signature"], crewRows, [28, 280, 224]);
    }

    if (r.notes) {
      y = sectionHead(d, y + 4, "Notes");
      y = drawLines(d, wrapLines(d, r.notes, WIDTH, 10, "normal"), LEFT, y + 4, 10, INK, "normal") + 4;
    }
    y = startClose(d, y + 4, 84 + refsHeight(d, t.refs, input.refNote));
    y = signatures(d, y, t.leftSign, r.inspector, r.inspectorSign, input.dateText || r.date, r.managerName, r.managerSign, input.managerDateText || r.managerDate);
    y = drawRefs(d, y, t.refs, input.refNote);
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
    y = sectionHead(d, y, "What happened");
    y = drawLines(d, wrapLines(d, x.what || "—", WIDTH, 10, "normal"), LEFT, y + 4, 10, INK, "normal") + 4;
    y = sectionHead(d, y, "Corrective action");
    y = drawLines(d, wrapLines(d, x.fix || "—", WIDTH, 10, "normal"), LEFT, y + 4, 10, INK, "normal") + 4;
    (input.photos || []).forEach(function (p) {
      if (p.dataUrl) y = addPhoto(d, y + 8, p.dataUrl, p.caption || "Incident photo");
    });
    y = startClose(d, y + 6, 104);
    y = signatures(d, y, "Recorded by", input.recorder || "", "", input.dateText || x.date, c.safetyManager, "", "");
    y = drawLines(d, wrapLines(d, "This is the company's own log. It is not the OSHA 300 log. Work-related injuries that meet 29 CFR 1904 are recorded there as well.", WIDTH, 8, "normal"), LEFT, y, 8, MUTED, "normal");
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
      y = sectionHead(d, y, title);
      if (!lines.length) {
        y = drawLines(d, ["None."], LEFT, y + 4, 10, MUTED, "normal") + 6;
        return;
      }
      lines.forEach(function (line) {
        y = drawLines(d, wrapLines(d, "•  " + line, WIDTH, 10, "normal"), LEFT, y + 2, 10, INK, "normal");
      });
      y += 6;
    }
    section("Open corrective actions", input.actionLines || []);
    section("Inspections that need attention", input.inspectionLines || []);
    section("Recent incidents", input.incidentLines || []);
    y = drawLines(d, wrapLines(d, "This summary helps organize a safety program. It does not determine regulatory compliance. Confirm current OSHA, state, and local requirements.", WIDTH, 8, "normal"), LEFT, y + 6, 8, MUTED, "normal");
    footer(d, "SUM");
    return d.output("blob");
  }

  return { inspection: inspection, incident: incident, summary: summary };
});
