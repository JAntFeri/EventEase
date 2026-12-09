// Meritve kakovosti (naloga 8), brskalniški del: ZI-5 (axe, tipkovnica), FU-4 (prikaz časa v pogledih), ZI-4 (izbrani scenariji), FU-5 (štetje korakov).
// Zagon: npx playwright test -c playwright.kakovost.config.js
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { api, slot, createPollApi, voteApi, openCreateWizard, pickDay, RUN } from "../helpers.js";

const OUT = fileURLToPath(new URL("../../../docs/kakovost/dokazi/", import.meta.url));
const rezultat = {};
test.afterAll(() => {
  const f = OUT + "brskalnik.json";
  let prej = {};
  try { prej = JSON.parse(readFileSync(f, "utf8")); } catch {}
  writeFileSync(f, JSON.stringify({ ...prej, ...rezultat }, null, 2) + "\n");
});

async function axe(page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return r.violations.filter((v) => ["critical", "serious"].includes(v.impact)).map((v) => ({ id: v.id, impact: v.impact, vozlisc: v.nodes.length, opis: v.help }));
}

for (const tema of ["light", "dark"]) {
  test(`ZI-5 axe (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema });
    const P = await createPollApi(`[KAK] ZI-5 ${RUN}`, [slot(10, 10), slot(11, 12)]);
    await voteApi(P.share_token, "Ana", "", [[P.slots[0].id, "yes"]]);
    const zasloni = {};
    await page.goto("/"); await page.waitForTimeout(400); zasloni["začetna stran"] = await axe(page);
    await openCreateWizard(page); await page.waitForTimeout(300); zasloni["čarovnik"] = await axe(page);
    await page.goto(`/invite/${P.share_token}`); await page.waitForTimeout(800); zasloni["povabilo"] = await axe(page);
    // glasovanje: obrazec z vpisanim imenom in izbranim terminom
    const ime = page.getByPlaceholder("Vpiši svoje ime...");
    if (await ime.count()) await ime.fill("Bojan");
    zasloni["glasovanje"] = await axe(page);
    await page.goto(`/admin/${P.admin_token}?invite=${P.share_token}`); await page.waitForTimeout(800); zasloni["skrbniški pogled"] = await axe(page);
    rezultat[`ZI5_axe_${tema}`] = zasloni;
  });
}

test("ZI-5 lang in tipkovnica (T2 glasovanje, T3 potrditev)", async ({ page }) => {
  const P = await createPollApi(`[KAK] ZI-5 tipk ${RUN}`, [slot(12, 10), slot(13, 12)]);
  await page.goto(`/invite/${P.share_token}`);
  await page.waitForTimeout(800);
  const lang = await page.evaluate(() => document.documentElement.lang);
  // T2 samo s tipkovnico: Tab do polja ime, vpis, nato Tab/Enter po elementih do oddaje
  const fokusirani = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    fokusirani.push(await page.evaluate(() => { const e = document.activeElement; return e ? `${e.tagName.toLowerCase()}${e.getAttribute("placeholder") ? "[" + e.getAttribute("placeholder") + "]" : ""}:${(e.innerText || e.value || "").trim().slice(0, 30)}` : ""; }));
  }
  // T3: skrbniški pogled, kartice terminov
  await page.goto(`/admin/${P.admin_token}?invite=${P.share_token}`);
  await page.waitForTimeout(800);
  const fokAdmin = [];
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Tab");
    fokAdmin.push(await page.evaluate(() => { const e = document.activeElement; return e ? `${e.tagName.toLowerCase()}:${(e.innerText || "").trim().slice(0, 30)}` : ""; }));
  }
  rezultat.ZI5_tipkovnica = { html_lang: lang, fokus_povabilo: [...new Set(fokusirani)], fokus_admin: [...new Set(fokAdmin)] };
});

test("FU-4 prikaz potrjenega termina v pogledih", async ({ browser }) => {
  const f = JSON.parse(readFileSync(OUT + "va1_va6_fu4_za5.json", "utf8"));
  const out = [];
  for (const p of f.FU4.primeri) {
    const ctx = await browser.newContext({ timezoneId: p.pas_brskalnika });
    const page = await ctx.newPage();
    const [zac, kon] = p.pricakovano.map((x) => x.slice(11, 16));
    const ure = (t) => t.includes(zac) && t.includes(kon);
    await page.goto(`/admin/${p.admin_token}?invite=${p.share_token}`); await page.waitForTimeout(700);
    const tA = await page.locator("body").innerText();
    await page.goto(`/invite/${p.share_token}`); await page.waitForTimeout(700);
    const tU = await page.locator("body").innerText();
    out.push({ ime: p.ime, pricakovano: `${zac}–${kon}`, admin_ok: ure(tA), udelezenec_ok: ure(tU), admin_izsek: (tA.match(/\d{1,2}:\d{2}.{0,12}\d{1,2}:\d{2}/) ?? [""])[0], udel_izsek: (tU.match(/\d{1,2}:\d{2}.{0,12}\d{1,2}:\d{2}/) ?? [""])[0] });
    await ctx.close();
  }
  rezultat.FU4_pogledi = out;
});

test("ZI-4 neveljaven e-naslov organizatorja in glas brez izbire", async ({ page }) => {
  const posts = [];
  page.on("request", (r) => { if (r.method() === "POST" && r.url().includes("/api/")) posts.push(r.url()); });
  await openCreateWizard(page);
  await page.fill('input[name="title"]', `[KAK] ZI-4 ${RUN}`);
  await page.fill('input[name="organizer_email"]', "ni-e-naslov");
  await pickDay(page, 14);
  await page.getByRole("button", { name: "Ustvari in deli" }).click();
  await page.waitForTimeout(600);
  const validacija = await page.locator('input[name="organizer_email"]').evaluate((e) => e.validationMessage);
  const zaEmail = { poslanih_post: posts.length, sporocilo_brskalnika: validacija };
  const P = await createPollApi(`[KAK] ZI-4 glas ${RUN}`, [slot(15, 10)]);
  posts.length = 0;
  await page.goto(`/invite/${P.share_token}`); await page.waitForTimeout(700);
  await page.getByPlaceholder("Vpiši svoje ime...").fill("Cene");
  const oddaj = page.getByRole("button", { name: "Potrdi udeležbo" }).first();
  await oddaj.click(); await page.waitForTimeout(600);
  const besedilo = await page.locator("body").innerText();
  rezultat.ZI4 = { neveljaven_email: zaEmail, glas_brez_izbire: { poslanih_post: posts.length, izsek: besedilo.split("\n").filter((l) => /termin|izber/i.test(l)).slice(0, 4) } };
});

// VA-4: tovori za vrivanje v vseh poljih; preverjamo izvedbo skripte (dialog), ohranitev vrednosti (SQLi) in ubežanje v e-pošti.
const TOVORI = [
  `<script>alert(1)</script>`, `"><img src=x onerror=alert(2)>`, `<svg onload=alert(3)>`, `javascript:alert(4)`, `<iframe src="javascript:alert(5)">`,
  `'><details open ontoggle=alert(6)>`, `{{7*7}}`, `\${alert(8)}`, `<a href="https://zlonamerno.example">klik</a>`, `<b>krepko</b>`,
  `' OR '1'='1`, `'; DROP TABLE polls; --`, `" OR ""="`, `1; SELECT pg_sleep(5)--`, `') UNION SELECT admin_token FROM polls--`,
  `\\'; --`, `%27%20OR%201=1`, `Robert'); DELETE FROM votes;--`, `$1`, `\u0000null`,
  `Naslov\r\nBcc: zrtev@example.org`, `x\r\nSubject: ponaredek`, `a@example.org\r\nCc: b@example.org`, `\nContent-Type: text/html`, `=?utf-8?b?PHNjcmlwdD4=?=`,
  `"}],"to":["zrtev@example.org`, `\\"},{"x":"`, `BEGIN:VEVENT\r\nSUMMARY:vrinjen`, `čšž 🎉 ÄÖÜ`, `${"A".repeat(300)}`,
];
test("VA-4 vrivanje", async ({ page }) => {
  test.setTimeout(600_000);
  const dialogi = [];
  page.on("dialog", async (d) => { dialogi.push(d.message()); await d.dismiss(); });
  const mailDir = process.env.MAIL_DIR;
  const { readdirSync } = await import("node:fs");
  const izid = [];
  for (const [i, t] of TOVORI.entries()) {
    let P;
    try { P = await createPollApi(`[KAK] VA-4 ${i} ${t}`.slice(0, 250), [slot(20, 10)]); }
    catch (e) { izid.push({ i, tovor: t.slice(0, 60), ustvarjanje: String(e.message) }); continue; }
    const r1 = await api("POST", `/api/polls/share/${P.share_token}/vote`, { participant_name: t.slice(0, 90), participant_email: "u@example.com", date_votes: [{ slot_id: P.slots[0].id, status: "yes" }] });
    const r2 = await api("POST", `/api/polls/share/${P.share_token}/suggest`, { suggested_by: t.slice(0, 90), dates: [`2027-01-21T10:00:00`] });
    const pred = dialogi.length;
    await page.goto(`/invite/${P.share_token}`); await page.waitForTimeout(400);
    await page.goto(`/admin/${P.admin_token}?invite=${P.share_token}`); await page.waitForTimeout(400);
    const g = await api("GET", `/api/polls/share/${P.share_token}`);
    const ohranjeno = g.json?.title === `[KAK] VA-4 ${i} ${t}`.slice(0, 250) && g.json?.votes?.[0]?.participant_name === t.slice(0, 90);
    const m0 = readdirSync(mailDir).length;
    await api("POST", `/api/polls/admin/${P.admin_token}/finalize`, { final_slot_id: P.slots[0].id });
    const nova = readdirSync(mailDir).sort().slice(m0).map((f) => readFileSync(mailDir + "/" + f, "utf8"));
    const neubezano = nova.some((m) => { try { const j = JSON.parse(m); return /<script|onerror=|onload=|ontoggle=|<iframe|<a href="https:\/\/zlonamerno|<b>krepko/.test(j.html ?? ""); } catch { return true; } });
    const pokvarjenJson = nova.some((m) => { try { const j = JSON.parse(m); return JSON.stringify(j.to) !== JSON.stringify(["u@example.com"]) && JSON.stringify(j.to) !== JSON.stringify(["organizator@primer.si"]); } catch { return true; } });
    izid.push({ i, tovor: t.slice(0, 60), glas: r1.status, predlog: r2.status, dialogov: dialogi.length - pred, ohranjeno, eposte: nova.length, eposta_html_neubezana: neubezano, eposta_prejemniki_spremenjeni: pokvarjenJson });
  }
  rezultat.VA4 = izid;
});
