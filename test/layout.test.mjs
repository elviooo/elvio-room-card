// Maße aus dem Stylesheet: Was auf dem Handy nebeneinander und in eine Zeile muss, wird hier
// nachgerechnet. Ein Browser ist dafür nicht nötig, die Regeln stehen als Text in der Karte.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const SRC = readFileSync(new URL("../elvio-room-card.js", import.meta.url), "utf8");
const PHONE = SRC.slice(SRC.lastIndexOf("@media (max-width: 760px)"));
const BASE = SRC.slice(0, SRC.lastIndexOf("@media (max-width: 760px)"));

// Alle Deklarationen genau dieses Selektors, in der Reihenfolge der Datei. Die Kurzform
// „font“ setzt Schriftgröße und Zeilenhöhe zurück – genau daran hing der Fehler.
function rules(css, selector) {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const out = {};
  for (const m of css.matchAll(new RegExp(`(?:^|\\n)[ \\t]*${esc} \\{([^}]*)\\}`, "g"))) {
    for (const d of m[1].replace(/\/\*[^]*?\*\//g, "").split(";")) {
      const i = d.indexOf(":");
      if (i < 0) continue;
      const key = d.slice(0, i).trim();
      if (key === "font") { delete out["font-size"]; delete out["line-height"]; }
      out[key] = d.slice(i + 1).trim();
    }
  }
  return out;
}

// Rechnet px, vw, calc(), min() und var(--n) aus.
function px(value, { vw, n }) {
  const js = value.replace(/var\(--n\)/g, String(n)).replace(/calc\(/g, "(").replace(/\bmin\(/g, "Math.min(")
    .replace(/([\d.]+)vw/g, (_, v) => String((v * vw) / 100)).replace(/([\d.]+)px/g, "$1");
  assert.match(js, /^[\d\s.+\-*/(),Mathmin]+$/, `nicht berechenbar: ${value}`);
  return Function(`return ${js}`)();
}

test("Hinweis-Feld: zwei Zeilen passen in die feste Höhe", () => {
  const chip = rules(BASE, ".chip");
  const line = Number(chip["line-height"]);
  assert.ok(line > 0, "nach „font: inherit“ fehlt eine eigene Zeilenhöhe – es gilt die des Dashboards (1,6)");
  // Titel in der geerbten Schrift (14 px), Untertitel mit 11 px, dazu 2 px Rand.
  const small = parseFloat(rules(BASE, ".chip span")["font-size"]);
  assert.ok((14 + small) * line + 2 <= parseFloat(chip.height), "Titel und Untertitel sind höher als das Feld");
});

test("Leiste unten: „Einstellungen“ bleibt bei sechs Einträgen in seinem Feld", () => {
  const tab = rules(PHONE, ".tab"), label = rules(PHONE, ".tab-label"), bar = rules(PHONE, ".tabbar");
  // Gemessen: „Einstellungen“ ist samt Laufweite 6,1-mal so breit wie die Schrift hoch.
  for (const vw of [360, 375, 390, 402, 430]) for (const n of [3, 4, 5, 6]) {
    const width = px(tab.width, { vw, n });
    assert.ok(px(label["font-size"], { vw, n }) * 6.1 <= width + 0.05, `${vw}px, ${n} Einträge: Text breiter als ${width}px`);
    const [, side] = bar.padding.split(" ");
    assert.ok(n * width + (n - 1) * parseFloat(bar.gap) + 2 * parseFloat(side) + 2 <= vw, `${vw}px, ${n} Einträge: Leiste breiter als das Display`);
  }
});

test("Leiste unten: mit bis zu vier Einträgen bleibt die Schrift 10 px groß", () => {
  const label = rules(PHONE, ".tab-label");
  for (const vw of [360, 390, 430]) for (const n of [3, 4]) assert.equal(px(label["font-size"], { vw, n }), 10);
});

test("Kachel mit Symbol: „Wärmepumpe“ passt auf dem Handy in eine Zeile", () => {
  const right = (css, sel) => parseFloat((rules(css, sel)["padding-right"] || "").trim());
  const pad = right(PHONE, ".tile");
  // Zwei Spalten: 12 px Rand außen, 10 px Lücke; links 20 px Innenabstand.
  const text = (390 - 24 - 10) / 2 - 20 - (Number.isNaN(pad) ? 64 : pad);
  assert.ok(text >= 98, `Textbreite ${text}px, „Wärmepumpe“ braucht 98 px`);
  const icon = parseFloat(rules(BASE, ".icon").right) + 22;
  assert.ok((Number.isNaN(pad) ? 64 : pad) >= icon + 6, "Text liefe unter das Symbol");
});
