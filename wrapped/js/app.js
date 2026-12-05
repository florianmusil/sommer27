/* Sommer 27 Wrapped – Story-Player und Folien-Animationen (GSAP) */

const g = window.gsap;
g.registerPlugin(window.DrawSVGPlugin, window.ScrambleTextPlugin, window.CustomEase);
window.CustomEase.create("sanft", "0.25,0.1,0.1,1");

const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const zahl = new Intl.NumberFormat("de-DE");
const SVGNS = "http://www.w3.org/2000/svg";

const story = document.getElementById("story");
const folien = [...story.querySelectorAll(".folie")];
const balken = document.getElementById("balken");
const kapitel = document.getElementById("kapitel");
const welle = story.querySelector(".welle");
const sonne = story.querySelector(".sonne");
const sterne = story.querySelector(".sterne");

let aktuell = -1;
let gestartet = false;
let pausiert = false;
let gehalten = false;
let wartet = false;
let verstrichen = 0;
let letzterTick = performance.now();
let aktAktuell = 0;
const standbild = new URLSearchParams(location.search).has("stand");
const timelines = new Map();
const aufraeumen = new Map();

/* ---------- Hilfen ---------- */

function zufall(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function svg(tag, attrs = {}, eltern) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (eltern) eltern.appendChild(el);
  return el;
}

function textTeile(folie, auswahl = ".text > .kicker, .text > .zahl, .text > .headline, .text > .unter, .text > .fuss") {
  return [...folie.querySelectorAll(auswahl)];
}

function auftritt(ziele, extra = {}) {
  return g.from(ziele, {
    y: 22,
    autoAlpha: 0,
    duration: 0.85,
    ease: "expo.out",
    stagger: 0.09,
    ...extra,
  });
}

/* ---------- Texturen: Korn und Sterne ---------- */

function texturen() {
  const n = document.createElement("canvas");
  n.width = n.height = 180;
  const c = n.getContext("2d");
  const bild = c.createImageData(180, 180);
  const r = zufall(7);
  for (let i = 0; i < bild.data.length; i += 4) {
    const v = Math.floor(r() * 255);
    bild.data[i] = bild.data[i + 1] = bild.data[i + 2] = v;
    bild.data[i + 3] = 255;
  }
  c.putImageData(bild, 0, 0);
  story.querySelector(".korn").style.backgroundImage = `url(${n.toDataURL()})`;

  const s = document.createElement("canvas");
  s.width = s.height = 640;
  const k = s.getContext("2d");
  const r2 = zufall(27);
  for (let i = 0; i < 120; i++) {
    const x = r2() * 640, y = r2() * 640;
    const groesse = r2() < 0.88 ? 0.6 + r2() * 0.9 : 1.6 + r2() * 0.8;
    k.globalAlpha = 0.25 + r2() * 0.65;
    k.fillStyle = r2() < 0.15 ? "#ffd9a8" : "#f3efff";
    k.beginPath();
    k.arc(x, y, groesse, 0, Math.PI * 2);
    k.fill();
  }
  sterne.style.backgroundImage = `url(${s.toDataURL()})`;
}

/* ---------- Himmel je Akt ---------- */

const AKTE = {
  1: { ga: "#4b1f93", gb: "#a0236f", gc: "#1d2a8a", sterne: 0.9 },
  2: { ga: "#123a86", gb: "#0d5266", gc: "#2b237d", sterne: 1 },
  3: { ga: "#4a1a6e", gb: "#ff5d5d", gc: "#ff8a3d", sterne: 0.15 },
};

function akt(nr) {
  nr = Number(nr) || 1;
  if (nr === aktAktuell) return;
  aktAktuell = nr;
  const a = AKTE[nr];
  const dauer = ruhig ? 0.3 : 1.6;
  g.to(story, { "--ga": a.ga, "--gb": a.gb, "--gc": a.gc, duration: dauer, ease: "sine.inOut" });
  g.to(sterne, { autoAlpha: a.sterne, duration: dauer });
  if (nr === 3) {
    g.fromTo(sonne, { autoAlpha: 0, yPercent: 22 }, { autoAlpha: 1, yPercent: 0, duration: ruhig ? 0.3 : 2.6, ease: "power2.out" });
  } else {
    g.to(sonne, { autoAlpha: 0, yPercent: 22, duration: 0.6 });
  }
  g.to(kapitel, { autoAlpha: nr === 2 ? 1 : 0, duration: 0.5 });
}

function himmelBewegen() {
  if (ruhig) return;
  g.to(".glow-a", { xPercent: 12, yPercent: 8, duration: 11, ease: "sine.inOut", repeat: -1, yoyo: true });
  g.to(".glow-b", { xPercent: -10, yPercent: -12, duration: 13, ease: "sine.inOut", repeat: -1, yoyo: true });
  g.to(".glow-c", { xPercent: 14, yPercent: -6, duration: 9, ease: "sine.inOut", repeat: -1, yoyo: true });
  g.to(sterne, { yPercent: -4, duration: 60, ease: "none", repeat: -1, yoyo: true });
}

/* ---------- Folien ---------- */

const bauen = {
  titel(f) {
    const tl = g.timeline({ paused: true });
    const sonneEl = f.querySelector(".stempel-sonne");
    const ringText = f.querySelector(".stempel-text");
    const ring = f.querySelector(".stempel-ring");
    const zeilen = f.querySelectorAll(".titel span");
    const claude = f.querySelector(".claude-text");
    const claudeText = claude.textContent;
    if (!ruhig) {
      g.to(f.querySelector(".stempel-svg"), { rotation: 360, duration: 48, ease: "none", repeat: -1, transformOrigin: "50% 50%" });
    }
    tl.from(sonneEl, { scale: 0.5, autoAlpha: 0, duration: 1.6, ease: "expo.out" }, 0)
      .from(ring, { drawSVG: "50% 50%", duration: 1.4, ease: "power2.inOut" }, 0.2)
      .from(ringText, { autoAlpha: 0, duration: 1.2 }, 0.6)
      .fromTo(zeilen, { "--w": 62, autoAlpha: 0, y: 30 }, { "--w": 125, autoAlpha: 1, y: 0, duration: 1.3, ease: "expo.out", stagger: 0.12 }, 0.35)
      .add(auftritt(f.querySelectorAll(".text > .unter:not(.claude)")), 0.9)
      .set(claude, { textContent: "" }, 0)
      .to(claude, { duration: 1.1, scrambleText: { text: claudeText, chars: "abcdefghijklmnopqrstuvwxyz", speed: 0.7 } }, 1.5)
      .from(f.querySelector(".start"), { autoAlpha: 0, y: 10, duration: 0.8, ease: "power2.out" }, 2.1);
    return tl;
  },

  sitze(f) {
    const plan = f.querySelector(".sitzplan");
    const sitze = [];
    const layout = [1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 2];
    for (const typ of layout) {
      const s = document.createElement("span");
      s.className = typ === 0 ? "sitz-gang" : "sitz";
      plan.appendChild(s);
      if (typ === 1) sitze.push(s);
      if (typ === 2) { s.classList.add("leer"); s.dataset.leer = "1"; }
    }
    const leer = plan.querySelector("[data-leer]");
    const zaehler = f.querySelector(".zaehler");
    const tipp = f.querySelector(".tipp-text");
    const tippText = tipp.textContent;
    const stand = { n: 0 };
    const tl = g.timeline({ paused: true });
    tl.call(() => sitze.forEach((s) => s.classList.remove("besetzt")), null, 0)
      .set(stand, { n: 0 }, 0)
      .from(plan, { autoAlpha: 0, y: 30, duration: 0.9, ease: "expo.out" }, 0)
      .from(leer, { autoAlpha: 0, duration: 0.6 }, 0.2);
    sitze.forEach((s, i) => {
      const t = 0.45 + i * 0.085;
      tl.call(() => s.classList.add("besetzt"), null, t);
      tl.fromTo(s, { scale: 0.72 }, { scale: 1, duration: 0.5, ease: "back.out(3)" }, t);
    });
    tl.to(stand, { n: 12, duration: 12 * 0.085 + 0.1, ease: "none", onUpdate: () => { zaehler.textContent = Math.round(stand.n); } }, 0.45)
      .add(auftritt(textTeile(f, ".text > .kicker, .text > .zahl")), 0.1)
      .add(auftritt(f.querySelector(".headline")), 1.25)
      .to(leer, { rotation: -7, duration: 0.09, repeat: 5, yoyo: true, ease: "sine.inOut" }, 1.9)
      .set(leer, { rotation: 0 }, 2.4)
      .set(tipp, { textContent: "" }, 0)
      .from(f.querySelector(".tipp"), { autoAlpha: 0, duration: 0.3 }, 2.55)
      .to(tipp, { duration: 1.6, scrambleText: { text: tippText, chars: "abcdefghijklmnopqrstuvwxyzäöü", speed: 0.9, revealDelay: 0.1 } }, 2.6);
    return tl;
  },

  speed(f) {
    const minEl = f.querySelector(".uhr-min");
    const sekEl = f.querySelector(".uhr-sek");
    const gruppe = f.querySelector(".achse-punkte");
    const finish = f.querySelector(".foto-finish");
    const zeiten = [0, 213, 219, 421, 486, 491, 547];
    const xAus = (t) => 6 + (t / 547) * 308;
    const punkte = zeiten.map((t, i) => svg("circle", { cx: xAus(t), cy: 30, r: i === 6 ? 6 : 4.5 }, gruppe));
    const mitte = (xAus(486) + xAus(491)) / 2;
    const lupe = svg("circle", { cx: mitte, cy: 30, r: 11, fill: "none", stroke: "#ff4d6d", "stroke-width": 1.5 }, finish);
    finish.querySelector(".klammer").setAttribute("d", `M${mitte} 19 V7`);
    const label = finish.querySelector(".klammer-text");
    label.setAttribute("x", mitte);
    label.setAttribute("y", 2);
    const uhr = { t: 0 };
    const dauer = 2.5;
    const tl = g.timeline({ paused: true });
    tl.set(uhr, { t: 0 }, 0)
      .from(f.querySelector(".uhr"), { autoAlpha: 0, scale: 0.9, duration: 0.6, ease: "expo.out" }, 0)
      .from(f.querySelector(".achse"), { drawSVG: 0, duration: 0.8, ease: "power2.inOut" }, 0.1)
      .to(uhr, {
        t: 547, duration: dauer, ease: "none",
        onUpdate: () => {
          const s = Math.round(uhr.t);
          minEl.textContent = Math.floor(s / 60);
          sekEl.textContent = String(s % 60).padStart(2, "0");
        },
      }, 0.35);
    punkte.forEach((p, i) => {
      tl.from(p, { scale: 0, transformOrigin: "50% 50%", duration: 0.45, ease: "back.out(4)" }, 0.35 + dauer * (zeiten[i] / 547));
    });
    tl.from(lupe, { scale: 0, transformOrigin: "50% 50%", duration: 0.5, ease: "back.out(3)" }, 0.35 + dauer + 0.1)
      .from(finish.querySelector(".klammer"), { drawSVG: 0, duration: 0.3 }, 0.35 + dauer + 0.3)
      .from(label, { autoAlpha: 0, y: 4, duration: 0.4 }, 0.35 + dauer + 0.45)
      .fromTo(punkte[6], { attr: { r: 6 } }, { attr: { r: 8 }, duration: 0.3, yoyo: true, repeat: 1 }, 0.35 + dauer)
      .add(auftritt(textTeile(f)), 0.5);
    return tl;
  },

  herzen(f) {
    const deck = f.querySelector(".deck");
    const herz = '<svg viewBox="0 0 24 22"><path d="M12 21C9 18.4 1 13.4 1 7.2 1 3.8 3.6 1.4 6.6 1.4c2.2 0 4 1.2 5.4 3.1 1.4-1.9 3.2-3.1 5.4-3.1 3 0 5.6 2.4 5.6 5.8C23 13.4 15 18.4 12 21z"/></svg>';
    const minis = [];
    for (let i = 0; i < 52; i++) {
      const m = document.createElement("span");
      m.className = "mini" + (i === 51 ? " fehlt" : "");
      m.innerHTML = `<b></b><em>${herz}</em>`;
      deck.appendChild(m);
      minis.push(m);
    }
    const knoepfe = [...f.querySelectorAll(".antwort")];
    const reaktion = f.querySelector(".reaktion");
    const loesung = f.querySelector(".loesung");
    const frage = f.querySelector(".frage");
    const kicker = f.querySelector(".text > .kicker");
    const kickerText = kicker.textContent;
    const SPRUECHE = { 19: "Da war mehr Liebe drin.", 51: "Treffer.", 87: "So verliebt dann doch nicht." };
    let aufloesungTl = null;
    let reaktionTw = null;
    let autoTimer = null;

    function aufloesen(wert) {
      if (f.classList.contains("geloest") || f.dataset.antwort) return;
      f.dataset.antwort = String(wert || "");
      clearTimeout(autoTimer);
      knoepfe.forEach((k) => {
        k.disabled = true;
        k.classList.toggle("richtig", k.dataset.wert === "51");
        k.classList.toggle("daneben", k.dataset.wert !== "51");
      });
      reaktion.textContent = wert ? SPRUECHE[wert] : "Die Antwort ist 51.";
      reaktionTw = g.fromTo(reaktion, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: ruhig ? 0.01 : 0.4 });
      aufloesungTl = g.timeline({ delay: ruhig ? 0.2 : 1.1 });
      aufloesungTl
        .to(kicker, { duration: 0.7, scrambleText: { text: "Auflösung", chars: "abcdefghijklmnopqrstuvwxyzäöü", speed: 0.8 } }, 0)
        .fromTo(frage, { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -10, duration: 0.3 }, 0)
        .call(() => { f.classList.add("geloest"); g.set(frage, { clearProps: "all" }); })
        .fromTo(loesung.children, { y: 22, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.8, ease: "expo.out", stagger: 0.1 })
        .to(minis.slice(0, 51), { rotationY: 180, duration: 0.55, ease: "power2.inOut", stagger: { each: 0.014, from: "random" } }, "<-0.2")
        .to(minis[51], { scale: 1.25, duration: 0.18, yoyo: true, repeat: 3, ease: "sine.inOut" }, ">-0.1")
        .call(() => { wartet = false; verstrichen = 0; });
      if (ruhig) aufloesungTl.progress(1);
    }
    knoepfe.forEach((k) => k.addEventListener("click", (e) => { e.stopPropagation(); aufloesen(Number(k.dataset.wert)); }));

    f._vorbereiten = () => {
      clearTimeout(autoTimer);
      aufloesungTl?.kill();
      reaktionTw?.kill();
      delete f.dataset.antwort;
      f.classList.remove("geloest");
      g.set(minis, { rotationY: 0, scale: 1 });
      g.set([frage, reaktion, ...loesung.children], { clearProps: "all" });
      knoepfe.forEach((k) => { k.disabled = false; k.classList.remove("richtig", "daneben"); });
      reaktion.textContent = "";
      kicker.textContent = kickerText;
      autoTimer = setTimeout(() => aufloesen(0), 14000);
    };
    f._verlassen = () => clearTimeout(autoTimer);

    const tl = g.timeline({ paused: true });
    tl.from(minis, { autoAlpha: 0, y: 12, duration: 0.5, ease: "power2.out", stagger: { each: 0.008, from: "start" } }, 0)
      .add(auftritt(f.querySelectorAll(".text > .kicker, .frage > .headline")), 0.2)
      .from(knoepfe, { autoAlpha: 0, y: 16, scale: 0.92, duration: 0.6, ease: "back.out(2)", stagger: 0.08 }, 0.6);
    return tl;
  },

  kalender(f) {
    const canvas = f.querySelector(".ringe-canvas");
    const zahlEl = f.querySelector(".ring-zahl");
    const ctx = canvas.getContext("2d");
    const farbe = (t) => {
      const stops = [[255, 210, 122], [255, 138, 61], [255, 77, 109]];
      const p = Math.min(1, Math.max(0, t)) * 2;
      const i = Math.min(1, Math.floor(p));
      const a = stops[i], b = stops[i + 1], q = p - i;
      return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * q)).join(",")})`;
    };
    let w = 0;
    function groesse() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const px = canvas.clientWidth || 280;
      if (px * dpr === w) return;
      w = px * dpr;
      canvas.width = canvas.height = w;
    }
    function zeichne(n) {
      groesse();
      ctx.clearRect(0, 0, w, w);
      const mitte = w / 2;
      const ringe = [{ r: w * 0.45, von: 0 }, { r: w * 0.37, von: 365 }];
      const punkt = w * 0.0062;
      ringe.forEach((ring, ri) => {
        for (let i = 0; i < 365; i++) {
          const winkel = -Math.PI / 2 + (i / 365) * Math.PI * 2;
          const x = mitte + Math.cos(winkel) * ring.r;
          const y = mitte + Math.sin(winkel) * ring.r;
          const nr = ring.von + i;
          const an = nr < n && nr < 708;
          ctx.beginPath();
          ctx.arc(x, y, an ? punkt : punkt * 0.7, 0, Math.PI * 2);
          ctx.fillStyle = an ? (ri === 0 ? "#f3efff" : farbe(i / 343)) : "rgba(243,239,255,0.1)";
          ctx.fill();
        }
      });
    }
    const stand = { n: 0 };
    f._vorbereiten = () => { stand.n = 0; zeichne(0); zahlEl.textContent = "0"; };
    const tl = g.timeline({ paused: true });
    tl.set(stand, { n: 0 }, 0)
      .from(f.querySelector(".jahresringe"), { autoAlpha: 0, scale: 0.92, duration: 0.9, ease: "expo.out" }, 0)
      .to(stand, {
        n: 708, duration: 2.8, ease: "power2.inOut",
        onUpdate: () => { zeichne(stand.n); zahlEl.textContent = zahl.format(Math.round(stand.n)); },
      }, 0.3)
      .add(auftritt(textTeile(f)), 0.6);
    return tl;
  },

  mond(f) {
    const bahn = f.querySelector(".bahn");
    const kopf = f.querySelector(".bahn-kopf");
    const laenge = bahn.getTotalLength();
    const funkenGruppe = f.querySelector(".funken");
    const zahlEl = f.querySelector(".km-zahl");
    const halo = f.querySelector(".mond-halo");
    const mondEl = f.querySelector(".mond");
    const mondLabel = f.querySelector(".mond-label");
    const plus = f.querySelector(".km-plus");
    const funken = [];
    const r = zufall(51);
    for (let i = 0; i < 51; i++) funken.push({ el: svg("circle", { r: 1.6 + r() * 1.3, cx: 40, cy: 320, opacity: 0 }, funkenGruppe), p: 0 });

    // Stelle, an der die Bahn am Mond vorbeizieht: dort zeigt der Zähler 384.400 km
    let fMond = 0.8;
    for (let i = 0, best = Infinity; i <= 400; i++) {
      const pt = bahn.getPointAtLength((i / 400) * laenge);
      const d = Math.hypot(pt.x - 250, pt.y - 70);
      if (d < best) { best = d; fMond = i / 400; }
    }
    const kmBei = (p) => (p <= fMond ? (384400 * p) / fMond : 384400 + ((p - fMond) / (1 - fMond)) * 15600);
    const ease = g.parseEase("sanft");
    let tMond = 0.5;
    for (let lo = 0, hi = 1, k = 0; k < 30; k++) { const mid = (lo + hi) / 2; if (ease(mid) < fMond) lo = mid; else hi = mid; tMond = mid; }

    const flug = { p: 0 };
    const zeigen = () => {
      g.set(bahn, { drawSVG: `0% ${flug.p * 100}%` });
      const pt = bahn.getPointAtLength(flug.p * laenge);
      kopf.setAttribute("cx", pt.x);
      kopf.setAttribute("cy", pt.y);
      zahlEl.textContent = zahl.format(Math.round(kmBei(flug.p) / 100) * 100);
    };
    f._vorbereiten = () => { flug.p = 0; zeigen(); };

    const dauer = 3.4;
    const vorbei = 0.4 + dauer * tMond;
    const tl = g.timeline({ paused: true });
    tl.from(mondEl, { autoAlpha: 0, scale: 0.8, transformOrigin: "50% 50%", duration: 1.2, ease: "expo.out" }, 0)
      .from(halo, { autoAlpha: 0, duration: 1 }, 0.2)
      .from(f.querySelectorAll(".wien-punkt, .wien-label, .bahn-spur"), { autoAlpha: 0, duration: 0.6 }, 0.1)
      .from(kopf, { autoAlpha: 0, duration: 0.3 }, 0.35)
      .fromTo(flug, { p: 0 }, { p: 1, duration: dauer, ease: "sanft", onUpdate: zeigen }, 0.4)
      .from(mondLabel, { autoAlpha: 0, y: 6, duration: 0.5 }, vorbei - 0.15)
      .to(halo, { scale: 1.45, transformOrigin: "50% 50%", duration: 0.32, yoyo: true, repeat: 1, ease: "sine.inOut" }, vorbei - 0.1)
      .to(mondEl, { scale: 1.06, transformOrigin: "50% 50%", duration: 0.32, yoyo: true, repeat: 1, ease: "sine.inOut" }, vorbei - 0.1)
      .set(plus, { display: "inline-block" }, 0.4 + dauer)
      .fromTo(plus, { autoAlpha: 0, scale: 0.3 }, { autoAlpha: 1, scale: 1, duration: 0.5, ease: "back.out(3)" }, 0.4 + dauer)
      .from(f.querySelector(".km-anzeige"), { autoAlpha: 0, y: 14, duration: 0.6, ease: "expo.out" }, 0.3)
      .add(auftritt(textTeile(f)), 0.7);
    funken.forEach((fu, i) => {
      const t0 = 0.5 + (i / 51) * 2.4;
      tl.fromTo(fu, { p: 0 }, {
        p: 1, duration: 1.4, ease: "power1.in",
        onUpdate: () => {
          const pt = bahn.getPointAtLength(fu.p * laenge);
          fu.el.setAttribute("cx", pt.x);
          fu.el.setAttribute("cy", pt.y);
          fu.el.setAttribute("opacity", fu.p < 0.05 ? fu.p * 18 : fu.p > 0.85 ? (1 - fu.p) * 6 : 0.9);
        },
      }, t0);
    });
    return tl;
  },

  crew(f) {
    const linien = f.querySelector(".netz-linien");
    const punkteG = f.querySelector(".netz-punkte");
    const r = zufall(12);
    const knoten = [];
    for (let i = 0; i < 12; i++) {
      const w = (i / 12) * Math.PI * 2 + (r() - 0.5) * 0.35;
      const rad = 104 + (r() - 0.5) * 40;
      knoten.push({ x: Math.cos(w) * rad, y: Math.sin(w) * rad });
    }
    const kanten = [];
    for (let i = 0; i < 12; i++) {
      for (let j = i + 1; j < 12; j++) {
        const d = Math.min(j - i, 12 - (j - i));
        if (d <= 4 || r() < 0.22) kanten.push(svg("line", { x1: knoten[i].x, y1: knoten[i].y, x2: knoten[j].x, y2: knoten[j].y }, linien));
      }
    }
    const kerne = knoten.map((k) => {
      const gr = svg("g", {}, punkteG);
      svg("circle", { class: "halo", cx: k.x, cy: k.y, r: 13 }, gr);
      svg("circle", { class: "kern", cx: k.x, cy: k.y, r: 5 }, gr);
      return gr;
    });
    const tl = g.timeline({ paused: true });
    tl.from(kerne, { scale: 0, transformOrigin: "50% 50%", duration: 0.6, ease: "back.out(3)", stagger: { each: 0.05, from: "random" } }, 0)
      .from(kanten, { drawSVG: "50% 50%", duration: 0.9, ease: "power2.out", stagger: { each: 0.018, from: "random" } }, 0.5)
      .to(kerne, { scale: 1.3, transformOrigin: "50% 50%", duration: 0.25, yoyo: true, repeat: 1, ease: "sine.inOut", stagger: 0.05 }, 2.2)
      .add(auftritt(textTeile(f)), 0.4);
    return tl;
  },

  wende(f) {
    const zeilen = [...f.querySelectorAll(".tafel-zeile")];
    const flaps = [];
    zeilen.forEach((z) => {
      const text = z.dataset.text.padEnd(16, " ");
      [...text].forEach((ch) => {
        const s = document.createElement("span");
        s.className = "flap";
        s.dataset.ch = ch;
        s.textContent = " ";
        z.appendChild(s);
        flaps.push(s);
      });
    });
    const tl = g.timeline({ paused: true });
    tl.from(f.querySelector(".tafel"), { autoAlpha: 0, y: 30, duration: 0.8, ease: "expo.out" }, 0)
      .call(() => flaps.forEach((s) => { s.textContent = " "; }), null, 0);
    flaps.forEach((s, i) => {
      if (s.dataset.ch === " ") return;
      const zeile = Math.floor(i / 16);
      const spalte = i % 16;
      tl.to(s, {
        duration: 0.5 + spalte * 0.045 + zeile * 0.18,
        scrambleText: { text: s.dataset.ch, chars: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", speed: 1.4 },
        ease: "none",
      }, 0.35 + zeile * 0.12);
    });
    tl.add(auftritt(textTeile(f)), 1.7);
    return tl;
  },

  karte(f) {
    const tl = g.timeline({ paused: true });
    tl.add(auftritt(textTeile(f)), 0.3);
    const svgEl = f.querySelector(".karte");
    karteLaden.then((K) => {
      if (!K) return;
      kartenBau(svgEl, K, tl);
    });
    return tl;
  },

  finalisten(f) {
    const karten = [...f.querySelectorAll(".zkarte")];
    const tl = g.timeline({ paused: true });
    tl.add(auftritt(textTeile(f, ".text > .kicker, .text > .headline, .text > .unter")), 0.05)
      .fromTo(karten, { y: 26, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, ease: "expo.out", stagger: 0.06 }, 0.25);
    karten.forEach((k, i) => {
      const hinten = k.querySelector(".zkarte-hinten");
      const vorne = k.querySelector(".zkarte-vorne");
      const t0 = 0.95 + i * 0.08;
      tl.fromTo(hinten, { rotationY: 0, autoAlpha: 1, transformPerspective: 700 }, { rotationY: 90, duration: 0.36, ease: "power2.in" }, t0)
        .set(hinten, { autoAlpha: 0 }, t0 + 0.36)
        .fromTo(vorne, { rotationY: -90, transformPerspective: 700 }, { rotationY: 0, duration: 0.55, ease: "power3.out" }, t0 + 0.36);
    });
    tl.from(f.querySelectorAll(".zwerte"), { autoAlpha: 0, duration: 0.6 }, 1.75)
      .from(f.querySelector(".fuss-karten"), { autoAlpha: 0, duration: 0.6 }, 2.2);
    return tl;
  },

  herz(f) {
    const form = f.querySelector(".herz-form");
    const gruppe = f.querySelector(".herz-punkte");
    const laenge = form.getTotalLength();
    const r = zufall(99);
    const punkte = [];
    for (let i = 0; i < 12; i++) {
      const ziel = form.getPointAtLength((i / 12) * laenge);
      const c = svg("circle", { cx: ziel.x, cy: ziel.y, r: 6 }, gruppe);
      punkte.push({ c, dx: (r() - 0.5) * 220, dy: (r() - 0.5) * 200 });
    }
    const tl = g.timeline({ paused: true });
    punkte.forEach((p, i) => {
      tl.fromTo(p.c, { x: p.dx, y: p.dy, autoAlpha: 0 }, { x: 0, y: 0, autoAlpha: 1, duration: 1.1, ease: "expo.inOut" }, 0.1 + i * 0.03);
    });
    tl.fromTo(form, { scale: 0.4, autoAlpha: 0, transformOrigin: "50% 50%" }, { scale: 1, autoAlpha: 1, duration: 0.9, ease: "expo.out" }, 1.2)
      .to(punkte.map((p) => p.c), { autoAlpha: 0, duration: 0.4 }, 1.4)
      .to(form, { scale: 1.07, duration: 0.16, yoyo: true, repeat: 3, ease: "sine.inOut", transformOrigin: "50% 50%" }, 2.2)
      .add(auftritt(textTeile(f)), 0.5);
    return tl;
  },

  fenster(f) {
    const tl = g.timeline({ paused: true });
    tl.add(auftritt(f.querySelectorAll(".fenster-datum, .fenster-tage"), { stagger: 0.12 }), 0.1)
      .from(f.querySelector(".leiste-spur"), { scaleX: 0, transformOrigin: "left center", duration: 0.9, ease: "power2.inOut" }, 0.5)
      .from(f.querySelectorAll(".leiste-fenster"), { scaleX: 0, duration: 0.8, ease: "expo.out", stagger: 0.15 }, 1)
      .from(f.querySelectorAll(".leiste-monat"), { autoAlpha: 0, duration: 0.6 }, 1)
      .add(auftritt(textTeile(f)), 0.6);
    return tl;
  },

  dauer(f) {
    const wertEl = f.querySelector(".dauer-wert");
    const einheitEl = f.querySelector(".dauer-einheit");
    const block = f.querySelector(".leiste-block");
    const PHASEN = [
      { von: 0, bis: 59, eins: "Sekunde", viele: "Sekunden" },
      { von: 1, bis: 59, eins: "Minute", viele: "Minuten" },
      { von: 1, bis: 23, eins: "Stunde", viele: "Stunden" },
      { von: 1, bis: 13, eins: "Tag", viele: "Tage" },
    ];
    // Zeitpunkte der einzelnen Schritte: der erste dauert 0,26 s, jeder weitere etwas kürzer
    PHASEN.forEach((ph) => {
      const r = 0.8;
      ph.zeiten = [];
      let t = 0;
      for (let i = 0; i < ph.bis - ph.von; i++) {
        t += Math.max(0.011, 0.26 * Math.pow(r, i));
        ph.zeiten.push(t);
      }
      ph.dauer = t + 0.06;
    });
    const WOCHEN = { eins: "Woche", viele: "Wochen" };
    let einheitJetzt = "";
    let wechselTl = null;
    // Zahl und Einheit wechseln immer gemeinsam, damit nie "1 Stunden" dasteht
    function zeigen(ph, wert, mitWechsel) {
      const text = wert === 1 ? ph.eins : ph.viele;
      if (text === einheitJetzt) { wertEl.textContent = wert; return; }
      einheitJetzt = text;
      wechselTl?.progress(1).kill();
      if (!mitWechsel || ruhig) { wertEl.textContent = wert; einheitEl.textContent = text; return; }
      wechselTl = g.timeline()
        .to(einheitEl, { yPercent: -60, autoAlpha: 0, duration: 0.12, ease: "power2.in" })
        .call(() => { wertEl.textContent = wert; })
        .set(einheitEl, { textContent: text, yPercent: 60 })
        .to(einheitEl, { yPercent: 0, autoAlpha: 1, duration: 0.26, ease: "back.out(2.2)" });
    }
    f._vorbereiten = () => {
      wechselTl?.kill();
      g.set(einheitEl, { yPercent: 0, autoAlpha: 1 });
      einheitJetzt = "";
      zeigen(PHASEN[0], 0, false);
    };

    const tl = g.timeline({ paused: true });
    const pos = (tag) => `${(tag / 62) * 100}%`;
    tl.add(auftritt(f.querySelectorAll(".dauer-zahl, .text > .kicker")), 0);
    let t = 0.5;
    PHASEN.forEach((ph, i) => {
      const stand = { w: ph.von };
      if (i > 0) {
        tl.call(() => zeigen(ph, ph.von, true), null, t);
        t += 0.22;
      }
      tl.fromTo(stand, { w: 0 }, {
        w: ph.dauer, duration: ph.dauer, ease: "none",
        onUpdate: () => {
          let k = 0;
          while (k < ph.zeiten.length && ph.zeiten[k] <= stand.w) k++;
          zeigen(ph, ph.von + k, false);
        },
      }, t);
      t += ph.dauer + 0.08;
    });
    t += 0.1;
    tl.call(() => zeigen(WOCHEN, 2, true), null, t)
      .fromTo(wertEl, { scale: 1 }, { scale: 1.12, duration: 0.2, yoyo: true, repeat: 1, ease: "power2.out", transformOrigin: "50% 60%" }, t)
      .add(auftritt(textTeile(f, ".text > .headline, .text > .unter")), t + 0.2)
      .from(f.querySelector(".leiste-dauer"), { autoAlpha: 0, y: 16, duration: 0.7, ease: "expo.out" }, t + 0.3)
      .fromTo(block, { left: pos(22), autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, t + 0.7)
      .to(block, { left: pos(28), duration: 1.0, ease: "sine.inOut" }, t + 1.0)
      .to(block, { left: pos(43), duration: 0.75, ease: "power2.inOut" }, t + 2.1)
      .to(block, { left: pos(46), duration: 0.8, ease: "sine.inOut" }, t + 2.95);
    return tl;
  },

  wahl(f) {
    const tore = [...f.querySelectorAll(".tor")];
    const hell = "inset 0 0 0 1.5px rgba(255,210,122,.95), 0 0 46px rgba(255,138,61,.28)";
    const tl = g.timeline({ paused: true });
    tl.from(tore, { autoAlpha: 0, y: 26, duration: 0.8, ease: "expo.out", stagger: 0.12 }, 0.05)
      .from(f.querySelector(".tor-oder"), { autoAlpha: 0, duration: 0.5 }, 0.4)
      .to(tore[0], { boxShadow: hell, duration: 0.45, yoyo: true, repeat: 1 }, 1.1)
      .to(tore[1], { boxShadow: hell, duration: 0.45, yoyo: true, repeat: 1 }, 1.9)
      .to(tore, { boxShadow: hell, duration: 0.5 }, 2.8)
      .add(auftritt(textTeile(f)), 0.5);
    return tl;
  },

  ende(f) {
    const head = f.querySelector(".headline");
    const headText = head.textContent;
    const tl = g.timeline({ paused: true });
    tl.set(head, { textContent: "" }, 0)
      .to(head, { duration: 1.3, scrambleText: { text: headText, chars: "abcdefghijklmnopqrstuvwxyz", speed: 0.8 } }, 0.5)
      .add(auftritt(f.querySelectorAll(".text-oben .unter")), 1.4)
      .from(f.querySelector(".pass"), { autoAlpha: 0, y: 50, rotation: -2, duration: 1.2, ease: "expo.out" }, 1.6)
      .from(f.querySelectorAll(".pass-raster > div"), { autoAlpha: 0, y: 10, duration: 0.5, stagger: 0.06 }, 2.1)
      .from(f.querySelectorAll(".aktion > *"), { autoAlpha: 0, y: 14, duration: 0.7, ease: "expo.out", stagger: 0.1 }, 2.6);
    return tl;
  },
};

/* ---------- Karte ---------- */

const karteLaden = import("./karte-daten.js?v=1").then((m) => m.KARTE).catch(() => null);

function kartenBau(svgEl, K, tl) {
  const [bx, by, bw, bh] = K.box;
  svgEl.setAttribute("viewBox", `${bx} ${by} ${bw} ${bh}`);
  svgEl.setAttribute("preserveAspectRatio", "xMidYMid meet");
  const rahmen = svgEl.getBoundingClientRect();
  const u = Math.max(bw / Math.max(1, rahmen.width || 340), bh / Math.max(1, rahmen.height || 520));

  const defs = svg("defs", {}, svgEl);
  const maske = svg("mask", { id: "karte-maske", maskUnits: "userSpaceOnUse", x: -30000, y: -30000, width: 60000, height: 60000 }, defs);
  const maskKreis = svg("circle", { cx: 0, cy: 0, r: 0, fill: "#fff" }, maske);

  const dreh = svg("g", { class: "dreh" }, svgEl);
  const land = svg("path", { class: "land", d: K.punkte, "stroke-width": K.abstand * 0.5, mask: "url(#karte-maske)" }, dreh);
  const ringe = K.ringe.map((r) => svg("circle", { class: "ring-km", cx: 0, cy: 0, r, "stroke-width": u * 1, "stroke-dasharray": `${u * 2} ${u * 5}` }, dreh));

  const oben = svg("g", {}, svgEl);
  const ringTexte = [];

  const routen = [];
  const pins = [];
  const labels = [];
  K.ziele.forEach((z, i) => {
    const grad = svg("linearGradient", { id: `route-${i}`, gradientUnits: "userSpaceOnUse", x1: 0, y1: 0, x2: z.x, y2: z.y }, defs);
    svg("stop", { offset: 0, "stop-color": "#ffd27a" }, grad);
    svg("stop", { offset: 0.55, "stop-color": "#ff8a3d" }, grad);
    svg("stop", { offset: 1, "stop-color": "#ff4d6d" }, grad);
    routen.push(svg("line", { class: "route", x1: 0, y1: 0, x2: z.x, y2: z.y, stroke: `url(#route-${i})`, "stroke-width": u * 2.6 }, oben));
  });
  K.ziele.forEach((z) => {
    const gr = svg("g", {}, oben);
    svg("circle", { class: "pin-halo", cx: z.x, cy: z.y, r: u * 13 }, gr);
    svg("circle", { class: "pin", cx: z.x, cy: z.y, r: u * 5.5 }, gr);
    pins.push(gr);
    const links = z.x > 0;
    const lg = svg("g", {}, oben);
    const name = svg("text", { class: "ziel-name", x: z.x + (links ? -u * 12 : u * 12), y: z.y - u * 2, "font-size": u * 14.5, "text-anchor": links ? "end" : "start" }, lg);
    name.textContent = z.slug === "singapur-malaysia" ? "Singapur" : z.name;
    const km = svg("text", { class: "ziel-km", x: z.x + (links ? -u * 12 : u * 12), y: z.y + u * 13, "font-size": u * 10.5, "text-anchor": links ? "end" : "start" }, lg);
    km.textContent = `${zahl.format(z.km)} km`;
    labels.push(lg);
  });
  const wienG = svg("g", {}, oben);
  svg("circle", { class: "pin-halo", cx: 0, cy: 0, r: u * 15 }, wienG);
  svg("circle", { class: "wien", cx: 0, cy: 0, r: u * 6.5 }, wienG);
  const wienText = svg("text", { class: "ziel-name", x: u * 14, y: -u * 8, "font-size": u * 14.5 }, wienG);
  wienText.textContent = "Wien";

  ringBeschriften(K, u, oben, ringTexte);

  const maxR = Math.hypot(Math.max(Math.abs(bx), Math.abs(bx + bw)), Math.max(Math.abs(by), Math.abs(by + bh))) * 1.1;

  tl.set(dreh, { rotation: -K.drehung, svgOrigin: "0 0" }, 0)
    .from(wienG, { scale: 0, svgOrigin: "0 0", duration: 0.6, ease: "back.out(3)" }, 0)
    .fromTo(maskKreis, { attr: { r: 0 } }, { attr: { r: maxR }, duration: 1.8, ease: "power2.in" }, 0.15)
    .from(ringe, { autoAlpha: 0, duration: 0.8, stagger: 0.12 }, 0.3)
    .to(dreh, { rotation: 0, svgOrigin: "0 0", duration: 1.7, ease: "power3.inOut" }, 1.3)
    .from(ringTexte, { autoAlpha: 0, duration: 0.6, stagger: 0.08 }, 2.8)
    .fromTo(routen, { drawSVG: "0%" }, { drawSVG: "100%", duration: 1.2, ease: "power2.inOut" }, 3)
    .from(pins, { scale: 0, transformOrigin: "50% 50%", duration: 0.55, ease: "back.out(3)" }, 4.05)
    .from(labels, { autoAlpha: 0, y: u * 6, duration: 0.6, ease: "power2.out" }, 4.25);
  if (!ruhig) {
    pins.forEach((p) => g.to(p.querySelector(".pin-halo"), { scale: 1.5, transformOrigin: "50% 50%", autoAlpha: 0.2, duration: 1.4, repeat: -1, yoyo: true, ease: "sine.inOut" }));
  }
  if (story.querySelector(".folie.ist-aktiv") === svgEl.closest(".folie")) {
    tl.restart();
    if (ruhig) tl.progress(1);
  }
}

/* Ringe beschriften: freie Stelle am Ring suchen, weg von Routen, Pins und Namen */
function ringBeschriften(K, u, eltern, liste) {
  const [bx, by, bw, bh] = K.box;
  const belegt = [];
  K.ziele.forEach((z) => {
    const links = z.x > 0;
    const name = z.slug === "singapur-malaysia" ? "Singapur" : z.name;
    const w = Math.max(name.length * 0.68 * 14.5, 9 * 0.62 * 10.5) * u;
    const x0 = links ? z.x - 12 * u - w : z.x + 12 * u;
    belegt.push({ l: x0 - 5 * u, r: x0 + w + 5 * u, t: z.y - 20 * u, b: z.y + 20 * u });
    belegt.push({ l: z.x - 15 * u, r: z.x + 15 * u, t: z.y - 15 * u, b: z.y + 15 * u });
  });
  belegt.push({ l: -18 * u, r: 70 * u, t: -30 * u, b: 18 * u });
  const ueber = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
  const aufRoute = (box) => K.ziele.some((z) => {
    for (let i = 0; i <= 60; i++) {
      const x = (z.x * i) / 60, y = (z.y * i) / 60;
      if (x > box.l && x < box.r && y > box.t && y < box.b) return true;
    }
    return false;
  });
  const winkel = [];
  for (let a = 160; a <= 250; a += 3) winkel.push(a);
  for (let a = 157; a >= 20; a -= 3) winkel.push(a);
  for (let a = 253; a <= 340; a += 3) winkel.push(a);
  const fs = 10.5 * u;
  K.ringe.forEach((r) => {
    const txt = `${zahl.format(r)} km`;
    const w = txt.length * 0.6 * fs;
    for (const a of winkel) {
      const rad = (a * Math.PI) / 180;
      const x = Math.cos(rad) * r, y = Math.sin(rad) * r;
      const box = { l: x - w / 2 - 4 * u, r: x + w / 2 + 4 * u, t: y - fs * 0.6 - 3 * u, b: y + fs * 0.6 + 3 * u };
      if (box.l < bx + 8 * u || box.r > bx + bw - 8 * u || box.t < by + bh * 0.08 || box.b > by + bh * 0.85) continue;
      if (belegt.some((b) => ueber(b, box)) || aufRoute(box)) continue;
      belegt.push(box);
      const t = svg("text", { class: "ring-text", x, y: y + fs * 0.36, "font-size": fs, "text-anchor": "middle", "stroke-width": 5 * u }, eltern);
      t.textContent = txt;
      liste.push(t);
      break;
    }
  });
}

/* ---------- Player ---------- */

folien.forEach(() => {
  const s = document.createElement("span");
  s.appendChild(document.createElement("i"));
  balken.appendChild(s);
});
const fuellungen = [...balken.querySelectorAll("i")];

function bilderLaden() {
  story.querySelectorAll("img[data-src]").forEach((img) => {
    img.src = img.dataset.src;
    img.removeAttribute("data-src");
  });
}

function zeige(n) {
  n = Math.max(0, Math.min(folien.length - 1, n));
  const alt = folien[aktuell];
  const neu = folien[n];
  if (alt && alt !== neu) {
    timelines.get(alt)?.pause();
    alt._verlassen?.();
    alt.classList.remove("ist-aktiv");
    g.to(alt, { autoAlpha: 0, duration: ruhig ? 0.15 : 0.35, ease: "power2.out", overwrite: true });
  }
  aktuell = n;
  verstrichen = 0;
  wartet = neu.dataset.warten === "1";
  neu.classList.add("ist-aktiv");
  akt(neu.dataset.akt);
  fuellungen.forEach((el, i) => g.set(el, { scaleX: i < n ? 1 : 0 }));
  if (neu.dataset.ende) fuellungen.forEach((el) => g.set(el, { scaleX: 1 }));

  g.fromTo(neu, { autoAlpha: 0 }, { autoAlpha: 1, duration: ruhig ? 0.2 : 0.45, ease: "power2.out", overwrite: true });
  let tl = timelines.get(neu);
  if (!tl) {
    const bau = bauen[neu.dataset.id];
    tl = bau ? bau(neu) : g.timeline({ paused: true });
    timelines.set(neu, tl);
  }
  neu._vorbereiten?.();
  neu._bereit = false;
  tl.eventCallback("onComplete", () => { neu._bereit = true; });
  tl.restart();
  if (ruhig) { tl.progress(1); neu._bereit = true; }
}

/* Lesezeit läuft erst, wenn die Folie fertig aufgebaut ist und ihre Fotos geladen sind */
function folieBereit(f) {
  if (!f._bereit) return false;
  for (const img of f.querySelectorAll("img")) if (!img.complete) return false;
  return true;
}

function weiter() {
  if (anleitungAktiv) { anleitungWeg(); return; }
  if (!gestartet) {
    gestartet = true;
    bilderLaden();
  }
  if (folien[aktuell]?.dataset.ende) return;
  if (aktuell < folien.length - 1) zeige(aktuell + 1);
}

function zurueck() {
  if (anleitungAktiv) { anlTl.restart(); return; }
  if (aktuell > 1) zeige(aktuell - 1);
  else if (aktuell === 1) zeige(0);
}

function pause(an) {
  pausiert = an;
  if (anleitungAktiv) { if (an) anlTl.pause(); else anlTl.resume(); return; }
  const tl = timelines.get(folien[aktuell]);
  if (!tl) return;
  if (an) tl.pause();
  else if (tl.progress() < 1) tl.resume();
}

function tick(jetzt) {
  const dt = Math.min(0.1, (jetzt - letzterTick) / 1000);
  letzterTick = jetzt;
  const f = folien[aktuell];
  if (f && gestartet && !pausiert && !wartet && !standbild && folieBereit(f)) {
    const lesen = Number(f.dataset.lesen) || 0;
    if (lesen > 0) {
      verstrichen += dt;
      const p = Math.min(1, verstrichen / lesen);
      g.set(fuellungen[aktuell], { scaleX: p });
      if (p >= 1) weiter();
    }
  }
  requestAnimationFrame(tick);
}

/* ---------- Bedienung erklären: kommt bei jedem Öffnen vor der ersten Folie ---------- */

const anleitung = document.getElementById("anleitung");
const ANL_DAUER = 5;
let anleitungAktiv = false;
let anlTl = null;

function anleitungBauen() {
  const zonen = [...anleitung.querySelectorAll(".anl-zone")];
  const halten = anleitung.querySelector(".anl-halten");
  const ring = anleitung.querySelector(".anl-ring-voll");
  const an = { borderColor: "rgba(255, 210, 122, 1)", backgroundColor: "rgba(255, 210, 122, 0.1)", duration: 0.2 };
  const aus = { borderColor: "rgba(243, 239, 255, 0.38)", backgroundColor: "rgba(243, 239, 255, 0.03)", duration: 0.35 };
  const tl = g.timeline({ paused: true, onComplete: anleitungWeg });
  tl.fromTo(anleitung.querySelector(".anl-uhr i"), { scaleX: 0 }, { scaleX: 1, duration: ANL_DAUER, ease: "none" }, 0)
    .fromTo(ring, { drawSVG: "0%" }, { drawSVG: "0%", duration: 0.01 }, 0);
  if (ruhig) return tl;
  tl.add(auftritt(anleitung.querySelectorAll(".anl-kopf > *")), 0.05)
    .add(auftritt([...zonen, halten, anleitung.querySelector(".anl-weg")], { stagger: 0.08 }), 0.2);
  // Vorführen: erst rechts tippen, dann links, dann gedrückt halten
  const tippen = (zone, t) => {
    const punkt = zone.querySelector(".anl-tipp");
    const label = zone.querySelector(".anl-label");
    tl.to(zone, an, t)
      .to(label, { color: "#ffd27a", duration: 0.2 }, t)
      .fromTo(punkt, { scale: 1, opacity: 0.5 }, { scale: 0.78, opacity: 1, duration: 0.14, yoyo: true, repeat: 1, ease: "power2.out" }, t + 0.05)
      .fromTo(punkt.querySelector("i"), { scale: 0.5, opacity: 0.9 }, { scale: 2.3, opacity: 0, duration: 0.75, ease: "expo.out" }, t + 0.12)
      .to(zone, aus, t + 0.8)
      .to(label, { color: "#f3efff", duration: 0.35 }, t + 0.8);
  };
  tippen(zonen[1], 0.95);
  tippen(zonen[0], 1.95);
  const haltenLabel = halten.querySelector(".anl-label");
  tl.to(halten, an, 2.95)
    .to(haltenLabel, { color: "#ffd27a", duration: 0.2 }, 2.95)
    .fromTo(ring, { drawSVG: "0%" }, { drawSVG: "100%", duration: 1.1, ease: "none" }, 3.0)
    .to(halten, aus, 4.35)
    .to(haltenLabel, { color: "#f3efff", duration: 0.35 }, 4.35);
  return tl;
}

function anleitungZeigen() {
  anleitungAktiv = true;
  story.classList.add("mit-anleitung");
  anlTl = anlTl || anleitungBauen();
  g.fromTo(anleitung, { autoAlpha: 0 }, { autoAlpha: 1, duration: ruhig ? 0.2 : 0.45, ease: "power2.out" });
  anlTl.restart();
}

function anleitungWeg() {
  if (!anleitungAktiv) return;
  anleitungAktiv = false;
  anlTl.pause();
  story.classList.remove("mit-anleitung");
  g.to(anleitung, { autoAlpha: 0, duration: ruhig ? 0.15 : 0.35, ease: "power2.out" });
  zeige(0);
}

anleitung.querySelector(".anl-weg").addEventListener("click", (e) => {
  e.stopPropagation();
  anleitungWeg();
});

/* Bedienung: Tippen rechts weiter, links zurück, Halten pausiert */
let druck = null;
let halteTimer = null;

function welleZeigen(x, y) {
  if (ruhig) return;
  const i = document.createElement("i");
  i.style.left = `${x}px`;
  i.style.top = `${y}px`;
  welle.appendChild(i);
  g.fromTo(i, { scale: 0.4, autoAlpha: 1 }, { scale: 9, autoAlpha: 0, duration: 0.8, ease: "expo.out", onComplete: () => i.remove() });
}

story.addEventListener("pointerdown", (e) => {
  if (e.target.closest(".interaktiv, button, a")) return;
  if (e.button !== undefined && e.button !== 0) return;
  druck = { x: e.clientX, y: e.clientY, zeit: performance.now() };
  gehalten = false;
  clearTimeout(halteTimer);
  halteTimer = setTimeout(() => {
    gehalten = true;
    pause(true);
  }, 240);
});

story.addEventListener("pointerup", (e) => {
  clearTimeout(halteTimer);
  if (!druck) return;
  const rect = story.getBoundingClientRect();
  const war = druck;
  druck = null;
  if (gehalten) {
    gehalten = false;
    pause(false);
    return;
  }
  if (Math.hypot(e.clientX - war.x, e.clientY - war.y) > 30) return;
  const x = e.clientX - rect.left;
  welleZeigen(x, e.clientY - rect.top);
  if (anleitungAktiv) { if (x < rect.width * 0.3) zurueck(); else weiter(); return; }
  if (!gestartet || aktuell === 0) { weiter(); return; }
  if (x < rect.width * 0.3) zurueck();
  else weiter();
});

story.addEventListener("pointercancel", () => {
  clearTimeout(halteTimer);
  druck = null;
  if (gehalten) { gehalten = false; pause(false); }
});

story.addEventListener("contextmenu", (e) => e.preventDefault());

document.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight" || e.key === " " || e.key === "Enter") {
    if (e.target.closest?.("button, a")) return;
    e.preventDefault();
    weiter();
  } else if (e.key === "ArrowLeft") {
    e.preventDefault();
    zurueck();
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause(true);
  else if (!gehalten) pause(false);
});

story.querySelector(".nochmal").addEventListener("click", (e) => {
  e.stopPropagation();
  zeige(1);
});

/* Start */
const sprung = Number(new URLSearchParams(location.search).get("folie"));
texturen();
himmelBewegen();
const schrift = document.fonts?.load ? Promise.all([
  document.fonts.load('850 16px "Archivo"'),
  document.fonts.load('500 16px "Archivo"'),
]).catch(() => null) : Promise.resolve();
Promise.race([schrift, new Promise((r) => setTimeout(r, 1500))]).then(() => {
  bilderLaden();
  if (standbild || sprung > 0) zeige(0);
  else anleitungZeigen();
  requestAnimationFrame((t) => { letzterTick = t; tick(t); });
});

/* Testzugang: ?folie=9 springt direkt zu einer Folie */
if (sprung > 0) {
  setTimeout(() => { gestartet = true; bilderLaden(); zeige(sprung - 1); }, 1600);
}

/* Nur für lokale Tests (?stand): direkt springen und Endzustand zeigen */
if (standbild) {
  window.__w = {
    zu: (n) => { gestartet = true; bilderLaden(); zeige(n - 1); },
    fertig: () => { timelines.get(folien[aktuell])?.progress(1); },
    bei: (t) => { timelines.get(folien[aktuell])?.pause(t); },
  };
}
