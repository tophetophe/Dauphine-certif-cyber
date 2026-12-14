/* syllabus-gap.js — rend la section « Propositions de la gap analysis » dynamique.
   La source de vérité est la clé localStorage "planning-data-v1" écrite par planning-2027.html.
   - au chargement de la page, la liste est régénérée à partir des données du planning ;
   - l'évènement "storage" met à jour la liste en direct quand le planning change dans un autre onglet ;
   - si l'utilisateur a modifié la liste à la main dans l'éditeur, elle n'est pas écrasée ;
   - sans données planning (clé absente), le contenu statique généré dans la page est conservé. */
(function () {
"use strict";

var LS = "planning-data-v1";
var LSSYL = "planning-syllabus-v1";
var cfg = window.SYL_PAGE || {};
var MODS = Array.isArray(cfg.mods) ? cfg.mods : (cfg.mod ? [cfg.mod] : []);
var INTS = Array.isArray(cfg.ints) ? cfg.ints : (cfg.int ? [cfg.int] : []);

/* périmètre de la page : lu dans le référentiel publié par le planning
   (mis à jour si un intervenant est réaffecté à un créneau), sinon repli sur
   les valeurs embarquées dans la page */
function pageScope() {
  try {
    var raw = localStorage.getItem(LSSYL);
    if (raw) {
      var o = JSON.parse(raw);
      if (o && Array.isArray(o.syll) && o.byInt && cfg.f) {
        var mods = o.syll.filter(function (s) { return s.f === cfg.f; }).map(function (s) { return s.mod; });
        var ints = Object.keys(o.byInt).filter(function (k) { return o.byInt[k] === cfg.f; });
        if (mods.length || ints.length) return { mods: mods, ints: ints };
      }
    }
  } catch (e) {}
  return { mods: MODS, ints: INTS };
}

function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

function loadD() {
  try {
    var a = JSON.parse(localStorage.getItem(LS) || "null");
    return Array.isArray(a) ? a : null;
  } catch (e) { return null; }
}

function modMatch(xmod, mods) {
  /* le nom de module du planning peut être une forme courte du libellé du syllabus :
     on compare la partie précédant « ( » pour tolérer les variantes */
  return mods.some(function (mm) {
    if (xmod === mm) return true;
    var a = String(xmod).split(" (")[0].trim();
    var b = String(mm).split(" (")[0].trim();
    return a === b || a.indexOf(b) === 0 || b.indexOf(a) === 0;
  });
}

function gapsFor(D) {
  var sc = pageScope();
  return D.filter(function (x) {
    if (!x || !x.n || x.mod === "Ouverture") return false;
    if (modMatch(x.mod, sc.mods)) return true;
    var hit = (x.i || []).some(function (n) { return sc.ints.indexOf(n) !== -1; });
    return hit;
  });
}

function label(x) {
  return x.j + " " + x.d + " " + x.de + "–" + x.a + " — " + x.t;
}

var last = null; // dernier HTML posé par ce script (pour ne pas écraser une édition manuelle)

function render() {
  var ul = document.getElementById("gaplist");
  if (!ul) return;
  var D = loadD();
  if (!D) return; // pas de données planning publiées : on conserve le contenu statique de la page
  var items = gapsFor(D).map(function (x) {
    return "<li><b>" + esc(label(x)) + "</b> : " + esc(x.n) + "</li>";
  }).join("");
  if (!items) items = "<li>Aucune proposition de gap analysis pour ce syllabus dans le planning.</li>";
  if (last !== null && ul.innerHTML !== last) return; // la liste a été éditée à la main ici
  ul.innerHTML = items;
  last = ul.innerHTML;
}

window.addEventListener("storage", function (e) {
  if (e.key === LS || e.key === LSSYL) render();
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", render);
} else {
  render();
}
})();
