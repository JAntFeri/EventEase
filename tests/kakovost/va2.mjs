// VA-2: kolizije žetonov pri sočasnem ustvarjanju in osnovni statistični test (monobit, frekvenca nibble).
// N anket (privzeto 20000) z 50 sočasnimi odjemalci.
import { req, slot, save, sql } from "./lib.mjs";

const N = Number(process.env.N ?? 20000), C = 50;
const zetoni = [];
const kode = {};
let i = 0;
const t0 = Date.now();
await Promise.all(Array.from({ length: C }, async () => {
  while (i < N) {
    i++;
    const r = await req("POST", "/api/polls", { title: "[KAK] VA-2", organizer_email: "o@example.com", time_slots: [slot("2027-11-01", "10:00")] });
    kode[r.status] = (kode[r.status] ?? 0) + 1;
    if (r.json?.admin_token) zetoni.push(r.json.admin_token, r.json.share_token, r.json.id);
  }
}));
const trajanje = (Date.now() - t0) / 1000;
const dvojniki = zetoni.length - new Set(zetoni).size;
// Monobit in frekvence nibblov na naključnih bitih (brez bitov različice in variante).
let enice = 0, bitov = 0;
const nib = new Array(16).fill(0);
for (const z of zetoni) {
  const h = z.replace(/-/g, "");
  for (let k = 0; k < 32; k++) {
    if (k === 12) continue; // različica
    let v = parseInt(h[k], 16);
    if (k === 16) { v &= 0x3; for (let b = 0; b < 2; b++) { enice += (v >> b) & 1; bitov++; } continue; }
    nib[v]++;
    for (let b = 0; b < 4; b++) enice += (v >> b) & 1;
    bitov += 4;
  }
}
const sn = Math.abs(2 * enice - bitov) / Math.sqrt(bitov);
const pMonobit = Math.exp(-sn * sn / 2) * 0; // izračun p z erfc spodaj
const erfc = (x) => { const t = 1 / (1 + 0.5 * x); return t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))); };
const nTot = nib.reduce((a, b) => a + b, 0), E = nTot / 16;
const chi2 = nib.reduce((a, o) => a + (o - E) ** 2 / E, 0);
const izid = {
  ankete: N, socasnih: C, trajanje_s: trajanje, kode,
  zetonov: zetoni.length, dvojnikov_v_vzorcu: dvojniki,
  dvojniki_v_celotni_bazi: sql(`SELECT (SELECT count(*) FROM polls) - (SELECT count(DISTINCT admin_token) FROM polls)`),
  monobit: { bitov, enic: enice, p: +erfc(sn / Math.SQRT2).toFixed(4) },
  chi2_nibble: { chi2: +chi2.toFixed(2), df: 15, kriticna_0_01: 30.58 },
};
void pMonobit;
save("va2.json", izid);
console.log(izid);
