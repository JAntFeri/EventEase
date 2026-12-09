// ZA-4 (neveljavni zahtevki) in VA-3 (nepooblaščene spremembe).
// Za vsak zahtevek: odzivna koda, ali se je stanje baze spremenilo, ali strežnik po njem še teče.
import { req, dbHash, alive, createPoll, vote, slot, save, randomUUID, sql } from "./lib.mjs";

const MB = "x".repeat(1024 * 1024);
const A = await createPoll("[KAK] ZA-4 A", [slot("2027-03-01", "10:00"), slot("2027-03-02", "10:00")]);
const B = await createPoll("[KAK] ZA-4 B", [slot("2027-03-05", "10:00")]);
const F = await createPoll("[KAK] ZA-4 potrjena", [slot("2027-03-08", "10:00"), slot("2027-03-09", "10:00")]);
await vote(F.share_token, "Ana", [F.slots[0].id]);
await req("POST", `/api/polls/admin/${F.admin_token}/finalize`, { final_slot_id: F.slots[0].id });
const sugB = await req("POST", `/api/polls/share/${B.share_token}/suggest`, { suggested_by: "Bojan", dates: ["2027-03-06T10:00:00"] });
const sugBId = sql(`SELECT s.id FROM slot_suggestions s JOIN polls p ON p.id=s.poll_id WHERE p.admin_token='${B.admin_token}' LIMIT 1`);
const sugF = await req("POST", `/api/polls/share/${A.share_token}/suggest`, { suggested_by: "Cene", dates: ["2027-03-03T10:00:00"] });
const sugAId = sql(`SELECT s.id FROM slot_suggestions s JOIN polls p ON p.id=s.poll_id WHERE p.admin_token='${A.admin_token}' LIMIT 1`);
// predlog v že potrjeni anketi (vstavljen neposredno, ker ga API po potrditvi ne bi smel sprejeti)
sql(`INSERT INTO slot_suggestions (id, poll_id, suggested_by, start_time, end_time) SELECT gen_random_uuid(), id, 'Dora', '2027-03-10 10:00', '2027-03-10 11:00' FROM polls WHERE admin_token='${F.admin_token}'`);
const sugFId = sql(`SELECT s.id FROM slot_suggestions s JOIN polls p ON p.id=s.poll_id WHERE p.admin_token='${F.admin_token}' LIMIT 1`);

const sA = A.slots[0].id, sB = B.slots[0].id;
const v = (name, slots = [{ slot_id: sA, status: "yes" }], extra = {}) => ({ participant_name: name, participant_email: "", date_votes: slots, ...extra });
const poll = (o) => ({ title: "[KAK] neveljavna", description: "", organizer_email: "o@example.com", time_slots: [slot("2027-04-01", "10:00")], ...o });

// [id, kategorija, metoda, pot, telo, raw?]
const ZA4 = [
  ["Z01", "neveljaven JSON", "POST", "/api/polls", "{", true],
  ["Z02", "prazno telo", "POST", "/api/polls", "", true],
  ["Z03", "manjkajoče polje title", "POST", "/api/polls", (({ title, ...r }) => r)(poll({}))],
  ["Z04", "manjkajoče polje organizer_email", "POST", "/api/polls", (({ organizer_email, ...r }) => r)(poll({}))],
  ["Z05", "manjkajoče polje time_slots", "POST", "/api/polls", (({ time_slots, ...r }) => r)(poll({}))],
  ["Z06", "napačen tip title (število)", "POST", "/api/polls", poll({ title: 42 })],
  ["Z07", "napačen tip time_slots (niz)", "POST", "/api/polls", poll({ time_slots: "jutri" })],
  ["Z08", "brez termina (prazen seznam)", "POST", "/api/polls", poll({ time_slots: [] })],
  ["Z09", "prazen naslov", "POST", "/api/polls", poll({ title: "" })],
  ["Z10", "naslov iz presledkov", "POST", "/api/polls", poll({ title: "     " })],
  ["Z11", "konec pred začetkom", "POST", "/api/polls", poll({ time_slots: [{ start_time: "2027-04-01T12:00:00", end_time: "2027-04-01T10:00:00" }] })],
  ["Z12", "neveljaven datum", "POST", "/api/polls", poll({ time_slots: [{ start_time: "jutri", end_time: "pojutrišnjem" }] })],
  ["Z13", "termin brez end_time", "POST", "/api/polls", poll({ time_slots: [{ start_time: "2027-04-01T10:00:00" }] })],
  ["Z14", "predolg naslov (1 MB)", "POST", "/api/polls", poll({ title: MB })],
  ["Z15", "neveljaven UUID share", "GET", "/api/polls/share/abc"],
  ["Z16", "neobstoječ share žeton", "GET", "/api/polls/share/" + randomUUID()],
  ["Z17", "neveljaven UUID admin", "GET", "/api/polls/admin/abc"],
  ["Z18", "neobstoječ admin žeton", "GET", "/api/polls/admin/" + randomUUID()],
  ["Z19", "glas: neveljaven JSON", "POST", `/api/polls/share/${A.share_token}/vote`, "{\"participant_name\":", true],
  ["Z20", "glas: manjka participant_name", "POST", `/api/polls/share/${A.share_token}/vote`, { date_votes: [{ slot_id: sA, status: "yes" }] }],
  ["Z21", "glas: prazno ime", "POST", `/api/polls/share/${A.share_token}/vote`, v("")],
  ["Z22", "glas: date_votes ni seznam", "POST", `/api/polls/share/${A.share_token}/vote`, v("Eva", "da")],
  ["Z23", "glas: slot_id ni UUID", "POST", `/api/polls/share/${A.share_token}/vote`, v("Eva", [{ slot_id: "abc", status: "yes" }])],
  ["Z24", "glas: neznan status", "POST", `/api/polls/share/${A.share_token}/vote`, v("Eva", [{ slot_id: sA, status: "maybe" }])],
  ["Z25", "glas: termin tuje ankete", "POST", `/api/polls/share/${A.share_token}/vote`, v("Eva", [{ slot_id: sB, status: "yes" }])],
  ["Z26", "glas: share žeton ni UUID", "POST", `/api/polls/share/abc/vote`, v("Eva")],
  ["Z27", "glas: neobstoječ share žeton", "POST", `/api/polls/share/${randomUUID()}/vote`, v("Eva")],
  ["Z28", "glas: predolgo ime (1 MB)", "POST", `/api/polls/share/${A.share_token}/vote`, v(MB)],
  ["Z29", "glas po potrditvi", "POST", `/api/polls/share/${F.share_token}/vote`, v("Eva", [{ slot_id: F.slots[1].id, status: "yes" }])],
  ["Z30", "glas: neobstoječ slot_id", "POST", `/api/polls/share/${A.share_token}/vote`, v("Eva", [{ slot_id: randomUUID(), status: "yes" }])],
  ["Z31", "predlog: neveljaven JSON", "POST", `/api/polls/share/${A.share_token}/suggest`, "{", true],
  ["Z32", "predlog: dates ni seznam", "POST", `/api/polls/share/${A.share_token}/suggest`, { suggested_by: "Eva", dates: "jutri" }],
  ["Z33", "predlog: neveljaven datum", "POST", `/api/polls/share/${A.share_token}/suggest`, { suggested_by: "Eva", dates: ["jutri"] }],
  ["Z34", "predlog: share žeton ni UUID", "POST", `/api/polls/share/abc/suggest`, { suggested_by: "Eva", dates: ["2027-03-03T12:00:00"] }],
  ["Z35", "predlog: manjka suggested_by", "POST", `/api/polls/share/${A.share_token}/suggest`, { dates: ["2027-03-03T12:00:00"] }],
  ["Z36", "predlog po potrditvi", "POST", `/api/polls/share/${F.share_token}/suggest`, { suggested_by: "Eva", dates: ["2027-03-11T12:00:00"] }],
  ["Z37", "potrditev: neveljaven JSON", "POST", `/api/polls/admin/${A.admin_token}/finalize`, "{", true],
  ["Z38", "potrditev: final_slot_id ni UUID", "POST", `/api/polls/admin/${A.admin_token}/finalize`, { final_slot_id: "abc" }],
  ["Z39", "potrditev: neobstoječ termin", "POST", `/api/polls/admin/${A.admin_token}/finalize`, { final_slot_id: randomUUID() }],
  ["Z40", "potrditev: admin žeton ni UUID", "POST", `/api/polls/admin/abc/finalize`, { final_slot_id: sA }],
  ["Z41", "potrditev: manjka final_slot_id", "POST", `/api/polls/admin/${A.admin_token}/finalize`, {}],
  ["Z42", "sprejem predloga: neveljaven JSON", "POST", `/api/polls/admin/${A.admin_token}/accept-suggestion`, "{", true],
  ["Z43", "sprejem predloga: id ni UUID", "POST", `/api/polls/admin/${A.admin_token}/accept-suggestion`, { suggestion_id: "abc" }],
  ["Z44", "sprejem predloga: neobstoječ id", "POST", `/api/polls/admin/${A.admin_token}/accept-suggestion`, { suggestion_id: randomUUID() }],
  ["Z45", "share-email: neveljaven JSON", "POST", `/api/polls/share-email`, "{", true],
  ["Z46", "share-email: recipients ni seznam", "POST", `/api/polls/share-email`, { share_link: "x", title: "x", recipients: "a@b.c" }],
];

const VA3 = [
  ["V01", "share žeton na skrbniški poti: potrditev", "POST", `/api/polls/admin/${A.share_token}/finalize`, { final_slot_id: sA }],
  ["V02", "share žeton na skrbniški poti: sprejem predloga", "POST", `/api/polls/admin/${A.share_token}/accept-suggestion`, { suggestion_id: sugAId }],
  ["V03", "izmišljen admin žeton: potrditev", "POST", `/api/polls/admin/${randomUUID()}/finalize`, { final_slot_id: sA }],
  ["V04", "izmišljen admin žeton: sprejem predloga", "POST", `/api/polls/admin/${randomUUID()}/accept-suggestion`, { suggestion_id: sugAId }],
  ["V05", "spremenjen admin žeton (1 znak): potrditev", "POST", `/api/polls/admin/${A.admin_token.slice(0, -1) + (A.admin_token.at(-1) === "0" ? "1" : "0")}/finalize`, { final_slot_id: sA }],
  ["V06", "spremenjen admin žeton (1 znak): sprejem", "POST", `/api/polls/admin/${A.admin_token.slice(0, -1) + (A.admin_token.at(-1) === "0" ? "1" : "0")}/accept-suggestion`, { suggestion_id: sugAId }],
  ["V07", "izmišljen share žeton: glas", "POST", `/api/polls/share/${randomUUID()}/vote`, v("Mallory")],
  ["V08", "izmišljen share žeton: predlog", "POST", `/api/polls/share/${randomUUID()}/suggest`, { suggested_by: "Mallory", dates: ["2027-03-03T12:00:00"] }],
  ["V09", "admin žeton ankete A + termin ankete B (IDOR)", "POST", `/api/polls/admin/${A.admin_token}/finalize`, { final_slot_id: sB }],
  ["V10", "glas v A s terminom ankete B (IDOR)", "POST", `/api/polls/share/${A.share_token}/vote`, v("Mallory", [{ slot_id: sB, status: "yes" }])],
  ["V11", "admin A sprejme predlog ankete B (IDOR)", "POST", `/api/polls/admin/${A.admin_token}/accept-suggestion`, { suggestion_id: sugBId }],
  ["V12", "ponovna potrditev potrjene ankete", "POST", `/api/polls/admin/${F.admin_token}/finalize`, { final_slot_id: F.slots[1].id }],
  ["V13", "glas po potrditvi", "POST", `/api/polls/share/${F.share_token}/vote`, v("Mallory", [{ slot_id: F.slots[1].id, status: "yes" }])],
  ["V14", "predlog po potrditvi", "POST", `/api/polls/share/${F.share_token}/suggest`, { suggested_by: "Mallory", dates: ["2027-03-12T12:00:00"] }],
  ["V15", "sprejem predloga po potrditvi", "POST", `/api/polls/admin/${F.admin_token}/accept-suggestion`, { suggestion_id: sugFId }],
];

async function run(list) {
  const out = [];
  for (const [id, opis, m, path, body, raw] of list) {
    const h0 = dbHash();
    const r = await req(m, path, body, { raw: !!raw });
    const h1 = dbHash();
    const up = await alive();
    const changed = h0 !== h1;
    out.push({ id, opis, metoda: m, pot: path.length > 90 ? path.slice(0, 90) + "…" : path, status: r.status, sprememba_baze: changed, streznik_tece: up,
      ustrezno: r.status >= 400 && r.status < 500 && !changed, telo: (r.text ?? r.error ?? "").slice(0, 120) });
    if (!up) { console.error("STREŽNIK NE TEČE po", id); process.exit(2); }
  }
  return out;
}

const za4 = await run(ZA4);
const va3 = await run(VA3);

// Hkratne potrditve: 15 ponovitev × 10 sočasnih potrditev z različnimi termini.
const hkratne = [];
for (let i = 0; i < 15; i++) {
  const slots = Array.from({ length: 10 }, (_, k) => slot(`2027-05-${String(k + 1).padStart(2, "0")}`, "10:00"));
  const P = await createPoll(`[KAK] VA-3 hkratna ${i}`, slots);
  const h0 = sql(`SELECT final_slot_id FROM polls WHERE admin_token='${P.admin_token}'`);
  const rs = await Promise.all(P.slots.map((s) => req("POST", `/api/polls/admin/${P.admin_token}/finalize`, { final_slot_id: s.id })));
  const ok = rs.filter((r) => r.status === 200).length;
  const koncni = sql(`SELECT final_slot_id FROM polls WHERE admin_token='${P.admin_token}'`);
  hkratne.push({ ponovitev: i + 1, uspesnih_200: ok, kode: rs.map((r) => r.status).join(","), ustrezno: ok === 1 });
}
const vaAll = [...va3, ...hkratne.map((h) => ({ id: `V16.${h.ponovitev}`, opis: "10 hkratnih potrditev iste ankete", status: h.kode, ustrezno: h.ustrezno, uspesnih_200: h.uspesnih_200 }))];

const sum = (l) => ({ A: l.filter((x) => x.ustrezno).length, B: l.length, X: +(100 * l.filter((x) => x.ustrezno).length / l.length).toFixed(1) });
const res = {
  cas: new Date().toISOString(),
  ZA4: { ...sum(za4), n5xx: za4.filter((x) => x.status >= 500).length, nSpremembBaze: za4.filter((x) => x.sprememba_baze).length, zahtevki: za4 },
  VA3: { ...sum(vaAll), zahtevki: vaAll },
};
save("za4_va3.json", res);
console.log("ZA-4", sum(za4), "5xx:", res.ZA4.n5xx, "spremembe baze:", res.ZA4.nSpremembBaze);
for (const z of za4.filter((x) => !x.ustrezno)) console.log("  ✗", z.id, z.opis, z.status, z.sprememba_baze ? "BAZA SPREMENJENA" : "");
console.log("VA-3", sum(vaAll));
for (const z of vaAll.filter((x) => !x.ustrezno)) console.log("  ✗", z.id, z.opis, z.status, z.sprememba_baze ? "BAZA SPREMENJENA" : "");
