// Skupne pomožne funkcije za meritve kakovosti (naloga 8).
// Okolje: BASE_URL (privzeto http://localhost:8080), TEST_DATABASE_URL, MAIL_DIR (ujeta e-pošta nadomestnega curl), MODE_FILE.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";

export const BASE = process.env.BASE_URL ?? "http://localhost:8080";
export const DB = process.env.TEST_DATABASE_URL ?? "postgresql://admin:admin@localhost/eventeasedb";
export const MAIL_DIR = process.env.MAIL_DIR;
export const MODE_FILE = process.env.MODE_FILE;
export const OUT_DIR = fileURLToPath(new URL("../../docs/kakovost/dokazi/", import.meta.url));
mkdirSync(OUT_DIR, { recursive: true });

export const sql = (q) => execFileSync("psql", [DB, "-At", "-F", "|", "-c", q], { encoding: "utf8" }).trim();

// Prstni odtis celotnega stanja baze (vse tabele aplikacije).
export const dbHash = () =>
  sql(`SELECT md5(
    coalesce((SELECT string_agg(t::text, ',' ORDER BY t::text) FROM polls t),'') ||
    coalesce((SELECT string_agg(t::text, ',' ORDER BY t::text) FROM time_slots t),'') ||
    coalesce((SELECT string_agg(t::text, ',' ORDER BY t::text) FROM votes t),'') ||
    coalesce((SELECT string_agg(t::text, ',' ORDER BY t::text) FROM vote_options t),'') ||
    coalesce((SELECT string_agg(t::text, ',' ORDER BY t::text) FROM slot_suggestions t),''))`);

export async function req(method, path, body, { raw = false, timeoutMs = 30000 } = {}) {
  const t0 = performance.now();
  try {
    const res = await fetch(BASE + path, {
      method,
      headers: body !== undefined ? { "content-type": "application/json" } : {},
      body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { status: res.status, text, json, ms: performance.now() - t0, headers: res.headers };
  } catch (e) {
    return { status: 0, error: String(e.name ?? e), ms: performance.now() - t0 };
  }
}

export async function alive() {
  const r = await req("GET", "/api/polls/share/" + randomUUID(), undefined, { timeoutMs: 3000 });
  return r.status !== 0 && r.status !== 502;
}

export const slot = (date, time) => {
  // Enako kot CalendarPicker.formatBackendSlot (konec = ura + 1, modulo 24, isti datum).
  const [h, m] = time.split(":").map(Number);
  return { start_time: `${date}T${time}:00`, end_time: `${date}T${String((h + 1) % 24).padStart(2, "0")}:${String(m).padStart(2, "0")}:00` };
};

export async function createPoll(title, slots, email = "organizator@example.com") {
  const r = await req("POST", "/api/polls", { title, description: "meritev kakovosti", organizer_email: email, time_slots: slots });
  if (r.status !== 201 && r.status !== 200) throw new Error("createPoll " + r.status + " " + r.text);
  const p = await req("GET", "/api/polls/share/" + r.json.share_token);
  return { ...r.json, slots: p.json.time_slots };
}

export const vote = (share, name, slotIds, email = "", status = "yes") =>
  req("POST", `/api/polls/share/${share}/vote`, { participant_name: name, participant_email: email, date_votes: slotIds.map((id) => ({ slot_id: id, status })) });

export const setMode = (m) => writeFileSync(MODE_FILE, m + "\n");
export const mails = () => (MAIL_DIR ? readdirSync(MAIL_DIR).sort() : []);
export const readMail = (f) => JSON.parse(readFileSync(MAIL_DIR + "/" + f, "utf8"));
export const save = (name, data) => writeFileSync(OUT_DIR + name, JSON.stringify(data, null, 2) + "\n");
export { randomUUID };
