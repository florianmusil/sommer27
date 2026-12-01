import { ZIELE, WOCHEN } from "./content.js?v=20261201201812";
import { BILDER } from "./bilder.js?v=20261201201812";
import { CONFIG } from "./config.js?v=20261201201812";
import { animateSpring, project, rubberband } from "./spring.js?v=20261201201812";

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const root = document.documentElement;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const bilderVon = (slug) => BILDER[slug] || { bilder: {}, farben: {} };
const zielVon = (slug) => ZIELE.find((z) => z.slug === slug);
const nachts = (n) => (n === 1 ? "1 Nacht" : `${n} Nächte`);
const altText = (credit, fallback) =>
  credit ? credit.titel.replace(/\.(jpe?g|png|tiff?)$/i, "").replace(/_/g, " ") : fallback;

const HERZ = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>`;

/* ------------------------------------------------------------------ */
/* Speicher                                                            */
/* ------------------------------------------------------------------ */

const store = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem("sommer27:" + key);
      return v === null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem("sommer27:" + key, JSON.stringify(value));
    } catch {
      /* privater Modus: dann eben ohne Speichern */
    }
  },
};

const favoriten = new Set(store.get("favoriten", []));

/* ------------------------------------------------------------------ */
/* Bilder                                                              */
/* ------------------------------------------------------------------ */

function heroPicture(slug, { eager = false, alt = "" } = {}) {
  const p = `img/${slug}`;
  return `<picture>
    <source media="(min-aspect-ratio: 1/1)" srcset="${p}/hero-l-1400.webp 1400w, ${p}/hero-l-2400.webp 2400w" sizes="100vw">
    <img src="${p}/hero-p-1080.webp" srcset="${p}/hero-p-720.webp 720w, ${p}/hero-p-1080.webp 1080w" sizes="100vw"
      width="1080" height="1920" alt="${esc(alt)}" decoding="async" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}>
  </picture>`;
}

const sichereUrl = (u) => (/^https?:\/\//i.test(u || "") ? u : null);

function creditZeile(c) {
  if (!c) return "";
  const lizenzUrl = sichereUrl(c.lizenz_url);
  const quelle = sichereUrl(c.quelle);
  const lizenz = lizenzUrl ? `<a href="${esc(lizenzUrl)}" target="_blank" rel="noopener">${esc(c.lizenz)}</a>` : esc(c.lizenz);
  const autor = quelle ? `<a href="${esc(quelle)}" target="_blank" rel="noopener">${esc(c.autor)}</a>` : esc(c.autor);
  return `Foto: ${autor}, ${lizenz}`;
}

/* ------------------------------------------------------------------ */
/* Aufbau: Intro, Ziele, Menü, Formular                                */
/* ------------------------------------------------------------------ */

function baueIntro() {
  const liste = $(".intro__list");
  const bg = $(".intro__bg");
  liste.innerHTML = ZIELE.map(
    (z, i) => `<li data-i="${i}"><a href="#${z.slug}">${esc(z.kurz)}</a></li>`,
  ).join("");
  bg.innerHTML = ZIELE.map(
    (z, i) => `<picture data-i="${i}">
      <source media="(min-aspect-ratio: 1/1)" srcset="img/${z.slug}/hero-l-1400.webp">
      <img src="img/${z.slug}/hero-p-720.webp" alt="" decoding="async" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}>
    </picture>`,
  ).join("");
}

function baueZiele() {
  const wrap = $(".ziele");
  wrap.innerHTML = ZIELE.map((z, i) => {
    const b = bilderVon(z.slug);
    return `<section class="ziel" id="${z.slug}" data-slug="${z.slug}" data-i="${i}" aria-labelledby="t-${z.slug}"
        style="--tief:${b.farben?.tief || "#111"};--hell:${b.farben?.hell || "#ddd"}">
      <div class="ziel__bild">${heroPicture(z.slug, { eager: i === 0, alt: z.name })}</div>
      <div class="ziel__text">
        <p class="ziel__land">${esc(z.land)}</p>
        <h2 class="ziel__name" id="t-${z.slug}"><span>${esc(z.kurz)}</span></h2>
        <p class="ziel__hook">${esc(z.hook)}</p>
        <ul class="fakten">${z.fakten
          .map((f) => `<li><span class="fakt__wert">${esc(f.wert)}</span><span class="fakt__text">${esc(f.text)}</span></li>`)
          .join("")}</ul>
        <div class="ziel__aktionen">
          <button class="btn btn--gelb" type="button" data-open="${z.slug}">Mehr sehen</button>
          <button class="btn btn--rund glass" type="button" data-herz="${z.slug}" aria-pressed="false" aria-label="${esc(z.kurz)} merken">${HERZ}</button>
        </div>
      </div>
    </section>`;
  }).join("");

  $(".progress").innerHTML = ZIELE.map(() => "<li></li>").join("");
}

function baueMenue() {
  $(".menu__liste").innerHTML = ZIELE.map((z) => {
    const [temp, flug, preis] = z.fakten;
    return `<li><a href="#${z.slug}" data-menu-link>
      <img src="img/${z.slug}/thumb-160.webp" alt="" width="64" height="64" loading="lazy">
      <span class="menu__text">
        <span class="menu__name">${esc(z.kurz)}</span>
        <span class="menu__meta">${esc(preis.wert)}, ${esc(temp.wert)}, ${esc(/\d\s*h$/.test(flug.wert) ? `${flug.wert} Flug` : flug.wert)}</span>
      </span>
      <span class="menu__herz" data-menu-herz="${z.slug}" aria-hidden="true">${HERZ}</span>
    </a></li>`;
  }).join("");

  $(".credits__liste").innerHTML = ZIELE.map((z) => {
    const b = bilderVon(z.slug);
    const eintraege = [b.hero, ...Object.values(b.bilder || {})].filter(Boolean);
    return `<section><h3>${esc(z.name)}</h3><ul>${eintraege
      .map((c) => `<li>${esc(altText(c, ""))}. ${creditZeile(c)}</li>`)
      .join("")}</ul></section>`;
  }).join("") + `<p class="credits__hinweis">Alle Fotos von Wikimedia Commons, zugeschnitten und verkleinert. Schrift: Archivo (SIL Open Font License).</p>`;

  $(".qr__url").textContent = CONFIG.url.replace(/^https?:\/\//, "");
}

function baueFormular() {
  $(".chips--ziele").innerHTML = ZIELE.map(
    (z) => `<label class="chip">
      <input type="checkbox" name="favoriten" value="${z.slug}">
      <span><img src="img/${z.slug}/thumb-160.webp" alt="" width="32" height="32" loading="lazy">${esc(z.kurz)}</span>
    </label>`,
  ).join("");

  const monate = [...new Set(WOCHEN.map((w) => w.monat))];
  $(".wochen").innerHTML = monate
    .map(
      (m) => `<div class="wochen__monat"><p class="wochen__titel">${m}</p>${WOCHEN.filter((w) => w.monat === m)
        .map(
          (w) => `<label class="woche"><input type="checkbox" name="wochen" value="${w.id}"><span>${esc(w.text)}</span></label>`,
        )
        .join("")}</div>`,
    )
    .join("");
}

// Jeder Name füllt die Zeile: kurze Namen werden riesig, lange passen gerade hinein.
function passeNamenAn() {
  const max = Math.min(innerHeight * 0.21, innerWidth > 900 ? 240 : 170);
  for (const h of $$(".ziel__name")) {
    const span = h.firstElementChild;
    h.style.fontSize = "100px";
    const breite = span.getBoundingClientRect().width;
    if (!breite) continue;
    const groesse = Math.max(48, Math.min(max, (100 * h.clientWidth) / breite));
    h.style.fontSize = `${Math.floor(groesse)}px`;
  }
}

/* ------------------------------------------------------------------ */
/* Favoriten                                                           */
/* ------------------------------------------------------------------ */

function zeigeFavoriten() {
  $$("[data-herz]").forEach((b) => b.setAttribute("aria-pressed", favoriten.has(b.dataset.herz)));
  $$("[data-menu-herz]").forEach((s) => s.classList.toggle("an", favoriten.has(s.dataset.menuHerz)));
  $$('.chips--ziele input').forEach((i) => (i.checked = favoriten.has(i.value)));
  const herz = $("[data-sheet-herz]");
  if (herz && aktuellesSheet) {
    const an = favoriten.has(aktuellesSheet);
    herz.setAttribute("aria-pressed", an);
    herz.querySelector("span").textContent = an ? "Gemerkt" : "Merken";
  }
  const zahl = $(".menu-btn__count");
  zahl.hidden = favoriten.size === 0;
  zahl.textContent = favoriten.size;
}

function toggleFavorit(slug, quelle) {
  const an = !favoriten.has(slug);
  if (an) favoriten.add(slug);
  else favoriten.delete(slug);
  store.set("favoriten", [...favoriten]);
  zeigeFavoriten();
  if (an) {
    navigator.vibrate?.(10);
    quelle?.classList.remove("pop");
    void quelle?.offsetWidth;
    quelle?.classList.add("pop");
    if (!store.get("toast-gesehen", false)) {
      store.set("toast-gesehen", true);
      toast("Gemerkt. Eintragen kannst du dich ganz unten.");
    }
  }
}

let toastTimer = 0;
function toast(text) {
  let el = $(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    document.body.append(el);
  }
  el.textContent = text;
  el.classList.add("an");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("an"), 3200);
}

/* ------------------------------------------------------------------ */
/* Intro: Namen und Fotos wechseln sich ab                             */
/* ------------------------------------------------------------------ */

function startIntro() {
  const namen = $$(".intro__list li");
  const fotos = $$(".intro__bg picture");
  let i = 0;
  let timer = 0;
  let sichtbar = true;

  const zeige = (n) => {
    i = n;
    namen.forEach((li, k) => li.classList.toggle("an", k === n));
    fotos.forEach((f, k) => f.classList.toggle("an", k === n));
  };
  const weiter = () => zeige((i + 1) % ZIELE.length);
  const starten = () => {
    clearInterval(timer);
    if (!reduceMotion.matches && sichtbar && !document.hidden) timer = setInterval(weiter, 2600);
  };

  zeige(0);
  namen.forEach((li, k) => {
    li.addEventListener("pointerenter", () => {
      zeige(k);
      clearInterval(timer);
    });
    li.addEventListener("pointerleave", starten);
    li.querySelector("a").addEventListener("focus", () => zeige(k));
  });
  new IntersectionObserver(([e]) => {
    sichtbar = e.isIntersecting;
    starten();
  }, { threshold: 0.3 }).observe($(".intro"));
  document.addEventListener("visibilitychange", starten);
  reduceMotion.addEventListener?.("change", starten);
  starten();
}

/* ------------------------------------------------------------------ */
/* Fortschritt und Theme je nach sichtbarem Abschnitt                  */
/* ------------------------------------------------------------------ */

function beobachteAbschnitte() {
  const theme = $('meta[name="theme-color"]');
  const punkte = $$(".progress li");
  const io = new IntersectionObserver(
    (eintraege) => {
      for (const e of eintraege) {
        if (!e.isIntersecting) continue;
        const el = e.target;
        if (el.classList.contains("ziel")) {
          const n = Number(el.dataset.i);
          root.dataset.ansicht = "ziel";
          punkte.forEach((p, k) => p.classList.toggle("an", k <= n));
          theme.content = getComputedStyle(el).getPropertyValue("--tief").trim() || "#000";
        } else if (el.classList.contains("mitmachen")) {
          root.dataset.ansicht = "mitmachen";
          theme.content = "#ffd84d";
        } else {
          root.dataset.ansicht = "intro";
          theme.content = "#000000";
        }
      }
    },
    // Zählt, welcher Abschnitt die Bildschirmmitte kreuzt; klappt auch beim langen Formular.
    { rootMargin: "-50% 0px -50% 0px", threshold: 0 },
  );
  $$(".intro, .ziel, .mitmachen").forEach((s) => io.observe(s));
}

/* ------------------------------------------------------------------ */
/* Detailansicht als Sheet mit Feder-Physik                            */
/* ------------------------------------------------------------------ */

const sheet = $(".sheet");
const scrim = $(".scrim");
const scroller = $(".sheet__scroll");
let aktuellesSheet = null;
let ausloeser = null;
let sheetY = 0;
let hoehe = 1;
let feder = null;
let zug = null;
let wegfahrGeschwindigkeit = 0;
let nachDemSchliessen = null;

function setzeY(y) {
  sheetY = y;
  sheet.style.transform = `translate3d(0, ${y}px, 0)`;
  scrim.style.opacity = String(Math.max(0, Math.min(1, 1 - y / hoehe)));
}

function sheetInhalt(slug) {
  const z = zielVon(slug);
  const b = bilderVon(slug);
  const summe = z.route.reduce((s, r) => s + r.naechte, 0);
  const highlights = z.highlights
    .map((h) => {
      const c = h.bild && b.bilder?.[h.bild];
      const p = `img/${slug}/${h.bild}`;
      return `<article class="hl${c ? "" : " hl--text"}">
        ${c ? `<figure class="hl__bild">
            <img src="${p}-900.webp" srcset="${p}-900.webp 900w, ${p}-1600.webp 1600w" sizes="(min-width: 760px) 760px, 100vw"
              width="1600" height="1067" alt="${esc(h.titel)}" loading="lazy" decoding="async">
            <figcaption>${creditZeile(c)}</figcaption>
          </figure>` : ""}
        <div class="hl__text"><h4>${esc(h.titel)}</h4><p>${esc(h.text)}</p></div>
      </article>`;
    })
    .join("");

  return `
    <header class="s-kopf">
      <div class="s-kopf__bild">
        <img src="img/${slug}/hero-l-1400.webp" srcset="img/${slug}/hero-l-1400.webp 1400w, img/${slug}/hero-l-2400.webp 2400w"
          sizes="(min-width: 760px) 760px, 100vw" width="1400" height="875" alt="${esc(z.name)}" decoding="async">
      </div>
      <div class="s-kopf__text">
        <p class="s-land">${esc(z.land)}</p>
        <h2 class="s-name" id="sheet-title" tabindex="-1">${esc(z.name)}</h2>
      </div>
    </header>
    <p class="s-intro">${esc(z.intro)}</p>
    <ul class="fakten fakten--sheet">${z.fakten
      .map((f) => `<li><span class="fakt__wert">${esc(f.wert)}</span><span class="fakt__text">${esc(f.text)}</span></li>`)
      .join("")}</ul>

    <h3 class="s-kapitel">Was dich erwartet</h3>
    ${highlights}

    <h3 class="s-kapitel">So könnte die Reise aussehen</h3>
    <ol class="route">${z.route
      .map((r) => `<li><p class="route__ort">${esc(r.ort)} <span>${nachts(r.naechte)}</span></p><p class="route__was">${esc(r.was)}</p></li>`)
      .join("")}</ol>
    <p class="route__summe">Zusammen ${summe} Nächte. Alles ein Vorschlag, wir passen es gemeinsam an.</p>

    <h3 class="s-kapitel">Gut zu wissen</h3>
    <dl class="wissen">${z.wissen.map((w) => `<div><dt>${esc(w.titel)}</dt><dd>${esc(w.text)}</dd></div>`).join("")}</dl>
    <p class="beste"><span>Beste Zeit</span>${esc(z.beste)}</p>
    <p class="s-credit">Titelbild: ${creditZeile(b.hero)}</p>
  `;
}

function oeffneSheet(slug, trigger) {
  const z = zielVon(slug);
  if (!z) return;
  const i = ZIELE.indexOf(z);
  const naechstes = ZIELE[i + 1];
  aktuellesSheet = slug;
  ausloeser = trigger || null;
  const b = bilderVon(slug);
  sheet.style.setProperty("--tief", b.farben?.tief || "#111");
  sheet.style.setProperty("--hell", b.farben?.hell || "#ddd");
  scroller.innerHTML = sheetInhalt(slug);
  const weiter = $("[data-sheet-weiter]");
  weiter.textContent = naechstes ? `Weiter: ${naechstes.kurz}` : "Jetzt eintragen";
  weiter.dataset.ziel = naechstes ? naechstes.slug : "mitmachen";
  zeigeFavoriten();

  sheet.hidden = false;
  scrim.hidden = false;
  root.classList.add("sheet-offen");
  scroller.scrollTop = 0;
  hoehe = sheet.offsetHeight;
  history.pushState({ sheet: slug }, "");

  feder?.stop();
  if (reduceMotion.matches) {
    setzeY(0);
  } else {
    setzeY(hoehe);
    feder = animateSpring({ from: hoehe, to: 0, response: 0.42, damping: 1, onUpdate: setzeY });
  }
  $("#sheet-title").focus({ preventScroll: true });
}

// Schließen läuft immer über die Browser-History, damit auch die Zurück-Taste das Sheet schließt.
function schliesseSheet(velocity = 0, danach = null) {
  if (sheet.hidden) return;
  wegfahrGeschwindigkeit = velocity;
  nachDemSchliessen = danach;
  if (history.state?.sheet) history.back();
  else animiereZu();
}

function animiereZu() {
  feder?.stop();
  const fertig = () => {
    sheet.hidden = true;
    scrim.hidden = true;
    root.classList.remove("sheet-offen");
    const danach = nachDemSchliessen;
    nachDemSchliessen = null;
    aktuellesSheet = null;
    if (danach) danach();
    else ausloeser?.focus({ preventScroll: true });
  };
  if (reduceMotion.matches) {
    setzeY(hoehe);
    fertig();
    return;
  }
  feder = animateSpring({
    from: sheetY,
    to: hoehe + 40,
    velocity: wegfahrGeschwindigkeit,
    response: 0.34,
    damping: 1,
    onUpdate: setzeY,
    onDone: fertig,
  });
  wegfahrGeschwindigkeit = 0;
}

window.addEventListener("popstate", () => {
  if (!sheet.hidden) animiereZu();
});

function zugStart(y, t) {
  feder?.stop();
  zug = { start: y, sheetStart: sheetY, proben: [{ y, t }] };
  sheet.classList.add("zieht");
}

function zugBewegung(y, t) {
  const roh = zug.sheetStart + (y - zug.start);
  setzeY(roh < 0 ? -rubberband(-roh, hoehe) : roh);
  zug.proben.push({ y, t });
  while (zug.proben.length > 2 && t - zug.proben[0].t > 100) zug.proben.shift();
}

function zugEnde() {
  const p = zug.proben;
  const erste = p[0];
  const letzte = p[p.length - 1];
  const dt = (letzte.t - erste.t) / 1000;
  const v = dt > 0 ? (letzte.y - erste.y) / dt : 0;
  zug = null;
  sheet.classList.remove("zieht");
  if (sheetY + project(v) > hoehe * 0.4) {
    schliesseSheet(v);
  } else {
    feder = animateSpring({ from: sheetY, to: 0, velocity: v, response: 0.36, damping: 0.85, onUpdate: setzeY });
  }
}

function sheetGesten() {
  const griff = $(".sheet__grab");
  griff.addEventListener("pointerdown", (e) => {
    griff.setPointerCapture(e.pointerId);
    zugStart(e.clientY, e.timeStamp);
  });
  griff.addEventListener("pointermove", (e) => zug && zugBewegung(e.clientY, e.timeStamp));
  const ende = () => zug && zugEnde();
  griff.addEventListener("pointerup", ende);
  griff.addEventListener("pointercancel", ende);

  // Ganz oben im Inhalt nach unten ziehen = Sheet nach unten ziehen.
  let beruehrung = null;
  scroller.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      beruehrung = { x: t.clientX, y: t.clientY, oben: scroller.scrollTop <= 0, entschieden: false, zieht: false };
    },
    { passive: true },
  );
  scroller.addEventListener(
    "touchmove",
    (e) => {
      if (!beruehrung) return;
      const t = e.touches[0];
      const dx = t.clientX - beruehrung.x;
      const dy = t.clientY - beruehrung.y;
      if (!beruehrung.entschieden) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        beruehrung.entschieden = true;
        beruehrung.zieht = beruehrung.oben && dy > 0 && Math.abs(dy) > Math.abs(dx);
        if (beruehrung.zieht) zugStart(t.clientY, e.timeStamp);
      }
      if (beruehrung.zieht) {
        e.preventDefault();
        zugBewegung(t.clientY, e.timeStamp);
      }
    },
    { passive: false },
  );
  const touchEnde = () => {
    if (beruehrung?.zieht && zug) zugEnde();
    beruehrung = null;
  };
  scroller.addEventListener("touchend", touchEnde);
  scroller.addEventListener("touchcancel", touchEnde);

  scrim.addEventListener("click", () => schliesseSheet());
  $(".sheet__close").addEventListener("click", () => schliesseSheet());
  $("[data-sheet-herz]").addEventListener("click", (e) => aktuellesSheet && toggleFavorit(aktuellesSheet, e.currentTarget));
  $("[data-sheet-weiter]").addEventListener("click", (e) => {
    const ziel = e.currentTarget.dataset.ziel;
    schliesseSheet(0, () => document.getElementById(ziel)?.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth" }));
  });

  sheet.addEventListener("keydown", (e) => {
    if (e.key === "Escape") schliesseSheet();
    if (e.key === "Tab") fokusFalle(e, sheet);
  });
  window.addEventListener("resize", () => {
    if (!sheet.hidden) hoehe = sheet.offsetHeight;
  });
}

function fokusFalle(e, container) {
  const fokusierbar = $$('a[href], button:not([disabled]), input, textarea, [tabindex="0"]', container).filter(
    (el) => el.offsetParent !== null,
  );
  if (!fokusierbar.length) return;
  const erstes = fokusierbar[0];
  const letztes = fokusierbar[fokusierbar.length - 1];
  if (e.shiftKey && document.activeElement === erstes) {
    e.preventDefault();
    letztes.focus();
  } else if (!e.shiftKey && document.activeElement === letztes) {
    e.preventDefault();
    erstes.focus();
  }
}

/* ------------------------------------------------------------------ */
/* Overlays: Menü, QR-Code, Fotonachweise                              */
/* ------------------------------------------------------------------ */

let offenesOverlay = null;
let overlayAusloeser = null;

function oeffneOverlay(el, trigger) {
  if (offenesOverlay) schliesseOverlay(false);
  offenesOverlay = el;
  overlayAusloeser = trigger;
  el.hidden = false;
  root.classList.add("overlay-offen");
  requestAnimationFrame(() => el.classList.add("offen"));
  $(".overlay__close", el).focus({ preventScroll: true });
}

function schliesseOverlay(fokusZurueck = true) {
  const el = offenesOverlay;
  if (!el) return;
  offenesOverlay = null;
  el.classList.remove("offen");
  root.classList.remove("overlay-offen");
  const weg = () => (el.hidden = true);
  if (reduceMotion.matches) weg();
  else setTimeout(weg, 220);
  if (fokusZurueck) overlayAusloeser?.focus({ preventScroll: true });
}

function overlays() {
  const menu = $(".menu");
  const qr = $(".qr");
  const credits = $(".credits");
  $(".menu-btn").addEventListener("click", (e) => oeffneOverlay(menu, e.currentTarget));
  $("[data-qr]").addEventListener("click", (e) => oeffneOverlay(qr, $(".menu-btn")));
  $("[data-credits]").addEventListener("click", (e) => oeffneOverlay(credits, e.currentTarget));
  $$(".overlay__close").forEach((b) => b.addEventListener("click", () => schliesseOverlay()));
  $$(".overlay").forEach((o) =>
    o.addEventListener("keydown", (e) => {
      if (e.key === "Escape") schliesseOverlay();
      if (e.key === "Tab") fokusFalle(e, o);
    }),
  );
  menu.addEventListener("click", (e) => {
    const link = e.target.closest("[data-menu-link]");
    if (!link) return;
    e.preventDefault();
    const ziel = document.querySelector(link.getAttribute("href"));
    schliesseOverlay(false);
    ziel?.scrollIntoView({ behavior: "auto" });
  });
}

/* ------------------------------------------------------------------ */
/* Formular                                                            */
/* ------------------------------------------------------------------ */

function formular() {
  const form = $(".form");
  const danke = $(".danke");
  const status = $(".form__status");
  const knopf = $('button[type="submit"]', form);
  const gespeichert = store.get("antwort", null);

  // Gespeicherte Antwort wiederherstellen.
  if (gespeichert) {
    form.name.value = gespeichert.name || "";
    form.kommentar.value = gespeichert.kommentar || "";
    form.unsicher.checked = !!gespeichert.unsicher;
    $$('input[name="wochen"]', form).forEach((i) => (i.checked = (gespeichert.wochenIds || []).includes(i.value)));
    $$('input[name="dauer"]', form).forEach((i) => (i.checked = i.value === gespeichert.dauer));
    if (gespeichert.gesendet) zeigeDanke(gespeichert.name);
  }

  $(".chips--ziele").addEventListener("change", (e) => {
    const i = e.target.closest('input[name="favoriten"]');
    if (i && i.checked !== favoriten.has(i.value)) toggleFavorit(i.value);
  });

  form.name.addEventListener("input", () => {
    form.name.removeAttribute("aria-invalid");
    $("#name-fehler").hidden = true;
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = form.name.value.trim();
    if (!name) {
      form.name.setAttribute("aria-invalid", "true");
      form.name.setAttribute("aria-describedby", "name-fehler");
      $("#name-fehler").hidden = false;
      form.name.focus();
      return;
    }
    const wochenIds = $$('input[name="wochen"]:checked', form).map((i) => i.value);
    const antwort = {
      id: store.get("id", null) || neueId(),
      name,
      favoriten: ZIELE.filter((z) => favoriten.has(z.slug)).map((z) => z.kurz),
      wochen: WOCHEN.filter((w) => wochenIds.includes(w.id)).map((w) => w.text),
      wochenIds,
      unsicher: form.unsicher.checked,
      dauer: $('input[name="dauer"]:checked', form)?.value || "",
      kommentar: form.kommentar.value.trim(),
    };
    store.set("id", antwort.id);
    store.set("antwort", { ...antwort, gesendet: false });

    if (!CONFIG.endpoint) {
      status.textContent = "Fast fertig: Das Eintragen wird gerade eingerichtet. Deine Antwort ist hier gespeichert, probier es bitte später nochmal.";
      return;
    }

    knopf.disabled = true;
    knopf.textContent = "Wird gesendet …";
    status.textContent = "";
    try {
      await sende(antwort);
      store.set("antwort", { ...antwort, gesendet: true });
      zeigeDanke(name);
    } catch {
      status.textContent = "Hat nicht geklappt. Hast du Netz? Probier es nochmal.";
    } finally {
      knopf.disabled = false;
      knopf.textContent = "Abschicken";
    }
  });

  $("[data-aendern]").addEventListener("click", () => {
    danke.hidden = true;
    form.hidden = false;
    form.name.focus();
  });

  function zeigeDanke(name) {
    form.hidden = true;
    danke.hidden = false;
    $(".danke__title").textContent = `Danke, ${name}!`;
    danke.focus({ preventScroll: true });
  }
}

function neueId() {
  return crypto.randomUUID?.() || String(Date.now()) + Math.random().toString(16).slice(2);
}

async function sende(antwort) {
  const body = JSON.stringify(antwort);
  try {
    // text/plain vermeidet den CORS-Preflight, den Apps Script nicht beantwortet.
    const res = await fetch(CONFIG.endpoint, { method: "POST", body, redirect: "follow" });
    const json = await res.json();
    if (!json.ok) throw new Error(json.fehler || "Fehler");
  } catch (err) {
    if (err instanceof TypeError) {
      // Antwort nicht lesbar (CORS): blind senden. Doppelte Einträge verhindert die ID im Sheet.
      await fetch(CONFIG.endpoint, { method: "POST", body, mode: "no-cors" });
      return;
    }
    throw err;
  }
}

/* ------------------------------------------------------------------ */
/* Start                                                               */
/* ------------------------------------------------------------------ */

function klicks() {
  document.addEventListener("click", (e) => {
    const herz = e.target.closest("[data-herz]");
    if (herz) return toggleFavorit(herz.dataset.herz, herz);
    const auf = e.target.closest("[data-open]");
    if (auf) return oeffneSheet(auf.dataset.open, auf);
    // Tippen aufs Foto öffnet ebenfalls die Details.
    const ziel = e.target.closest(".ziel");
    if (ziel && !e.target.closest("a, button")) oeffneSheet(ziel.dataset.slug, $("[data-open]", ziel));
  });
}

baueIntro();
baueZiele();
baueMenue();
baueFormular();
passeNamenAn();
document.fonts?.ready.then(passeNamenAn);
let namenTimer = 0;
window.addEventListener("resize", () => {
  clearTimeout(namenTimer);
  namenTimer = setTimeout(passeNamenAn, 120);
});
zeigeFavoriten();
startIntro();
beobachteAbschnitte();
sheetGesten();
overlays();
formular();
klicks();
