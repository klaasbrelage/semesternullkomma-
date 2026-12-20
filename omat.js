/* Studien-O-Mat: Aussagen zu Studieninhalten → Passung zu Fächern (Prinzip Wahl-O-Mat).
   Positionen der Fächer: + passt / - passt nicht / nicht genannt = neutral. Redaktionelle Einschätzung, kein wissenschaftlicher Test. */
(function () {
  "use strict";
  var THESEN = [
    { k: "mat", t: "Ich löse gern mathematische Aufgaben – auch wenn sie abstrakt sind." },
    { k: "dat", t: "Ich werte gern Daten aus und suche nach Mustern in Zahlen." },
    { k: "prg", t: "Ich möchte programmieren und Software entwickeln." },
    { k: "tec", t: "Mich interessiert, wie Maschinen und technische Geräte funktionieren und gebaut werden." },
    { k: "phc", t: "Physik und Chemie haben mir in der Schule Spaß gemacht." },
    { k: "lab", t: "Ich würde gern im Labor experimentieren." },
    { k: "kor", t: "Mich fasziniert, wie der menschliche Körper funktioniert." },
    { k: "psy", t: "Ich will verstehen, warum Menschen denken, fühlen und handeln, wie sie es tun." },
    { k: "hlf", t: "Ich möchte im Beruf direkt mit Menschen arbeiten und ihnen helfen." },
    { k: "leh", t: "Ich kann mir gut vorstellen, anderen etwas beizubringen." },
    { k: "wir", t: "Mich interessiert, wie Unternehmen Geld verdienen und geführt werden." },
    { k: "rec", t: "Ich diskutiere gern über Regeln, Gerechtigkeit und Gesetze." },
    { k: "ges", t: "Mich interessieren Gesellschaft, Politik und soziale Fragen." },
    { k: "txt", t: "Ich lese und schreibe gern lange Texte." },
    { k: "spr", t: "Ich beschäftige mich gern mit Sprachen und anderen Kulturen." },
    { k: "phi", t: "Ich denke gern über große Fragen nach – Geschichte, Ethik, Sinn." },
    { k: "kre", t: "Ich will kreativ gestalten – zum Beispiel Bilder, Räume, Medien oder Musik." },
    { k: "med", t: "Mich interessieren Medien, Kommunikation und wie Informationen wirken." },
    { k: "dig", t: "Ich möchte die Digitalisierung aktiv mitgestalten." },
    { k: "umw", t: "Natur, Umwelt und Klima sind mir besonders wichtig." },
    { k: "nat", t: "Mich interessieren Tiere, Pflanzen oder Lebensmittel." },
    { k: "bau", t: "Ich würde gern Gebäude, Städte oder Infrastruktur planen." },
    { k: "pra", t: "Ich möchte später nicht nur am Schreibtisch sitzen, sondern praktisch oder draußen arbeiten." },
    { k: "lan", t: "Ein langes, sehr lernintensives Studium schreckt mich nicht ab." }
  ];

  // Positionen je Fach: "+" Liste und "-" Liste (alle anderen neutral)
  var POS = {
    "psychologie": ["dat psy hlf ges txt lan", "tec kre nat pra bau phc"],
    "medizin": ["kor hlf lan lab phc", "prg wir rec kre bau"],
    "zahnmedizin": ["kor hlf lan pra phc lab", "prg wir rec txt bau"],
    "pharmazie": ["lab phc kor lan", "prg kre bau rec"],
    "pflege": ["kor hlf pra ges", "mat prg tec bau phc"],
    "physiotherapie": ["kor hlf pra", "mat prg dat txt wir bau"],
    "public-health": ["dat ges kor hlf", "tec bau kre phc"],
    "tiermedizin": ["kor nat lab lan pra phc", "prg wir rec bau"],
    "bwl": ["wir dat mat", "lab kor nat pra phc"],
    "vwl": ["mat dat wir ges", "lab kor kre pra nat"],
    "jura": ["rec txt ges lan phi", "mat dat prg tec lab phc"],
    "wirtschaftsinformatik": ["prg wir dig dat mat", "lab kor nat pra kre"],
    "wirtschaftspsychologie": ["psy wir dat ges", "lab tec bau phc nat"],
    "wiing": ["mat tec wir dig phc", "txt kor nat phi"],
    "informatik": ["mat prg dig dat", "kor hlf nat pra txt"],
    "data-science": ["mat dat prg dig", "kor hlf pra nat kre"],
    "mathematik": ["mat dat phi lan", "pra hlf kor kre"],
    "kognitionswissenschaft": ["psy prg dat mat phi", "pra wir bau"],
    "medieninformatik": ["prg dig kre med", "kor lab nat pra"],
    "maschinenbau": ["mat tec phc pra", "txt kor psy hlf spr"],
    "elektrotechnik": ["mat tec phc dig", "txt kor hlf spr nat"],
    "bauingenieurwesen": ["mat tec bau pra phc", "kor psy txt spr"],
    "architektur": ["kre bau tec", "kor lab psy hlf"],
    "luft-raumfahrt": ["mat tec phc lan", "txt kor hlf ges"],
    "umwelttechnik": ["tec umw phc mat", "kor txt psy kre"],
    "biologie": ["lab nat kor umw phc", "wir rec prg bau"],
    "chemie": ["lab phc mat", "txt wir rec hlf kre"],
    "physik": ["mat phc lab phi lan", "hlf wir rec pra"],
    "biochemie": ["lab phc kor mat lan", "wir rec kre bau"],
    "geowissenschaften": ["umw pra nat phc", "kor psy wir hlf"],
    "neurowissenschaften": ["kor psy lab dat lan", "wir rec bau pra"],
    "lehramt": ["leh hlf ges psy", "tec lab prg bau"],
    "soziale-arbeit": ["hlf ges psy rec", "mat tec prg lab phc"],
    "erziehungswissenschaft": ["leh psy ges txt hlf", "mat tec lab phc"],
    "soziologie": ["ges txt dat phi", "tec lab kor phc pra"],
    "politikwissenschaft": ["ges rec txt phi", "tec lab kor phc mat"],
    "kommunikationswissenschaft": ["med txt ges kre", "mat tec lab phc"],
    "germanistik": ["txt spr phi leh", "mat tec lab prg phc"],
    "anglistik": ["spr txt leh", "mat tec lab phc prg"],
    "geschichte": ["phi txt ges", "mat tec lab prg phc"],
    "philosophie": ["phi txt ges", "lab tec kor pra prg"],
    "kunst": ["kre med pra", "mat dat lab rec phc"],
    "musik": ["kre leh pra lan", "mat dat rec wir"],
    "agrar": ["nat umw pra lab", "prg rec psy txt"],
    "ernaehrung": ["nat kor lab phc hlf", "prg rec bau tec"],
    "forst": ["nat umw pra", "prg kor rec wir"],
    "geografie": ["umw ges pra dat", "kor lab phc psy"]
  };

  function pos(id, k) {
    var p = POS[id]; if (!p) return 0;
    if ((" " + p[0] + " ").indexOf(" " + k + " ") > -1) return 1;
    if ((" " + p[1] + " ").indexOf(" " + k + " ") > -1) return -1;
    return 0;
  }

  var answers = [], weights = [], idx = 0;
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function load() { try { var d = JSON.parse(localStorage.getItem("semesternull:omat") || "null"); if (d) { answers = d.a || []; weights = d.w || []; } } catch (e) {} }
  function save() { try { localStorage.setItem("semesternull:omat", JSON.stringify({ a: answers, w: weights })); } catch (e) {} }

  function allFaecher() {
    var out = [];
    window.FAECHER.forEach(function (g) { g.items.forEach(function (i) { if (POS[i.id]) out.push(i); }); });
    return out;
  }

  function start(reset) {
    if (reset) { answers = []; weights = []; save(); }
    idx = 0;
    while (idx < THESEN.length && answers[idx] !== undefined) idx++;
    if (idx >= THESEN.length) return showResult();
    showQuestion();
  }

  function showQuestion() {
    var t = THESEN[idx];
    $("om-progress").style.width = (idx / THESEN.length * 100) + "%";
    $("om-count").textContent = "Aussage " + (idx + 1) + " von " + THESEN.length;
    $("om-these").textContent = t.t;
    $("om-weight").checked = !!weights[idx];
    $("om-question").hidden = false; $("om-result").hidden = true;
    $("om-back").disabled = idx === 0;
    Array.prototype.forEach.call(document.querySelectorAll("[data-om]"), function (b) {
      b.classList.toggle("chosen", answers[idx] !== undefined && String(answers[idx]) === b.getAttribute("data-om"));
    });
  }

  function answer(v) {
    answers[idx] = v; weights[idx] = $("om-weight").checked; save();
    idx++;
    if (idx >= THESEN.length) showResult(); else showQuestion();
  }

  function score() {
    return allFaecher().map(function (f) {
      var got = 0, max = 0;
      THESEN.forEach(function (t, i) {
        var a = answers[i];
        if (a === undefined || a === null || a === "skip") return;
        var w = weights[i] ? 2 : 1, p = pos(f.id, t.k), d = Math.abs(a - p);
        max += 2 * w; got += (d === 0 ? 2 : d === 1 ? 1 : 0) * w;
      });
      return { f: f, pct: max ? Math.round(got / max * 100) : 0 };
    }).sort(function (a, b) { return b.pct - a.pct; });
  }

  function showResult() {
    var res = score(), answered = answers.filter(function (a) { return a !== undefined && a !== null && a !== "skip"; }).length;
    $("om-question").hidden = true; $("om-result").hidden = false;
    $("om-progress").style.width = "100%";
    $("om-count").textContent = "Dein Ergebnis";
    if (!answered) { $("om-list").innerHTML = '<p class="note">Du hast keine Aussage beantwortet. Starte neu, um ein Ergebnis zu bekommen.</p>'; return; }
    $("om-list").innerHTML = res.map(function (r, i) {
      var ready = r.f.ready && window.EPISODES[r.f.id];
      return '<li class="' + (i < 5 ? "top" : "") + '"><div class="om-row"><span class="om-name">' + esc(r.f.name) + '</span><span class="om-pct">' + r.pct + ' %</span></div>' +
        '<div class="om-bar"><i style="width:' + r.pct + '%"></i></div>' +
        (ready ? '<button type="button" class="om-link" data-ep="' + r.f.id + '">▶ Folge anhören</button>' : '<span class="om-soon">Folge kommt bald</span>') + "</li>";
    }).join("");
  }

  window.OMAT = {
    open: function () { load(); start(false); },
    restart: function () { start(true); }
  };

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-om]");
    if (b) { var v = b.getAttribute("data-om"); answer(v === "skip" ? "skip" : +v); return; }
    if (e.target.closest("#om-back")) { if (idx > 0) { idx--; showQuestion(); } return; }
    if (e.target.closest("#om-restart")) { window.OMAT.restart(); return; }
    if (e.target.closest("#om-edit")) { idx = 0; showQuestion(); return; }
  });
})();
