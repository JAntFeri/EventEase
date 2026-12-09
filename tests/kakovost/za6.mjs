// ZA-6: obnovljivost po sesutju. Ponovi obliko produkcijskega CMD (`logic &` + proces v ospredju, ki ostane živ, kot nginx),
// med obremenitvijo 10 VU izvede kill -9 procesa logic in 120 s vsako sekundo preverja API. Nato logic zažene ročno
// in preveri, ali so vsi potrjeni (2xx) glasovi v bazi.
// Okolje: START_LOGIC (skripta, ki zažene logic), BASE_URL=http://localhost:3000.
import { spawn, execSync } from "node:child_process";
import { createPoll, vote, slot, alive, sql, save } from "./lib.mjs";

const START = process.env.START_LOGIC;
const OKNO_S = Number(process.env.OKNO_S ?? 120);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const logicPid = () => execSync("pgrep -x logic || true", { encoding: "utf8" }).trim().split("\n").filter(Boolean).map(Number);

const rezultati = [];
for (let rep = Number(process.env.OD ?? 1); rep <= 5; rep++) {
  // "vsebnik": sh zažene logic v ozadju in nato proces v ospredju (namesto nginx)
  const vsebnik = spawn("sh", ["-c", `${START} fast >/dev/null 2>&1 & exec sleep 100000`], { stdio: "ignore", detached: true });
  while (!(await alive())) await sleep(200);
  const P = await createPoll(`[KAK] ZA-6 ${rep}`, [slot("2027-10-01", "10:00")]);
  const potrjeni = [];
  let tece = true;
  const vu = Array.from({ length: 10 }, async (_, k) => {
    let i = 0;
    while (tece) {
      const ime = `za6-${rep}-${k}-${i++}`;
      const r = await vote(P.share_token, ime, [P.slots[0].id]);
      if (r.status >= 200 && r.status < 300) potrjeni.push(ime);
      if (r.status === 0) await sleep(200);
    }
  });
  await sleep(5000);
  const pid = logicPid()[0];
  const tKill = Date.now();
  process.kill(pid, "SIGKILL");
  let tObn = null;
  for (let s = 0; s < OKNO_S; s++) {
    await sleep(1000);
    if (await alive()) { tObn = (Date.now() - tKill) / 1000; break; }
  }
  tece = false;
  await Promise.all(vu);
  const vsebnikZiv = vsebnik.exitCode === null;
  // ročni poseg: ponovni zagon in preverjanje izgube
  const rocni = spawn("sh", ["-c", `${START} fast >/dev/null 2>&1`], { stdio: "ignore", detached: true });
  while (!(await alive())) await sleep(200);
  const vBazi = new Set(sql(`SELECT participant_name FROM votes v JOIN polls p ON p.id=v.poll_id WHERE p.share_token='${P.share_token}'`).split("\n"));
  const izgubljeni = potrjeni.filter((n) => !vBazi.has(n)).length;
  rezultati.push({ ponovitev: rep, T_obn_s: tObn ?? `> ${OKNO_S} (ni obnove)`, vsebnik_se_ni_koncal: vsebnikZiv, potrjenih_pred_sesutjem: potrjeni.length, izgubljenih: izgubljeni });
  console.log(rezultati.at(-1));
  try { process.kill(-vsebnik.pid, "SIGTERM"); } catch {}
  for (const p of logicPid()) try { process.kill(p, "SIGTERM"); } catch {}
  await sleep(1000);
  rocni.unref();
}
save("za6.json", rezultati);
// strežnik pustimo zagnan za nadaljnje meritve
spawn("sh", ["-c", `${START} fast >>${process.env.LOG ?? "/dev/null"} 2>&1`], { stdio: "ignore", detached: true }).unref();
await sleep(1500);
process.exit(0);
