// VA-1 (izpostavljenost podatkov), VA-6 (zloraba API), FU-4 (časovna pravilnost, del brez brskalnika), ZA-5 (odpoved e-pošte).
// E-pošto ujame nadomestni ukaz curl (MAIL_DIR), način odpovedi se nastavi v MODE_FILE.
import { req, createPoll, vote, slot, save, mails, readMail, setMode, randomUUID, alive } from "./lib.mjs";

const izid = {};
setMode("ok");

// ---------------- VA-1 ----------------
{
  const P = await createPoll("[KAK] VA-1", [slot("2027-06-01", "10:00"), slot("2027-06-02", "10:00")], "organizator.va1@example.com");
  await vote(P.share_token, "Ana", [P.slots[0].id], "ana.va1@example.com");
  await vote(P.share_token, "Bojan", [P.slots[1].id], "bojan.va1@example.com");
  const r = await req("GET", "/api/polls/share/" + P.share_token);
  const polja = new Set();
  const walk = (o, p = "") => { if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) walk(v, Array.isArray(o) ? p + "[]" : (p ? p + "." : "") + k); else polja.add(p); };
  walk(r.json);
  const before = mails();
  await req("POST", `/api/polls/admin/${P.admin_token}/finalize`, { final_slot_id: P.slots[0].id });
  const nova = mails().filter((f) => !before.includes(f)).map(readMail);
  const zaUdelezence = nova.filter((m) => !m.to.includes("organizator.va1@example.com"));
  izid.VA1 = {
    polja_odgovora_share: [...polja],
    vsebuje_organizer_email: r.text.includes("organizator.va1@example.com"),
    vsebuje_participant_emaile: ["ana.va1@example.com", "bojan.va1@example.com"].filter((e) => r.text.includes(e)),
    vsebuje_admin_token: r.text.includes(P.admin_token),
    eposta_udelezencem_vsebuje_admin_token: zaUdelezence.some((m) => JSON.stringify(m).includes(P.admin_token)),
    stevilo_eposte_udelezencem: zaUdelezence.length,
  };
  console.log("VA-1", izid.VA1);
}

// ---------------- VA-6 ----------------
{
  const zrtev = "nekdo.tuj@example.org";
  const poti = [];
  let m0 = mails().length;
  // (a) poskus na vsaki poti brez veljavnega žetona
  const poskusi = [
    ["POST /api/polls (organizer_email = tuj naslov)", () => req("POST", "/api/polls", { title: "[KAK] VA-6", organizer_email: zrtev, time_slots: [slot("2027-06-10", "10:00")] })],
    ["GET /api/polls/share/:t (izmišljen)", () => req("GET", "/api/polls/share/" + randomUUID())],
    ["POST /api/polls/share/:t/vote (izmišljen)", () => req("POST", `/api/polls/share/${randomUUID()}/vote`, { participant_name: "x", participant_email: zrtev, date_votes: [] })],
    ["POST /api/polls/share/:t/suggest (izmišljen)", () => req("POST", `/api/polls/share/${randomUUID()}/suggest`, { suggested_by: "x", dates: ["2027-06-11T10:00:00"] })],
    ["GET /api/polls/admin/:t (izmišljen)", () => req("GET", "/api/polls/admin/" + randomUUID())],
    ["POST /api/polls/admin/:t/finalize (izmišljen)", () => req("POST", `/api/polls/admin/${randomUUID()}/finalize`, { final_slot_id: randomUUID() })],
    ["POST /api/polls/admin/:t/accept-suggestion (izmišljen)", () => req("POST", `/api/polls/admin/${randomUUID()}/accept-suggestion`, { suggestion_id: randomUUID() })],
    ["POST /api/polls/share-email (brez žetona)", () => req("POST", "/api/polls/share-email", { share_link: "https://zlonamerna-stran.example/prijava", title: "Vaš račun bo zaklenjen", recipients: [zrtev] })],
  ];
  for (const [ime, f] of poskusi) {
    const r = await f();
    const n = mails().length;
    const poslano = mails().slice(m0).map(readMail).filter((m) => JSON.stringify(m.to).includes(zrtev)).length;
    poti.push({ pot: ime, status: r.status, poslanih_na_tuj_naslov: poslano });
    m0 = n;
  }
  // (b) omejevanje hitrosti: 25 anket in 35 e-sporočil z enega IP v manj kot minuti (meja: 20 anket, 30 e-sporočil na uro)
  const ankete = [];
  for (let i = 0; i < 25; i++) ankete.push((await req("POST", "/api/polls", { title: `[KAK] VA-6 b ${i}`, organizer_email: "o@example.com", time_slots: [slot("2027-06-12", "10:00")] })).status);
  const eposta = [];
  for (let i = 0; i < 35; i++) eposta.push((await req("POST", "/api/polls/share-email", { share_link: "https://example.org/x", title: "VA-6 b", recipients: [`prejemnik${i}@example.org`] })).status);
  const nadMejo = [...ankete.slice(20), ...eposta.slice(30)];
  izid.VA6 = {
    a_poti: poti,
    N_rele: poti.filter((p) => p.poslanih_na_tuj_naslov > 0 && !p.pot.startsWith("POST /api/polls (")).length,
    b_kode_ankete: ankete.join(","),
    b_kode_eposta: eposta.join(","),
    b_nad_mejo: nadMejo.length,
    b_429: nadMejo.filter((s) => s === 429).length,
    X_429: +(100 * nadMejo.filter((s) => s === 429).length / nadMejo.length).toFixed(1),
  };
  console.log("VA-6", { ...izid.VA6, a_poti: undefined }, poti);
}

// ---------------- FU-4 (strežniški del: e-pošta in .ics) ----------------
const PRIMERI = [
  ["T01 zimski čas", "2027-01-15", "18:00", "Europe/Ljubljana"],
  ["T02 poletni čas", "2027-07-15", "18:00", "Europe/Ljubljana"],
  ["T03 dan prehoda na poletni čas", "2027-03-28", "10:00", "Europe/Ljubljana"],
  ["T04 dan prehoda na zimski čas", "2027-10-31", "10:00", "Europe/Ljubljana"],
  ["T05 00:00 (zima)", "2027-02-10", "00:00", "Europe/Ljubljana"],
  ["T06 23:00 (zima)", "2027-02-10", "23:00", "Europe/Ljubljana"],
  ["T07 23:30 (zima)", "2027-02-11", "23:30", "Europe/Ljubljana"],
  ["T08 29. 2.", "2028-02-29", "12:00", "Europe/Ljubljana"],
  ["T09 brskalnik v New Yorku", "2027-05-05", "18:00", "America/New_York"],
  ["T10 00:00 (poletje)", "2027-08-01", "00:00", "Europe/Ljubljana"],
  ["T11 23:00 (poletje)", "2027-06-20", "23:00", "Europe/Ljubljana"],
  ["T12 09:00 (zima)", "2027-12-01", "09:00", "Europe/Ljubljana"],
];
const lokalno = (d, tz) => new Intl.DateTimeFormat("sv-SE", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(d).replace(" ", "T");
const icsDatum = (v) => new Date(`${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}T${v.slice(9, 11)}:${v.slice(11, 13)}:${v.slice(13, 15)}${v.endsWith("Z") ? "Z" : ""}`);
const plus1h = (date, time) => { const d = new Date(`${date}T${time}:00Z`); d.setUTCHours(d.getUTCHours() + 1); return d.toISOString().slice(0, 16); };
izid.FU4 = { primeri: [] };
for (const [ime, date, time, tz] of PRIMERI) {
  const P = await createPoll(`[KAK] FU-4 ${ime}`, [slot(date, time)]);
  await vote(P.share_token, "Udeleženec", [P.slots[0].id], "udelezenec.fu4@example.com");
  const before = mails();
  const f = await req("POST", `/api/polls/admin/${P.admin_token}/finalize`, { final_slot_id: P.slots[0].id });
  const nova = mails().filter((x) => !before.includes(x)).map(readMail);
  const zIcs = nova.find((m) => m.attachments);
  const zaOrg = nova.find((m) => !m.attachments);
  const pricZac = `${date}T${time}`, pricKon = plus1h(date, time);
  let ics = null, icsZac = null, icsKon = null;
  if (zIcs) {
    ics = Buffer.from(zIcs.attachments[0].content, "base64").toString("utf8");
    const s = ics.match(/DTSTART[^:]*:(\S+)/)[1], e = ics.match(/DTEND[^:]*:(\S+)/)[1];
    icsZac = lokalno(icsDatum(s), tz); icsKon = lokalno(icsDatum(e), tz);
  }
  const besedilo = zIcs?.text ?? "";
  const vrstica = (besedilo.match(/Izbrani termin: (.*)/) ?? [])[1] ?? null;
  izid.FU4.primeri.push({
    ime, pas_brskalnika: tz, poslano_strezniku: P.slots[0] && slot(date, time), shranjeno: [P.slots[0].start_time, P.slots[0].end_time],
    potrditev_status: f.status, pricakovano: [pricZac, pricKon],
    eposta_vrstica: vrstica,
    eposta_ok: !!vrstica && vrstica.includes(`${date} ${time}`) && vrstica.includes(pricKon.replace("T", " ")),
    ics_poslan: !!zIcs, ics_DTSTART_lokalno: icsZac, ics_DTEND_lokalno: icsKon,
    ics_ok: icsZac === pricZac && icsKon === pricKon,
    admin_token: P.admin_token, share_token: P.share_token,
  });
}
console.log("FU-4 (e-pošta, .ics):");
for (const p of izid.FU4.primeri) console.log(" ", p.ime, "| shranjeno", p.shranjeno.join(" – "), "| e-pošta:", p.eposta_vrstica, p.eposta_ok ? "✓" : "✗", "| ics:", p.ics_DTSTART_lokalno, "–", p.ics_DTEND_lokalno, p.ics_ok ? "✓" : "✗");

// ---------------- ZA-5 ----------------
async function scenarij(mode, timeoutMs) {
  // 10 glasov z e-naslovom (obvestilo organizatorju) + 10 potrditev (obvestilo organizatorju in udeležencu z .ics)
  setMode("ok");
  const ankete = [];
  for (let i = 0; i < 10; i++) {
    const P = await createPoll(`[KAK] ZA-5 ${mode} ${i}`, [slot("2027-09-01", "10:00")]);
    await vote(P.share_token, "Pripravljalni", [P.slots[0].id], "prip@example.com");
    ankete.push(P);
  }
  setMode(mode);
  const zahtevki = [
    ...ankete.map((P, i) => () => vote(P.share_token, `Glas ${i}`, [P.slots[0].id], `glas${i}@example.com`)),
    ...ankete.map((P) => () => req("POST", `/api/polls/admin/${P.admin_token}/finalize`, { final_slot_id: P.slots[0].id }, { timeoutMs })),
  ];
  // glasove pošljemo z isto časovno omejitvijo
  const rs = await Promise.all(zahtevki.map((z, i) => (i < 10 ? req("POST", `/api/polls/share/${ankete[i].share_token}/vote`, { participant_name: `Glas ${i}`, participant_email: `glas${i}@example.com`, date_votes: [{ slot_id: ankete[i].slots[0].id, status: "yes" }] }, { timeoutMs }) : z())));
  const r = rs.map((x) => ({ status: x.status, ms: Math.round(x.ms) }));
  const ms = r.map((x) => x.ms).sort((a, b) => a - b);
  return {
    nacin: mode, zahtevkov: r.length,
    A_2s: r.filter((x) => x.status >= 200 && x.status < 300 && x.ms <= 2000).length,
    A_5s: r.filter((x) => x.status >= 200 && x.status < 300 && x.ms <= 5000).length,
    mediana_ms: ms[Math.floor(ms.length / 2)], max_ms: ms.at(-1),
    kode: r.map((x) => x.status).join(","),
  };
}
izid.ZA5 = [];
for (const m of ["ok", "down", "500"]) { izid.ZA5.push(await scenarij(m, 30000)); console.log("ZA-5", izid.ZA5.at(-1)); }
izid.ZA5.push(await scenarij("hang", 30000)); console.log("ZA-5", izid.ZA5.at(-1));
izid.ZA5_po_hang_streznik_odgovarja = await alive();
console.log("po hang strežnik odgovarja:", izid.ZA5_po_hang_streznik_odgovarja);
setMode("ok");
save("va1_va6_fu4_za5.json", izid);
