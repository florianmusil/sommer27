import { ZIELE, WOCHEN } from "./content.js?v=20261203222003";
import { BILDER } from "./bilder.js?v=20261203222003";
import { CONFIG } from "./config.js?v=20261203222003";
import { animateSpring, project, rubberband } from "./spring.js?v=20261203222003";

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const root = document.documentElement;
const deck = $(".deck");
let aktuellerAbschnitt = null;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const normName = (s) => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");

const NBSP = "\u00A0";
const WJ = "\u2060";
const MONATE =
  "Jänner|Januar|Jan\\.|Februar|Feb\\.|März|April|Apr\\.|Mai|Juni|Juli|August|Aug\\.|September|Sept\\.|Oktober|Okt\\.|November|Nov\\.|Dezember|Dez\\.";
const EINHEITEN =
  "h|km|m|min|Std\\.|Min\\.|Sek\\.|Uhr|Grad|Metern?|Kilometern?|Stunden?|Minuten?|Tag(?:e|en)?|Nacht|Nächten?|Wochen?|Monat(?:e|en)?|Jahr(?:e|en)?|Umstiege?|Regentag(?:e|en)?|Person(?:en)?|Favorit(?:en)?|Ideen?|Ziele?|Euro|Dollar|CHF|USD|SGD|CAD|AUD|EUR";

const RE_ABK = /(^|[^A-Za-zÄÖÜäöüß])(z\.\s+B\.|u\.\s+a\.|d\.\s+h\.|v\.\s+a\.)/gi;
const RE_NR = /(^|[^A-Za-zÄÖÜäöüß])(Nr\.|inkl\.)\s+(?=\S)/gi;
const RE_SPANNE = /(\d\.?)–(\d)/g;
const RE_STRICH = /\s+–\s+/g;
const RE_DATUM = new RegExp(`(\\d+\\.)\\s+(${MONATE}|bis(?![A-Za-zÄÖÜäöüß]))`, "g");
const RE_JAHR = new RegExp(`(^|[^A-Za-zÄÖÜäöüß])(Sommer|Ende|Anfang|Mitte|${MONATE})\\s+(20\\d{2})(?!\\d)`, "g");
const RE_BIS_ZU = /(^|[^A-Za-zÄÖÜäöüß])(bis)\s+(zu)\s+(\d)/gi;
const RE_PRAEFIX = /(^|[^A-Za-zÄÖÜäöüß])(ca\.|ab|um|rund|am|bis)\s+(\d)/gi;
const RE_SYMBOL = /(\d)\s+(€|%|°C?)(?![A-Za-zÄÖÜäöüß])/g;
const RE_EINHEIT = new RegExp(`(\\d)\\s+(${EINHEITEN})(?![A-Za-zÄÖÜäöüß])`, "g");

const typo = (s) =>
  String(s ?? "")
    .replace(RE_ABK, (_, p, m) => p + m.replace(/\s+/g, NBSP))
    .replace(RE_NR, `$1$2${NBSP}`)
    .replace(RE_SPANNE, `$1–${WJ}$2`)
    .replace(RE_STRICH, `${NBSP}– `)
    .replace(RE_DATUM, `$1${NBSP}$2`)
    .replace(RE_JAHR, `$1$2${NBSP}$3`)
    .replace(RE_BIS_ZU, `$1$2 $3${NBSP}$4`)
    .replace(RE_PRAEFIX, `$1$2${NBSP}$3`)
    .replace(RE_SYMBOL, `$1${NBSP}$2`)
    .replace(RE_EINHEIT, `$1${NBSP}$2`);

const txt = (s) => esc(typo(s));

const bilderVon = (slug) => BILDER[slug] || { bilder: {}, farben: {} };
const zielVon = (slug) => ZIELE.find((z) => z.slug === slug);
const nachts = (n) => (n === 1 ? `1${NBSP}Nacht` : `${n}${NBSP}Nächte`);
const altText = (credit, fallback) =>
  credit ? credit.titel.replace(/\.(jpe?g|png|tiff?)$/i, "").replace(/_/g, " ") : fallback;

const HERZ = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>`;
const CHECK_SVG = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8.4 6.5 11.6 12.8 4.8"/></svg>`;
const WELLE_SVG = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8c1.5-2 3.2-2 5 0s3.5 2 5 0"/></svg>`;
const KREUZ_SVG = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6"/></svg>`;
const STERN_SVG = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.1l1.75 3.6 3.97.56-2.88 2.79.69 3.95L8 11.12 4.47 13l.69-3.95-2.88-2.79 3.97-.56z"/></svg>`;

const STATUS_ICON = {
  gut: CHECK_SVG,
  ok: WELLE_SVG,
  nein: KREUZ_SVG,
};

const STATUS_TEXT = {
  gut: "Ja, passt",
  ok: "Eher ungern, notfalls ok",
  nein: "Geht nicht",
};

const WOCHENTAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const MONATSNAMEN = { 6: "Juni", 7: "Juli", 8: "August", 9: "Sept." };

/* ------------------------------------------------------------------ */
/* Kalenderdaten: 28. Juni bis 5. September 2027 (70 Tage, KW 26–35)   */
/* ------------------------------------------------------------------ */

function erzeugeSommertage() {
  const start = Date.UTC(2027, 5, 28); // Mo, 28.06.2027 = Beginn KW 26
  const ende = Date.UTC(2027, 8, 5);   // So, 05.09.2027 = Ende KW 35
  const liste = [];
  let index = 0;
  for (let ms = start; ms <= ende; ms += 86400000) {
    const d = new Date(ms);
    const jahr = d.getUTCFullYear();
    const monat = d.getUTCMonth() + 1;
    const tag = d.getUTCDate();
    const wt = (d.getUTCDay() + 6) % 7; // 0 = Mo ... 6 = So
    const kw = 26 + Math.floor(index / 7);
    const anzeigeMonat = kw <= 30 ? 7 : 8; // KW 26–30 im Juli-Block, KW 31–35 im August-Block (keine Lücken)
    const rand = monat !== anzeigeMonat;
    const iso = `${jahr}-${String(monat).padStart(2, "0")}-${String(tag).padStart(2, "0")}`;
    liste.push({
      iso,
      monat,
      tag,
      wt,
      kw,
      rand,
      anzeigeMonat,
      kurz: `${tag}.${NBSP}${MONATSNAMEN[monat]}`,
    });
    index++;
  }
  return liste;
}

const ALLE_TAGE = erzeugeSommertage();
const TAG_MAP = new Map(ALLE_TAGE.map((t) => [t.iso, t]));

/* ------------------------------------------------------------------ */
/* Speicher                                                            */
/* ------------------------------------------------------------------ */

const store = {
  aktiv: (() => {
    try {
      localStorage.setItem("sommer27:_t", "1");
      localStorage.removeItem("sommer27:_t");
      return true;
    } catch {
      return false;
    }
  })(),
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

let sitzungsGeraeteId = null;

function holeGeraeteId() {
  if (sitzungsGeraeteId) return sitzungsGeraeteId;
  let id = store.get("geraeteId", null);
  if (!id) {
    id = neueId();
    store.set("geraeteId", id);
  }
  sitzungsGeraeteId = id;
  return id;
}

function ladeAntwortIds() {
  const map = store.get("antwortIds", null);
  if (map && typeof map === "object" && !Array.isArray(map)) return { ...map };
  const migriert = {};
  const altId = store.get("id", null);
  const altName = store.get("idName", null) || (store.get("antwort", null)?.name ? normName(store.get("antwort", null).name) : null);
  if (altId && altName) {
    migriert[altName] = altId;
    store.set("antwortIds", migriert);
  }
  return migriert;
}

function speichereAntwortIds(map) {
  store.set("antwortIds", map);
}

function lokaleIsoZeit() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? "+" : "-";
  const abs = Math.abs(off);
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  );
}

function ermittleGeraetKurz() {
  const ua = navigator.userAgent || "";
  const os = /iPhone/i.test(ua)
    ? "iPhone"
    : /iPad/i.test(ua)
      ? "iPad"
      : /Android/i.test(ua)
        ? "Android"
        : /Macintosh|Mac OS/i.test(ua)
          ? "Mac"
          : /Windows/i.test(ua)
            ? "Windows"
            : /Linux/i.test(ua)
              ? "Linux"
              : "Gerät";
  const app = /WhatsApp/i.test(ua)
    ? "WhatsApp"
    : /Instagram/i.test(ua)
      ? "Instagram"
      : /FBAN|FBAV/i.test(ua)
        ? "Facebook"
        : /Edg/i.test(ua)
          ? "Edge"
          : /Firefox|FxiOS/i.test(ua)
            ? "Firefox"
            : /Chrome|CriOS/i.test(ua)
              ? "Chrome"
              : /Safari/i.test(ua)
                ? "Safari"
                : "Browser";
  return `${os} · ${app} · ${Math.round(innerWidth)}×${Math.round(innerHeight)}`;
}

const favoriten = new Set(store.get("favoriten", []).filter((s) => zielVon(s)));
let topFavorit = store.get("topFavorit", null);
if (topFavorit && !favoriten.has(topFavorit)) topFavorit = null;
let toastGesehen = store.get("toast-gesehen", false);

function ladeTage() {
  const roh = store.get("tage", null);
  const sauber = {};
  if (roh && typeof roh === "object") {
    for (const [iso, wert] of Object.entries(roh)) {
      if (TAG_MAP.has(iso) && (wert === "gut" || wert === "ok" || wert === "nein")) {
        sauber[iso] = wert;
      }
    }
    return sauber;
  }
  const alt = store.get("antwort", null);
  if (alt && Array.isArray(alt.wochenIds)) {
    for (const wocheId of alt.wochenIds) {
      const idx = ALLE_TAGE.findIndex((t) => t.iso === wocheId);
      if (idx >= 0) {
        for (let k = 0; k < 7 && idx + k < ALLE_TAGE.length; k++) {
          sauber[ALLE_TAGE[idx + k].iso] = "gut";
        }
      }
    }
  }
  return sauber;
}

let tageStatus = ladeTage();
let kalenderBasis = store.get("kalenderBasis", null);
if (!kalenderBasis && Object.keys(tageStatus).length > 0) {
  kalenderBasis = "selbst";
}
let auswahl = { start: null, ende: null };

function speichereTage() {
  store.set("tage", tageStatus);
}

function speichereBasis() {
  store.set("kalenderBasis", kalenderBasis);
}

/* ------------------------------------------------------------------ */
/* Bilder                                                              */
/* ------------------------------------------------------------------ */

// Alle Folien liegen übereinander. Der Browser hält deshalb jedes Bild für sichtbar und würde alle
// gleichzeitig laden. Darum bekommen spätere Bilder ihre Adresse erst als data-Attribut:
// aktiviereBilder() lädt sie, sobald ihre Folie in die Nähe kommt oder die Startfotos fertig sind.
function heroPicture(slug, { eager = false, alt = "" } = {}) {
  const p = `img/${slug}`;
  const q = eager ? "" : "data-";
  return `<picture>
    <source media="(min-aspect-ratio: 1/1)" ${q}srcset="${p}/hero-l-1400.webp 1400w, ${p}/hero-l-2400.webp 2400w" sizes="100vw">
    <img ${q}src="${p}/hero-p-1080.webp" ${q}srcset="${p}/hero-p-720.webp 720w, ${p}/hero-p-1080.webp 1080w" sizes="100vw"
      width="1080" height="1920" alt="${esc(alt)}" decoding="async" ${eager ? 'fetchpriority="high"' : ""}>
  </picture>`;
}

function aktiviereBilder(wurzel) {
  if (!wurzel) return;
  $$("[data-srcset]", wurzel).forEach((el) => {
    el.srcset = el.dataset.srcset;
    el.removeAttribute("data-srcset");
  });
  $$("img[data-src]", wurzel).forEach((el) => {
    el.src = el.dataset.src;
    el.removeAttribute("data-src");
  });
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
  // Dieselben Bilddateien wie auf den Zielfolien (scharf auf Handy und großem Bildschirm, nur einmal
  // geladen). Nur das erste Foto lädt sofort, die übrigen holt startIntro() der Reihe nach.
  bg.innerHTML = ZIELE.map((z, i) => {
    const p = `img/${z.slug}`;
    const q = i === 0 ? "" : "data-";
    return `<picture data-i="${i}">
      <source media="(min-aspect-ratio: 1/1)" ${q}srcset="${p}/hero-l-1400.webp 1400w, ${p}/hero-l-2400.webp 2400w" sizes="100vw">
      <img ${q}src="${p}/hero-p-1080.webp" ${q}srcset="${p}/hero-p-720.webp 720w, ${p}/hero-p-1080.webp 1080w" sizes="100vw"
        alt="" decoding="async" ${i === 0 ? 'fetchpriority="high"' : ""}>
    </picture>`;
  }).join("");
}

function baueZiele() {
  const wrap = $(".ziele");
  wrap.innerHTML = ZIELE.map((z, i) => {
    const b = bilderVon(z.slug);
    return `<section class="ziel" id="${z.slug}" data-slug="${z.slug}" data-i="${i}" aria-labelledby="t-${z.slug}"
        style="--tief:${b.farben?.tief || "#111"};--hell:${b.farben?.hell || "#ddd"}">
      <div class="ziel__bild">${heroPicture(z.slug, { eager: i === 0, alt: z.name })}</div>
      <div class="ziel__text">
        <p class="ziel__land">${txt(z.land)}</p>
        <h2 class="ziel__name" id="t-${z.slug}" data-open="${z.slug}"><span>${txt(z.kurz)}</span></h2>
        <p class="ziel__hook">${txt(z.hook)}</p>
        <ul class="fakten">${z.fakten
          .map((f) => `<li><span class="fakt__wert">${txt(f.wert)}</span><span class="fakt__text">${txt(f.text)}</span></li>`)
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
    const b = bilderVon(z.slug);
    return `<li class="menu__item" data-menu-item="${z.slug}" style="--tief:${b.farben?.tief || "#161616"}">
      <a class="menu__link" href="#${z.slug}" data-menu-link>
        <picture class="menu__bild">
          <source media="(min-width: 760px)" srcset="img/${z.slug}/hero-l-1400.webp">
          <img src="img/${z.slug}/thumb-160.webp" alt="" width="160" height="160" loading="lazy" decoding="async">
        </picture>
        <span class="menu__text">
          <span class="menu__name">${txt(z.kurz)}</span>
          <span class="menu__meta">${txt(preis.wert)} · ${txt(temp.wert)} · ${txt(flug.wert)}</span>
        </span>
      </a>
      <button class="menu__herz" type="button" data-menu-herz="${z.slug}" aria-pressed="false" aria-label="${esc(z.kurz)} merken">${HERZ}</button>
    </li>`;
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

function baueMonatsWochen(monatNr) {
  const tage = ALLE_TAGE.filter((t) => t.anzeigeMonat === monatNr);
  const wochenGruppen = new Map();
  for (const t of tage) {
    if (!wochenGruppen.has(t.kw)) wochenGruppen.set(t.kw, []);
    wochenGruppen.get(t.kw).push(t);
  }

  return [...wochenGruppen.entries()]
    .map(([, zeile]) => {
      const tageHtml = zeile
        .map((zelle) => {
          const klassen = ["tag"];
          if (zelle.wt >= 5) klassen.push("tag--we");
          if (zelle.rand) klassen.push("tag--rand");
          return `<button class="${klassen.join(" ")}" type="button" data-tag="${zelle.iso}">
            <span class="tag__zahl">${zelle.rand ? `${zelle.tag}.${zelle.monat}.` : zelle.tag}</span>
            <span class="tag__zeichen" aria-hidden="true"></span>
          </button>`;
        })
        .join("");

      return `<div class="wochen-zeile">${tageHtml}</div>`;
    })
    .join("");
}

function baueFormular() {
  $(".fav-grid").innerHTML = ZIELE.map((z) => {
    const [temp, , preis] = z.fakten;
    const b = bilderVon(z.slug);
    return `<div class="ziel-kachel" data-fav-karte="${z.slug}" style="--tief:${b.farben?.tief || "#1d2420"}">
      <button class="ziel-kachel__haupt" type="button" data-fav-toggle="${z.slug}" aria-pressed="false">
        <img class="ziel-kachel__bild" data-src="img/${z.slug}/hero-l-1400.webp" alt="" width="560" height="350" decoding="async">
        <span class="ziel-kachel__check" aria-hidden="true">${HERZ}</span>
        <span class="ziel-kachel__unten">
          <span class="ziel-kachel__name">${txt(z.kurz)}</span>
          <span class="ziel-kachel__meta">${txt(preis.wert)} · ${txt(temp.wert)}</span>
        </span>
      </button>
      <button class="ziel-kachel__top" type="button" data-fav-top="${z.slug}" aria-pressed="false" aria-label="${esc(z.kurz)} als Nummer 1 markieren" hidden>
        ${STERN_SVG}
        <span class="ziel-kachel__top-text">Nr.${NBSP}1?</span>
      </button>
    </div>`;
  }).join("");

  const monatsKonfig = [
    { nr: 7, name: "Juli", titel: `Juli${NBSP}2027` },
    { nr: 8, name: "August", titel: `August${NBSP}2027` },
  ];

  $(".kalender").innerHTML = monatsKonfig
    .map(
      (m) => `<div class="monat">
        <div class="monat__kopf">
          <p class="monat__titel">${m.titel}</p>
          <button class="monat__aktion" type="button" data-monat-waehlen="${m.nr}">Ganzen ${m.name} wählen</button>
        </div>
        <div class="monat__wochentage" aria-hidden="true">
          ${WOCHENTAGE.map((w) => `<span>${w}</span>`).join("")}
        </div>
        <div class="monat__wochen">${baueMonatsWochen(m.nr)}</div>
      </div>`,
    )
    .join("");
}

// Jeder Name füllt die Zeile: kurze Namen werden riesig, lange passen gerade hinein.
function passeNamenAn() {
  const max = Math.min((deck?.clientHeight || innerHeight) * 0.21, innerWidth > 900 ? 220 : 170);
  const namen = $$(".ziel__name");
  for (const h of namen) h.style.fontSize = "100px";
  const groessen = namen.map((h) => {
    const span = h.firstElementChild;
    const containerBreite = h.parentElement?.clientWidth
      ? h.parentElement.clientWidth - parseFloat(getComputedStyle(h.parentElement).paddingLeft) * 2
      : innerWidth - 44;
    const breite = span.getBoundingClientRect().width;
    if (!breite) return null;
    return Math.max(48, Math.min(max, (100 * containerBreite) / breite));
  });
  namen.forEach((h, i) => {
    if (groessen[i] !== null) h.style.fontSize = `${Math.floor(groessen[i])}px`;
  });
}

/* ------------------------------------------------------------------ */
/* Favoriten & Nr. 1                                                   */
/* ------------------------------------------------------------------ */

function zeigeFavoriten() {
  if (topFavorit && !favoriten.has(topFavorit)) {
    topFavorit = null;
    store.set("topFavorit", null);
  }

  $$("[data-herz]").forEach((b) => b.setAttribute("aria-pressed", favoriten.has(b.dataset.herz)));
  $$("[data-menu-herz]").forEach((btn) => {
    const slug = btn.dataset.menuHerz;
    const an = favoriten.has(slug);
    const name = zielVon(slug)?.kurz || "";
    btn.setAttribute("aria-pressed", an);
    btn.setAttribute("aria-label", an ? `${name} nicht mehr merken` : `${name} merken`);
    btn.closest("[data-menu-item]")?.classList.toggle("ist-fav", an);
  });

  const menuStatus = $("#menu-status");
  if (menuStatus) {
    menuStatus.classList.toggle("hat-auswahl", favoriten.size > 0);
    menuStatus.textContent = typo(
      favoriten.size > 0 ? `${favoriten.size} von ${ZIELE.length} gemerkt` : `${ZIELE.length} Ideen`,
    );
  }

  const menuEintragen = $(".menu__eintragen");
  if (menuEintragen) {
    menuEintragen.textContent = favoriten.size > 0 ? `Eintragen (${favoriten.size})` : "Eintragen";
  }

  $$("[data-fav-karte]").forEach((karte) => {
    const slug = karte.dataset.favKarte;
    const istFav = favoriten.has(slug);
    const istTop = topFavorit === slug;
    karte.classList.toggle("ist-fav", istFav);
    karte.classList.toggle("ist-top", istTop);

    const haupt = $("[data-fav-toggle]", karte);
    haupt.setAttribute("aria-pressed", istFav);
    $(".ziel-kachel__check", haupt).innerHTML = istFav ? CHECK_SVG : HERZ;

    const topBtn = $("[data-fav-top]", karte);
    topBtn.hidden = !istFav;
    topBtn.setAttribute("aria-pressed", istTop);
    $(".ziel-kachel__top-text", topBtn).textContent = istTop ? `Meine Nr.${NBSP}1` : `Nr.${NBSP}1?`;
  });

  const favText = $("#fav-zusammenfassung");
  if (favText) {
    favText.classList.toggle("hat-auswahl", favoriten.size > 0);
    if (favoriten.size === 0) {
      favText.textContent = "Noch keines ausgewählt";
    } else {
      const topName = topFavorit ? zielVon(topFavorit)?.kurz : null;
      const anzahlWort = favoriten.size === 1 ? `1${NBSP}Favorit` : `${favoriten.size}${NBSP}Favoriten`;
      favText.textContent = typo(topName ? `${anzahlWort} · Nr. 1: ${topName}` : anzahlWort);
    }
  }

  const herz = $("[data-sheet-herz]");
  if (herz && aktuellesSheet) {
    const an = favoriten.has(aktuellesSheet);
    herz.setAttribute("aria-pressed", an);
    herz.querySelector("span").textContent = an ? "Gemerkt" : "Merken";
  }

  const zahl = $(".menu-btn__count");
  zahl.hidden = favoriten.size === 0;
  zahl.textContent = favoriten.size;

  const menuBtn = $(".menu-btn");
  if (menuBtn) {
    menuBtn.setAttribute(
      "aria-label",
      favoriten.size > 0 ? `Alle Ziele (${favoriten.size} gemerkt)` : "Alle Ziele",
    );
  }

  const pill = $(".eintragen-pill");
  if (pill) {
    pill.hidden = favoriten.size === 0;
    $(".eintragen-pill__zahl", pill).textContent = favoriten.size;
    pill.setAttribute(
      "aria-label",
      favoriten.size === 1 ? "Eintragen (1 Ziel gemerkt)" : `Eintragen (${favoriten.size} Ziele gemerkt)`,
    );
  }
}

function toggleFavorit(slug, quelle) {
  const an = !favoriten.has(slug);
  if (an) {
    favoriten.add(slug);
  } else {
    favoriten.delete(slug);
    if (topFavorit === slug) {
      topFavorit = null;
      store.set("topFavorit", null);
    }
  }
  store.set("favoriten", [...favoriten]);
  zeigeFavoriten();
  if (an) {
    navigator.vibrate?.(10);
    if (
      quelle?.hasAttribute("data-herz") ||
      quelle?.hasAttribute("data-sheet-herz") ||
      quelle?.hasAttribute("data-menu-herz")
    ) {
      quelle.classList.remove("pop");
      void quelle.offsetWidth;
      quelle.classList.add("pop");
      if (!toastGesehen && !quelle.hasAttribute("data-menu-herz")) {
        toastGesehen = true;
        store.set("toast-gesehen", true);
        toast("Gemerkt. Rechts oben kommst du jederzeit direkt zum Eintragen.");
      }
    }
  }
}

function toggleTopFavorit(slug) {
  if (!favoriten.has(slug)) {
    favoriten.add(slug);
    store.set("favoriten", [...favoriten]);
  }
  topFavorit = topFavorit === slug ? null : slug;
  store.set("topFavorit", topFavorit);
  navigator.vibrate?.(8);
  zeigeFavoriten();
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
  toastTimer = setTimeout(() => el.classList.remove("an"), 3400);
}

/* ------------------------------------------------------------------ */
/* Tages-Kalender: 1-Klick-Start + direktes Antippen & Zeitspannen     */
/* ------------------------------------------------------------------ */

const BASIS_TEXT = {
  "alles-ja": "Basis: Meistens frei (Juli & August)",
  "juli-ja": "Basis: Eher im Juli",
  "august-ja": "Basis: Eher im August",
  selbst: "Basis: Eigene Auswahl",
};

function auswahlTage() {
  if (!auswahl.start) return [];
  const a = auswahl.start;
  const b = auswahl.ende || auswahl.start;
  const [von, bis] = a <= b ? [a, b] : [b, a];
  return ALLE_TAGE.filter((t) => t.iso >= von && t.iso <= bis).map((t) => t.iso);
}

function aktualisiereKalenderAnsicht() {
  const startWrap = $("#kal-start");
  const basisWrap = $("#kal-basis");
  const basisText = $("#kal-basis-text");
  const blatt = $(".kalender-blatt");

  const hatBasis = Boolean(kalenderBasis);
  if (startWrap) startWrap.hidden = hatBasis;
  if (basisWrap) basisWrap.hidden = !hatBasis;
  if (basisText && kalenderBasis) {
    basisText.textContent = BASIS_TEXT[kalenderBasis] || BASIS_TEXT.selbst;
  }
  blatt?.classList.toggle("ist-unberuehrt", !hatBasis && Object.keys(tageStatus).length === 0);

  const gewaehlte = auswahlTage();
  const gewaehltSet = new Set(gewaehlte);
  const wahlVon = gewaehlte[0] || null;
  const wahlBis = gewaehlte[gewaehlte.length - 1] || null;

  $$(".wochen-zeile").forEach((zeile) => {
    const btns = $$(".tag[data-tag]", zeile);
    btns.forEach((btn, idx) => {
      const iso = btn.dataset.tag;
      const info = TAG_MAP.get(iso);
      const status = tageStatus[iso] || "";
      const prevIso = btns[idx - 1]?.dataset.tag;
      const nextIso = btns[idx + 1]?.dataset.tag;
      const prevStatus = prevIso ? tageStatus[prevIso] || "" : "";
      const nextStatus = nextIso ? tageStatus[nextIso] || "" : "";

      const istGewaehlt = gewaehltSet.has(iso);
      const prevGewaehlt = Boolean(prevIso && gewaehltSet.has(prevIso));
      const nextGewaehlt = Boolean(nextIso && gewaehltSet.has(nextIso));

      if (status) {
        btn.dataset.status = status;
      } else {
        delete btn.dataset.status;
      }

      const zeichen = $(".tag__zeichen", btn);
      if (status && !istGewaehlt) {
        const gleichPrev = !prevGewaehlt && prevStatus === status;
        const gleichNext = !nextGewaehlt && nextStatus === status;
        btn.dataset.span = gleichPrev && gleichNext ? "mitte" : gleichPrev ? "ende" : gleichNext ? "start" : "einzel";
        zeichen.innerHTML = !gleichPrev ? STATUS_ICON[status] : "";
      } else {
        delete btn.dataset.span;
        zeichen.innerHTML = "";
      }

      if (istGewaehlt) {
        btn.dataset.wahl = prevGewaehlt && nextGewaehlt ? "mitte" : prevGewaehlt ? "ende" : nextGewaehlt ? "start" : "einzel";
        if (gewaehlte.length === 1) btn.dataset.wahlAnker = "einzel";
        else if (iso === wahlVon) btn.dataset.wahlAnker = "start";
        else if (iso === wahlBis) btn.dataset.wahlAnker = "ende";
        else delete btn.dataset.wahlAnker;
      } else {
        delete btn.dataset.wahl;
        delete btn.dataset.wahlAnker;
      }

      delete btn.dataset.wahlVorschau;
      btn.setAttribute("aria-pressed", String(istGewaehlt));
      const statusText = status ? STATUS_TEXT[status] : "Weiß ich noch nicht";
      const wahlHinweis = !istGewaehlt
        ? ""
        : gewaehlte.length === 1
          ? ", ausgewählt"
          : iso === wahlVon
            ? ", Auswahlbeginn"
            : iso === wahlBis
              ? ", Auswahlende"
              : ", in Auswahl";
      btn.setAttribute("aria-label", `${WOCHENTAGE[info.wt]}, ${info.kurz}: ${statusText}${wahlHinweis}`);
    });
  });

  const dock = $("#kal-dock");
  const dockSpanne = $("#kal-dock-spanne");
  const dockWoche = $("[data-dock-woche]");
  if (dock && dockSpanne) {
    if (gewaehlte.length === 0) {
      dock.hidden = true;
    } else {
      const erster = TAG_MAP.get(gewaehlte[0]);
      const letzter = TAG_MAP.get(gewaehlte[gewaehlte.length - 1]);
      dockSpanne.textContent = typo(
        gewaehlte.length === 1
          ? `${WOCHENTAGE[erster.wt]}, ${erster.kurz}`
          : `${formatSpanne(erster, letzter)} · ${gewaehlte.length} Tage`,
      );
      if (dockWoche) {
        const gleicheWoche = erster.kw === letzter.kw && gewaehlte.length < 7;
        dockWoche.hidden = !gleicheWoche;
      }
      dock.hidden = false;
    }
  }

  aktualisiereKalenderFazit();
}

function waehleBasis(art) {
  auswahl = { start: null, ende: null };
  kalenderBasis = art;
  speichereBasis();

  if (art === "alles-ja") {
    for (const t of ALLE_TAGE) {
      if (!tageStatus[t.iso]) tageStatus[t.iso] = "gut";
    }
  } else if (art === "juli-ja" || art === "august-ja") {
    const zielMonat = art === "juli-ja" ? 7 : 8;
    for (const t of ALLE_TAGE) {
      if (t.monat === zielMonat) {
        if (!tageStatus[t.iso]) tageStatus[t.iso] = "gut";
      } else if (tageStatus[t.iso] === "gut") {
        delete tageStatus[t.iso];
      }
    }
  }

  speichereTage();
  navigator.vibrate?.(10);
  aktualisiereKalenderAnsicht();
}

function wendeStatusAufAuswahlAn(statusWert) {
  const isos = auswahlTage();
  if (!isos.length) return;
  const wert = statusWert === "offen" ? null : statusWert;
  for (const iso of isos) {
    if (wert) tageStatus[iso] = wert;
    else delete tageStatus[iso];
  }
  if (!kalenderBasis) {
    kalenderBasis = "selbst";
    speichereBasis();
  }
  auswahl = { start: null, ende: null };
  speichereTage();
  navigator.vibrate?.(8);
  aktualisiereKalenderAnsicht();
}

function berechneKalenderDaten() {
  let gut = 0;
  let ok = 0;
  let nein = 0;
  let offen = 0;
  let laufStart = null;
  let laufLaenge = 0;
  let bestStart = null;
  let bestEnde = null;
  let bestLaenge = 0;

  for (const t of ALLE_TAGE) {
    const s = tageStatus[t.iso];
    if (s === "gut") gut++;
    else if (s === "ok") ok++;
    else if (s === "nein") nein++;
    else offen++;

    if (s === "gut" || s === "ok") {
      if (laufLaenge === 0) laufStart = t;
      laufLaenge++;
      if (laufLaenge > bestLaenge) {
        bestLaenge = laufLaenge;
        bestStart = laufStart;
        bestEnde = t;
      }
    } else {
      laufLaenge = 0;
      laufStart = null;
    }
  }

  return { gut, ok, nein, offen, markiert: gut + ok + nein, bestLaenge, bestStart, bestEnde };
}

function formatSpanne(a, b) {
  if (!a || !b) return "";
  if (a.iso === b.iso) return a.kurz;
  if (a.monat === b.monat) return `${a.tag}.–${b.tag}. ${MONATSNAMEN[a.monat]}`;
  return `${a.kurz} – ${b.kurz}`;
}

function aktualisiereKalenderFazit() {
  const fazit = $("#kal-fazit");
  if (!fazit) return;
  const d = berechneKalenderDaten();

  if (d.markiert === 0) {
    fazit.innerHTML =
      `<span class="kal-fazit__zaehler">Noch nichts markiert.</span>` +
      `<span class="kal-fazit__fenster">Oben grob wählen oder einfach einen Tag bzw. Zeitraum im Kalender antippen.</span>`;
    return;
  }

  const teile = [];
  if (d.gut > 0) teile.push(`<strong>${d.gut}</strong> Ja`);
  if (d.ok > 0) teile.push(`<strong>${d.ok}</strong> Eher ungern`);
  if (d.nein > 0) teile.push(`<strong>${d.nein}</strong> Geht nicht`);
  if (d.offen > 0) teile.push(`<strong>${d.offen}</strong> Weiß noch nicht`);

  let zusatz = "";
  if (d.bestLaenge >= 5) {
    zusatz = `Längstes mögliches Fenster am Stück: <strong>${d.bestLaenge}${NBSP}Tage</strong> (${txt(formatSpanne(d.bestStart, d.bestEnde))})`;
  } else if (d.gut + d.ok === 0 && d.nein > 0) {
    zusatz = `Die übrigen Tage sind noch offen${NBSP}– tipp oben auf <strong>Basis ändern</strong>, falls der Rest frei ist.`;
  }

  fazit.innerHTML =
    `<span class="kal-fazit__zaehler">${teile.join(" · ")}</span>` +
    (zusatz ? `<span class="kal-fazit__fenster">${zusatz}</span>` : "");
}

function richteKalenderEin() {
  const kal = $(".kalender");

  $$("[data-start]").forEach((btn) => {
    btn.addEventListener("click", () => waehleBasis(btn.dataset.start));
  });

  $("[data-basis-aendern]")?.addEventListener("click", () => {
    auswahl = { start: null, ende: null };
    kalenderBasis = null;
    speichereBasis();
    aktualisiereKalenderAnsicht();
  });

  $("[data-kalender-reset]")?.addEventListener("click", () => {
    auswahl = { start: null, ende: null };
    tageStatus = {};
    kalenderBasis = null;
    speichereTage();
    speichereBasis();
    aktualisiereKalenderAnsicht();
  });

  $$("[data-dock-status]").forEach((btn) => {
    btn.addEventListener("click", () => wendeStatusAufAuswahlAn(btn.dataset.dockStatus));
  });

  $("[data-dock-woche]")?.addEventListener("click", () => {
    if (!auswahl.start) return;
    const info = TAG_MAP.get(auswahl.start);
    const wocheTage = ALLE_TAGE.filter((t) => t.kw === info.kw);
    if (!wocheTage.length) return;
    auswahl = { start: wocheTage[0].iso, ende: wocheTage[wocheTage.length - 1].iso };
    aktualisiereKalenderAnsicht();
  });

  $("[data-dock-zu]")?.addEventListener("click", () => {
    auswahl = { start: null, ende: null };
    aktualisiereKalenderAnsicht();
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && auswahl.start && sheet.hidden && !offenesOverlay) {
      auswahl = { start: null, ende: null };
      aktualisiereKalenderAnsicht();
    }
  });

  let schluckeNaechstenKlick = false;

  kal.addEventListener("click", (e) => {
    const monatBtn = e.target.closest("[data-monat-waehlen]");
    if (monatBtn) {
      const nr = Number(monatBtn.dataset.monatWaehlen);
      const monatsTage = ALLE_TAGE.filter((t) => t.monat === nr);
      if (monatsTage.length) {
        if (!kalenderBasis) {
          kalenderBasis = "selbst";
          speichereBasis();
        }
        auswahl = { start: monatsTage[0].iso, ende: monatsTage[monatsTage.length - 1].iso };
        aktualisiereKalenderAnsicht();
      }
      return;
    }

    const btn = e.target.closest(".tag[data-tag]");
    if (!btn) return;
    if (schluckeNaechstenKlick) {
      schluckeNaechstenKlick = false;
      return;
    }

    if (!kalenderBasis) {
      kalenderBasis = "selbst";
      speichereBasis();
    }

    const iso = btn.dataset.tag;
    if (!auswahl.start || auswahl.ende) {
      auswahl = { start: iso, ende: null };
    } else if (auswahl.start === iso) {
      auswahl = { start: null, ende: null };
    } else {
      auswahl = { start: auswahl.start, ende: iso };
    }
    navigator.vibrate?.(6);
    aktualisiereKalenderAnsicht();
  });

  // Desktop-Maus: Spanne über mehrere Tage ziehen + Hover-Vorschau für 2-Klick-Zeitraum
  let mausZug = null;
  let hoverIso = null;

  const aktualisiereHoverVorschau = () => {
    $$(".tag[data-wahl-vorschau]", kal).forEach((el) => delete el.dataset.wahlVorschau);
    if (!hoverIso || !auswahl.start || auswahl.ende || mausZug?.aktiv || hoverIso === auswahl.start) return;
    const [von, bis] = auswahl.start <= hoverIso ? [auswahl.start, hoverIso] : [hoverIso, auswahl.start];
    $$(".tag[data-tag]", kal).forEach((btn) => {
      const iso = btn.dataset.tag;
      if (iso >= von && iso <= bis && iso !== auswahl.start) {
        btn.dataset.wahlVorschau = iso === hoverIso ? "ziel" : "band";
      }
    });
  };

  kal.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse") return;
    const btn = e.target.closest(".tag[data-tag]");
    const neu = btn?.dataset.tag || null;
    if (neu !== hoverIso) {
      hoverIso = neu;
      aktualisiereHoverVorschau();
    }
  });
  kal.addEventListener("pointerleave", () => {
    if (hoverIso) {
      hoverIso = null;
      aktualisiereHoverVorschau();
    }
  });

  kal.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const btn = e.target.closest(".tag[data-tag]");
    if (!btn) return;
    mausZug = {
      startX: e.clientX,
      startY: e.clientY,
      startIso: btn.dataset.tag,
      aktiv: false,
      letzterIso: btn.dataset.tag,
    };
  });

  const beendeMausZug = () => {
    if (!mausZug) return;
    if (mausZug.aktiv) {
      schluckeNaechstenKlick = true;
      setTimeout(() => (schluckeNaechstenKlick = false), 80);
    }
    mausZug = null;
  };

  window.addEventListener("pointermove", (e) => {
    if (!mausZug || e.pointerType !== "mouse") return;
    if ((e.buttons & 1) === 0) {
      beendeMausZug();
      return;
    }
    if (!mausZug.aktiv) {
      if (Math.hypot(e.clientX - mausZug.startX, e.clientY - mausZug.startY) < 5) return;
      mausZug.aktiv = true;
      hoverIso = null;
      if (!kalenderBasis) {
        kalenderBasis = "selbst";
        speichereBasis();
      }
      auswahl = { start: mausZug.startIso, ende: mausZug.startIso };
      aktualisiereKalenderAnsicht();
    }
    const ziel = document.elementFromPoint(e.clientX, e.clientY)?.closest(".tag[data-tag]");
    if (ziel && ziel.dataset.tag !== mausZug.letzterIso) {
      mausZug.letzterIso = ziel.dataset.tag;
      auswahl = { start: mausZug.startIso, ende: ziel.dataset.tag };
      aktualisiereKalenderAnsicht();
    }
  });

  window.addEventListener("pointerup", (e) => {
    if (e.pointerType === "mouse") beendeMausZug();
  });
  window.addEventListener("pointercancel", beendeMausZug);
  window.addEventListener("blur", beendeMausZug);

  aktualisiereKalenderAnsicht();
}

/* ------------------------------------------------------------------ */
/* Intro: Namen und Fotos wechseln sich ab                             */
/* ------------------------------------------------------------------ */

let setzeIntroSichtbar = () => {};
let geheZuAbschnitt = () => {};

function startIntro() {
  const namen = $$(".intro__list li");
  const fotos = $$(".intro__bg picture");
  let i = 0;
  let timer = 0;
  let sichtbar = true;

  // Fotos nacheinander laden: erst wenn eines da ist, kommt das nächste dran. So bremst keines
  // das erste Bild aus, und jedes ist fertig, bevor es an der Reihe ist.
  const ladeFoto = (k) => aktiviereBilder(fotos[k]);
  const ladeKette = (k) => {
    if (k >= fotos.length) {
      // Alle Startfotos sind da (dieselben Dateien wie auf den Zielfolien): jetzt den Rest holen.
      aktiviereBilder(deck);
      return;
    }
    const img = $("img", fotos[k]);
    const dann = () => ladeKette(k + 1);
    ladeFoto(k);
    if (img.complete) dann();
    else {
      img.addEventListener("load", dann, { once: true });
      img.addEventListener("error", dann, { once: true });
    }
  };
  const zeige = (n) => {
    i = n;
    ladeFoto(n);
    ladeFoto((n + 1) % fotos.length);
    namen.forEach((li, k) => li.classList.toggle("an", k === n));
    fotos.forEach((f, k) => f.classList.toggle("an", k === n));
  };
  // Bei langsamer Verbindung lieber kurz beim aktuellen Foto bleiben, als ein leeres zu zeigen.
  const weiter = () => {
    const n = (i + 1) % ZIELE.length;
    const img = $("img", fotos[n]);
    ladeFoto(n);
    if (!img || (img.complete && img.naturalWidth)) zeige(n);
  };
  const starten = () => {
    clearInterval(timer);
    if (!reduceMotion.matches && sichtbar && !document.hidden) timer = setInterval(weiter, 2600);
  };

  zeige(0);
  namen.forEach((li, k) => {
    li.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse") return;
      zeige(k);
      clearInterval(timer);
    });
    li.addEventListener("pointerleave", (e) => {
      if (e.pointerType !== "mouse") return;
      starten();
    });
    li.querySelector("a").addEventListener("focus", () => zeige(k));
  });
  document.addEventListener("visibilitychange", starten);
  reduceMotion.addEventListener?.("change", starten);
  starten();
  ladeKette(0);

  return (istSichtbar) => {
    sichtbar = istSichtbar;
    starten();
  };
}

/* ------------------------------------------------------------------ */
/* Vertikaler Feder-Pager (.deck) statt nativem Scroll-Snap            */
/* ------------------------------------------------------------------ */

function deckPager() {
  const abschnitte = $$(".intro, .ziel, .mitmachen");
  const mitmachen = $(".mitmachen");
  const theme = $('meta[name="theme-color"]');
  const punkte = $$(".progress li");
  if (!deck || !abschnitte.length) return;

  abschnitte.forEach((el) => el.classList.add("deck-slide"));
  const letzter = abschnitte.length - 1;

  // aktuellerIdx ist immer die Folie, auf die es hinausläuft. Sie ist sofort aktiv und antippbar,
  // auch während sie noch einfährt. offset sagt, wie weit sie noch von ihrem Platz entfernt ist.
  let aktuellerIdx = 0;
  let offset = 0;
  let sprung = null; // { von, dir }: Sprung über mehrere Folien, die alte fährt direkt hinaus
  let deckFeder = null;
  let deckZug = null;
  let letzterZugEnde = 0;
  let letzterMitmachenScroll = 0;

  // Die Höhe wird nur bei Größenänderungen neu gemessen. Mitten in der Bewegung zu messen
  // zwingt den Browser zu einer kompletten Neuberechnung und ruckelt.
  let gemesseneHoehe = 0;
  const messeHoehe = () => {
    gemesseneHoehe = deck.clientHeight || innerHeight;
  };
  const deckHoehe = () => {
    if (!gemesseneHoehe) messeHoehe();
    return gemesseneHoehe;
  };
  window.addEventListener("resize", messeHoehe);
  if ("ResizeObserver" in window) new ResizeObserver(messeHoehe).observe(deck);

  const vorladen = (idx) => {
    for (let k = Math.max(0, idx - 1); k <= Math.min(letzter, idx + 2); k++) {
      $$("img", abschnitte[k]).forEach((img) => {
        if (img.loading === "lazy") img.loading = "eager";
      });
    }
  };

  const aktualisiereChrome = (idx) => {
    const el = abschnitte[idx];
    if (!el) return;
    let deckBg = "#000000";
    if (el.classList.contains("ziel")) {
      const n = Number(el.dataset.i);
      root.dataset.ansicht = "ziel";
      punkte.forEach((p, k) => p.classList.toggle("an", k <= n));
      deckBg = el.style.getPropertyValue("--tief").trim() || "#000000";
      $$("[data-menu-item]").forEach((li) => li.classList.toggle("ist-aktuell", li.dataset.menuItem === el.dataset.slug));
    } else if (el.classList.contains("mitmachen")) {
      root.dataset.ansicht = "mitmachen";
      deckBg = "#fdf6e7";
      $$("[data-menu-item].ist-aktuell").forEach((li) => li.classList.remove("ist-aktuell"));
    } else {
      root.dataset.ansicht = "intro";
      $$("[data-menu-item].ist-aktuell").forEach((li) => li.classList.remove("ist-aktuell"));
    }
    theme.content = deckBg;
    // Direkt als Farbe, nicht als CSS-Variable: eine Variable am Deck zwingt den Browser,
    // jede Folie neu zu berechnen, und das ruckelt genau beim Loslassen.
    deck.style.backgroundColor = deckBg;
    setzeIntroSichtbar(idx === 0);
    vorladen(idx);
  };

  const setzeAktiv = (idx) => {
    aktuellerIdx = idx;
    aktuellerAbschnitt = abschnitte[idx];
    abschnitte.forEach((el, k) => {
      const soll = k !== idx;
      if (el.inert !== soll) el.inert = soll;
    });
    // Bilder der Folie und ihrer Nachbarn laden (die Startfolie holt ihre Fotos selbst der Reihe nach).
    for (let k = Math.max(1, idx - 1); k <= Math.min(letzter, idx + 1); k++) aktiviereBilder(abschnitte[k]);
    aktualisiereChrome(idx);
  };

  const zeichne = () => {
    const h = deckHoehe();
    const ruht = offset === 0 && !sprung;
    abschnitte.forEach((el, k) => {
      const rel = k - aktuellerIdx;
      let y = null;
      if (k === aktuellerIdx) y = offset;
      else if (sprung) {
        if (k === sprung.von) y = offset - sprung.dir * h;
      } else if (Math.abs(rel) === 1 || Math.abs(rel * h + offset) < h) y = rel * h + offset;

      if (y === null) {
        el.classList.remove("ist-aktiv", "ist-nah", "ist-bewegt");
        el.style.transform = "";
        return;
      }
      el.classList.toggle("ist-aktiv", k === aktuellerIdx);
      el.classList.toggle("ist-nah", k !== aktuellerIdx);
      el.classList.toggle("ist-bewegt", !ruht);
      if (ruht) el.style.transform = k === aktuellerIdx ? "" : `translate3d(0, ${rel * 100}%, 0)`;
      else el.style.transform = `translate3d(0, ${y}px, 0)`;
    });
  };

  const fokusNachWechsel = (el) => {
    const zielFokus = el?.querySelector(".btn[data-open], h2, h1");
    if (!zielFokus) return;
    if ((zielFokus.tagName === "H2" || zielFokus.tagName === "H1") && !zielFokus.hasAttribute("tabindex")) {
      zielFokus.tabIndex = -1;
    }
    zielFokus.focus({ preventScroll: true });
  };

  const stoppeFeder = () => {
    deckFeder?.stop();
    deckFeder = null;
  };

  const kommeAn = (fokus = false) => {
    stoppeFeder();
    offset = 0;
    sprung = null;
    zeichne();
    if (fokus) fokusNachWechsel(abschnitte[aktuellerIdx]);
  };

  // Lässt die aktuelle Folie von dort, wo sie gerade ist, auf ihren Platz einfahren.
  const fahreEin = (velocity = 0, response = 0.34, fokus = false) => {
    stoppeFeder();
    if (reduceMotion.matches || (offset === 0 && !sprung)) {
      kommeAn(fokus);
      return;
    }
    deckFeder = animateSpring({
      from: offset,
      to: 0,
      velocity: Math.max(-3800, Math.min(3800, velocity)),
      response,
      damping: 1,
      onUpdate: (y) => {
        offset = y;
        zeichne();
      },
      onDone: () => kommeAn(fokus),
    });
  };

  // Macht die Nachbarfolie zur aktuellen, ohne dass sich am Bild etwas ändert.
  const wechsleZuNachbar = (zielIdx) => {
    const dir = zielIdx > aktuellerIdx ? 1 : -1;
    if (zielIdx === letzter && mitmachen) mitmachen.scrollTop = 0;
    offset += dir * deckHoehe();
    setzeAktiv(zielIdx);
  };

  const resolveIdx = (zielOderIdx) => {
    if (typeof zielOderIdx === "number") {
      return zielOderIdx >= 0 && zielOderIdx <= letzter ? zielOderIdx : -1;
    }
    const el = typeof zielOderIdx === "string" ? document.querySelector(zielOderIdx.startsWith("#") ? zielOderIdx : `#${zielOderIdx}`) : zielOderIdx;
    return el ? abschnitte.indexOf(el) : -1;
  };

  geheZuAbschnitt = (zielOderIdx, { animiert = true, fokus = false } = {}) => {
    const zielIdx = resolveIdx(zielOderIdx);
    if (zielIdx < 0 || deckZug?.zieht) return;
    const sofort = !animiert || reduceMotion.matches;

    if (zielIdx === aktuellerIdx) {
      // Schon dort oder gerade auf dem Weg dorthin: nicht neu starten.
      if (sofort) kommeAn(fokus);
      else if (!deckFeder) fahreEin(0, 0.34, fokus);
      return;
    }

    if (sofort) {
      if (zielIdx === letzter && mitmachen) mitmachen.scrollTop = 0;
      setzeAktiv(zielIdx);
      kommeAn(fokus);
      return;
    }

    if (Math.abs(zielIdx - aktuellerIdx) === 1 && !sprung) {
      // Nachbarfolie: läuft schon eine Bewegung, wird sie mit ihrem Schwung fortgesetzt.
      if (Math.abs(offset) >= deckHoehe() * 1.5) return;
      const v = deckFeder ? deckFeder.velocity : 0;
      wechsleZuNachbar(zielIdx);
      zeichne();
      fahreEin(v, 0.36, fokus);
      return;
    }

    // Sprung über mehrere Folien: die alte fährt direkt hinaus, die neue direkt herein.
    const dir = zielIdx > aktuellerIdx ? 1 : -1;
    stoppeFeder();
    sprung = { von: aktuellerIdx, dir };
    if (zielIdx === letzter && mitmachen) mitmachen.scrollTop = 0;
    offset = dir * deckHoehe();
    setzeAktiv(zielIdx);
    zeichne();
    fahreEin(0, 0.36, fokus);
  };

  /* Touch-Gesten */
  deck.addEventListener(
    "touchstart",
    (e) => {
      if (!sheet.hidden || offenesOverlay || e.touches.length !== 1) return;
      const t = e.touches[0];
      const aufMitmachen = aktuellerIdx === letzter;
      if (aufMitmachen && e.target.closest("input, textarea, select, [contenteditable]")) return;

      // Eine laufende Bewegung wird hier noch nicht angehalten. Ein Tipp soll die Folie nicht
      // festhalten; gegriffen wird erst, wenn der Finger wirklich zieht.
      deckZug = {
        id: t.identifier,
        startX: t.clientX,
        startY: t.clientY,
        startOffset: 0,
        aufMitmachen,
        oben: (mitmachen?.scrollTop || 0) <= 0,
        entschieden: false,
        zieht: false,
        proben: [],
      };
    },
    { passive: true },
  );

  deck.addEventListener(
    "touchmove",
    (e) => {
      if (!deckZug) return;
      const t = [...e.touches].find((x) => x.identifier === deckZug.id);
      if (!t) return;
      const dx = t.clientX - deckZug.startX;
      const dy = t.clientY - deckZug.startY;

      if (!deckZug.entschieden) {
        if (deckZug.aufMitmachen) {
          if (deckZug.oben && dy > 0 && e.cancelable) e.preventDefault();
          if (!deckZug.oben || dy < -4) {
            // Das Formular scrollt selbst, auch wenn es gerade erst einfährt.
            deckZug.entschieden = true;
            return;
          }
        }
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        deckZug.entschieden = true;
        deckZug.zieht = Math.abs(dy) > Math.abs(dx) && (!deckZug.aufMitmachen || (deckZug.oben && dy > 0));
        if (!deckZug.zieht) return;

        // Greifen: die Bewegung dort übernehmen, wo die Folie gerade ist.
        stoppeFeder();
        if (sprung) {
          sprung = null;
          offset = 0;
        }
        deckZug.startOffset = offset;
        deckZug.startY = t.clientY;
        deckZug.proben = [{ y: t.clientY, t: performance.now() }];
      }

      if (!deckZug.zieht) return;
      if (e.cancelable) e.preventDefault();

      const h = deckHoehe();
      const roh = deckZug.startOffset + (t.clientY - deckZug.startY);
      if (aktuellerIdx === 0 && roh > 0) {
        offset = rubberband(roh, h, 0.35);
      } else if (aktuellerIdx === letzter && roh < 0) {
        offset = 0;
      } else {
        offset = Math.max(-h, Math.min(h, roh));
      }

      const jetzt = performance.now();
      deckZug.proben.push({ y: t.clientY, t: jetzt });
      while (deckZug.proben.length > 2 && jetzt - deckZug.proben[0].t > 100) deckZug.proben.shift();
      zeichne();
    },
    { passive: false },
  );

  const beendeDeckZug = (e) => {
    if (!deckZug) return;
    if (e.type === "touchend" && [...e.touches].some((x) => x.identifier === deckZug.id)) return;
    const z = deckZug;
    deckZug = null;
    if (!z.zieht) return;

    const h = deckHoehe();
    letzterZugEnde = performance.now();
    let v = 0;
    const proben = z.proben;
    if (proben.length >= 2) {
      const letzte = proben[proben.length - 1];
      const erste = proben[0];
      const dt = (letzte.t - erste.t) / 1000;
      if (letzterZugEnde - letzte.t <= 80 && dt > 0) v = (letzte.y - erste.y) / dt;
    }

    // Wohin? Ein Wurf entscheidet über die Richtung, sonst die Lage der Folie.
    const ruhig = reduceMotion.matches;
    let dir = 0;
    if (!ruhig && v < -320) {
      dir = offset < -16 ? 1 : 0;
    } else if (!ruhig && v > 320) {
      dir = offset > 16 ? -1 : 0;
    } else if (offset !== 0) {
      const seite = offset < 0 ? 1 : -1;
      const gegenFlick = seite === 1 ? v > 180 : v < -180;
      const weitGenug = Math.abs(offset) > h * (ruhig ? 0.25 : 0.18);
      const proj = !ruhig && Math.abs(offset + project(v, 0.996)) > h * 0.35;
      if (!gegenFlick && (weitGenug || proj)) dir = seite;
    }

    const zielIdx = aktuellerIdx + dir;
    if (dir !== 0 && zielIdx >= 0 && zielIdx <= letzter) {
      wechsleZuNachbar(zielIdx);
      zeichne();
      fahreEin(v, 0.34);
    } else {
      fahreEin(v, 0.32);
    }
  };

  deck.addEventListener("touchend", beendeDeckZug);
  deck.addEventListener("touchcancel", beendeDeckZug);

  deck.addEventListener(
    "click",
    (e) => {
      if (performance.now() - letzterZugEnde < 80) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true,
  );

  /* Mausrad und Trackpad: eine Geste blättert genau eine Folie */
  mitmachen?.addEventListener(
    "scroll",
    () => {
      if (mitmachen.scrollTop > 0) letzterMitmachenScroll = performance.now();
    },
    { passive: true },
  );

  let wheelAcc = 0;
  let wheelDir = 0;
  let wheelLockDir = 0;
  let wheelLockTime = 0;
  let wheelLastEvent = 0;
  let wheelLastAbs = 0;
  let gesteObenBegonnen = true;

  deck.addEventListener(
    "wheel",
    (e) => {
      if (!sheet.hidden || offenesOverlay || e.ctrlKey || e.metaKey) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;

      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 32;
      else if (e.deltaMode === 2) dy *= deckHoehe();
      if (!dy) return;

      const jetzt = performance.now();
      const absDy = Math.abs(dy);
      const dir = dy > 0 ? 1 : -1;
      const pause = jetzt - wheelLastEvent;
      wheelLastEvent = jetzt;
      const neueGeste = pause > 140;
      const aufMitmachen = aktuellerIdx === letzter && !!mitmachen;
      if (neueGeste) gesteObenBegonnen = !aufMitmachen || mitmachen.scrollTop <= 0;

      // Nach dem Blättern gehört der Rest derselben Geste (Nachlauf des Trackpads, schnelle Rasten)
      // noch dazu. Er blättert nicht weiter und scrollt auch nicht ins Formular hinein.
      if (wheelLockDir !== 0) {
        const seitLock = jetzt - wheelLockTime;
        const richtungswechsel = dir !== wheelLockDir && absDy >= 4;
        const neuerSchwung = seitLock > 240 && absDy > wheelLastAbs * 1.8 && absDy >= 18;
        const weiterdrehen = seitLock > 380 && absDy >= 80 && absDy >= wheelLastAbs;
        if (neueGeste || richtungswechsel || neuerSchwung || weiterdrehen) {
          wheelLockDir = 0;
          wheelAcc = 0;
        } else {
          wheelLastAbs = absDy;
          e.preventDefault();
          return;
        }
      }

      if (aufMitmachen) {
        const formularScrollt =
          dy > 0 || mitmachen.scrollTop > 0 || !gesteObenBegonnen || jetzt - letzterMitmachenScroll < 250;
        if (formularScrollt) {
          wheelAcc = 0;
          wheelLastAbs = absDy;
          return;
        }
      }

      e.preventDefault();
      if (neueGeste || dir !== wheelDir) wheelAcc = 0;
      wheelDir = dir;
      wheelAcc += dy;
      wheelLastAbs = absDy;

      if (Math.abs(wheelAcc) >= 45) {
        wheelLockDir = dir;
        wheelLockTime = jetzt;
        wheelAcc = 0;
        geheZuAbschnitt(aktuellerIdx + dir, { animiert: true });
      }
    },
    { passive: false },
  );

  // Das Deck selbst darf nie verrutschen, auch wenn der Browser von sich aus zu einem Sprungziel
  // oder einem fokussierten Element scrollen will.
  deck.addEventListener(
    "scroll",
    () => {
      if (deck.scrollTop || deck.scrollLeft) deck.scrollTo(0, 0);
    },
    { passive: true },
  );

  setzeAktiv(0);
  zeichne();
  if (location.hash) geheZuAbschnitt(location.hash, { animiert: false });
  window.addEventListener("hashchange", () => {
    if (location.hash) geheZuAbschnitt(location.hash, { animiert: true });
  });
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
let schliesst = false;

function setzeHintergrundInert(an) {
  const blockiert = Boolean(an || !sheet.hidden || offenesOverlay);
  $("main")?.toggleAttribute("inert", blockiert);
  $(".topbar")?.toggleAttribute("inert", blockiert);
}

function setzeY(y) {
  sheetY = y;
  sheet.style.transform = `translate3d(0, ${y}px, 0)`;
  scrim.style.opacity = String(Math.max(0, Math.min(1, 1 - y / hoehe)));
}

function sheetInhalt(slug) {
  const z = zielVon(slug);
  const b = bilderVon(slug);
  const summe = z.route.reduce((s, r) => s + r.naechte, 0);
  const items = z.highlights.map((h) => ({
    h,
    hatBild: Boolean(h.bild && b.bilder?.[h.bild]),
  }));
  const weit = new Set();
  for (let i = 0; i < items.length; ) {
    if (!items[i].hatBild) {
      i += 1;
      continue;
    }
    const start = i;
    while (i < items.length && items[i].hatBild) i += 1;
    const len = i - start;
    if (len % 2 === 1) {
      weit.add(start);
    } else if (len >= 6) {
      weit.add(start);
      weit.add(i - 1);
    }
  }

  const highlights = items
    .map(({ h, hatBild }, idx) => {
      const p = `img/${slug}/${h.bild}`;
      const istWeit = weit.has(idx);
      const klassen = hatBild ? (istWeit ? "hl hl--weit" : "hl") : "hl hl--text";
      const sizes = istWeit
        ? "(min-width: 760px) 688px, calc(100vw - 44px)"
        : "(min-width: 760px) 340px, (min-width: 640px) 46vw, calc(100vw - 44px)";
      return `<article class="${klassen}">
        ${hatBild ? `<figure class="hl__bild">
            <img src="${p}-900.webp" srcset="${p}-900.webp 900w, ${p}-1600.webp 1600w" sizes="${sizes}"
              width="1600" height="1067" alt="" loading="lazy" decoding="async">
          </figure>` : ""}
        <div class="hl__text"><h4>${txt(h.titel)}</h4><p>${txt(h.text)}</p></div>
      </article>`;
    })
    .join("");

  return `
    <header class="s-kopf">
      <div class="s-kopf__bild">
        <img src="img/${slug}/hero-l-1400.webp" srcset="img/${slug}/hero-l-1400.webp 1400w, img/${slug}/hero-l-2400.webp 2400w"
          sizes="(min-width: 760px) 760px, 100vw" width="1400" height="875" alt="${esc(z.name)}" fetchpriority="high" decoding="async">
      </div>
      <div class="s-kopf__text">
        <p class="s-land">${txt(z.land)}</p>
        <h2 class="s-name" id="sheet-title" tabindex="-1">${txt(z.name)}</h2>
      </div>
    </header>
    <p class="s-intro">${txt(z.intro)}</p>
    <ul class="fakten fakten--sheet">${z.fakten
      .map((f) => `<li><span class="fakt__wert">${txt(f.wert)}</span><span class="fakt__text">${txt(f.text)}</span></li>`)
      .join("")}</ul>

    <h3 class="s-kapitel">Was dich erwartet</h3>
    <div class="hl-liste">${highlights}</div>

    <h3 class="s-kapitel">So könnte die Reise aussehen</h3>
    <ol class="route">${z.route
      .map((r) => `<li><p class="route__ort">${txt(r.ort)} <span>${nachts(r.naechte)}</span></p><p class="route__was">${txt(r.was)}</p></li>`)
      .join("")}</ol>
    <p class="route__summe">Insgesamt ${summe}${NBSP}Nächte vor Ort. Alles ein Vorschlag, wir passen es gemeinsam an.</p>

    <h3 class="s-kapitel">Gut zu wissen</h3>
    <dl class="wissen">${z.wissen.map((w) => `<div><dt>${txt(w.titel)}</dt><dd>${txt(w.text)}</dd></div>`).join("")}</dl>
    <p class="beste"><span>Beste Zeit</span>${txt(z.beste)}</p>
    <p class="s-credit"><button class="link" type="button" data-credits>Fotonachweise</button></p>
  `;
}

function oeffneSheet(slug, trigger) {
  const z = zielVon(slug);
  if (!z) return;
  const i = ZIELE.indexOf(z);
  const naechstes = ZIELE[i + 1];
  aktuellesSheet = slug;
  ausloeser = trigger || null;
  nachDemSchliessen = null;
  schliesst = false;
  const b = bilderVon(slug);
  sheet.style.setProperty("--tief", b.farben?.tief || "#111");
  sheet.style.setProperty("--hell", b.farben?.hell || "#ddd");
  scroller.innerHTML = sheetInhalt(slug);
  const weiter = $("[data-sheet-weiter]");
  ($("span", weiter) || weiter).textContent = naechstes ? `Weiter: ${naechstes.kurz}` : "Jetzt eintragen";
  weiter.dataset.ziel = naechstes ? naechstes.slug : "mitmachen";
  zeigeFavoriten();

  sheet.hidden = false;
  scrim.hidden = false;
  root.classList.add("sheet-offen");
  setzeHintergrundInert();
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

function schliesseSheet(velocity = 0, danach = null) {
  if (sheet.hidden || schliesst) return;
  schliesst = true;
  wegfahrGeschwindigkeit = velocity;
  nachDemSchliessen = danach;
  if (history.state?.sheet) history.back();
  else animiereZu();
}

function animiereZu() {
  schliesst = true;
  feder?.stop();
  const fertig = () => {
    schliesst = false;
    sheet.hidden = true;
    scrim.hidden = true;
    root.classList.remove("sheet-offen");
    setzeHintergrundInert();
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
  if (!sheet.hidden && !zug && !history.state?.sheet) animiereZu();
});

function zugStart(y, t) {
  feder?.stop();
  if (schliesst) {
    schliesst = false;
    nachDemSchliessen = null;
    if (aktuellesSheet && history.state?.sheet !== aktuellesSheet) {
      history.pushState({ sheet: aktuellesSheet }, "");
    }
  }
  zug = { start: y, sheetStart: sheetY, proben: [{ y, t }] };
  sheet.classList.add("zieht");
}

function zugBewegung(y, t) {
  const roh = zug.sheetStart + (y - zug.start);
  setzeY(Math.max(0, roh));
  zug.proben.push({ y, t });
  while (zug.proben.length > 2 && t - zug.proben[0].t > 100) zug.proben.shift();
}

function zugEnde() {
  const p = zug.proben;
  const erste = p[0];
  const letzte = p[p.length - 1];
  const dt = (letzte.t - erste.t) / 1000;
  const alter = performance.now() - letzte.t;
  const v = alter <= 80 && dt > 0 ? (letzte.y - erste.y) / dt : 0;
  zug = null;
  sheet.classList.remove("zieht");
  const schliesstUeberSchwelle = reduceMotion.matches
    ? sheetY > hoehe * 0.4
    : sheetY + project(v) > hoehe * 0.4;
  if (schliesstUeberSchwelle) {
    schliesseSheet(v);
  } else if (reduceMotion.matches) {
    setzeY(0);
  } else {
    feder = animateSpring({ from: sheetY, to: 0, velocity: v, response: 0.36, damping: 0.85, onUpdate: setzeY });
  }
}

function sheetGesten() {
  const griff = $(".sheet__grab");
  let grabPointerId = null;
  griff.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    grabPointerId = e.pointerId;
    griff.setPointerCapture(e.pointerId);
    zugStart(e.clientY, performance.now());
  });
  griff.addEventListener("pointermove", (e) => {
    if (zug && e.pointerId === grabPointerId) zugBewegung(e.clientY, performance.now());
  });
  const ende = (e) => {
    if (!zug || e.pointerId !== grabPointerId) return;
    grabPointerId = null;
    zugEnde();
  };
  griff.addEventListener("pointerup", ende);
  griff.addEventListener("pointercancel", ende);

  let beruehrung = null;
  scroller.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      beruehrung = {
        id: t.identifier,
        x: t.clientX,
        y: t.clientY,
        oben: scroller.scrollTop <= 0,
        entschieden: false,
        zieht: false,
      };
    },
    { passive: true },
  );
  scroller.addEventListener(
    "touchmove",
    (e) => {
      if (!beruehrung) return;
      const t = [...e.touches].find((x) => x.identifier === beruehrung.id);
      if (!t) return;
      const dx = t.clientX - beruehrung.x;
      const dy = t.clientY - beruehrung.y;
      if (!beruehrung.entschieden) {
        if (beruehrung.oben && dy > 0) e.preventDefault();
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        beruehrung.entschieden = true;
        beruehrung.zieht = beruehrung.oben && dy > 0 && Math.abs(dy) > Math.abs(dx);
        if (beruehrung.zieht) zugStart(t.clientY, performance.now());
      }
      if (beruehrung.zieht) {
        e.preventDefault();
        zugBewegung(t.clientY, performance.now());
      }
    },
    { passive: false },
  );
  const touchEnde = (e) => {
    if (!beruehrung) return;
    if (e.type === "touchend" && [...e.touches].some((x) => x.identifier === beruehrung.id)) return;
    if (beruehrung.zieht && zug) zugEnde();
    beruehrung = null;
  };
  scroller.addEventListener("touchend", touchEnde);
  scroller.addEventListener("touchcancel", touchEnde);

  scrim.addEventListener("click", () => schliesseSheet());
  $(".sheet__close").addEventListener("click", () => schliesseSheet());
  $("[data-sheet-herz]").addEventListener("click", (e) => aktuellesSheet && toggleFavorit(aktuellesSheet, e.currentTarget));
  $("[data-sheet-weiter]").addEventListener("click", (e) => {
    const ziel = e.currentTarget.dataset.ziel;
    schliesseSheet(0, () => {
      const el = document.getElementById(ziel);
      if (el) geheZuAbschnitt(el, { animiert: true, fokus: true });
    });
  });

  window.addEventListener("keydown", (e) => {
    if (sheet.hidden || offenesOverlay) return;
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
  if (!fokusierbar.includes(document.activeElement)) {
    e.preventDefault();
    (e.shiftKey ? letztes : erstes).focus();
    return;
  }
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
let overlayTimer = 0;

function oeffneOverlay(el, trigger) {
  clearTimeout(overlayTimer);
  if (offenesOverlay) schliesseOverlay(false);
  offenesOverlay = el;
  overlayAusloeser = trigger;
  el.hidden = false;
  root.classList.add("overlay-offen");
  setzeHintergrundInert();
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("offen")));
  $(".overlay__close", el).focus({ preventScroll: true });
}

function schliesseOverlay(fokusZurueck = true) {
  const el = offenesOverlay;
  if (!el) return;
  offenesOverlay = null;
  el.classList.remove("offen");
  root.classList.remove("overlay-offen");
  setzeHintergrundInert();
  const weg = () => (el.hidden = true);
  if (reduceMotion.matches) {
    weg();
  } else {
    clearTimeout(overlayTimer);
    overlayTimer = setTimeout(weg, 220);
  }
  if (fokusZurueck) overlayAusloeser?.focus({ preventScroll: true });
}

function overlays() {
  const menu = $(".menu");
  const qr = $(".qr");
  const credits = $(".credits");
  $(".menu-btn").addEventListener("click", (e) => oeffneOverlay(menu, e.currentTarget));
  $("[data-qr]").addEventListener("click", (e) => oeffneOverlay(qr, $(".menu-btn")));
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-credits]");
    if (btn) oeffneOverlay(credits, btn);
  });
  $$(".overlay__close").forEach((b) => b.addEventListener("click", () => schliesseOverlay()));
  $$(".overlay").forEach((o) =>
    o.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        schliesseOverlay();
      }
      if (e.key === "Tab") fokusFalle(e, o);
    }),
  );
  menu.addEventListener("click", (e) => {
    if (e.target === menu) {
      schliesseOverlay();
      return;
    }
    const herz = e.target.closest("[data-menu-herz]");
    if (herz) {
      toggleFavorit(herz.dataset.menuHerz, herz);
      return;
    }
    const link = e.target.closest("[data-menu-link]");
    if (!link) return;
    e.preventDefault();
    const ziel = document.querySelector(link.getAttribute("href"));
    schliesseOverlay(false);
    if (ziel) geheZuAbschnitt(ziel, { animiert: false });
  });
}

/* ------------------------------------------------------------------ */
/* Formular                                                            */
/* ------------------------------------------------------------------ */

function berechneWochenKompatibel() {
  const ids = [];
  for (const w of WOCHEN) {
    const startIdx = ALLE_TAGE.findIndex((t) => t.iso === w.id);
    if (startIdx < 0) continue;
    const woche = ALLE_TAGE.slice(startIdx, startIdx + 7);
    const hatSperre = woche.some((t) => tageStatus[t.iso] === "nein");
    const anzahlMoeglich = woche.filter((t) => tageStatus[t.iso] === "gut" || tageStatus[t.iso] === "ok").length;
    if (!hatSperre && anzahlMoeglich >= 5) ids.push(w.id);
  }
  return ids;
}

function formular() {
  const form = $(".form");
  const danke = $(".danke");
  const status = $(".form__status");
  const knopf = $('button[type="submit"]', form);
  const namenListe = $("#namen-liste");
  const nameFehler = $("#name-fehler");
  const nameRadios = $$('input[name="nameWahl"]', form);
  let sendet = false;
  const gespeichert = store.get("antwort", null);
  const entwurf = store.get("entwurf", null);
  const vorlage = entwurf || gespeichert;

  const holeNameWahl = () => $('input[name="nameWahl"]:checked', form)?.value || "";
  const loescheNameFehler = () => {
    namenListe.classList.remove("ist-ungueltig");
    nameFehler.hidden = true;
  };
  const aktualisiereSubmitLabel = () => {
    const alt = store.get("antwort", null);
    knopf.textContent = alt?.gesendet ? "Änderungen speichern" : "Antwort abschicken";
  };

  if (vorlage) {
    // Nur Namen aus der Liste. Ein früher frei eingetippter Name wird nicht vorausgewählt.
    for (const alt of [vorlage.nameWahl, vorlage.name]) {
      const norm = alt ? normName(alt) : "";
      const radio = norm ? nameRadios.find((r) => normName(r.value) === norm) : null;
      if (radio) {
        radio.checked = true;
        break;
      }
    }

    form.zielNotiz.value = vorlage.zielNotiz || "";
    form.zeitNotiz.value = vorlage.zeitNotiz || "";
    form.dauerNotiz.value = vorlage.dauerNotiz || "";
    form.kommentar.value = vorlage.kommentar || "";
    const gespeicherteDauerWahl = vorlage.dauerWahl ?? vorlage.dauer ?? "";
    $$('input[name="dauer"]', form).forEach((i) => (i.checked = i.value === gespeicherteDauerWahl));
    aktualisiereKalenderFazit();
    aktualisiereSubmitLabel();
    if (gespeichert?.gesendet) zeigeDanke(gespeichert);
  }

  const sichereEntwurf = () => {
    const wahl = $('input[name="dauer"]:checked', form)?.value || "";
    const nameWahl = holeNameWahl();
    store.set("entwurf", {
      nameWahl,
      name: nameWahl,
      zielNotiz: form.zielNotiz.value,
      zeitNotiz: form.zeitNotiz.value,
      dauerNotiz: form.dauerNotiz.value,
      dauerWahl: wahl,
      dauer: wahl,
      kommentar: form.kommentar.value,
    });
  };
  form.addEventListener("input", sichereEntwurf);
  form.addEventListener("change", (e) => {
    if (e.target.name === "nameWahl") loescheNameFehler();
    sichereEntwurf();
    if (e.target.name === "dauer" && e.target.value === "kommt drauf an" && !form.dauerNotiz.value) {
      form.dauerNotiz.focus();
    }
  });

  $(".fav-grid").addEventListener("click", (e) => {
    const topBtn = e.target.closest("[data-fav-top]");
    if (topBtn) {
      toggleTopFavorit(topBtn.dataset.favTop);
      return;
    }
    const haupt = e.target.closest("[data-fav-toggle]");
    if (haupt) toggleFavorit(haupt.dataset.favToggle, haupt);
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (sendet) return;

    const nameWahl = holeNameWahl();
    if (!nameWahl) {
      nameFehler.textContent = "Wähl bitte kurz deinen Namen aus.";
      nameFehler.hidden = false;
      namenListe.classList.add("ist-ungueltig");
      namenListe.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "center" });
      nameRadios[0]?.focus({ preventScroll: true });
      return;
    }

    const name = nameWahl;

    const wochenIds = berechneWochenKompatibel();
    const favSlugs = ZIELE.filter((z) => favoriten.has(z.slug)).map((z) => z.slug);
    if (topFavorit && favSlugs.includes(topFavorit)) {
      favSlugs.splice(favSlugs.indexOf(topFavorit), 1);
      favSlugs.unshift(topFavorit);
    }

    const zDaten = berechneKalenderDaten();
    const zielNotiz = form.zielNotiz.value.trim();
    const zeitNotiz = form.zeitNotiz.value.trim();
    const dauerNotiz = form.dauerNotiz.value.trim();
    const dauerWahl = $('input[name="dauer"]:checked', form)?.value || "";
    const kommentar = form.kommentar.value.trim();

    // Alle Notizen zusätzlich gebündelt, falls jemand nur eine Spalte liest.
    const sammelNotiz = [
      zielNotiz ? `[Ziele] ${zielNotiz}` : "",
      zeitNotiz ? `[Zeit] ${zeitNotiz}` : "",
      dauerNotiz ? `[Dauer] ${dauerNotiz}` : "",
      kommentar,
    ]
      .filter(Boolean)
      .join(" | ");

    const geraeteId = holeGeraeteId();
    const aktuellerNameNorm = normName(name);
    const antwortIds = ladeAntwortIds();
    const antwortId = antwortIds[aktuellerNameNorm] || neueId();
    const sendeNr = Number(store.get("sendeNr", 0)) + 1;

    const antwort = {
      id: antwortId,
      antwortId,
      geraeteId,
      einreichungId: neueId(),
      name,
      auswahlArt: "liste",
      clientZeit: lokaleIsoZeit(),
      clientZeitzone: Intl.DateTimeFormat?.().resolvedOptions?.().timeZone || "",
      geraetKurz: ermittleGeraetKurz(),
      geraetSendeNr: sendeNr,
      storageAktiv: store.aktiv,
      topFavorit: topFavorit ? zielVon(topFavorit)?.kurz || "" : "",
      favoriten: favSlugs.map((s) => zielVon(s)?.kurz).filter(Boolean),
      zielNotiz,
      tage: { ...tageStatus },
      zeitNotiz,
      wochen: WOCHEN.filter((w) => wochenIds.includes(w.id)).map((w) => w.text),
      wochenIds,
      unsicher: zDaten.markiert === 0,
      dauerWahl,
      dauer: dauerWahl,
      dauerNotiz,
      kommentar,
      alleNotizen: sammelNotiz,
    };
    const warGesendet = Boolean(store.get("antwort", null)?.gesendet);
    store.set("antwort", { ...antwort, nameWahl, gesendet: warGesendet });
    sichereEntwurf();

    if (!CONFIG.endpoint) {
      status.textContent =
        "Das Formular wird gerade noch fertig eingerichtet. Deine Eingaben bleiben hier gespeichert – probier es gleich nochmal.";
      return;
    }

    sendet = true;
    knopf.disabled = true;
    knopf.textContent = "Wird abgeschickt …";
    status.textContent = "";
    try {
      await sende(antwort);
      antwortIds[aktuellerNameNorm] = antwortId;
      speichereAntwortIds(antwortIds);
      store.set("id", antwortId);
      store.set("idName", aktuellerNameNorm);
      store.set("sendeNr", sendeNr);
      const fertig = { ...antwort, nameWahl, gesendet: true };
      store.set("antwort", fertig);
      zeigeDanke(fertig);
    } catch {
      status.textContent = "Konnte nicht gesendet werden. Prüfe kurz deine Verbindung und probier es nochmal.";
    } finally {
      sendet = false;
      knopf.disabled = false;
      aktualisiereSubmitLabel();
    }
  });

  $("[data-aendern]").addEventListener("click", () => {
    const gespeichertAlt = store.get("antwort", null);
    if (gespeichertAlt) store.set("antwort", { ...gespeichertAlt, gesendet: false });
    danke.hidden = true;
    form.hidden = false;
    knopf.textContent = "Änderungen speichern";
    $("#mitmachen").scrollTo({ top: 0, behavior: reduceMotion.matches ? "auto" : "smooth" });
    form.setAttribute("tabindex", "-1");
    form.focus({ preventScroll: true });
  });

  function zeigeDanke(daten) {
    form.hidden = true;
    danke.hidden = false;
    $(".danke__title").textContent = `Danke, ${daten.name}!`;
    const info = $("#danke-info");
    if (info) {
      const stuecke = [];
      if (daten.topFavorit) stuecke.push(`Nr. 1: ${daten.topFavorit}`);
      else if (daten.favoriten?.length) stuecke.push(`Favoriten: ${daten.favoriten.join(", ")}`);
      const z = berechneKalenderDaten();
      const tagAnzahl = z.gut + z.ok;
      if (tagAnzahl > 0) stuecke.push(tagAnzahl === 1 ? "1 möglicher Tag" : `${tagAnzahl} mögliche Tage`);
      if (daten.dauer) stuecke.push(daten.dauer);
      info.textContent = typo(stuecke.join(" · "));
      info.hidden = stuecke.length === 0;
    }
    danke.focus({ preventScroll: true });
  }
}

function neueId() {
  return crypto.randomUUID?.() || String(Date.now()) + Math.random().toString(16).slice(2);
}

async function sende(antwort) {
  const body = JSON.stringify(antwort);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(CONFIG.endpoint, {
      method: "POST",
      body,
      redirect: "follow",
      signal: ctrl.signal,
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.fehler || "Fehler");
  } catch (err) {
    if (err instanceof TypeError && err.name !== "AbortError" && navigator.onLine !== false) {
      await fetch(CONFIG.endpoint, { method: "POST", body, mode: "no-cors" });
      return;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------------------------------ */
/* Start                                                               */
/* ------------------------------------------------------------------ */

function tastaturScroll() {
  const mitmachen = $(".mitmachen");
  const abschnitte = () => $$(".intro, .ziel, .mitmachen");
  let letzterTastenSchritt = 0;
  window.addEventListener("keydown", (e) => {
    if (!sheet.hidden || offenesOverlay) return;
    if (e.target.closest("input, textarea, select, [contenteditable]")) return;
    if (e.key === " " && e.target.closest('button, a[href], [role="radio"], [role="button"]')) return;

    const animiert = !reduceMotion.matches && !e.repeat;

    if (root.dataset.ansicht === "mitmachen") {
      const schritt =
        e.key === "ArrowDown" ? 90
        : e.key === "ArrowUp" ? -90
        : e.key === "PageDown" || (e.key === " " && !e.shiftKey) ? mitmachen.clientHeight * 0.8
        : e.key === "PageUp" || (e.key === " " && e.shiftKey) ? -mitmachen.clientHeight * 0.8
        : e.key === "End" ? mitmachen.scrollHeight
        : e.key === "Home" ? -mitmachen.scrollTop
        : 0;
      if (!schritt) return;
      if (schritt < 0 && e.key !== "Home" && mitmachen.scrollTop <= 0) {
        e.preventDefault();
        const liste = abschnitte();
        geheZuAbschnitt(liste[liste.length - 2], { animiert });
        return;
      }
      if (schritt > 0 && e.key !== "End" && mitmachen.scrollTop + mitmachen.clientHeight >= mitmachen.scrollHeight - 1) return;
      e.preventDefault();
      mitmachen.scrollBy({ top: schritt, behavior: animiert ? "smooth" : "auto" });
      return;
    }

    const liste = abschnitte();
    const idx = Math.max(0, liste.indexOf(aktuellerAbschnitt));
    const zielIdx =
      e.key === "ArrowDown" || e.key === "PageDown" || (e.key === " " && !e.shiftKey) ? Math.min(liste.length - 1, idx + 1)
      : e.key === "ArrowUp" || e.key === "PageUp" || (e.key === " " && e.shiftKey) ? Math.max(0, idx - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? liste.length - 1
      : -1;
    if (zielIdx < 0 || zielIdx === idx) return;
    e.preventDefault();
    // Gehaltene Taste: nicht mit der Tastenwiederholung durch alle Folien rasen.
    const jetzt = performance.now();
    if (e.repeat && jetzt - letzterTastenSchritt < 260) return;
    letzterTastenSchritt = jetzt;
    geheZuAbschnitt(liste[zielIdx], { animiert: !reduceMotion.matches });
  });
}

function klicks() {
  document.addEventListener("click", (e) => {
    const internerLink = e.target.closest('a[href^="#"]');
    if (internerLink && !internerLink.hasAttribute("data-menu-link")) {
      const ziel = document.querySelector(internerLink.getAttribute("href"));
      if (ziel && deck?.contains(ziel)) {
        e.preventDefault();
        geheZuAbschnitt(ziel, { animiert: true, fokus: true });
        return;
      }
    }
    const herz = e.target.closest("[data-herz]");
    if (herz) return toggleFavorit(herz.dataset.herz, herz);
    const auf = e.target.closest("[data-open]");
    if (auf) {
      const trigger = auf.closest(".ziel")?.querySelector(".btn[data-open]") || auf;
      return oeffneSheet(auf.dataset.open, trigger);
    }
  });
}

baueIntro();
baueZiele();
baueMenue();
baueFormular();
richteKalenderEin();
passeNamenAn();
document.fonts?.ready.then(passeNamenAn);
let namenTimer = 0;
let letzteBreite = innerWidth;
window.addEventListener("resize", () => {
  if (innerWidth === letzteBreite) return;
  letzteBreite = innerWidth;
  clearTimeout(namenTimer);
  namenTimer = setTimeout(passeNamenAn, 120);
});
zeigeFavoriten();
setzeIntroSichtbar = startIntro();
if (history.state?.sheet) history.replaceState(null, "");
deckPager();
sheetGesten();
overlays();
formular();
tastaturScroll();
klicks();
