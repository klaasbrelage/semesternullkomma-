/* Semester Null – App-Logik (ohne Abhängigkeiten) */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var synth = window.speechSynthesis || null;
  var COLORS = { L: "#f2a93b", J: "#5b2a86", M: "#1f7a6d" };
  var WPM = 140; // geschätzte Wörter pro Minute bei Tempo 1.0

  // ---------- Speicher (sicher) ----------
  function load(key, fallback) {
    try { var v = localStorage.getItem("semesternull:" + key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function save(key, val) {
    try { localStorage.setItem("semesternull:" + key, JSON.stringify(val)); } catch (e) {}
  }

  // ---------- Hilfen ----------
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function words(t) { return t.trim().split(/\s+/).length; }
  function fmt(min) {
    var s = Math.max(0, Math.round(min * 60)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(r).padStart(2, "0");
  }
  function splitText(text) {
    var parts = text.match(/[^.!?]+[.!?]*\s*/g) || [text], out = [], buf = "";
    parts.forEach(function (p) {
      if ((buf + p).length > 180 && buf) { out.push(buf.trim()); buf = p; }
      else buf += p;
    });
    if (buf.trim()) out.push(buf.trim());
    return out;
  }

  // ---------- Startseite ----------
  function renderHome(filter) {
    var f = (filter || "").toLowerCase().trim();
    var html = "";
    window.FAECHER.forEach(function (g) {
      var items = g.items.filter(function (i) { return !f || i.name.toLowerCase().indexOf(f) > -1; });
      if (!items.length) return;
      html += '<div class="group"><h3>' + esc(g.bereich) + '</h3><div class="chips">';
      items.forEach(function (i) {
        if (i.ready && window.EPISODES[i.id]) html += '<button class="chip ready" data-ep="' + i.id + '">' + esc(i.name) + "</button>";
        else html += '<span class="chip soon" title="Folge kommt bald">' + esc(i.name) + "</span>";
      });
      html += "</div></div>";
    });
    $("faecher").innerHTML = html || '<p class="note">Kein Fach gefunden. Neue Fächer kommen nach und nach dazu.</p>';

    var ready = [];
    window.FAECHER.forEach(function (g) { g.items.forEach(function (i) { if (i.ready && window.EPISODES[i.id]) ready.push(window.EPISODES[i.id]); }); });
    $("featured").innerHTML = f ? "" : '<h2 class="sec">Fertige Folgen (' + ready.length + ')</h2><div class="eps">' + ready.map(function (ep) {
      return '<div class="featured"><div class="disc" aria-hidden="true"><span></span></div>' +
        '<div><div class="kicker">Folge · ca. ' + Math.round(estimate(ep)) + ' Min.</div><h2>' + esc(ep.title) + "</h2><p>" + esc(ep.subtitle) + "</p></div>" +
        '<button class="primary" data-ep="' + ep.id + '">Anhören</button></div>';
    }).join("") + "</div>";
  }

  function estimate(ep) {
    if (ep.audio) return ep.audio.duration / 60;
    var w = 0; ep.chapters.forEach(function (c) { c.lines.forEach(function (l) { w += words(l.t); }); });
    return w / WPM + ep.chapters.reduce(function (a, c) { return a + c.lines.length; }, 0) * 0.35 / 60;
  }

  // ---------- Stimmen ----------
  var voices = [];
  var FEMALE = /(katja|hedda|amala|seraphina|louisa|tanja|ingrid|anna|petra|helena|marlene|vicki|elke|sandy|shelley|grandma|gisela|maja|leni|sabine|female|frau)/i;
  var MALE = /(stefan|conrad|killian|florian|kasper|ralf|bernd|christoph|klaus|markus|yannick|hans|martin|eddy|reed|rocko|grandpa|jonas|viktor|male|mann)/i;
  function quality(v) { return /(natural|online|neural|premium|enhanced|erweitert)/i.test(v.name) ? 10 : 0; }
  function gender(v) { return FEMALE.test(v.name) ? "f" : MALE.test(v.name) ? "m" : "?"; }

  function loadVoices() {
    if (!synth) return;
    voices = synth.getVoices().filter(function (v) { return /^de(-|_|$)/i.test(v.lang); });
    voices.sort(function (a, b) { return quality(b) - quality(a); });
  }

  function assignVoices(ep) {
    var saved = load("voices", {}), used = {}, map = {};
    Object.keys(ep.speakers).forEach(function (k) {
      var sp = ep.speakers[k];
      var pick = voices.find(function (v) { return v.name === saved[k]; });
      if (!pick) pick = voices.find(function (v) { return !used[v.name] && gender(v) === sp.gender; });
      if (!pick) pick = voices.find(function (v) { return !used[v.name]; });
      if (!pick) pick = voices[0] || null;
      if (pick) used[pick.name] = true;
      map[k] = pick;
    });
    return map;
  }

  // ---------- Player ----------
  var audio = null, audioMode = false, lastSave = 0;
  var ep = null, segs = [], totalW = 0, pos = 0, playing = false, token = 0, voiceMap = {}, rate = load("rate", 1), wakeLock = null, timer = null, errors = 0;

  function build(e) {
    segs = []; totalW = 0;
    e.chapters.forEach(function (c, ci) {
      c.lines.forEach(function (l, li) {
        splitText(l.t).forEach(function (t, k) {
          var w = words(t);
          segs.push({ c: ci, l: li, s: l.s, t: t, w: w, at: totalW, first: k === 0 });
          totalW += w;
        });
      });
    });
  }

  function minutesFor(w) { return w / (WPM * rate); }

  function openEpisode(id) {
    ep = window.EPISODES[id];
    if (!ep) { location.hash = ""; return; }
    stop();
    build(ep);
    audioMode = !!ep.audio;
    if (audioMode) setupAudio(id);
    voiceMap = assignVoices(ep);
    pos = Math.min(load("pos:" + id, 0), segs.length - 1);

    $("ep-title").textContent = ep.title;
    $("ep-sub").textContent = ep.subtitle;
    $("ep-stand").textContent = ep.stand;
    $("ep-length").textContent = "ca. " + Math.round(estimate(ep)) + " Min. · " + ep.chapters.length + " Kapitel";
    $("ep-speakers").innerHTML = Object.keys(ep.speakers).map(function (k) {
      var s = ep.speakers[k];
      return '<span class="spk"><i style="background:' + COLORS[k] + '"></i>' + esc(s.name) + " · " + esc(s.role) + "</span>";
    }).join("");

    // Kapitel
    var chW = ep.chapters.map(function () { return 0; });
    segs.forEach(function (s) { chW[s.c] += s.w; });
    var chMin = ep.chapters.map(function (c, i) {
      if (!audioMode) return minutesFor(chW[i]);
      var T = ep.audio.times, end = i + 1 < T.length ? T[i + 1][0] : ep.audio.duration;
      return (end - T[i][0]) / 60;
    });
    $("chapters").innerHTML = ep.chapters.map(function (c, i) {
      return '<li><button type="button" data-ch="' + i + '"><span class="n">' + (i + 1) + '</span><span class="t">' + esc(c.title) + '</span><span class="d">' + fmt(chMin[i]) + "</span></button></li>";
    }).join("");

    // Transkript
    var html = "";
    ep.chapters.forEach(function (c, ci) {
      html += "<h4>" + (ci + 1) + ". " + esc(c.title) + "</h4>";
      c.lines.forEach(function (l, li) {
        var sp = ep.speakers[l.s];
        html += '<button type="button" class="line" id="ln-' + ci + "-" + li + '" data-c="' + ci + '" data-l="' + li + '"><b style="color:' + COLORS[l.s] + '">' + esc(sp.name) + "</b>" + esc(l.t) + "</button>";
      });
    });
    $("transcript").innerHTML = html;

    // Quellen
    $("sources").innerHTML = ep.sources.map(function (s) {
      return '<li><a href="' + esc(s[1]) + '" target="_blank" rel="noopener">' + esc(s[0]) + "</a></li>";
    }).join("");

    $("rate").value = rate; $("rate-out").textContent = Number(rate).toFixed(1) + "×";
    updateHint();
    show("episode");
    update();
    window.scrollTo(0, 0);
  }

  function updateHint() {
    var h = $("voice-hint");
    $("open-settings").hidden = audioMode;
    if (audioMode) { h.textContent = "Echte KI-Stimmen – läuft auch bei gesperrtem Bildschirm."; return; }
    if (!synth) { h.textContent = "Dein Browser unterstützt keine Sprachausgabe. Du kannst die Folge rechts mitlesen. Tipp: Chrome, Edge oder Safari verwenden."; return; }
    if (!voices.length) { h.textContent = "Keine deutsche Stimme gefunden. Installiere eine deutsche Stimme in den Geräte-Einstellungen."; return; }
    var names = Object.keys(voiceMap).map(function (k) { return voiceMap[k] ? voiceMap[k].name : "?"; });
    var distinct = names.filter(function (n, i) { return names.indexOf(n) === i; }).length;
    h.textContent = distinct < 2
      ? "Dein Gerät hat nur eine deutsche Stimme – die Sprecher unterscheiden sich über die Tonhöhe. Unter „Stimmen“ kannst du mehr dazu lesen."
      : "Bildschirm bitte eingeschaltet lassen – die Stimmen kommen von deinem Gerät.";
  }

  function speak() {
    if (!synth || !playing) return;
    if (pos >= segs.length) { playing = false; pos = 0; save("pos:" + ep.id, 0); update(); return; }
    var sg = segs[pos], sp = ep.speakers[sg.s], v = voiceMap[sg.s];
    var u = new SpeechSynthesisUtterance(sg.t);
    u.lang = "de-DE";
    if (v) u.voice = v;
    u.rate = Math.min(2, rate * (sp.rate || 1));
    // gleiche Stimme für mehrere Sprecher? Dann Tonhöhe stärker unterscheiden
    var shared = Object.keys(voiceMap).some(function (k) { return k !== sg.s && voiceMap[k] && v && voiceMap[k].name === v.name; });
    u.pitch = shared ? (sg.s === "J" ? 0.8 : sg.s === "M" ? 1.15 : 1.0) : (sp.pitch || 1);
    var my = ++token;
    u.onend = function () {
      if (my !== token || !playing) return;
      errors = 0;
      var nextIsNewLine = pos + 1 < segs.length && segs[pos + 1].first;
      pos++; save("pos:" + ep.id, pos); update();
      timer = setTimeout(speak, nextIsNewLine ? 350 : 60);
    };
    u.onerror = function (e) {
      if (my !== token) return;
      if (e.error === "interrupted" || e.error === "canceled") return;
      errors++;
      if (errors > 3) { pause(); $("voice-hint").textContent = "Die Sprachausgabe funktioniert auf diesem Gerät gerade nicht. Probiere Chrome, Edge oder Safari – oder lies rechts mit."; errors = 0; return; }
      pos++; timer = setTimeout(speak, 100);
    };
    synth.speak(u);
    update();
  }

  function play() {
    if (audioMode) {
      audio.playbackRate = rate;
      playing = true;
      var p = audio.play();
      if (p && p.catch) p.catch(function () { playing = false; update(); });
      setMedia(); update(); return;
    }
    if (!synth) { updateHint(); return; }
    if (!voices.length) { loadVoices(); voiceMap = assignVoices(ep); updateHint(); }
    playing = true;
    synth.cancel();
    clearTimeout(timer);
    requestWake();
    speak();
    setMedia();
  }
  function pause() {
    if (audio) audio.pause();
    playing = false; token++; clearTimeout(timer);
    if (synth) synth.cancel();
    releaseWake();
    update();
  }
  function stop() { pause(); }
  function jumpTo(i) {
    pos = Math.max(0, Math.min(segs.length - 1, i));
    save("pos:" + ep.id, pos);
    if (playing) { token++; clearTimeout(timer); synth.cancel(); setTimeout(speak, 80); }
    update();
  }
  function seekTime(t) {
    audio.currentTime = Math.max(0, Math.min(ep.audio.duration - 0.5, t));
    save("t:" + ep.id, audio.currentTime); update();
  }
  function jumpChapter(ci) {
    if (audioMode) return seekTime(ep.audio.times[ci][0]);
    for (var i = 0; i < segs.length; i++) if (segs[i].c === ci) return jumpTo(i);
  }
  function jumpLine(ci, li) {
    if (audioMode) return seekTime(ep.audio.times[ci][li]);
    for (var i = 0; i < segs.length; i++) if (segs[i].c === ci && segs[i].l === li) return jumpTo(i);
  }

  var lastLine = "";
  function audioPos() {
    var T = ep.audio.times, t = audio.currentTime + 0.05, c = 0, l = 0;
    for (var i = 0; i < T.length; i++) for (var j = 0; j < T[i].length; j++) if (T[i][j] <= t) { c = i; l = j; }
    return { c: c, l: l };
  }
  function update() {
    if (!ep || !segs.length) return;
    var sg, frac, el, tot;
    if (audioMode) {
      sg = audioPos(); tot = ep.audio.duration; frac = Math.min(1, audio.currentTime / tot);
      el = audio.currentTime / 60; tot = tot / 60;
    } else {
      sg = segs[Math.min(pos, segs.length - 1)]; frac = sg.at / totalW;
      el = minutesFor(sg.at); tot = minutesFor(totalW);
    }
    $("fill").style.width = (frac * 100).toFixed(2) + "%";
    $("bar").setAttribute("aria-valuenow", Math.round(frac * 100));
    $("t-elapsed").textContent = fmt(el);
    $("t-total").textContent = fmt(tot);
    $("now-chapter").textContent = (sg.c + 1) + ". " + ep.chapters[sg.c].title;
    $("play").textContent = playing ? "❚❚" : "▶";
    $("play").setAttribute("aria-label", playing ? "Pause" : "Abspielen");
    Array.prototype.forEach.call(document.querySelectorAll("#chapters li"), function (li, i) { li.classList.toggle("current", i === sg.c); });
    var id = "ln-" + sg.c + "-" + sg.l;
    if (id !== lastLine) {
      var old = lastLine && $(lastLine); if (old) old.classList.remove("active");
      var el = $(id);
      if (el) {
        el.classList.add("active");
        var box = $("transcript");
        box.scrollTop += (el.getBoundingClientRect().top - box.getBoundingClientRect().top) - box.clientHeight / 3;
      }
      lastLine = id;
    }
  }

  function setupAudio(id) {
    if (!audio) {
      audio = new Audio();
      audio.preload = "metadata";
      audio.addEventListener("timeupdate", function () {
        update();
        var now = Date.now();
        if (now - lastSave > 3000) { save("t:" + ep.id, audio.currentTime); lastSave = now; }
      });
      audio.addEventListener("play", function () { playing = true; update(); });
      audio.addEventListener("pause", function () { playing = false; update(); });
      audio.addEventListener("ended", function () { playing = false; save("t:" + ep.id, 0); update(); });
    }
    audio.src = ep.audio.src;
    var start = load("t:" + id, 0);
    if (start > 0) audio.addEventListener("loadedmetadata", function f() { audio.currentTime = start; audio.removeEventListener("loadedmetadata", f); update(); });
  }

  // ---------- Bildschirm wach halten / Sperrbildschirm ----------
  function requestWake() {
    try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then(function (w) { wakeLock = w; }).catch(function () {}); } catch (e) {}
  }
  function releaseWake() { try { if (wakeLock) { wakeLock.release(); wakeLock = null; } } catch (e) {} }
  function setMedia() {
    try {
      if (!("mediaSession" in navigator)) return;
      navigator.mediaSession.metadata = new MediaMetadata({ title: ep.title, artist: "Semester Null", album: "Studienfächer zum Anhören" });
      navigator.mediaSession.setActionHandler("play", play);
      navigator.mediaSession.setActionHandler("pause", pause);
      if (audioMode) {
        navigator.mediaSession.setActionHandler("seekbackward", function () { seekTime(audio.currentTime - 15); });
        navigator.mediaSession.setActionHandler("seekforward", function () { seekTime(audio.currentTime + 15); });
      }
    } catch (e) {}
  }

  // ---------- Stimmen-Dialog ----------
  function openSettings() {
    loadVoices();
    var saved = load("voices", {});
    var opts = voices.map(function (v) { return '<option value="' + esc(v.name) + '">' + esc(v.name) + "</option>"; }).join("");
    $("voice-pickers").innerHTML = voices.length ? Object.keys(ep.speakers).map(function (k) {
      return '<div class="vp"><label for="vp-' + k + '">' + esc(ep.speakers[k].name) + " (" + esc(ep.speakers[k].role) + ')</label><select id="vp-' + k + '" data-k="' + k + '">' + opts + "</select></div>";
    }).join("") : '<p class="small">Auf diesem Gerät wurde keine deutsche Stimme gefunden.</p>';
    Object.keys(ep.speakers).forEach(function (k) { var s = $("vp-" + k); if (s && voiceMap[k]) s.value = voiceMap[k].name; });
    var d = $("settings");
    if (d.showModal) d.showModal(); else d.setAttribute("open", "");
  }
  function applySettings() {
    var saved = {};
    Object.keys(ep.speakers).forEach(function (k) { var s = $("vp-" + k); if (s) saved[k] = s.value; });
    save("voices", saved);
    voiceMap = assignVoices(ep);
    updateHint();
  }

  // ---------- Navigation ----------
  function show(which) {
    $("view-home").hidden = which !== "home";
    $("view-episode").hidden = which !== "episode";
    $("view-omat").hidden = which !== "omat";
  }
  function route() {
    var m = location.hash.match(/^#\/?([a-z0-9-]+)$/);
    if (m && m[1] === "omat") { stop(); show("omat"); window.OMAT.open(); window.scrollTo(0, 0); }
    else if (m && window.EPISODES[m[1]]) openEpisode(m[1]);
    else { stop(); show("home"); renderHome($("q").value); }
  }

  // ---------- Events ----------
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-ep]");
    if (t) { location.hash = "#" + t.getAttribute("data-ep"); return; }
    var ch = e.target.closest("[data-ch]");
    if (ch) { jumpChapter(+ch.getAttribute("data-ch")); if (!playing) play(); return; }
    var ln = e.target.closest(".line");
    if (ln) { jumpLine(+ln.getAttribute("data-c"), +ln.getAttribute("data-l")); if (!playing) play(); }
  });
  $("q").addEventListener("input", function () { renderHome(this.value); });
  $("back").addEventListener("click", function () { location.hash = ""; });
  $("omat-start").addEventListener("click", function () { location.hash = "#omat"; });
  $("om-home").addEventListener("click", function () { location.hash = ""; });
  $("play").addEventListener("click", function () { playing ? pause() : play(); });
  $("prev").addEventListener("click", function () {
    if (audioMode) { var p = audioPos(), st = ep.audio.times[p.c][0]; jumpChapter(audio.currentTime - st > 3 || p.c === 0 ? p.c : p.c - 1); return; }
    var c = segs[pos].c; var start = segs.findIndex(function (s) { return s.c === c; }); jumpChapter(pos - start > 2 || c === 0 ? c : c - 1); });
  $("next").addEventListener("click", function () { var c = audioMode ? audioPos().c : segs[pos].c; if (c + 1 < ep.chapters.length) jumpChapter(c + 1); });
  $("back15").addEventListener("click", function () { audioMode ? seekTime(audio.currentTime - 15) : jumpTo(pos - 3); });
  $("fwd15").addEventListener("click", function () { audioMode ? seekTime(audio.currentTime + 15) : jumpTo(pos + 3); });
  $("rate").addEventListener("input", function () {
    rate = +this.value; save("rate", rate); $("rate-out").textContent = rate.toFixed(1) + "×";
    if (audioMode) { audio.playbackRate = rate; return; }
    if (playing) { token++; clearTimeout(timer); synth.cancel(); setTimeout(speak, 80); }
    update();
  });
  function seekFromEvent(ev) {
    var r = $("bar").getBoundingClientRect(), f = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), target = f * totalW;
    if (audioMode) return seekTime(f * ep.audio.duration);
    var i = segs.findIndex(function (s) { return s.at + s.w > target; });
    jumpTo(i < 0 ? segs.length - 1 : i);
  }
  $("bar").addEventListener("click", seekFromEvent);
  $("bar").addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { audioMode ? seekTime(audio.currentTime + 15) : jumpTo(pos + 3); e.preventDefault(); }
    if (e.key === "ArrowLeft") { audioMode ? seekTime(audio.currentTime - 15) : jumpTo(pos - 3); e.preventDefault(); }
  });
  document.addEventListener("keydown", function (e) {
    if (e.code === "Space" && !$("view-episode").hidden && !/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)) { e.preventDefault(); playing ? pause() : play(); }
  });
  $("open-settings").addEventListener("click", openSettings);
  $("settings").addEventListener("close", applySettings);
  $("test-voices").addEventListener("click", function () {
    if (!synth) return;
    applySettings(); synth.cancel();
    Object.keys(ep.speakers).forEach(function (k) {
      var u = new SpeechSynthesisUtterance("Hallo, ich bin " + ep.speakers[k].name + ".");
      u.lang = "de-DE"; if (voiceMap[k]) u.voice = voiceMap[k]; u.rate = rate; synth.speak(u);
    });
  });
  window.addEventListener("hashchange", route);
  document.addEventListener("visibilitychange", function () { if (!document.hidden && playing) requestWake(); });

  if (synth) {
    loadVoices();
    if ("onvoiceschanged" in synth) synth.onvoiceschanged = function () { loadVoices(); if (ep) { voiceMap = assignVoices(ep); updateHint(); } };
  }

  // Offline-Unterstützung
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }

  route();
})();
