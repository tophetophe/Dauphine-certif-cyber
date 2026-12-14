/* Éditeur CRUD des pages syllabus — barre d'outils classique, validation versionnée,
   et export d'un document Word horodaté (BASE-AAAAMMJJHHMMSS.docx) dans le dossier syllabus. */
(function () {
"use strict";

var cfg = window.SYL_PAGE || {};
var FILE = cfg.f || "syllabus.docx";
var BASE = cfg.base || FILE.replace(/\.docx$/, "");
var KEY = "syl-edit-" + BASE;
var VER = "syl-versions-" + BASE;

var editor = document.getElementById("editor");
var statusEl = document.getElementById("status");
var versionsEl = document.getElementById("versions");
var toolbar = document.getElementById("toolbar");
var INITIAL = editor.innerHTML;
var dirHandle = null;

function setStatus(msg) { statusEl.textContent = msg; }

/* ---------- horodatage ---------- */
function pad(n) { return String(n).padStart(2, "0"); }
function nowTs() {
  var d = new Date();
  return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds());
}
function fmtTs(ts) {
  return ts.slice(6, 8) + "/" + ts.slice(4, 6) + "/" + ts.slice(0, 4) + " " + ts.slice(8, 10) + ":" + ts.slice(10, 12) + ":" + ts.slice(12, 14);
}

/* ---------- persistance locale ---------- */
function loadState() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } }
function loadVersions() { try { return JSON.parse(localStorage.getItem(VER) || "[]"); } catch (e) { return []; } }
function saveVersions(v) { try { localStorage.setItem(VER, JSON.stringify(v)); } catch (e) { setStatus("Erreur d'enregistrement local."); } }

function renderVersions() {
  var v = loadVersions();
  versionsEl.innerHTML = v.length ? v.map(function (x, i) {
    return '<li><span class="vts">' + fmtTs(x.ts) + '</span>' +
      '<button type="button" class="btn ghost small" data-i="' + i + '" data-act="restore">Restaurer</button>' +
      '<button type="button" class="btn danger small" data-i="' + i + '" data-act="del">Supprimer</button></li>';
  }).join("") : '<li class="emptyv">Aucune validation pour le moment.</li>';
}

/* ---------- barre d'outils ---------- */
function exec(cmd, val) {
  editor.focus();
  try { document.execCommand(cmd, false, val || null); } catch (e) {}
  refreshToolbar();
}
toolbar.addEventListener("mousedown", function (e) {
  if (e.target.closest("button,select")) e.preventDefault();
});
toolbar.addEventListener("click", function (e) {
  var b = e.target.closest("button[data-cmd]");
  if (b) exec(b.getAttribute("data-cmd"));
});
toolbar.addEventListener("change", function (e) {
  var s = e.target.closest("select[data-cmd]");
  if (s && s.value) exec(s.getAttribute("data-cmd"), s.value);
});
function refreshToolbar() {
  ["bold", "italic", "underline", "strikeThrough", "insertUnorderedList", "insertOrderedList", "justifyLeft", "justifyCenter", "justifyRight"].forEach(function (cmd) {
    var b = toolbar.querySelector('button[data-cmd="' + cmd + '"]');
    if (b) {
      var on = false;
      try { on = document.queryCommandState(cmd); } catch (e) {}
      b.classList.toggle("on", !!on);
    }
  });
  [["fontName", "fontName"], ["fontSize", "fontSize"], ["formatBlock", "formatBlock"]].forEach(function (pair) {
    var s = toolbar.querySelector('select[data-cmd="' + pair[0] + '"]');
    if (!s) return;
    var v = "";
    try { v = document.queryCommandValue(pair[1]) || ""; } catch (e) {}
    v = String(v).toLowerCase();
    var found = false;
    Array.prototype.forEach.call(s.options, function (o) {
      if (o.value && v.indexOf(String(o.value).toLowerCase().split(",")[0].slice(0, 6)) === 0) { found = true; }
    });
    if (!found && v) { /* valeur non proposée : on laisse le sélecteur sur la valeur vide */ }
  });
}
document.addEventListener("selectionchange", function () {
  if (editor.contains(document.getSelection().anchorNode)) refreshToolbar();
});

/* ---------- validation / annulation ---------- */
document.getElementById("btnValidate").addEventListener("click", function () {
  var ts = nowTs();
  var html = editor.innerHTML;
  try { localStorage.setItem(KEY, JSON.stringify({ ts: ts, html: html })); } catch (e) {}
  /* méta partagée : le planning affiche un badge « Syllabus modifié » et se met à jour en direct */
  try { var M = JSON.parse(localStorage.getItem("syl-meta-v1") || "{}"); M[BASE] = { ts: ts }; localStorage.setItem("syl-meta-v1", JSON.stringify(M)); } catch (e) {}
  var v = loadVersions();
  v.push({ ts: ts, html: html });
  saveVersions(v);
  renderVersions();
  setStatus("Modifications validées le " + fmtTs(ts) + " — document Word « " + BASE + "-" + ts + ".docx » généré.");
  saveDocx(ts);
});
document.getElementById("btnRevert").addEventListener("click", function () {
  var s = loadState();
  editor.innerHTML = s ? s.html : INITIAL;
  setStatus(s ? "Retour à la validation du " + fmtTs(s.ts) + "." : "Retour au contenu initial.");
  refreshToolbar();
});
document.getElementById("btnDocx").addEventListener("click", function () {
  var ts = nowTs();
  setStatus("Export du document Word « " + BASE + "-" + ts + ".docx » en cours…");
  saveDocx(ts);
});

versionsEl.addEventListener("click", function (e) {
  var b = e.target.closest("button[data-act]");
  if (!b) return;
  var v = loadVersions();
  var i = +b.getAttribute("data-i");
  if (b.getAttribute("data-act") === "del") {
    v.splice(i, 1); saveVersions(v); renderVersions();
    setStatus("Version supprimée.");
  } else {
    if (v[i]) {
      editor.innerHTML = v[i].html;
      setStatus("Version du " + fmtTs(v[i].ts) + " restaurée dans l'éditeur — validez pour la persister et générer le .docx.");
      refreshToolbar();
    }
  }
});

/* ---------- dossier syllabus (File System Access API) ---------- */
function idbOpen() {
  return new Promise(function (res, rej) {
    var r = indexedDB.open("syl-fs", 1);
    r.onupgradeneeded = function () { r.result.createObjectStore("handles"); };
    r.onsuccess = function () { res(r.result); };
    r.onerror = function () { rej(r.error); };
  });
}
function idbGet(key) {
  return idbOpen().then(function (db) {
    return new Promise(function (res, rej) {
      var t = db.transaction("handles", "readonly").objectStore("handles").get(key);
      t.onsuccess = function () { res(t.result); };
      t.onerror = function () { rej(t.error); };
    });
  });
}
function idbSet(key, val) {
  return idbOpen().then(function (db) {
    return new Promise(function (res, rej) {
      var t = db.transaction("handles", "readwrite").objectStore("handles").put(val, key);
      t.onsuccess = function () { res(); };
      t.onerror = function () { rej(t.error); };
    });
  });
}
document.getElementById("btnDir").addEventListener("click", async function () {
  if (!("showDirectoryPicker" in window)) {
    setStatus("Navigateur non compatible avec l'écriture directe : le .docx sera téléchargé (à déposer dans syllabus/).");
    return;
  }
  try {
    dirHandle = await window.showDirectoryPicker({ id: "syllabus-dir", mode: "readwrite" });
    await idbSet("dir", dirHandle);
    setStatus("Dossier sélectionné : « " + (dirHandle.name || "syllabus") + " ». Les validations y écriront les .docx horodatés.");
  } catch (e) {
    if (e && e.name === "AbortError") setStatus("Sélection du dossier annulée.");
    else setStatus("Sélection du dossier impossible : repli sur le téléchargement.");
  }
});
async function restoreHandle() {
  try {
    var h = await idbGet("dir");
    if (h) {
      dirHandle = h;
      var perm = await h.queryPermission({ mode: "readwrite" });
      if (perm === "granted") setStatus("Dossier syllabus déjà autorisé : les validations y écriront les .docx horodatés.");
    }
  } catch (e) { /* pas de dossier mémorisé */ }
}

/* ---------- génération du .docx (zip non compressé, OOXML minimal) ---------- */
function xmlEsc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function hexColor(c) {
  if (!c) return null;
  var m = /#([0-9a-f]{6})/i.exec(c);
  if (m) return m[1].toUpperCase();
  var m2 = /rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)/.exec(c);
  if (m2) {
    return [m2[1], m2[2], m2[3]].map(function (x) {
      var h = (+x).toString(16);
      return h.length < 2 ? "0" + h : h;
    }).join("").toUpperCase();
  }
  return null;
}
function runXml(text, st) {
  if (!text) return "";
  var rpr = "";
  if (st.b) rpr += "<w:b/>";
  if (st.i) rpr += "<w:i/>";
  if (st.u) rpr += '<w:u w:val="single"/>';
  if (st.st) rpr += "<w:strike/>";
  var col = hexColor(st.col);
  if (col) rpr += '<w:color w:val="' + col + '"/>';
  if (st.sz) rpr += '<w:sz w:val="' + st.sz + '"/><w:szCs w:val="' + st.sz + '"/>';
  if (st.font) {
    var f = String(st.font).split(",")[0].replace(/["']/g, "").trim();
    if (f) rpr += '<w:rFonts w:ascii="' + xmlEsc(f) + '" w:hAnsi="' + xmlEsc(f) + '"/>';
  }
  if (rpr) rpr = "<w:rPr>" + rpr + "</w:rPr>";
  return "<w:r>" + rpr + '<w:t xml:space="preserve">' + xmlEsc(text) + "</w:t></w:r>";
}
function runsXml(node, st) {
  var out = "";
  Array.prototype.forEach.call(node.childNodes, function (n) {
    if (n.nodeType === 3) { out += runXml(n.nodeValue, st); return; }
    if (n.nodeType !== 1) return;
    var tag = n.tagName.toLowerCase();
    if (tag === "br") { out += "<w:br/>"; return; }
    var s = Object.assign({}, st);
    if (tag === "b" || tag === "strong") s.b = true;
    if (tag === "i" || tag === "em") s.i = true;
    if (tag === "u") s.u = true;
    if (tag === "s" || tag === "strike" || tag === "del") s.st = true;
    if (tag === "span" && n.style) {
      if (n.style.fontSize) { var px = parseFloat(n.style.fontSize); if (px) s.sz = Math.max(8, Math.round(px * 2)); }
      if (n.style.color) s.col = n.style.color;
      if (n.style.fontFamily) s.font = n.style.fontFamily;
    }
    out += runsXml(n, s);
  });
  return out;
}
function paraXml(text, st, ppr) {
  return "<w:p>" + (ppr || "") + runXml(text, st || {}) + "</w:p>";
}
function blocksXml(root) {
  var out = "";
  Array.prototype.forEach.call(root.childNodes, function (n) {
    if (n.nodeType === 3) { if (n.nodeValue.trim()) out += paraXml(n.nodeValue, {}); return; }
    if (n.nodeType !== 1) return;
    var tag = n.tagName.toLowerCase();
    if (tag === "h1" || tag === "h2" || tag === "h3" || tag === "h4") {
      out += paraXml(n.textContent, { b: true, sz: tag === "h3" ? 26 : 30, col: "1D428A" });
    } else if (tag === "ul" || tag === "ol") {
      var i = 0;
      Array.prototype.forEach.call(n.children, function (li) {
        i++;
        out += paraXml((tag === "ul" ? "• " : i + ". ") + li.textContent, {});
      });
    } else if (tag === "p") {
      var ppr = (n.className || "").indexOf("sylcart") >= 0
        ? '<w:pPr><w:shd w:val="clear" w:color="auto" w:fill="E8EEF9"/><w:spacing w:after="120"/></w:pPr>' : "";
      out += "<w:p>" + ppr + runsXml(n, {}) + "</w:p>";
    } else if (tag === "div" || tag === "section" || tag === "article" || tag === "blockquote") {
      out += blocksXml(n);
    }
  });
  return out;
}
var CT = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
  '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
  '<Default Extension="xml" ContentType="application/xml"/>' +
  '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
  '</Types>';
var RELS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
  '</Relationships>';
function docXml() {
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
    blocksXml(editor) +
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>' +
    '</w:body></w:document>';
}

var CRC_T = null;
function crcTable() {
  if (CRC_T) return CRC_T;
  CRC_T = [];
  for (var n = 0; n < 256; n++) {
    var c = n;
    for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    CRC_T[n] = c >>> 0;
  }
  return CRC_T;
}
function crc32(u8) {
  var t = crcTable(), c = 0xFFFFFFFF;
  for (var i = 0; i < u8.length; i++) c = t[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function zipStore(entries) {
  var enc = new TextEncoder();
  var chunks = [], central = [], offset = 0;
  entries.forEach(function (e) {
    var nameB = enc.encode(e.name);
    var crc = crc32(e.data), size = e.data.length;
    var lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true);
    lh.setUint16(4, 20, true);
    lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true);
    lh.setUint16(10, 0, true);
    lh.setUint16(12, 0x21, true);
    lh.setUint32(14, crc, true);
    lh.setUint32(18, size, true);
    lh.setUint32(22, size, true);
    lh.setUint16(26, nameB.length, true);
    lh.setUint16(28, 0, true);
    chunks.push(new Uint8Array(lh.buffer), nameB, e.data);
    central.push({ nameB: nameB, crc: crc, size: size, offset: offset });
    offset += 30 + nameB.length + size;
  });
  var cdStart = offset;
  central.forEach(function (c) {
    var ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true);
    ch.setUint16(4, 20, true);
    ch.setUint16(6, 20, true);
    ch.setUint16(8, 0x0800, true);
    ch.setUint16(10, 0, true);
    ch.setUint16(12, 0, true);
    ch.setUint16(14, 0x21, true);
    ch.setUint32(16, c.crc, true);
    ch.setUint32(20, c.size, true);
    ch.setUint32(24, c.size, true);
    ch.setUint16(28, c.nameB.length, true);
    ch.setUint16(30, 0, true);
    ch.setUint16(32, 0, true);
    ch.setUint16(34, 0, true);
    ch.setUint16(36, 0, true);
    ch.setUint32(38, 0, true);
    ch.setUint32(42, c.offset, true);
    chunks.push(new Uint8Array(ch.buffer), c.nameB);
    offset += 46 + c.nameB.length;
  });
  var cdSize = offset - cdStart;
  var eocd = new DataView(new ArrayBuffer(22));
  eocd.setUint32(0, 0x06054b50, true);
  eocd.setUint16(4, 0, true);
  eocd.setUint16(6, 0, true);
  eocd.setUint16(8, central.length, true);
  eocd.setUint16(10, central.length, true);
  eocd.setUint32(12, cdSize, true);
  eocd.setUint32(16, cdStart, true);
  eocd.setUint16(20, 0, true);
  chunks.push(new Uint8Array(eocd.buffer));
  var total = 0;
  chunks.forEach(function (c) { total += c.length; });
  var out = new Uint8Array(total);
  var o = 0;
  chunks.forEach(function (c) { out.set(c, o); o += c.length; });
  return out;
}

function saveDocx(ts) {
  var name = BASE + "-" + ts + ".docx";
  var enc = new TextEncoder();
  var bytes = zipStore([
    { name: "[Content_Types].xml", data: enc.encode(CT) },
    { name: "_rels/.rels", data: enc.encode(RELS) },
    { name: "word/document.xml", data: enc.encode(docXml()) }
  ]);
  var blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  writeDocx(name, blob);
}
async function writeDocx(name, blob) {
  if (dirHandle && "showDirectoryPicker" in window) {
    try {
      var perm = await dirHandle.queryPermission({ mode: "readwrite" });
      if (perm !== "granted") perm = await dirHandle.requestPermission({ mode: "readwrite" });
      if (perm === "granted") {
        var fh = await dirHandle.getFileHandle(name, { create: true });
        var w = await fh.createWritable();
        await w.write(blob);
        await w.close();
        setStatus("Document Word enregistré dans le dossier « " + (dirHandle.name || "syllabus") + " » : " + name);
        return;
      }
    } catch (e) { /* repli sur le téléchargement */ }
  }
  var a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  setStatus("Téléchargement de « " + name + " » — à déposer dans le dossier syllabus/ (ou cliquez sur « Choisir le dossier syllabus » pour un écrit direct).");
}

/* ---------- initialisation ---------- */
var s = loadState();
if (s) {
  editor.innerHTML = s.html;
  setStatus("Dernière validation : " + fmtTs(s.ts) + ". Modifiez le texte puis validez.");
} else {
  setStatus("Édition du syllabus « " + FILE + " » — modifiez le texte puis cliquez sur « Valider les modifications ».");
}
renderVersions();
restoreHandle();
refreshToolbar();
})();
