// Runs the worker against an in-memory SQLite database and a fake Telegram API.
// Usage (from telegram-bot/): npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../src/worker.js";
import { PUBLIC_RPCS } from "../src/pay.js";

// Minimal D1 shim: prepare().bind().first()/all()/run().
function d1() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
  // The real clock must not land tests in the lunch break or on a closed weekend.
  db.exec("INSERT INTO settings (key, value) VALUES ('lunch', 'off'), ('weekends', 'open'), ('daily_max', 'off')");
  return {
    prepare(sql) {
      let params = [];
      const stmt = {
        bind(...p) { params = p; return stmt; },
        async first() { return db.prepare(sql).get(...params) ?? null; },
        async all() { return { results: db.prepare(sql).all(...params) }; },
        async run() { db.prepare(sql).run(...params); return { success: true }; },
      };
      return stmt;
    },
  };
}

function setup() {
  const calls = [];
  let nextId = 100;
  globalThis.fetch = async (url, init) => {
    const method = url.split("/").pop();
    calls.push({ method, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ ok: true, result: { message_id: nextId++ } }));
  };
  const env = { DB: d1(), BOT_TOKEN: "t", WEBHOOK_SECRET: "s", BARISTA_CODE: "beach123", SOLANA_ADDRESS: "ADDR" };
  const post = update => worker.fetch(new Request("https://bot/", {
    method: "POST",
    headers: { "X-Telegram-Bot-Api-Secret-Token": "s" },
    body: JSON.stringify(update),
  }), env);
  return { env, calls, post };
}

const BARISTA = 1, ANA = 2;
const msg = (chat, text) => ({ message: { chat: { id: chat, type: "private" }, from: { id: chat, first_name: "Ana" }, text } });
const tap = (chat, data, id = 50) => ({ callback_query: { id: "cb", data, from: { id: chat, first_name: "Ana", username: "ana" }, message: { chat: { id: chat, type: "private" }, message_id: id } } });

test("rejects requests without the webhook secret", async () => {
  const { env } = setup();
  const res = await worker.fetch(new Request("https://bot/", { method: "POST", body: "{}" }), env);
  assert.equal(res.status, 403);
});

test("customer can't order before a barista chat is set", async () => {
  const { calls, post } = setup();
  await post(tap(ANA, "c:latte"));
  assert.match(calls.at(-1).body.text, /aren't open yet/);
});

test("full order: menu, confirm, barista notified, ready message to customer", async () => {
  const { calls, post } = setup();
  await post(msg(BARISTA, "/barista beach123"));
  assert.match(calls.at(-1).body.text, /Orders will arrive in this chat/);

  await post(msg(ANA, "/start"));
  assert.equal(calls.at(-1).method, "sendMessage");
  assert.match(calls.at(-1).body.text, /tap <b>Order ☕<\/b> at the bottom/);
  assert.equal(calls.at(-1).body.reply_markup, undefined);

  await post(tap(ANA, "d:flatwhite"));
  assert.match(calls.at(-1).body.text, /Flat White/);

  calls.length = 0;
  await post(tap(ANA, "c:flatwhite"));
  const toCustomer = calls.find(c => c.method === "editMessageText" && c.body.chat_id === ANA);
  const toBarista = calls.find(c => c.method === "sendMessage" && c.body.chat_id === String(BARISTA));
  assert.match(toCustomer.body.text, /Order #1<\/b> · Flat White/);
  assert.doesNotMatch(toCustomer.body.text, /ADDR|USDC|SOL/); // drinks are free: no payment details
  assert.match(toBarista.body.text, /#1 · Flat White/);
  assert.match(toBarista.body.text, /Ana \(@ana\)/);
  const readyData = toBarista.body.reply_markup.inline_keyboard[0][0].callback_data;

  // A customer can't mark their own order ready.
  calls.length = 0;
  await post(tap(ANA, readyData));
  assert.ok(!calls.some(c => c.method === "sendMessage"));

  await post(tap(BARISTA, readyData, 77));
  const ready = calls.find(c => c.method === "sendMessage" && c.body.chat_id === ANA);
  assert.match(ready.body.text, /Your Flat White is ready/);

  // Tapping Ready again doesn't message the customer twice.
  calls.length = 0;
  await post(tap(BARISTA, readyData, 77));
  assert.ok(!calls.some(c => c.method === "sendMessage" && c.body.chat_id === ANA));
});

test("daily numbers count up, /today and /queue report them", async () => {
  const { calls, post } = setup();
  await post(msg(BARISTA, "/barista beach123"));
  await post(tap(ANA, "c:latte"));
  await post(tap(ANA, "c:mocha"));
  assert.match(calls.filter(c => c.body.chat_id === String(BARISTA)).at(-1).body.text, /#2 · Mocha/);

  await post(msg(BARISTA, "/today"));
  assert.match(calls.at(-1).body.text, /Total: <b>2<\/b> drinks · Telegram 2 · Bar 0/);
  assert.match(calls.at(-1).body.text, /Still waiting: 2/);
  await post(msg(BARISTA, "/queue"));
  assert.match(calls.at(-1).body.text, /Waiting \(2\)/);
});

test("/total adds up every day of the event, Telegram and bar", async () => {
  const { env, calls, post } = setup();
  await post(msg(BARISTA, "/barista beach123"));
  await post(msg(BARISTA, "/total"));
  assert.match(calls.at(-1).body.text, /No orders yet/);

  const add = (day, drink, chat, status = "ready") => env.DB.prepare(
    "INSERT INTO orders (day, num, created_at, drink, customer_chat, customer_name, status) VALUES (?, 1, ?, ?, ?, 'Ana S.', ?)"
  ).bind(day, `${day}T15:00:00Z`, drink, chat, status).run();
  await add("2026-10-22", "latte", 0);
  await add("2026-10-22", "latte", 0);
  await add("2026-10-27", "latte", ANA);
  await add("2026-10-27", "mocha", 0);
  await add("2026-10-27", "espresso", 0);
  await add("2026-10-27", "mocha", ANA, "cancelled");

  await post(msg(BARISTA, "/total"));
  const text = calls.at(-1).body.text;
  assert.match(text, /since Thu 22 Oct \(2 days\)/);
  assert.match(text, /Total: <b>5<\/b> drinks · Telegram 1 · Bar 4/);
  assert.match(text, /Best day: Tue 27 Oct \(3\)/);
  assert.match(text, /Top drink: Latte/);
  assert.match(text, /Telegram customers: 1/);
});

test("/demoday: today only, a short menu with stock and a daily cap per guest; off again the next day", async () => {
  const { env, calls, post } = setup();
  await post(msg(BARISTA, "/barista beach123"));
  const ana = signedInitData("t", { id: ANA, first_name: "Ana" });
  const order = (initData, drink, milk) => apiCall(env, "/api/order", { initData, drink, milk }).then(r => r.json());

  // Normal day: Iced Coffee isn't on the menu.
  assert.equal((await order(ana, "icedcoffee")).ok, false);

  // By default: Iced Coffee 10 + Iced Latte 10, one drink per guest.
  await post(msg(BARISTA, "/demoday"));
  assert.match(calls.at(-1).body.text, /max 1 drink per guest[\s\S]*Iced Coffee: <b>10<\/b> left of 10[\s\S]*Iced Latte: <b>10<\/b> left of 10/);
  const mia = signedInitData("t", { id: 9, first_name: "Mia" });
  assert.equal((await order(mia, "icedcoffee")).ok, true);
  assert.equal((await order(mia, "icedlatte", "regular")).error, "That's your drink for today 🙌 See you tomorrow!");
  await env.DB.prepare("DELETE FROM orders").run();

  await post(msg(BARISTA, "/demoday icedcoffee=2 icedlatte=10 max=3"));
  assert.match(calls.at(-1).body.text, /Iced Coffee: <b>2<\/b> left of 2[\s\S]*Iced Latte: <b>10<\/b> left of 10/);
  const session = await (await apiCall(env, "/api/session", { initData: ana })).json();
  assert.deepEqual(session.event, { drinks: [{ id: "icedcoffee", stock: 2, left: 2 }, { id: "icedlatte", stock: 10, left: 10 }], max: 3, used: 0 });

  assert.match((await order(ana, "latte", "regular")).error, /Iced Coffee or Iced Latte only/);
  assert.equal((await order(ana, "icedcoffee")).ok, true);
  assert.equal((await order(ana, "icedlatte", "regular")).ok, true);
  // Someone else takes the last Iced Coffee; then it's sold out.
  const leo = signedInitData("t", { id: 7, first_name: "Leo" });
  assert.equal((await order(leo, "icedcoffee")).ok, true);
  assert.match((await order(ana, "icedcoffee")).error, /sold out/);

  // Ana's drinks get made; the cap is per day, not per waiting drink.
  const { orders } = await (await panel(env, "GET", "/api/panel/orders")).json();
  for (const o of orders) await panel(env, "POST", `/api/panel/orders/${o.id}`, { done: true });
  assert.equal((await order(ana, "icedlatte", "regular")).ok, true);
  assert.match((await order(ana, "icedlatte", "regular")).error, /your 3 drinks for today/);

  // The next day (or /demoday off) the full menu is back.
  await env.DB.prepare("UPDATE settings SET value = ? WHERE key = 'event_day'").bind(JSON.stringify({ day: "2000-01-01", stock: { icedcoffee: 2 }, max: 3 })).run();
  assert.equal((await (await apiCall(env, "/api/session", { initData: leo })).json()).event, null);
  assert.equal((await order(leo, "latte", "regular")).ok, true);
  assert.equal((await order(leo, "icedcoffee")).ok, false);
  await post(msg(BARISTA, "/demoday off"));
  assert.match(calls.at(-1).body.text, /full menu is on/);
});

test("daily limit: 3 drinks per guest per day by default, cancelled ones don't count, /limit changes it", async () => {
  const { env, calls, post } = setup();
  await env.DB.prepare("DELETE FROM settings WHERE key = 'daily_max'").run();
  await post(msg(BARISTA, "/barista beach123"));
  const ana = signedInitData("t", { id: ANA, first_name: "Ana" });
  const order = () => apiCall(env, "/api/order", { initData: ana, drink: "espresso" }).then(r => r.json());
  const session = () => apiCall(env, "/api/session", { initData: ana }).then(r => r.json());

  assert.deepEqual((await session()).daily, { max: 3, used: 0 });
  for (let i = 0; i < 3; i++) assert.equal((await order()).ok, true);
  // Made and handed over: the 3 pending ones don't block, the daily cap does.
  await env.DB.prepare("UPDATE orders SET status = 'ready'").run();
  assert.equal((await order()).error, "That's your 3 drinks for today 🙌 See you tomorrow!");
  assert.deepEqual((await session()).daily, { max: 3, used: 3 });
  // A cancelled order gives the drink back.
  await env.DB.prepare("UPDATE orders SET status = 'cancelled' WHERE id = 1").run();
  assert.equal((await order()).ok, true);

  await post(msg(BARISTA, "/limit 5"));
  assert.match(calls.at(-1).body.text, /Daily limit: <b>5 drinks<\/b>/);
  assert.equal((await order()).ok, true);
  await post(msg(BARISTA, "/limit off"));
  assert.match(calls.at(-1).body.text, /No daily limit/);
  assert.equal((await session()).daily, null);
  // A customer can't change it.
  await post(msg(ANA, "/limit 99"));
  assert.equal((await session()).daily, null);
});

test("/out and /back: drinks and milks the bar ran out of are refused until they're back", async () => {
  const { env, calls, post } = setup();
  await post(msg(BARISTA, "/barista beach123"));
  const ana = signedInitData("t", { id: ANA, first_name: "Ana" });
  const order = body => apiCall(env, "/api/order", { initData: ana, ...body }).then(r => r.json());
  const session = () => apiCall(env, "/api/session", { initData: ana }).then(r => r.json());

  await post(msg(ANA, "/out latte"));
  assert.deepEqual((await session()).out, []);

  await post(msg(BARISTA, "/out matcha icedmatcha lactose-free vegetal"));
  assert.match(calls.at(-1).body.text, /Not available now: <b>Matcha, Iced Matcha, Lactose-free milk, Plant-based milk<\/b>/);
  assert.deepEqual((await session()).out, ["matcha", "icedmatcha", "lactosefree", "plant"]);
  assert.match((await order({ drink: "matcha", milk: "regular" })).error, /Matcha isn't available right now/);
  assert.match((await order({ drink: "latte", milk: "plant" })).error, /Plant-based milk isn't available right now/);
  assert.equal((await order({ drink: "latte", milk: "regular" })).ok, true);

  await post(msg(BARISTA, "/out oatmilk"));
  assert.match(calls.at(-1).body.text, /I don't know: oatmilk/);
  await post(msg(BARISTA, "/back matcha"));
  assert.deepEqual((await session()).out, ["icedmatcha", "lactosefree", "plant"]);
  await post(msg(BARISTA, "/back all"));
  assert.match(calls.at(-1).body.text, /Everything is available/);
  assert.equal((await order({ drink: "matcha", milk: "lactosefree" })).ok, true);
});

test("weekends: closed Saturday and Sunday with a friendly note, /open opens just that day, Monday opens by itself", async t => {
  const { env, calls, post } = setup();
  await env.DB.prepare("DELETE FROM settings WHERE key = 'weekends'").run();
  await post(msg(BARISTA, "/barista beach123"));
  // Each simulated day signs Ana's Mini App data again: Telegram's signature carries the time.
  const at = iso => { t.mock.timers.reset(); t.mock.timers.enable({ apis: ["Date"], now: new Date(iso) }); return signedInitData("t", { id: ANA, first_name: "Ana" }); };
  const session = initData => apiCall(env, "/api/session", { initData }).then(r => r.json());
  const order = initData => apiCall(env, "/api/order", { initData, drink: "espresso" }).then(r => r.json());

  let ana = at("2026-10-31T15:00:00Z"); // Saturday, 12:00 in Floripa
  const sat = await session(ana);
  assert.equal(sat.open, false);
  assert.equal(sat.closed, "The barista is off touching sand 🏝️ Orders open again Monday. Keep building ☕");
  assert.match((await order(ana)).error, /off touching sand/);
  await post(msg(BARISTA, "/open"));
  assert.match(calls.at(-1).body.text, /Open today \(weekend\)/);
  assert.equal((await order(ana)).ok, true);

  ana = at("2026-11-01T15:00:00Z"); // Sunday: /open was for Saturday only
  assert.equal((await session(ana)).open, false);
  // A /close on a weekend still shows the weekend note, not the generic one.
  await post(msg(BARISTA, "/close"));
  assert.equal((await session(ana)).closed, "The barista is off touching sand 🏝️ Orders open again Monday. Keep building ☕");
  await post(msg(BARISTA, "/open"));

  ana = at("2026-11-02T12:00:00Z"); // Monday, 9:00 in Floripa
  const mon = await session(ana);
  assert.equal(mon.open, true);
  assert.equal(mon.closed, null);
  t.mock.timers.reset();
});

test("lunch break: guests confirm 'ready from 2 pm', the barista sees it, /lunch moves or stops it", async () => {
  const { env, calls, post } = setup();
  await post(msg(BARISTA, "/barista beach123"));
  const ana = signedInitData("t", { id: ANA, first_name: "Ana" });
  const order = body => apiCall(env, "/api/order", { initData: ana, ...body }).then(r => r.json());
  const hhmm = ms => new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(Date.now() + ms));
  // A break that started a minute ago and ends in an hour.
  const until = hhmm(60 * 60 * 1000);
  await post(msg(BARISTA, `/lunch ${hhmm(-60 * 1000)}-${until}`));
  assert.match(calls.at(-1).body.text, /Lunch break every day/);
  if (until < hhmm(-60 * 1000)) return; // the hour crosses midnight: nothing to check

  const session = await (await apiCall(env, "/api/session", { initData: ana })).json();
  assert.equal(session.lunch.until, until);
  // Without the guest's OK the order waits; with it, it goes through marked for after lunch.
  const asked = await order({ drink: "espresso" });
  assert.equal(asked.ok, false);
  assert.equal(asked.lunch.until, until);
  calls.length = 0;
  const r = await order({ drink: "espresso", afterLunch: true });
  assert.equal(r.ok, true);
  assert.ok(r.order.lunch);
  assert.match(calls.find(c => c.body.chat_id === String(BARISTA)).body.text, new RegExp(`After lunch</b> · from ${until}`));
  assert.match(calls.find(c => c.body.chat_id === ANA).body.text, /on lunch break 🍽️ Your drink will be ready from/);

  await post(msg(BARISTA, "/lunch off"));
  assert.match(calls.at(-1).body.text, /No lunch break/);
  assert.equal((await (await apiCall(env, "/api/session", { initData: ana })).json()).lunch, null);
});

test("/total shows the time back to build and, once timed, tap to ready", async () => {
  const { env, calls, post } = setup();
  await post(msg(BARISTA, "/barista beach123"));
  const ana = signedInitData("t", { id: ANA, first_name: "Ana" });
  await apiCall(env, "/api/order", { initData: ana, drink: "espresso" });
  await post(msg(BARISTA, "/total"));
  assert.match(calls.at(-1).body.text, /Time back to build: ~0\.1 h \(1 Telegram orders × 5 min not spent in line\)/);
  assert.doesNotMatch(calls.at(-1).body.text, /Tap → ready/);

  const { orders } = await (await panel(env, "GET", "/api/panel/orders")).json();
  await post(tap(BARISTA, `r:${orders[0].id}`));
  const t = await env.DB.prepare("SELECT ready_at FROM order_times WHERE order_id = ?").bind(Number(orders[0].id)).first();
  assert.ok(t && t.ready_at);
  await post(msg(BARISTA, "/total"));
  assert.match(calls.at(-1).body.text, /Tap → ready: 0 min on average \(1 timed\)/);
});

test("limits pending drinks per customer and respects /close", async () => {
  const { calls, post } = setup();
  await post(msg(BARISTA, "/barista beach123"));
  for (let i = 0; i < 3; i++) await post(tap(ANA, "c:espresso"));
  await post(tap(ANA, "c:espresso"));
  assert.match(calls.at(-1).body.text, /already have 3 drinks/);

  await post(msg(BARISTA, "/close"));
  await post(msg(ANA, "hi"));
  assert.match(calls.at(-1).body.text, /closed/);
});

test("wrong barista code is refused", async () => {
  const { calls, post } = setup();
  await post(msg(ANA, "/barista nope"));
  assert.match(calls.at(-1).body.text, /doesn't match/);
});

test("scheduled check re-registers a lost webhook and leaves a healthy one alone", async () => {
  const { env, calls } = setup();
  env.WEBHOOK_URL = "https://bot.example";
  let current = "";
  globalThis.fetch = async (url, init) => {
    const method = url.split("/").pop(); const body = JSON.parse(init.body);
    calls.push({ method, body });
    if (method === "getWebhookInfo") return new Response(JSON.stringify({ ok: true, result: { url: current, pending_update_count: 3 } }));
    if (method === "setWebhook") current = body.url;
    return new Response(JSON.stringify({ ok: true, result: true }));
  };
  const runCron = async () => { const jobs = []; await worker.scheduled({}, env, { waitUntil: p => jobs.push(p) }); await Promise.all(jobs); };
  await runCron();
  const set = calls.find(c => c.method === "setWebhook");
  assert.equal(set.body.url, "https://bot.example");
  assert.equal(set.body.secret_token, "s");

  calls.length = 0;
  await runCron();
  assert.ok(!calls.some(c => c.method === "setWebhook"));
});

// ---------- Mini App ----------
import { createHmac } from "node:crypto";

// Builds initData the way Telegram does, signed with the bot token (independent of the worker code).
function signedInitData(botToken, user, authDate = Math.floor(Date.now() / 1000)) {
  const fields = { auth_date: String(authDate), query_id: "AAE", user: JSON.stringify(user) };
  const check = Object.keys(fields).sort().map(k => `${k}=${fields[k]}`).join("\n");
  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  const hash = createHmac("sha256", secret).update(check).digest("hex");
  return new URLSearchParams({ ...fields, hash }).toString();
}
const apiCall = (env, path, body) => worker.fetch(new Request(`https://bot${path}`, {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
}), env);

test("serves the Mini App page with the whole menu", async () => {
  const { env } = setup();
  const res = await worker.fetch(new Request("https://bot/app"), env);
  assert.equal(res.headers.get("content-type"), "text/html; charset=utf-8");
  const html = await res.text();
  assert.match(html, /telegram-web-app\.js/);
  for (const name of ["Freddo Espresso", "Iced Latte", "Hot Chocolate"]) assert.ok(html.includes(name), name);
});

test("pages on the old workers.dev address move to WEBHOOK_URL; the API and webhook keep working there", async () => {
  const { env } = setup();
  env.WEBHOOK_URL = "https://beachcoffee.example";
  const old = "https://beach-coffee-bot.beachcoffeeco.workers.dev";
  for (const path of ["/app", "/pay", "/pay/abc", "/panel", "/eventos", "/web3"]) {
    const res = await worker.fetch(new Request(old + path), env);
    assert.equal(res.status, 301, path);
    assert.equal(res.headers.get("location"), "https://beachcoffee.example" + path);
  }
  assert.equal((await worker.fetch(new Request(old + "/health"), env)).status, 200);
  assert.equal((await worker.fetch(new Request("https://beachcoffee.example/app"), env)).status, 200);
});

test("/eventos: the events page in Portuguese, with the estimate and a ready WhatsApp message", async () => {
  const { env } = setup();
  const res = await worker.fetch(new Request("https://bot/eventos"), env);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "text/html; charset=utf-8");
  const html = await res.text();
  assert.match(html, /<html lang="pt-BR">/);
  assert.match(html, /"whatsapp":"5548998300443"/);
  assert.match(html, /"instagram":"beachcoffee.co"/);
  assert.match(html, /wa\.me\//);
  assert.ok(!html.includes("/*CONFIG*/") && !html.includes("<!--WORDMARK-->"));
  assert.match(html, /50% do valor na reserva da data e 50% ao final do evento/);
});

test("/web3: the page for web3 organizers in English, its bag image, and a ready WhatsApp inquiry", async () => {
  const { env } = setup();
  const res = await worker.fetch(new Request("https://bot/web3"), env);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /<html lang="en">/);
  assert.match(html, /One month\.<br><span class="on">1,500\+ coffees\.<\/span>/);
  for (const name of ["app", "panel", "tip", "race"]) {
    assert.ok(html.includes(`/web3/${name}.webp`));
    const shot = await worker.fetch(new Request(`https://bot/web3/${name}.webp`), env);
    assert.equal(shot.headers.get("content-type"), "image/webp");
  }
  assert.match(html, /"x":"BeachCoffeco"/);
  assert.ok(!html.includes("/*CONFIG*/") && !html.includes("<!--WORDMARK-->"));
  const img = await worker.fetch(new Request("https://bot/web3/bag.webp"), env);
  assert.equal(img.headers.get("content-type"), "image/webp");
  const bytes = new Uint8Array(await img.arrayBuffer());
  assert.equal(String.fromCharCode(...bytes.slice(8, 12)), "WEBP");
});

test("/eventos estimate: set-up fixed, hours scale the per-guest part, R$ 1,200 minimum, R$ 50 favors", async () => {
  const { estimate } = await import("../src/eventspage.js");
  assert.deepEqual(estimate({ guests: 100, hours: 3 }), { total: 2000, low: 1800, high: 2200, custom: false });
  assert.equal(estimate({ guests: 100, hours: 5 }).total, 500 + 15 * 100 * 1.3);   // the R$ 500 isn't scaled
  assert.equal(estimate({ guests: 20, hours: 2 }).total, 1200);                     // the minimum
  assert.equal(estimate({ guests: 100, hours: 3, favors: 40 }).total, 2000 + 40 * 50);
});

test("Mini App rejects forged or expired initData", async () => {
  const { env } = setup();
  const forged = signedInitData("some-other-token", { id: ANA, first_name: "Ana" });
  assert.equal((await apiCall(env, "/api/session", { initData: forged })).status, 401);
  const old = signedInitData("t", { id: ANA, first_name: "Ana" }, Math.floor(Date.now() / 1000) - 2 * 86400);
  assert.equal((await apiCall(env, "/api/session", { initData: old })).status, 401);
  assert.equal((await apiCall(env, "/api/order", { drink: "latte" })).status, 401);
});

test("Mini App order: saved, receipt to customer, barista notified, listed in session", async () => {
  const { env, calls, post } = setup();
  await post(msg(BARISTA, "/barista beach123"));
  const initData = signedInitData("t", { id: ANA, first_name: "Ana", username: "ana" });

  const session = await (await apiCall(env, "/api/session", { initData })).json();
  assert.deepEqual([session.ok, session.open, session.user.first_name, session.orders.length], [true, true, "Ana", 0]);

  calls.length = 0;
  const r = await (await apiCall(env, "/api/order", { initData, drink: "icedlatte", milk: "regular" })).json();
  assert.deepEqual(r.order, { num: 1, drink: "icedlatte" });
  assert.equal(r.orders[0].status, "pending");
  assert.match(calls.find(c => c.body.chat_id === ANA).body.text, /Order #1<\/b> · Iced Latte/);
  assert.match(calls.find(c => c.body.chat_id === String(BARISTA)).body.text, /#1 · Iced Latte[\s\S]*Ana \(@ana\)/);

  const bad = await (await apiCall(env, "/api/order", { initData, drink: "beer" })).json();
  assert.equal(bad.ok, false);
});

test("/start points customers to the Order button instead of chat buttons", async () => {
  const { calls, post } = setup();
  await post(msg(ANA, "/start"));
  assert.match(calls.at(-1).body.text, /Order ☕/);
  assert.equal(calls.at(-1).body.reply_markup, undefined);
});

test("/start sends the how-to-order picture when the bot knows its URL", async () => {
  const { env, calls, post } = setup();
  env.WEBHOOK_URL = "https://bot.example";
  await post(msg(ANA, "/start"));
  const photo = calls.at(-1);
  assert.equal(photo.method, "sendPhoto");
  assert.match(photo.body.photo, /^https:\/\/bot\.example\/how-to-order\.jpg/);
  assert.match(photo.body.caption, /tap <b>Order ☕<\/b>/);

  const img = await worker.fetch(new Request("https://bot.example/how-to-order.jpg"), env);
  assert.equal(img.headers.get("content-type"), "image/jpeg");
  const bytes = new Uint8Array(await img.arrayBuffer());
  assert.deepEqual([bytes[0], bytes[1]], [0xff, 0xd8]); // JPEG header
});

test("/health reports database, barista and today's counts", async () => {
  const { env, post } = setup();
  let h = await (await worker.fetch(new Request("https://bot/health"), env)).json();
  assert.deepEqual([h.ok, h.open, h.barista_set, h.orders_today, h.waiting], [true, true, false, 0, 0]);
  await post(msg(BARISTA, "/barista beach123"));
  await post(tap(ANA, "c:latte"));
  h = await (await worker.fetch(new Request("https://bot/health"), env)).json();
  assert.deepEqual([h.barista_set, h.orders_today, h.waiting], [true, 1, 1]);
});

// The Âncora page (ancora/ancora.html) must offer the same menu and version as the bot.
test("Âncora and the bot share the same menu and version", async () => {
  const ancora = readFileSync(new URL("../../ancora/ancora.html", import.meta.url), "utf8");
  const bot = readFileSync(new URL("../src/worker.js", import.meta.url), "utf8");
  const menu = src => [...src.matchAll(/\{ id: "([a-z]+)",\s*name: "([^"]+)" \}/g)].map(m => `${m[1]}=${m[2]}`);
  assert.deepEqual(menu(ancora), menu(bot));
  assert.equal(menu(bot).length, 14);
  // Every drink has a one-line description under its name in the Mini App.
  const { DESCRIPTIONS } = await import("../src/miniapp.js");
  for (const m of menu(bot)) assert.ok(DESCRIPTIONS[m.split("=")[0]], `description for ${m}`);
  const app = await (await worker.fetch(new Request("https://bot/app"), setup().env)).text();
  assert.ok(app.includes('"desc":"Espresso, milk and thick foam"'));
  const botVersion = bot.match(/const VERSION = "([^"]+)"/)[1];
  assert.ok(ancora.includes(`Âncora v${botVersion}`), `Âncora should show v${botVersion}`);
  const h = await (await worker.fetch(new Request("https://bot/health"), setup().env)).json();
  assert.equal(h.version, botVersion);
});

// ---------- Âncora panel and reports ----------

const panel = (env, method, path, body, code = "beach123") => worker.fetch(new Request(`https://bot${path}`, {
  method, headers: { "content-type": "application/json", ...(code ? { "X-Barista-Code": code } : {}) },
  body: body ? JSON.stringify(body) : undefined,
}), env);

test("Mini App: a drink with milk needs a milk choice; lactose-free or plant shows for barista, receipt and panel", async () => {
  const { env, calls, post } = setup();
  await post(msg(BARISTA, "/barista beach123"));
  const initData = signedInitData("t", { id: ANA, first_name: "Ana", username: "ana" });

  calls.length = 0;
  const r = await (await apiCall(env, "/api/order", { initData, drink: "latte", milk: "lactosefree" })).json();
  assert.deepEqual(r.order, { num: 1, drink: "latte", milk: "lactosefree" });
  assert.match(calls.find(c => c.body.chat_id === String(BARISTA)).body.text, /#1 · Latte<\/b>\n🥛 <b>Lactose-free milk<\/b>/);
  assert.match(calls.find(c => c.body.chat_id === ANA).body.text, /Latte · Lactose-free milk/);

  // No milk in an espresso: whatever comes along is ignored.
  const esp = await (await apiCall(env, "/api/order", { initData, drink: "espresso", milk: "plant" })).json();
  assert.deepEqual(esp.order, { num: 2, drink: "espresso" });
  // A drink with milk can't be ordered without choosing one, and only the three milks count.
  for (const milk of [undefined, "", "whisky"]) {
    const no = await (await apiCall(env, "/api/order", { initData, drink: "mocha", milk })).json();
    assert.equal(no.ok, false);
    assert.match(no.error, /Choose your milk/);
  }
  const regular = await (await apiCall(env, "/api/order", { initData, drink: "mocha", milk: "regular" })).json();
  assert.deepEqual(regular.order, { num: 3, drink: "mocha" });

  const { orders } = await (await panel(env, "GET", "/api/panel/orders")).json();
  assert.deepEqual(orders.map(o => o.milk), ["Lactose-free milk", "", ""]);

  const app = await (await worker.fetch(new Request("https://bot/app"), env)).text();
  assert.match(app, /id="milkPick"/);
  assert.match(app, /Step 1 · Pick your drink[\s\S]*Step 2 · Choose your milk[\s\S]*Confirm your order/);
  assert.match(app, /"id":"latte"[^}]*"milk":true/);
  assert.match(app, /"id":"espresso"[^}]*"milk":false/);
});

test("serves Âncora at /panel from the generated copy of ancora/ancora.html", async () => {
  const { env } = setup();
  const html = await (await worker.fetch(new Request("https://bot/panel"), env)).text();
  assert.match(html, /^<!doctype html>/);
  assert.match(html, /<title>Âncora<\/title>/);
  const source = readFileSync(new URL("../../ancora/ancora.html", import.meta.url), "utf8");
  const { ANCORA_HTML } = await import("../src/ancora-html.js");
  assert.equal(ANCORA_HTML, source, "run `npm run sync:ancora` after editing ancora/ancora.html");
});

test("panel API needs the barista code", async () => {
  const { env } = setup();
  assert.equal((await panel(env, "GET", "/api/panel/orders", null, null)).status, 401);
  assert.equal((await panel(env, "GET", "/api/panel/orders", null, "wrong")).status, 401);
});

test("panel shows Telegram and bar orders together; Ready and remove notify Telegram customers", async () => {
  const { env, calls, post } = setup();
  await post(msg(BARISTA, "/barista beach123"));
  await post(tap(ANA, "c:latte"));                                   // Telegram order #1
  const bar = await (await panel(env, "POST", "/api/panel/orders", { drink: "mocha", customer: "Rita", day: localDayForTest() })).json();
  assert.equal(bar.order.source, "bar");

  let list = (await (await panel(env, "GET", "/api/panel/orders")).json()).orders;
  assert.deepEqual(list.map(o => [o.drink, o.source, o.customer]), [["latte", "telegram", "Ana (@ana) · Telegram"], ["mocha", "bar", "Rita"]]);

  calls.length = 0;
  await panel(env, "POST", `/api/panel/orders/${list[0].id}`, { done: true });
  assert.match(calls.find(c => c.method === "sendMessage" && c.body.chat_id === ANA).body.text, /Your Latte is ready/);
  await panel(env, "POST", `/api/panel/orders/${list[1].id}`, { done: true });
  list = (await (await panel(env, "GET", "/api/panel/orders")).json()).orders;
  assert.deepEqual(list.map(o => o.done), [true, true]);

  await panel(env, "DELETE", `/api/panel/orders/${list[1].id}`);          // bar order: removed
  await post(tap(ANA, "c:matcha"));                                        // Telegram order #2 (bar #2 was removed)
  list = (await (await panel(env, "GET", "/api/panel/orders")).json()).orders;
  calls.length = 0;
  await panel(env, "DELETE", `/api/panel/orders/${list.at(-1).id}`);       // Telegram pending: cancelled
  assert.match(calls.find(c => c.body.chat_id === ANA).body.text, /couldn't make order #2 \(Matcha\)/);
  list = (await (await panel(env, "GET", "/api/panel/orders")).json()).orders;
  assert.deepEqual(list.map(o => o.drink), ["latte"]);
});

test("daily report at 23:00 Floripa covers Telegram and bar orders", async () => {
  const { env, calls, post } = setup();
  await post(msg(BARISTA, "/barista beach123"));
  await post(tap(ANA, "c:espresso"));
  await panel(env, "POST", "/api/panel/orders", { drink: "espresso", customer: "", day: localDayForTest() });
  await panel(env, "POST", "/api/panel/orders", { drink: "matcha", customer: "", day: localDayForTest() });
  calls.length = 0;
  const jobs = [];
  await worker.scheduled({ cron: "0 2 * * *" }, env, { waitUntil: p => jobs.push(p) });
  await Promise.all(jobs);
  const report = calls.find(c => c.method === "sendMessage" && c.body.chat_id === String(BARISTA)).body.text;
  assert.match(report, /End of day/);
  assert.match(report, /Total: <b>3<\/b> drinks · Telegram 1 · Bar 2/);
  assert.match(report, /Espresso: <b>2<\/b>/);
  assert.match(report, /Top drink: Espresso/);
  assert.match(report, /Telegram customers: 1/);
  assert.ok(!calls.some(c => c.method === "getWebhookInfo"), "the report cron doesn't run the webhook check");
});

function localDayForTest() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

// ---------- Ranking ----------

test("ranking counts Telegram orders per customer, skips bar and cancelled orders, hides last names", async () => {
  const { env, calls, post } = setup();
  await post(msg(BARISTA, "/barista beach123"));
  const BEN = 3;
  const tapAs = (chat, first, last, username, data) => post({ callback_query: { id: "cb", data,
    from: { id: chat, first_name: first, last_name: last, username }, message: { chat: { id: chat, type: "private" }, message_id: 50 } } });
  await tapAs(ANA, "Ana", "Souza", "ana", "c:latte");
  await tapAs(ANA, "Ana", "Souza", "ana", "c:mocha");
  await tapAs(BEN, "Ben", "🌴", "ben", "c:espresso");
  await tapAs(BEN, "Ben", "🌴", "ben", "c:espresso");
  await tapAs(BEN, "Ben", "🌴", "ben", "c:espresso");
  await panel(env, "POST", "/api/panel/orders", { drink: "latte", customer: "Walk-in", day: localDayForTest() });
  // Cancel one of Ben's: he drops to 2 and Ana (who got to 2 first) stays ahead.
  const benOrders = (await (await panel(env, "GET", "/api/panel/orders")).json()).orders.filter(o => o.customer.startsWith("Ben"));
  await panel(env, "DELETE", `/api/panel/orders/${benOrders[0].id}`);

  const full = (await (await panel(env, "GET", "/api/panel/ranking")).json()).ranking;
  assert.deepEqual(full.map(r => [r.rank, r.name, r.drinks]), [[1, "Ana Souza (@ana)", 2], [2, "Ben 🌴 (@ben)", 2]]);

  const initData = signedInitData("t", { id: BEN, first_name: "Ben", username: "ben" });
  const s = await (await apiCall(env, "/api/session", { initData })).json();
  assert.deepEqual(s.ranking.top, [{ rank: 1, name: "Ana S.", drinks: 2, boosts: 0, me: false }, { rank: 2, name: "Ben", drinks: 2, boosts: 0, me: true }]);
  assert.deepEqual(s.ranking.me, { rank: 2, drinks: 2, boosts: 0 });

  calls.length = 0;
  await post(msg(BARISTA, "/ranking"));
  assert.match(calls.at(-1).body.text, /🥇 Ana Souza \(@ana\) · <b>2<\/b>\n🥈 Ben 🌴 \(@ben\) · <b>2<\/b>/);
  await post(msg(BARISTA, "/today"));
  assert.match(calls.at(-1).body.text, /Top customer: Ana Souza \(@ana\) \(2\)/);
});

test("Mini App has Menu and Ranking tabs", async () => {
  const { env } = setup();
  const html = await (await worker.fetch(new Request("https://bot/app"), env)).text();
  assert.match(html, /data-tab="menu"/);
  assert.match(html, /data-tab="rank"/);
});

// ---------- Tips and the coffee bag (USDC on Solana) ----------

const SHOP = "WTxV6GDprgz2vHT4gX4ULCexqqaXYKQ8zWpZoYJHz2u";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const BUYER = "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin";
const SHOP_USDC = "7iCZy3y4LYp9mHdUwdTMMoTj2WNzGQYxzo87pvXTyvHd";
const EXCHANGE = "5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9";

// setup() plus a fake Solana RPC. chain[reference] = [{ signature, received (USDC), failed? }].
function setupPay(extraEnv = {}) {
  const t = setup();
  Object.assign(t.env, { SOLANA_ADDRESS: SHOP, SOLANA_RPC_URL: "https://rpc.test", BAG_PRICE_USDC: "10", WEBHOOK_URL: "https://bot" }, extraEnv);
  const chain = {}, rpcCalls = [];
  // Public RPCs refuse by default, the way api.mainnet-beta.solana.com answers Cloudflare Workers.
  const publicUp = new Set();
  const telegram = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    url = String(url);
    const isPublic = PUBLIC_RPCS.includes(url);
    if (!url.startsWith("https://rpc.test") && !isPublic) return telegram(url, init);
    if (isPublic && !publicUp.has(url)) {
      return new Response(JSON.stringify({ jsonrpc: "2.0", error: { code: 403, message: "Access forbidden" } }), { status: 403 });
    }
    const { method, params } = JSON.parse(init.body);
    rpcCalls.push(`${new URL(url).host} ${method}`);
    const all = Object.values(chain).flat();
    let result;
    if (method === "getLatestBlockhash") result = { value: { blockhash: "GHtXQBsoZHVnNFa9YevAzFr17DJjgHXk3ycTKD5xD3Zi", lastValidBlockHeight: 99 } };
    if (method === "getTokenAccountsByOwner") result = { value: [{ pubkey: SHOP_USDC }] };
    if (method === "sendTransaction") { (chain.sent ||= []).push(params[0]); result = "sent"; }
    if (method === "getSignatureStatuses") result = { value: [chain.status === undefined ? { confirmationStatus: "confirmed", err: null } : chain.status] };
    if (method === "getBalance") result = { value: chain.balance ?? 20_000_000 };
    if (method === "getSignaturesForAddress") {
      // Newest first, like Solana; "until" stops before that signature.
      let list = chain[params[0]] || [];
      const until = params[1] && params[1].until;
      if (until && list.some(t => t.signature === until)) list = list.slice(0, list.findIndex(t => t.signature === until));
      result = list.slice(0, (params[1] && params[1].limit) || 1000).map(t => ({ signature: t.signature, err: t.failed ? {} : null }));
    }
    if (method === "getTransaction") {
      const t = all.find(t => t.signature === params[0]);
      const bal = amount => [{ accountIndex: 2, mint: USDC, owner: SHOP, uiTokenAmount: { amount: String(amount) } }];
      result = { meta: { err: t.failed ? { InstructionError: [1, "x"] } : null, preTokenBalances: bal(5_000_000), postTokenBalances: bal(5_000_000 + t.received * 1e6) },
        blockTime: t.blockTime || Math.floor(Date.now() / 1000),
        transaction: { message: { accountKeys: [{ pubkey: t.payer || BUYER }, { pubkey: SHOP }, ...(t.keys || []).map(pubkey => ({ pubkey }))] } } };
    }
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }));
  };
  const getJson = async path => (await worker.fetch(new Request(`https://bot${path}`), t.env)).json();
  return { ...t, chain, rpcCalls, publicUp, getJson };
}
const pay = (env, body) => apiCall(env, "/api/pay", body).then(r => r.json());
const runMinuteCron = async env => { const jobs = []; await worker.scheduled({ cron: "* * * * *" }, env, { waitUntil: p => jobs.push(p.catch(() => {})) }); await Promise.all(jobs); };

test("tips and bags are off until SOLANA_ADDRESS is a real address", async () => {
  const { env } = setup();
  const r = await pay(env, { kind: "tip", amount: "5" });
  assert.equal(r.ok, false);
  assert.match(r.error, /aren't open yet/);
  const app = await (await worker.fetch(new Request("https://bot/app"), env)).text();
  assert.match(app, /const PAY = null;/);
});

test("after an order the Mini App offers an optional tip or the limited bag, straight to checkout", async () => {
  const { env } = setupPay();
  const app = await (await worker.fetch(new Request("https://bot/app"), env)).text();
  assert.match(app, /Tip the barista\?/);
  assert.match(app, /data-tip=/);
  assert.match(app, /else startPay\(\)/);
  assert.match(app, /id="tipSheet"/);
  assert.match(app, /Maybe later/);
  assert.match(app, /Island DAO Edition coffee bag/);
  assert.match(app, /data-bag/);
});

test("validates tips and uses the bag price from the config", async () => {
  const { env } = setupPay();
  assert.equal((await pay(env, { kind: "tip", amount: "0.5" })).ok, false);
  assert.equal((await pay(env, { kind: "tip", amount: "1000" })).ok, false);
  assert.equal((await pay(env, { kind: "tip", amount: "5.123" })).ok, false);
  assert.equal((await pay(env, { kind: "drink" })).ok, false);
  const tip = await pay(env, { kind: "tip", amount: "7,5" });
  assert.equal(tip.payment.amount, "7.5");
  const bag = await pay(env, { kind: "bag", amount: "1" }); // the price can't be chosen by the customer
  assert.equal(bag.payment.amount, "10");
  assert.equal(bag.payment.micro, 10_000_000);
});

test("payment links: plain address on the page, Solana Pay only inside the QR and wallet links", async () => {
  const { env } = setupPay();
  const { payment } = await pay(env, { kind: "tip", amount: "5" });
  assert.match(payment.ref, /^[1-9A-HJ-NP-Za-km-z]{32,44}$/);
  assert.equal(payment.page, `https://bot/pay/${payment.ref}`);
  const sp = new URL(payment.solanaPay);
  assert.equal(sp.protocol, "solana:");
  assert.equal(sp.pathname, SHOP);
  assert.equal(sp.searchParams.get("amount"), "5");
  assert.equal(sp.searchParams.get("spl-token"), USDC);
  assert.equal(sp.searchParams.get("reference"), payment.ref);
  assert.equal(payment.phantom, `https://phantom.app/ul/browse/${encodeURIComponent(payment.page)}?ref=${encodeURIComponent("https://bot")}`);
  assert.match(payment.solflare, /^https:\/\/solflare\.com\/ul\/v1\/browse\//);

  const html = await (await worker.fetch(new Request(payment.page), env)).text();
  assert.ok(html.includes('"qr":"\\u003csvg xmlns='), "QR code embedded");
  // The address people copy is the bare address; "solana:" only lives in the Solana Pay link (QR).
  assert.ok(html.includes(`"recipient":"${SHOP}"`));
  assert.equal(html.split(`solana:${SHOP}`).length - 1, 1);
  const chooser = await worker.fetch(new Request("https://bot/pay"), env);
  assert.equal(chooser.status, 200);
  assert.match(await chooser.text(), /Tip the barista/);
  const missing = await worker.fetch(new Request("https://bot/pay/nope"), env);
  assert.equal(missing.status, 302);
  const lib = await worker.fetch(new Request("https://bot/vendor/web3.js"), env);
  assert.match(lib.headers.get("content-type"), /javascript/);
  assert.match(await lib.text(), /^var solanaWeb3=/);
  const bh = await (await worker.fetch(new Request("https://bot/api/pay/blockhash"), env)).json();
  assert.equal(bh.lastValidBlockHeight, 99);
});

test("web tip: found on chain, barista told once with a Solscan link", async () => {
  const { env, calls, post, chain, getJson } = setupPay();
  await post(msg(BARISTA, "/barista beach123"));
  const { payment } = await pay(env, { kind: "tip", amount: "5", name: "Rita" });
  assert.equal((await getJson(`/api/pay/${payment.ref}`)).payment.status, "pending");

  chain[payment.ref] = [{ signature: "sig1", received: 5 }];
  calls.length = 0;
  await new Promise(r => setTimeout(r, 0));
  // The page polls; the worker looks at the chain at most every 3 s, so force a fresh check.
  await env.DB.prepare("UPDATE payments SET checked_at = NULL").run();
  const paid = await getJson(`/api/pay/${payment.ref}`);
  assert.equal(paid.payment.status, "paid");
  const toBarista = calls.filter(c => c.method === "sendMessage" && c.body.chat_id === String(BARISTA));
  assert.equal(toBarista.length, 1);
  assert.match(toBarista[0].body.text, /💛 <b>Tip · 5 USDC<\/b>\n👤 Rita/);
  assert.match(toBarista[0].body.text, /solscan\.io\/tx\/sig1/);

  calls.length = 0;
  await env.DB.prepare("UPDATE payments SET checked_at = NULL").run();
  await getJson(`/api/pay/${payment.ref}`);
  await runMinuteCron(env);
  assert.ok(!calls.some(c => c.method === "sendMessage" && /Tip/.test(c.body.text || "")), "no second announcement");
});

test("underpaid or failed transactions don't count, and one transaction can't pay twice", async () => {
  const { env, post, chain, getJson } = setupPay();
  await post(msg(BARISTA, "/barista beach123"));
  const a = (await pay(env, { kind: "bag" })).payment;
  const b = (await pay(env, { kind: "bag" })).payment;
  chain[a.ref] = [{ signature: "short", received: 9.99 }, { signature: "failed", received: 10, failed: true }];
  await runMinuteCron(env);
  assert.equal((await getJson(`/api/pay/${a.ref}`)).payment.status, "pending");
  await env.DB.prepare("UPDATE payments SET checked_at = NULL").run();
  await getJson(`/api/pay/${a.ref}`); // the last check is now this payment's
  const why = (await getJson("/health?rpc=1")).last_payment_check;
  assert.ok(why.trace.includes("short: received 9990000 of 10000000 micro-USDC"), JSON.stringify(why));

  chain[a.ref].push({ signature: "good", received: 10 });
  chain[b.ref] = [{ signature: "good", received: 10 }]; // same transaction carrying both references
  await runMinuteCron(env);
  const statuses = [(await getJson(`/api/pay/${a.ref}`)).payment.status, (await getJson(`/api/pay/${b.ref}`)).payment.status];
  assert.deepEqual(statuses.sort(), ["paid", "pending"]);
});

test("coffee bag from the Mini App: customer and barista told, hand-over, /today and the panel", async () => {
  const { env, calls, post, chain } = setupPay();
  await post(msg(BARISTA, "/barista beach123"));
  const initData = signedInitData("t", { id: ANA, first_name: "Ana", last_name: "Souza", username: "ana" });
  const app = await (await worker.fetch(new Request("https://bot/app"), env)).text();
  assert.match(app, /data-tab="pay"/);
  assert.ok(app.includes(`"recipient":"${SHOP}"`));

  assert.ok((await pay(env, { initData, kind: "tip", amount: "2" })).ok); // a checkout left unpaid takes payment id 1
  const { payment } = await pay(env, { initData, kind: "bag" });
  chain[payment.ref] = [{ signature: "bagsig", received: 10 }];
  calls.length = 0;
  await runMinuteCron(env);

  const toAna = calls.find(c => c.method === "sendMessage" && c.body.chat_id === ANA);
  assert.match(toAna.body.text, /Coffee bag #1 is yours/);
  const toBarista = calls.find(c => c.method === "sendMessage" && /Coffee bag #1 sold · 10 USDC/.test(c.body.text));
  assert.match(toBarista.body.text, /Ana Souza \(@ana\)/);
  const handOver = toBarista.body.reply_markup.inline_keyboard[0][0].callback_data;
  assert.equal(handOver, "h:2"); // payment id 2, but the first bag sold: shown as #1

  calls.length = 0;
  await post(tap(ANA, handOver)); // customers can't mark it handed over
  assert.ok(!calls.some(c => c.method === "editMessageText"));
  await post(tap(BARISTA, handOver, 88));
  assert.match(calls.find(c => c.method === "editMessageText").body.text, /Coffee bag #1 handed over/);

  await post(msg(BARISTA, "/today"));
  assert.match(calls.at(-1).body.text, /🛍️ Coffee bags: 1 · 10 USDC/);

  const list = (await (await panel(env, "GET", "/api/panel/payments")).json()).payments;
  assert.deepEqual(list.map(p => [p.kind, p.bag_no, p.amount, p.customer, p.handed]), [["bag", 1, "10", "Ana Souza (@ana) · Telegram", true]]);
  await panel(env, "POST", `/api/panel/payments/${list[0].id}`, { handed: false });
  assert.equal((await (await panel(env, "GET", "/api/panel/payments")).json()).payments[0].handed, false);
  assert.equal((await panel(env, "GET", "/api/panel/payments", null, "wrong")).status, 401);
});

test("an RPC outage doesn't break checkout; it's retried by the cron", async () => {
  const { env, chain, getJson } = setupPay({ SOLANA_RPC_URL: "https://rpc.test/down" });
  const { payment } = await pay(env, { kind: "tip", amount: "2" });
  const telegramAndRpc = globalThis.fetch;
  globalThis.fetch = async (url, init) => String(url).endsWith("/down") ? new Response("busy", { status: 503 }) : telegramAndRpc(url, init);
  await runMinuteCron(env);
  assert.equal((await getJson(`/api/pay/${payment.ref}`)).payment.status, "pending");
  globalThis.fetch = telegramAndRpc;
  env.SOLANA_RPC_URL = "https://rpc.test";
  chain[payment.ref] = [{ signature: "late", received: 2 }];
  await runMinuteCron(env);
  assert.equal((await getJson(`/api/pay/${payment.ref}`)).payment.status, "paid");
});

test("the Mini App and payment page scripts are valid JavaScript", async () => {
  const { env } = setupPay();
  const scripts = async path => {
    const html = await (await worker.fetch(new Request(`https://bot${path}`), env)).text();
    return [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  };
  const { payment } = await pay(env, { kind: "bag" });
  for (const path of ["/app", "/eventos", "/web3", "/pay", `/pay/${payment.ref}`]) {
    const list = await scripts(path);
    assert.ok(list.length, `${path} has an inline script`);
    for (const js of list) assert.doesNotThrow(() => new Function(js), `${path} script parses`);
  }
});

test("/bags 17: bags sold at the bar come off the stock the app shows", async () => {
  const { env, calls, post } = setupPay({ BAG_STOCK: "20" });
  await post(msg(BARISTA, "/barista beach123"));
  await post(msg(BARISTA, "/bags 17"));
  assert.match(calls.at(-1).body.text, /Sold at the bar: <b>3<\/b>[\s\S]*Left: <b>17<\/b> of 20/);
  const app = await (await worker.fetch(new Request("https://bot/app"), env)).text();
  assert.ok(app.includes('"bagStock":20,"bagsLeft":17'));
  await post(msg(BARISTA, "/bags 25"));
  assert.match(calls.at(-1).body.text, /at most 20/);
  // A customer can't change it.
  calls.length = 0;
  await post(msg(ANA, "/bags 0"));
  assert.ok(!calls.some(c => /Left:/.test(c.body.text || "")));
});

test("limited edition: bags stop selling at BAG_STOCK, unpaid checkouts hold one for 15 minutes", async () => {
  const { env, calls, post, chain } = setupPay({ BAG_STOCK: "2" });
  await post(msg(BARISTA, "/barista beach123"));
  const appText = async () => (await worker.fetch(new Request("https://bot/app"), env)).text();
  assert.ok((await appText()).includes('"bagStock":2,"bagsLeft":2'));

  const a = (await pay(env, { kind: "bag" })).payment;
  const b = (await pay(env, { kind: "bag" })).payment;
  const held = await pay(env, { kind: "bag" });
  assert.match(held.error, /being paid for right now/);
  assert.equal((await pay(env, { kind: "tip", amount: "2" })).ok, true, "tips aren't limited");

  chain[a.ref] = [{ signature: "a1", received: 10 }];
  calls.length = 0;
  await runMinuteCron(env);
  assert.match(calls.find(c => /Coffee bag #1 sold/.test(c.body.text || "")).body.text, /📦 1 left/);

  // An abandoned checkout stops holding its bag after 15 minutes.
  await env.DB.prepare("UPDATE payments SET created_at = ? WHERE id = ?").bind(new Date(Date.now() - 16 * 60 * 1000).toISOString(), 2).run();
  const c = (await pay(env, { kind: "bag" })).payment;
  chain[c.ref] = [{ signature: "c1", received: 10 }];
  await runMinuteCron(env);
  const soldOut = await pay(env, { kind: "bag" });
  assert.match(soldOut.error, /sold out/);
  assert.ok((await appText()).includes('"bagsLeft":0'));

  calls.length = 0;
  await post(msg(BARISTA, "/bags"));
  assert.match(calls.at(-1).body.text, /Sold in the app: <b>2<\/b>[\s\S]*Left: <b>0<\/b> of 2/);
  await post(msg(BARISTA, "/today"));
  assert.match(calls.at(-1).body.text, /🛍️ Coffee bags: 2 · 20 USDC \(0 left\)/);
  assert.equal((await (await panel(env, "GET", "/api/panel/payments")).json()).bags_left, 0);
  void b;
});

test("falls back to a public RPC when the first one refuses (403 from api.mainnet-beta)", async () => {
  const { env, post, chain, publicUp, rpcCalls, getJson } = setupPay();
  delete env.SOLANA_RPC_URL;
  await post(msg(BARISTA, "/barista beach123"));
  const [publicnode, mainnetBeta] = PUBLIC_RPCS;
  assert.equal(mainnetBeta, "https://api.mainnet-beta.solana.com");

  // Nothing answers: checkout still works and the page gets a clear failure for the blockhash.
  const { payment } = await pay(env, { kind: "tip", amount: "1" });
  (await import("../src/pay.js")).forgetBlockhash(); // a blockhash cached by an earlier test would answer
  assert.equal((await worker.fetch(new Request("https://bot/api/pay/blockhash"), env)).status, 502);
  let h = await getJson("/health?rpc=1");
  assert.deepEqual(h.rpc.map(r => [r.host, r.ok]), [["solana-rpc.publicnode.com", false], ["api.mainnet-beta.solana.com", false]]);
  assert.match(h.rpc[1].error, /403/);

  publicUp.add(publicnode);
  assert.equal((await getJson("/api/pay/blockhash")).blockhash, "GHtXQBsoZHVnNFa9YevAzFr17DJjgHXk3ycTKD5xD3Zi");
  chain[payment.ref] = [{ signature: "pn1", received: 1 }];
  await runMinuteCron(env);
  assert.equal((await getJson(`/api/pay/${payment.ref}`)).payment.status, "paid");
  assert.ok(rpcCalls.some(c => c === "solana-rpc.publicnode.com getSignaturesForAddress"));
  h = await getJson("/health?rpc=1");
  assert.equal(h.rpc[0].ok, true);
  assert.equal(h.last_payment_check.found, true);
  assert.equal(h.last_payment_check.signature, "pn1");
  assert.equal((await getJson("/health")).rpc, undefined, "plain /health doesn't call Solana");
});

// ---------- USDC sent without a checkout, and where checkouts get stuck ----------

test("USDC sent without the reference: pays the one open checkout of that amount, otherwise the barista hears about it", async () => {
  const { env, calls, post, chain, getJson } = setupPay();
  await post(msg(BARISTA, "/barista beach123"));
  chain[SHOP_USDC] = [{ signature: "old", received: 50 }];
  await runMinuteCron(env); // first run: starts from the newest transaction, the history is not announced
  assert.equal((await env.DB.prepare("SELECT value FROM settings WHERE key = ?").bind(`direct_cursor:${SHOP_USDC}`).first()).value, "old");

  const tg = ANA;
  const tip = (await pay(env, { kind: "tip", amount: "5", initData: signedInitData("t", { id: ANA, first_name: "Ana" }) })).payment;
  // From an exchange: a plain 5 USDC transfer with no reference, then a 3 USDC one nobody started a checkout for.
  chain[SHOP_USDC].unshift({ signature: "binance5", received: 5, payer: EXCHANGE });
  chain[SHOP_USDC].unshift({ signature: "plain3", received: 3, payer: EXCHANGE });
  calls.length = 0;
  await runMinuteCron(env);
  assert.equal((await getJson(`/api/pay/${tip.ref}`)).payment.status, "paid");
  const sent = calls.filter(c => c.method === "sendMessage");
  assert.ok(sent.some(c => String(c.body.chat_id) === String(tg) && /Thank you for the 5 USDC tip/.test(c.body.text)), "the guest is thanked");
  assert.ok(sent.some(c => c.body.chat_id === String(BARISTA) && /💛 <b>Tip · 5 USDC<\/b>\n👤 Ana/.test(c.body.text)));
  const outside = sent.filter(c => /arrived outside the app/.test(c.body.text));
  assert.equal(outside.length, 1);
  assert.match(outside[0].body.text, /💸 <b>3 USDC arrived outside the app<\/b>\nFrom 5tzF…uAi9/);
  assert.match(outside[0].body.text, /solscan\.io\/tx\/plain3/);

  calls.length = 0;
  await runMinuteCron(env);
  assert.ok(!calls.some(c => /outside the app|Tip ·/.test(c.body.text || "")), "each transfer is handled once");
  await post(msg(BARISTA, "/today"));
  assert.match(calls.at(-1).body.text, /💸 Outside the app: 1 · 3 USDC/);
});

test("a checkout's own transfer seen on the shop account is matched by its reference, not as outside money", async () => {
  const { env, calls, post, chain, getJson } = setupPay();
  await post(msg(BARISTA, "/barista beach123"));
  chain[SHOP_USDC] = [{ signature: "start", received: 1 }];
  await runMinuteCron(env);
  // Two open 10 USDC bags: an amount match alone would be ambiguous, the reference decides.
  const a = (await pay(env, { kind: "bag" })).payment, b = (await pay(env, { kind: "bag" })).payment;
  const tx = { signature: "bagtx", received: 10, keys: [b.ref] };
  chain[SHOP_USDC].unshift(tx);
  chain[b.ref] = [tx];
  calls.length = 0;
  await runMinuteCron(env);
  assert.equal((await getJson(`/api/pay/${b.ref}`)).payment.status, "paid");
  assert.equal((await getJson(`/api/pay/${a.ref}`)).payment.status, "pending");
  assert.ok(!calls.some(c => /outside the app/.test(c.body.text || "")));
  assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM direct_transfers").first()).n, 0);
});

test("pay pages report wallet taps and errors; /payments shows where checkouts get stuck", async () => {
  const { env, calls, post } = setupPay();
  await post(msg(BARISTA, "/barista beach123"));
  const event = (ref, body) => worker.fetch(new Request(`https://bot/api/pay/${ref}/event`, { method: "POST", body: JSON.stringify(body) }), env);
  const a = (await pay(env, { kind: "tip", amount: "5" })).payment;
  const b = (await pay(env, { kind: "bag" })).payment;
  assert.equal((await event(a.ref, { step: "hack" })).status, 400);
  assert.equal((await event("1".repeat(40), { step: "tap" })).status, 404);
  await event(a.ref, { step: "tap", detail: "solflare tg ios" });
  await event(a.ref, { step: "open", detail: "solflare ios" });
  await event(a.ref, { step: "pay", detail: "solflare" });
  await event(a.ref, { step: "funds", detail: "This wallet needs a little SOL for the network fee" });
  await event(b.ref, { step: "tap", detail: "phantom tg android" });
  await event(b.ref, { step: "open", detail: "phantom android" });
  await event(b.ref, { step: "error", detail: "Unexpected <error>" });
  for (let i = 0; i < 45; i++) await event(b.ref, { step: "tap", detail: "copy-payAddr" });
  assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM pay_events WHERE payment_id = ?").bind(b.bagNo).first()).n, 40, "capped per checkout");

  await post(msg(BARISTA, "/payments"));
  const text = calls.at(-1).body.text;
  assert.match(text, /Checkouts: <b>2<\/b> · paid: <b>0<\/b> \(0%\)/);
  assert.match(text, /Wallet buttons tapped: .*solflare 1/);
  assert.match(text, /Wallet buttons tapped: .*copy-payAddr 1/);
  assert.match(text, /Pay page opened in: solflare 1 · phantom 1/);
  assert.match(text, /not enough USDC or SOL 1 · wallet errors 1/);
  assert.match(text, /Bag 10 · phantom · Unexpected &lt;error&gt;/);
  assert.match(text, /Tip 5 · solflare · This wallet needs a little SOL/);
});

// ---------- Installable app (PWA) and the Android app for the Solana dApp Store ----------

test("installable app: manifest, service worker, icons, asset links and the menu outside Telegram", async () => {
  const { env, post } = setupPay();
  const get = path => worker.fetch(new Request(`https://bot${path}`), env);
  const m = await (await get("/manifest.webmanifest")).json();
  assert.equal(m.start_url, "/app?source=pwa");
  assert.equal(m.display, "standalone");
  assert.deepEqual(m.icons.map(i => i.sizes + " " + i.purpose), ["192x192 any", "512x512 any", "512x512 maskable"]);
  for (const i of m.icons) {
    const r = await get(i.src);
    assert.equal(r.headers.get("content-type"), "image/png");
    assert.deepEqual([...new Uint8Array(await r.arrayBuffer()).slice(1, 4)], [80, 78, 71], `${i.src} is a PNG`);
  }
  const sw = await get("/sw.js");
  assert.match(sw.headers.get("content-type"), /javascript/);
  new Function(await sw.text()); // parses
  assert.match(await (await get("/vendor/mwa.js")).text(), /BeachMWA/);

  assert.deepEqual(await (await get("/.well-known/assetlinks.json")).json(), [], "no fingerprint yet: no links");
  env.ANDROID_PACKAGE = "com.drinkbeachcoffee.app";
  env.ANDROID_CERT_SHA256 = "aa:" + "BB:".repeat(30) + "CC, not-a-fingerprint";
  const links = await (await get("/.well-known/assetlinks.json")).json();
  assert.equal(links[0].target.package_name, "com.drinkbeachcoffee.app");
  assert.deepEqual(links[0].target.sha256_cert_fingerprints, ["AA:" + "BB:".repeat(30) + "CC"]);

  await post(msg(BARISTA, "/barista beach123"));
  await post(msg(BARISTA, "/out matcha"));
  const menu = await (await get("/api/menu")).json();
  assert.equal(menu.ok, true);
  assert.deepEqual(menu.out, ["matcha"]);
  assert.equal(menu.open, true);

  const app = await (await get("/app")).text();
  assert.match(app, /<link rel="manifest" href="\/manifest.webmanifest">/);
  assert.match(app, /if \(!initData\) return browse\(\);/);
  assert.match(app, /Order on Telegram/);
  const { payment } = await pay(env, { kind: "tip", amount: "2" });
  const page = await (await get(`/pay/${payment.ref}`)).text();
  assert.match(page, /<script src="\/vendor\/mwa.js" defer><\/script>/);
  assert.match(page, /with my wallet/);
  assert.match(await (await get("/privacy")).text(), /No ads, no trackers/);
  assert.match(await (await get("/terms")).text(), /Blockchain transactions are final/);
});

// ---------- Coffee check-in onchain ----------

const { base58 } = await import("../src/pay.js");
const { base58Decode, parseTransaction, transactionBytes, MEMO_PROGRAM } = await import("../src/checkin.js");
async function ed25519() {
  const k = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", k.privateKey);
  const raw = s => Uint8Array.from(Buffer.from(s, "base64url"));
  const pub = raw(jwk.x);
  return { secret: base58(Uint8Array.from([...raw(jwk.d), ...pub])), address: base58(pub), sign: async m => new Uint8Array(await crypto.subtle.sign("Ed25519", k.privateKey, m)) };
}

test("coffee check-in onchain: the guest's wallet signs a memo, the bar's check-in wallet pays the fee", async () => {
  const bar = await ed25519(), guest = await ed25519();
  const { env, calls, post, chain, getJson } = setupPay({ CHECKIN_KEY: bar.secret });
  await post(msg(BARISTA, "/barista beach123"));
  const initData = signedInitData("t", { id: ANA, first_name: "Ana" });
  const session = await (await apiCall(env, "/api/session", { initData })).json();
  assert.equal(session.checkin, true);
  const app = await (await worker.fetch(new Request("https://bot/app"), env)).text();
  assert.match(app, /Check in your coffee onchain/);
  const order = (await (await apiCall(env, "/api/order", { initData, drink: "espresso" })).json()).order;

  // Someone else's order, or a made-up one, can't be checked in.
  const ben = signedInitData("t", { id: 3, first_name: "Ben" });
  assert.equal((await (await apiCall(env, "/api/checkin", { initData: ben, num: order.num })).json()).ok, false);
  const start = await (await apiCall(env, "/api/checkin", { initData, num: order.num })).json();
  assert.equal(start.ok, true);
  assert.match(start.checkin.page, /^https:\/\/bot\/checkin\//);
  assert.match(start.checkin.solflare, /^https:\/\/solflare\.com\/ul\/v1\/browse\//);
  const token = start.checkin.token;
  assert.equal((await (await apiCall(env, "/api/checkin", { initData, num: order.num })).json()).checkin.token, token, "one check-in per order");
  const page = await (await worker.fetch(new Request(start.checkin.page), env)).text();
  assert.match(page, /Check in with my wallet/);
  assert.match(page, /Free · the bar pays the fee/);

  // 1. The server builds the transaction: fee payer = the bar, the guest signs the memo.
  const capi = (path, body) => worker.fetch(new Request(`https://bot/api/checkin/${token}${path}`, { method: "POST", body: JSON.stringify(body) }), env).then(r => r.json());
  assert.equal((await capi("/tx", { wallet: "nope" })).ok, false);
  assert.equal((await capi("/tx", { wallet: bar.address })).ok, false, "the bar's own wallet can't check in");
  const built = await capi("/tx", { wallet: guest.address });
  assert.equal(built.ok, true);
  assert.equal(built.feePayer, bar.address);
  const tx = parseTransaction(Uint8Array.from(Buffer.from(built.tx, "base64")));
  assert.deepEqual([...tx.message.slice(0, 3)], [2, 1, 1]);
  assert.equal(base58(tx.message.slice(4, 36)), bar.address);
  assert.equal(base58(tx.message.slice(36, 68)), guest.address);
  assert.equal(base58(tx.message.slice(68, 100)), MEMO_PROGRAM);
  assert.match(Buffer.from(tx.message).toString("utf8"), new RegExp(`Beach Coffee check-in \\| Espresso \\| #${order.num} \\| \\d{4}-\\d{2}-\\d{2}$`));
  const barKey = await crypto.subtle.importKey("raw", base58Decode(bar.address), { name: "Ed25519" }, false, ["verify"]);
  assert.ok(await crypto.subtle.verify("Ed25519", barKey, tx.signatures[0], tx.message), "signed by the bar as fee payer");
  assert.ok(tx.signatures[1].every(b => b === 0), "the guest's slot is empty");

  // A changed transaction is refused; so is a wrong signature.
  const tampered = Uint8Array.from(tx.message); tampered[tampered.length - 1] ^= 1;
  const sig = await guest.sign(tx.message);
  assert.match((await capi("/send", { tx: Buffer.from(transactionBytes([tx.signatures[0], await guest.sign(tampered)], tampered)).toString("base64") })).error, /changed the transaction/);
  assert.match((await capi("/send", { tx: Buffer.from(transactionBytes([tx.signatures[0], new Uint8Array(64).fill(1)], tx.message)).toString("base64") })).error, /signature/);
  assert.equal(chain.sent, undefined, "nothing sent yet");

  // 2. The guest's wallet signs; the server sends it.
  const sent = await capi("/send", { tx: Buffer.from(transactionBytes([tx.signatures[0], sig], tx.message)).toString("base64") });
  assert.equal(sent.ok, true);
  assert.equal(sent.status, "sent");
  assert.equal(sent.signature, base58(tx.signatures[0]));
  assert.equal(chain.sent.length, 1);
  assert.deepEqual(parseTransaction(Uint8Array.from(Buffer.from(chain.sent[0], "base64"))).signatures.map(base58), [base58(tx.signatures[0]), base58(sig)]);

  // 3. Confirmed: done, and the guest gets the Solscan link in Telegram.
  calls.length = 0;
  const status = await getJson(`/api/checkin/${token}`);
  assert.equal(status.status, "done");
  const note = calls.find(c => c.method === "sendMessage" && String(c.body.chat_id) === String(ANA));
  assert.match(note.body.text, /Checked in onchain!/);
  assert.match(note.body.text, new RegExp(`solscan\\.io/tx/${sent.signature}`));
  assert.equal((await capi("/tx", { wallet: guest.address })).status, "done", "checked in once");
  const orders = (await (await apiCall(env, "/api/session", { initData })).json()).orders;
  assert.equal(orders[0].checkin, "done");

  await post(msg(BARISTA, "/checkins"));
  assert.match(calls.at(-1).body.text, /Today: <b>1<\/b> · 1 wallets/);
  assert.match(calls.at(-1).body.text, new RegExp(bar.address));
  assert.match(calls.at(-1).body.text, /Balance: 0\.02 SOL/);
  await post(msg(BARISTA, "/today"));
  assert.match(calls.at(-1).body.text, /☕ Checked in onchain: 1 · 1 wallet/);
});

test("coffee check-in is off without a valid CHECKIN_KEY", async () => {
  const { env } = setupPay({ CHECKIN_KEY: "not-a-key" });
  const initData = signedInitData("t", { id: ANA, first_name: "Ana" });
  assert.equal((await (await apiCall(env, "/api/session", { initData })).json()).checkin, false);
  assert.equal((await (await apiCall(env, "/api/checkin", { initData, num: 1 })).json()).ok, false);
});

test("/checkins setup: the bot makes its own fee wallet; /checkins on once it has SOL, /checkins off", async () => {
  const { env, calls, post, chain } = setupPay();
  await post(msg(BARISTA, "/barista beach123"));
  const initData = signedInitData("t", { id: ANA, first_name: "Ana" });
  const on = async () => (await (await apiCall(env, "/api/session", { initData })).json()).checkin;
  await post(msg(BARISTA, "/checkins"));
  assert.match(calls.at(-1).body.text, /has no wallet yet\. Send \/checkins setup/);

  await post(msg(BARISTA, "/checkins setup"));
  const address = calls.at(-1).body.text.match(/<code>([1-9A-HJ-NP-Za-km-z]{32,44})<\/code>/)[1];
  assert.match(calls.at(-1).body.text, /Check-in wallet ready/);
  assert.equal(await on(), false, "made but not on yet");
  await post(msg(BARISTA, "/checkins setup"));
  assert.ok(calls.at(-1).body.text.includes(address), "setup again keeps the same wallet");

  chain.balance = 0;
  await post(msg(BARISTA, "/checkins on"));
  assert.match(calls.at(-1).body.text, /Send at least 0\.001 SOL/);
  assert.equal(await on(), false);
  chain.balance = 20_000_000;
  await post(msg(BARISTA, "/checkins on"));
  assert.match(calls.at(-1).body.text, /check-in is <b>on<\/b>/);
  assert.equal(await on(), true);

  // It signs: a check-in built with the bot's own wallet as the fee payer.
  const order = (await (await apiCall(env, "/api/order", { initData, drink: "latte", milk: "regular" })).json()).order;
  const { checkin } = await (await apiCall(env, "/api/checkin", { initData, num: order.num })).json();
  const guest = await ed25519();
  const built = await (await worker.fetch(new Request(`https://bot/api/checkin/${checkin.token}/tx`, { method: "POST", body: JSON.stringify({ wallet: guest.address }) }), env)).json();
  assert.equal(built.feePayer, address);

  await post(msg(BARISTA, "/checkins off"));
  assert.equal(await on(), false);
});

test("coffee race: a 1 USDC race boost adds one ⚡ cup (once a day); tips make a separate Top patrons board", async () => {
  const { env, calls, post, chain } = setupPay();
  await post(msg(BARISTA, "/barista beach123"));
  const ana = signedInitData("t", { id: ANA, first_name: "Ana" }), ben = signedInitData("t", { id: 3, first_name: "Ben" });
  const order = initData => apiCall(env, "/api/order", { initData, drink: "espresso" });
  assert.match((await pay(env, { kind: "boost", initData: ana })).error, /first coffee/);
  await order(ana); await order(ben); await order(ben);
  assert.match((await pay(env, { kind: "boost" })).error, /from the bot's menu/, "only from Telegram");
  const boost = (await pay(env, { kind: "boost", amount: "50", initData: ana })).payment;
  assert.deepEqual([boost.kind, boost.amount], ["boost", "1"], "always 1 USDC");
  assert.match((await pay(env, { kind: "boost", initData: ana })).error, /already boosted today/);
  chain[boost.ref] = [{ signature: "boostsig", received: 1 }];
  calls.length = 0;
  await runMinuteCron(env);
  assert.match(calls.find(c => String(c.body.chat_id) === String(ANA)).body.text, /\+1 cup in the coffee race![\s\S]*You're <b>#1<\/b> with 1 ☕ \+1⚡/);
  assert.match(calls.find(c => String(c.body.chat_id) === String(BARISTA)).body.text, /⚡ <b>Race boost · 1 USDC<\/b>/);
  // Ana 1 + 1⚡ = 2 ties Ben's 2 cups: Ana ordered first, so she leads.
  let s = await (await apiCall(env, "/api/session", { initData: ana })).json();
  assert.deepEqual(s.ranking.top.map(r => [r.name, r.drinks, r.boosts]), [["Ana", 1, 1], ["Ben", 2, 0]]);
  assert.equal(s.ranking.boostedToday, true);

  const tip = (await pay(env, { kind: "tip", amount: "5", initData: ben })).payment;
  chain[tip.ref] = [{ signature: "tipsig", received: 5 }];
  await runMinuteCron(env);
  s = await (await apiCall(env, "/api/session", { initData: ana })).json();
  assert.deepEqual(s.ranking.patrons, [{ rank: 1, name: "Ben", usdc: 5, me: false }]);
  assert.deepEqual(s.ranking.top.map(r => r.name), ["Ana", "Ben"], "tips don't move the race");
  await post(msg(BARISTA, "/ranking"));
  assert.match(calls.at(-1).body.text, /🥇 Ana \(?.*· <b>1<\/b> \+1⚡[\s\S]*Top patrons<\/b>\n1\. Ben.* · 5 USDC/);
  await post(msg(BARISTA, "/today"));
  assert.match(calls.at(-1).body.text, /⚡ Race boosts: 1 · 1 USDC/);
});

// ---------- Finance ----------

test("finance: costs and income by day in the panel, tips and app bags from USDC, /finance and the nightly report", async () => {
  const { env, calls, post } = setup();
  await post(msg(BARISTA, "/barista beach123"));
  const day = localDayForTest();
  assert.equal((await panel(env, "GET", "/api/panel/finance", null, "wrong")).status, 401);

  for (let i = 0; i < 4; i++) await panel(env, "POST", "/api/panel/orders", { drink: "latte", day });
  const add = body => panel(env, "POST", "/api/panel/finance", { day, ...body });
  assert.equal((await add({ kind: "cost", category: "coffee", description: "2 kg beans", amount: "240,00" })).status, 200);
  assert.equal((await add({ kind: "cost", category: "transport", amount: "1.000,50" })).status, 200);
  assert.equal((await add({ kind: "income", category: "event", description: "Island DAO", amount: "1500" })).status, 200);
  assert.equal((await add({ kind: "cost", category: "nope", amount: "10" })).status, 400);
  assert.equal((await add({ kind: "cost", category: "milk", amount: "abc" })).status, 400);
  assert.equal((await add({ kind: "cost", category: "milk", amount: "-5" })).status, 400);

  // A 2 USDC tip, a 10 USDC bag and 1 USDC sent outside the app (counts as a tip).
  const pay = (ref, kind, micro) => env.DB.prepare(
    "INSERT INTO payments (reference, kind, amount_micro, day, created_at, status, signature) VALUES (?, ?, ?, ?, ?, 'paid', ?)"
  ).bind(ref, kind, micro, day, new Date().toISOString(), "sig" + ref).run();
  await pay("a", "tip", 2_000_000);
  await pay("b", "bag", 10_000_000);
  await pay("c", "boost", 1_000_000);       // race boost: income, not a tip
  await env.DB.prepare("INSERT INTO direct_transfers (signature, amount_micro, day, at) VALUES ('d1', 1000000, ?, ?)").bind(day, new Date().toISOString()).run();
  assert.equal((await panel(env, "POST", "/api/panel/finance/rate", { rate: "5,00" })).status, 200);
  assert.equal((await panel(env, "POST", "/api/panel/finance/rate", { rate: "0" })).status, 400);

  let f = await (await panel(env, "GET", "/api/panel/finance")).json();
  assert.equal(f.rate, 5);
  assert.equal(f.entries.length, 3);
  const row = f.days.find(r => r.day === day);
  assert.equal(row.drinks, 4);
  assert.equal(row.costs, 124050);          // 240,00 + 1.000,50
  assert.equal(row.costPerDrink, 31013);    // ÷ 4 drinks
  assert.equal(row.income, 150000);
  assert.equal(row.bagsCents, 5000);        // 10 USDC × 5
  assert.equal(row.boostsCents, 500);
  assert.equal(row.profit, 150000 + 5000 + 500 - 124050);
  assert.equal(row.tips, 2);
  assert.equal(row.tipsCents, 1500);        // 3 USDC × 5, not in profit
  assert.equal(row.profitWithTips, row.profit + 1500);

  await post(msg(BARISTA, "/finance"));
  const text = calls.at(-1).body.text;
  assert.match(text, /Costs: <b>R\$ 1\.240,50<\/b>/);
  assert.match(text, /Coffee beans: R\$ 240,00/);
  assert.match(text, /Profit: <b>R\$ 314,50<\/b>/);
  assert.match(text, /Tips: 2 · 3 USDC ≈ R\$ 15,00/);
  assert.match(text, /Race boosts: 1 · 1 USDC ≈ R\$ 5,00/);
  assert.match(text, /Event so far/);
  await post(msg(ANA, "/finance"));            // customers don't see it
  assert.doesNotMatch(calls.at(-1).body.text || "", /Costs/);

  calls.length = 0;
  const jobs = [];
  await worker.scheduled({ cron: "0 2 * * *" }, env, { waitUntil: p => jobs.push(p) });
  await Promise.all(jobs);
  const nightly = calls.find(c => c.body.chat_id === String(BARISTA) && /End of day/.test(c.body.text));
  assert.match(nightly.body.text, /Finance[\s\S]*Profit \+ tips: <b>R\$ 329,50<\/b>/);

  const id = f.entries.find(e => e.category === "transport").id;
  assert.equal((await panel(env, "DELETE", `/api/panel/finance/${id}`)).status, 200);
  assert.equal((await panel(env, "DELETE", `/api/panel/finance/${id}`)).status, 404);
  f = await (await panel(env, "GET", "/api/panel/finance")).json();
  assert.equal(f.days.find(r => r.day === day).costs, 24000);
});

// ---------- Guide ----------

test("/guide explains every barista command, and /help links to it", async () => {
  const { env, calls, post } = setup();
  const res = await worker.fetch(new Request("https://bot/guide"), env);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /For guests/);
  assert.match(html, /For the bar team/);
  const source = readFileSync(new URL("../src/worker.js", import.meta.url), "utf8");
  const help = source.match(/const BARISTA_HELP =\s*"([^"]+)"/)[1];
  const commands = [...new Set(help.match(/\/[a-z]+/g))];
  assert.ok(commands.length > 10);
  for (const cmd of commands) assert.ok(html.includes(`>${cmd}<`) || html.includes(`${cmd} `), `the guide should explain ${cmd}`);

  env.WEBHOOK_URL = "https://drinkbeachcoffee.com";
  await post(msg(BARISTA, "/barista beach123"));
  await post(msg(BARISTA, "/help"));
  assert.match(calls.at(-1).body.text, /Full guide: https:\/\/drinkbeachcoffee\.com\/guide/);
  const app = await (await worker.fetch(new Request("https://drinkbeachcoffee.com/app"), env)).text();
  assert.match(app, /href="\/guide"/);
});

// ---------- Top patrons, edited in Âncora ----------

test("Top patrons: credit tips from outside the app (wallet remembered), add tips by hand, undo; finance counts them", async () => {
  const { env, calls, post } = setup();
  await post(msg(BARISTA, "/barista beach123"));
  await post(tap(ANA, "c:latte"));
  const day = localDayForTest(), at = new Date().toISOString();
  await env.DB.prepare("INSERT INTO payments (reference, kind, amount_micro, day, created_at, status, signature, payer, customer_chat, customer_name) VALUES ('r1', 'tip', 2000000, ?, ?, 'paid', 'appsig', 'WalletAna', ?, 'Ana (@ana)')")
    .bind(day, at, ANA).run();
  const sigBob = "4".repeat(88), sigBob2 = "5".repeat(88), sigAna = "6".repeat(88);
  for (const [sig, payer, micro] of [[sigBob, "WalletBob", 3e6], [sigBob2, "WalletBob", 1e6], [sigAna, "WalletAna", 4e6]])
    await env.DB.prepare("INSERT INTO direct_transfers (signature, payer, amount_micro, day, at) VALUES (?, ?, ?, ?, ?)").bind(sig, payer, micro, day, at).run();
  assert.equal((await panel(env, "GET", "/api/panel/patrons", null, "wrong")).status, 401);

  let d = await (await panel(env, "GET", "/api/panel/patrons")).json();
  assert.deepEqual(d.patrons.map(p => [p.name, p.usdc]), [["Ana (@ana)", 6]], "Ana's wallet from the app also counts her plain transfer");
  assert.deepEqual(d.transfers.find(t => t.signature === sigAna).credit, { name: "Ana (@ana)", wallet: true });
  assert.equal(d.transfers.find(t => t.signature === sigBob).credit, null);
  assert.deepEqual(d.guests, [{ chat: ANA, name: "Ana (@ana)" }]);

  assert.equal((await panel(env, "POST", "/api/panel/patrons", { signature: sigBob, name: "" })).status, 400);
  assert.equal((await panel(env, "POST", "/api/panel/patrons", { signature: sigBob, name: "Bob Lima" })).status, 200);
  assert.equal((await panel(env, "POST", "/api/panel/patrons", { name: "Carla", amount: "2,5", day })).status, 200);
  assert.equal((await panel(env, "POST", "/api/panel/patrons", { name: "Carla", amount: "abc" })).status, 400);
  assert.equal((await panel(env, "POST", "/api/panel/patrons", { name: "Carla", amount: "1", link: "not a link" })).status, 400);
  const dup = await panel(env, "POST", "/api/panel/patrons", { name: "Carla", amount: "1", link: `https://solscan.io/tx/${sigBob}` });
  assert.match((await dup.json()).error, /already has that transaction/);

  d = await (await panel(env, "GET", "/api/panel/patrons")).json();
  assert.deepEqual(d.patrons.map(p => [p.name, p.usdc, p.n]), [["Ana (@ana)", 6, 2], ["Bob Lima", 4, 2], ["Carla", 2.5, 1]], "Bob's second transfer: same wallet");
  assert.equal(d.manual.length, 1);

  // Guests see first name + initial; the barista's /ranking shows the board too.
  const s = await (await apiCall(env, "/api/session", { initData: signedInitData("t", { id: ANA, first_name: "Ana" }) })).json();
  assert.deepEqual(s.ranking.patrons.map(p => [p.name, p.usdc, p.me]), [["Ana", 6, true], ["Bob L.", 4, false], ["Carla", 2.5, false]]);
  await post(msg(BARISTA, "/ranking"));
  assert.match(calls.at(-1).body.text, /Top patrons[\s\S]*Bob Lima · 4 USDC[\s\S]*Carla · 2\.5 USDC/);

  // Finance: the hand-typed tip counts; credited transfers were already in.
  const f = await (await panel(env, "GET", "/api/panel/finance")).json();
  assert.equal(f.days.find(r => r.day === day).tipsMicro, 2e6 + 8e6 + 2.5e6);

  const credited = d.transfers.find(t => t.signature === sigBob).credit.id;
  assert.equal((await panel(env, "DELETE", `/api/panel/patrons/${credited}`)).status, 200);
  d = await (await panel(env, "GET", "/api/panel/patrons")).json();
  assert.deepEqual(d.patrons.map(p => p.name), ["Ana (@ana)", "Carla"]);
});

test("What's new: the app has a Telegram list and one for the installed app / browser, shown to new guests after their first order", async () => {
  const { env } = setup();
  const html = await (await worker.fetch(new Request("https://bot/app"), env)).text();
  assert.match(html, /const NEWS_TELEGRAM = \[/);
  assert.match(html, /const NEWS_WEB = \[/);
  assert.match(html, /function newsAfterFirstOrder\(\)/);
  assert.match(html, /showNews\(true\);\n  \}/, "browse mode (Seeker, browser) shows it on open");
});

test("/eventos estimate over several days: set-up once, the per-guest part repeats each day, up to 8 h a day", async () => {
  const { estimate, PRICING } = await import("../src/eventspage.js");
  assert.equal(estimate({ guests: 100, hours: 3, days: 1 }).total, 2000);
  assert.equal(estimate({ guests: 100, hours: 8, days: 2 }).total, 500 + 15 * 100 * 1.75 * 2);   // 2 days of 8 h
  assert.equal(estimate({ guests: 100, hours: 4, days: 2 }).total, 500 + 15 * 100 * 1.15 * 2);   // 2 days of 4 h
  assert.equal(estimate({ guests: 20, hours: 2, days: 2 }).total, 1200);                          // still the minimum
  assert.equal(PRICING.maxDays, 30);
  // From 4 days on: no number, a personalized quote (a real 20-day event for 40 people was R$ 16k).
  assert.equal(estimate({ guests: 40, hours: 8, days: 20 }).custom, true);
  assert.equal(estimate({ guests: 40, hours: 8, days: 3 }).custom, false);
  // From 3 days on, 10% off the per-guest part; the R$ 500 set-up is not discounted.
  assert.equal(estimate({ guests: 100, hours: 8, days: 3 }).total, 500 + 15 * 100 * 1.75 * 3 * 0.9);
  assert.equal(estimate({ guests: 100, hours: 8, days: 2 }).total, 500 + 15 * 100 * 1.75 * 2);
  const { env } = setup();
  const html = await (await worker.fetch(new Request("https://bot/eventos"), env)).text();
  assert.match(html, /Hackathon ou conferência/);
  assert.match(html, /id="daysPlus"/);
  assert.match(html, /"8":1\.75/);
  assert.doesNotMatch(html, /id="favors"|id="milk"/, "favors and milk are agreed in the chat");
  assert.match(html, /"quoteDays":4/);
  assert.match(html, /Orçamento personalizado/);
});

// ---------- Home page (site/) ----------

test("home page: GET / serves the site in Portuguese, with the bot's menu, its images and no web3 up front", async () => {
  const { env } = setup();
  const res = await worker.fetch(new Request("https://bot/"), env);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "text/html; charset=utf-8");
  const html = await res.text();
  const { SITE_HTML } = await import("../src/site-html.js");
  assert.equal(html, SITE_HTML);
  assert.match(html, /<html lang="pt-BR">/);
  assert.match(html, /<meta property="og:image" content="https:\/\/drinkbeachcoffee\.com\/site\/hero\.webp">/);
  assert.ok(!/<script type="module" src=|<link rel="stylesheet" href="\/assets/.test(html), "JS and CSS are inlined");
  for (const text of ["Café especial", "Do grão à", "Leve o coffee bar para o seu evento", "Simular orçamento", "2 mil+",
    "Encomendar pelo WhatsApp", "Vamos servir o seu", "wa.me/", "5548998300443", "beachcoffee.co", "/eventos", "/privacy", "/terms", "Eventos web3 →"]) {
    assert.ok(html.includes(text), text);
  }
  // Web2 page: the only web3 is the footer link to /web3.
  assert.ok(!/\b(solana|seeker|telegram|cripto|crypto|usdc)\b/i.test(html), "no crypto words on the home page");
  // Same drinks as the bot, in the same order.
  const bot = readFileSync(new URL("../src/worker.js", import.meta.url), "utf8");
  const botIds = [...bot.matchAll(/\{ id: "([a-z]+)",\s*name: "[^"]+" \}/g)].map(m => m[1]);
  const siteIds = [...html.matchAll(/\{id:[`"']([a-z]+)[`"'],name:[^}]*?,temp:/g)].map(m => m[1]);
  assert.deepEqual(siteIds, botIds);

  const head = await worker.fetch(new Request("https://bot/", { method: "HEAD" }), env);
  assert.equal(head.status, 200);
  assert.equal(head.headers.get("content-type"), "text/html; charset=utf-8");
  assert.equal(await head.text(), "");

  for (const name of ["hero", "hero-m", "step-1", "step-2", "step-3", "bag", "shirt"]) {
    const img = await worker.fetch(new Request(`https://bot/site/${name}.webp`), env);
    assert.equal(img.headers.get("content-type"), "image/webp", name);
    const bytes = new Uint8Array(await img.arrayBuffer());
    assert.equal(String.fromCharCode(...bytes.slice(0, 4)) + String.fromCharCode(...bytes.slice(8, 12)), "RIFFWEBP", name);
    assert.ok(html.includes(`/site/${name}.webp`), `${name} is used by the page`);
  }
  // The shop's bag is the neutral one; /web3 keeps the Island DAO edition.
  const { SITE_IMAGES } = await import("../src/site-images.js");
  const { WEB3_BAG_WEBP } = await import("../src/web3bag.js");
  assert.notEqual(SITE_IMAGES.bag, WEB3_BAG_WEBP);
  for (const path of ["/site/nope.webp", "/site/constructor.webp", "/site/toString.webp"]) {
    assert.notEqual((await worker.fetch(new Request("https://bot" + path), env)).headers.get("content-type"), "image/webp", path);
  }
});

test("home page doesn't touch the bot: POST / is still the webhook; /panel, /app, /pay, /eventos and /health are unchanged", async () => {
  const { env, calls, post } = setup();
  const res = await post(msg(ANA, "/start"));
  assert.equal(res.status, 200);
  assert.equal(await res.text(), "ok");
  assert.match(calls.at(-1).body.text, /tap <b>Order ☕<\/b> at the bottom/);
  assert.equal((await worker.fetch(new Request("https://bot/", { method: "POST", body: "{}" }), env)).status, 403);

  const { SITE_HTML } = await import("../src/site-html.js");
  const { ANCORA_HTML } = await import("../src/ancora-html.js");
  const get = async path => { const r = await worker.fetch(new Request("https://bot" + path), env); return { r, body: await r.text() }; };
  let { r, body } = await get("/panel");
  assert.equal(r.status, 200); assert.ok(body.includes(ANCORA_HTML.slice(0, 2000)));
  ({ r, body } = await get("/app"));
  assert.equal(r.status, 200); assert.match(body, /telegram-web-app\.js/);
  ({ r, body } = await get("/pay"));
  assert.equal(r.status, 200); assert.notEqual(body, SITE_HTML);
  ({ r, body } = await get("/eventos"));
  assert.equal(r.status, 200); assert.match(body, /<title>Coffee bar para eventos · Beach Coffee Co\.<\/title>/);
  ({ r, body } = await get("/health"));
  assert.equal(r.status, 200); assert.equal(JSON.parse(body).ok, true);

  // On the old workers.dev address the home page moves to our domain like the other pages; the webhook doesn't.
  env.WEBHOOK_URL = "https://beachcoffee.example";
  const old = "https://beach-coffee-bot.beachcoffeeco.workers.dev";
  const moved = await worker.fetch(new Request(old + "/"), env);
  assert.equal(moved.status, 301);
  assert.equal(moved.headers.get("location"), "https://beachcoffee.example/");
  const hook = await worker.fetch(new Request(old + "/", { method: "POST", headers: { "X-Telegram-Bot-Api-Secret-Token": "s" }, body: JSON.stringify(msg(ANA, "/start")) }), env);
  assert.equal(await hook.text(), "ok");
});

test("/eventos reads like a professional proposal: no price under the minimum, 300+ guests and 4+ days get a personalized quote, straight to the simulator from the home page", async () => {
  const { env } = setup();
  const { estimate, PRICING } = await import("../src/eventspage.js");
  for (const guests of [20, 40, 60]) assert.ok(estimate({ guests, hours: 2 }).low >= PRICING.minimum, `${guests} guests`);
  assert.equal(estimate({ guests: 100, hours: 3 }).low, 1800);
  assert.equal(estimate({ guests: 50, hours: 3 }).low, 1200);   // the page opens here: "a partir de R$ 1.200"
  assert.equal(estimate({ guests: 300, hours: 3 }).custom, true);
  assert.equal(estimate({ guests: 290, hours: 3 }).custom, false);
  const html = await (await worker.fetch(new Request("https://bot/eventos"), env)).text();
  assert.match(html, /"quoteGuests":300/);
  assert.match(html, /Conferências e hackathons/);
  assert.match(html, /Como funciona a contratação\?/);
  assert.doesNotMatch(html, /Há opção de leite|grande dia|Prefiro o Instagram/);
  const home = await (await worker.fetch(new Request("https://bot/"), env)).text();
  assert.ok((home.match(/\/eventos#orcamento/g) || []).length >= 2, "the home page's quote buttons open the simulator");
});
