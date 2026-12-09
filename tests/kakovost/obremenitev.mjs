// ZA-1 in ZA-2: obremenitev z mešanico iz tests/system/k6/skupno.js (nadomestek za k6, ki v okolju ni na voljo).
// VU navidezni uporabniki v zanki: 80 % udeleženec (GET anketa, POST glas, 20 % še predlog), 10 % organizator (ustvari, GET admin),
// 10 % potrditev nove ankete. Razmislek 1–3 s. EMAIL_PCT = delež glasov z e-naslovom (in potrditev z e-pošto).
// Ob izpadu procesa logic ga skripta zabeleži kot sesutje in zažene znova (START_LOGIC), da meritev teče naprej.
import { spawn, execSync } from "node:child_process";
import { req, slot, save, alive } from "./lib.mjs";

const VU = Number(process.env.VU ?? 150), DUR = Number(process.env.DURATION_S ?? 180), EMAIL = Number(process.env.EMAIL_PCT ?? 0);
const IME = process.env.IME ?? "za1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pid = () => execSync("pgrep -x logic || true", { encoding: "utf8" }).trim();
const stat = { veljavnih: 0, n5xx: 0, prekinjenih: 0, kode: {}, sesutja: [], rss_mb: [] };
const rec = (r) => { stat.veljavnih++; stat.kode[r.status] = (stat.kode[r.status] ?? 0) + 1; if (r.status >= 500) stat.n5xx++; if (r.status === 0) stat.prekinjenih++; return r; };
const ustvari = async () => {
  const r = rec(await req("POST", "/api/polls", { title: `[KAK] ${IME}`, organizer_email: Math.random() < EMAIL ? "org@example.com" : "", time_slots: [slot("2027-12-01", "10:00"), slot("2027-12-02", "10:00")] }));
  if (!r.json?.share_token) return null;
  const p = rec(await req("GET", "/api/polls/share/" + r.json.share_token));
  return p.json ? { ...r.json, slots: p.json.time_slots } : null;
};
const ankete = [];
for (let k = 0; k < 20; k++) { const a = await ustvari(); if (a) ankete.push(a); }
stat.veljavnih = 0; stat.kode = {}; stat.n5xx = 0; stat.prekinjenih = 0;

const konec = Date.now() + DUR * 1000;
let zadnjiPid = pid();
const nadzor = (async () => {
  while (Date.now() < konec) {
    await sleep(5000);
    const p = pid();
    try { stat.rss_mb.push(+(Number(execSync(`ps -o rss= -p ${p}`, { encoding: "utf8" })) / 1024).toFixed(1)); } catch {}
    if (p !== zadnjiPid || !p) {
      stat.sesutja.push({ cas: new Date().toISOString(), prej: zadnjiPid });
      if (!p) { spawn("sh", ["-c", `${process.env.START_LOGIC} fast >>${process.env.LOG ?? "/dev/null"} 2>&1`], { stdio: "ignore", detached: true }).unref(); while (!(await alive())) await sleep(200); }
      zadnjiPid = pid();
    }
  }
})();
let n = 0;
await Promise.all(Array.from({ length: VU }, async () => {
  while (Date.now() < konec) {
    const x = Math.random();
    if (x < 0.8) {
      const a = ankete[Math.floor(Math.random() * ankete.length)];
      rec(await req("GET", "/api/polls/share/" + a.share_token));
      await sleep(1000 + Math.random() * 2000);
      rec(await req("POST", `/api/polls/share/${a.share_token}/vote`, { participant_name: `vu-${n++}`, participant_email: Math.random() < EMAIL ? "u@example.com" : "", date_votes: a.slots.map((s) => ({ slot_id: s.id, status: Math.random() < 0.5 ? "yes" : "if_need_be" })) }));
      if (Math.random() < 0.2) rec(await req("POST", `/api/polls/share/${a.share_token}/suggest`, { suggested_by: `vu-${n}`, dates: ["2027-12-03T10:00:00"] }));
    } else if (x < 0.9) {
      const a = await ustvari();
      if (a) { rec(await req("GET", "/api/polls/admin/" + a.admin_token)); ankete.push(a); }
    } else {
      const a = await ustvari();
      if (a) { if (EMAIL) rec(await req("POST", `/api/polls/share/${a.share_token}/vote`, { participant_name: "x", participant_email: "u@example.com", date_votes: [{ slot_id: a.slots[0].id, status: "yes" }] }));
        rec(await req("POST", `/api/polls/admin/${a.admin_token}/finalize`, { final_slot_id: a.slots[0].id })); }
    }
    await sleep(1000 + Math.random() * 2000);
  }
}));
await nadzor;
const izid = { VU, trajanje_s: DUR, email_delez: EMAIL, ...stat, X_odpovedi: +(100 * (stat.n5xx + stat.prekinjenih) / stat.veljavnih).toFixed(4), N_crash: stat.sesutja.length,
  rss_mb_min_max: [Math.min(...stat.rss_mb), Math.max(...stat.rss_mb)] };
delete izid.rss_mb;
save(`${IME}.json`, izid);
console.log(izid);
