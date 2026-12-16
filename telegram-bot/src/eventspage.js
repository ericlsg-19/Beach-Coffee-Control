// /eventos: one page to sell the coffee bar for weddings, birthdays and private events (Portuguese,
// for Instagram). A quick estimate from the event type, guests, days and hours a day, then the request goes out as a
// ready-made WhatsApp message, or is copied for an Instagram DM.
import { WORDMARK_SVG } from "./wordmark.js";

export const CONTACT = { whatsapp: "5548998300443", instagram: "beachcoffee.co" };

// Prices in R$ for the estimate: change them here. The page shows a range (± range around the value),
// never a closed price: the final quote comes in the chat.
// Cost basis measured at Island DAO (Oct 2026): R$ 2.14 per drink in supplies, R$ 60/h of the barista's
// time, R$ 40 travel in Floripa. perGuest assumes 1.5 drinks per guest: check it after the first event.
export const PRICING = {
  base: 500,          // set-up and travel in Floripa: once per event, so neither hours nor days scale it
  perGuest: 15,       // per guest, for a 3-hour service on one day
  hours: { 2: 0.85, 3: 1, 4: 1.15, 5: 1.3, 6: 1.45, 8: 1.75 },   // hours a day, applied to the per-guest part only
  maxDays: 30,        // hackathons and conferences: the per-guest part repeats every day
  quoteGuests: 300,  // the top of the slider reads "300+": big events get a personalized quote too
  quoteDays: 4,       // from 4 days on no number: a personalized quote in the chat (a real one: 20 days, 40 people, R$ 16k)
  longEvent: { days: 3, discount: 0.1 },   // from 3 days on, 10% off the per-guest part (set-up unchanged)
  minimum: 1200,       // the smallest event we take (Eric, 16/12): about 50 guests for 3 hours
  favor: 50,          // per 250 g bag of coffee as a party favor (lembrancinha)
  range: 0.1,
};

const EVENT_TYPES = [
  ["casamento", "Casamento"],
  ["aniversario", "Aniversário"],
  ["corporativo", "Corporativo"],
  ["hackathon", "Hackathon ou conferência"],
  ["outro", "Outro evento"],
];

// The estimate the page shows (same formula as the page's script), for tests and checks.
export function estimate({ guests, hours, days = 1, favors = 0 }) {
  const p = PRICING;
  const off = days >= p.longEvent.days ? 1 - p.longEvent.discount : 1;
  const total = Math.max(p.minimum, p.base + p.perGuest * guests * p.hours[hours] * days * off) + favors * p.favor;
  const round50 = n => Math.round(n / 50) * 50;
  return { total, low: Math.max(p.minimum, round50(total * (1 - p.range))), high: round50(total * (1 + p.range)),
    custom: days >= p.quoteDays || guests >= p.quoteGuests };
}

export function eventsHtml() {
  const config = JSON.stringify({ pricing: PRICING, contact: CONTACT, types: EVENT_TYPES });
  const wordmark = WORDMARK_SVG.replace('fill="#ffffff"', 'fill="#f6e7d2"');
  return PAGE.replaceAll("<!--WORDMARK-->", wordmark).replace("/*CONFIG*/null", config);
}

const PAGE = String.raw`<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Coffee bar para eventos · Beach Coffee Co.</title>
<meta name="description" content="Coffee bar de café especial para casamentos, eventos corporativos e conferências em Florianópolis e região. Simule o orçamento e receba a proposta pelo WhatsApp.">
<meta property="og:title" content="Coffee bar para eventos · Beach Coffee Co.">
<meta property="og:description" content="Café especial, barista e estrutura completa para casamentos, eventos corporativos e conferências em Florianópolis e região.">
<meta name="theme-color" content="#0b1613">
<meta property="og:image" content="https://drinkbeachcoffee.com/eventos/hero.webp">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600;1,700&family=Figtree:wght@400;500;600;700;800&display=swap">
<style>
  /* Premium dark green, cream and gold: the same look as the Facebook cover (design/facebook/). */
  :root { --bg: #0b1613; --bg2: #10201b; --card: rgba(237,213,185,.045); --card2: rgba(237,213,185,.08); --ink: #f6e7d2; --cream: #f6e7d2;
    --muted: #c4ae92; --faint: #8f7c66; --line: rgba(227,184,119,.2); --gold: #e3b877; --gold-2: #d9a85f; --gold-soft: rgba(227,184,119,.14); --wa: #1f9d55; }
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; background: var(--bg); }
  body { margin: 0; color: var(--ink); font: 400 16px/1.55 Figtree, system-ui, sans-serif; -webkit-font-smoothing: antialiased;
    background: radial-gradient(1200px 900px at 80% 120%, #17302a 0%, rgba(23,48,42,0) 60%), var(--bg); }
  a { color: inherit; }
  .wrap { max-width: 1080px; margin: 0 auto; padding: 0 20px; }
  h1, h2, h3 { font-family: "Cormorant Garamond", Georgia, serif; font-weight: 600; color: var(--cream); margin: 0; letter-spacing: -.01em; }
  .eyebrow { display: flex; align-items: center; gap: 12px; font: 700 12px/1 Figtree; letter-spacing: .26em; text-transform: uppercase; color: var(--gold); margin: 0 0 16px; }
  .eyebrow::before { content: ""; width: 30px; height: 1.5px; background: var(--gold); }

  /* hero: the photo full width, darkened towards the text */
  .top { position: relative; min-height: 92vh; display: flex; flex-direction: column; overflow: hidden; }
  .top .photo { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 72% 50%; }
  .top .shade { position: absolute; inset: 0;
    background: linear-gradient(180deg, rgba(8,15,13,.55) 0%, rgba(8,15,13,.2) 22%, rgba(8,15,13,.55) 52%, rgba(8,15,13,.96) 100%); }
  header { position: relative; z-index: 2; display: flex; align-items: center; justify-content: space-between; padding: 20px 0; }
  header svg { height: 40px; width: auto; display: block; }
  header a.ig { font: 600 14px/1 Figtree; color: var(--cream); text-decoration: none; border: 1px solid rgba(246,231,210,.35); border-radius: 999px; padding: 10px 14px;
    background: rgba(8,15,13,.35); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
  .hero { position: relative; z-index: 2; margin-top: auto; padding: 0 0 34px; }
  .hero h1 { font-size: clamp(46px, 10vw, 84px); line-height: .96; font-weight: 700; }
  .hero h1 em { font-style: italic; color: var(--gold); }
  .hero p.lead { font-size: 18px; color: #e3d0b6; margin: 18px 0 0; max-width: 33em; }
  .ctas { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 26px; }
  .btn { display: inline-flex; align-items: center; justify-content: center; gap: 10px; min-height: 54px; padding: 0 24px; border-radius: 999px; border: 0;
    font: 800 16px/1.2 Figtree; text-align: center; text-decoration: none; cursor: pointer; }
  .btn.primary { background: linear-gradient(180deg, #ecc489, var(--gold-2)); color: #1d1407; box-shadow: 0 14px 34px rgba(227,184,119,.22); }
  .btn.wa { background: var(--wa); color: #fff; }
  .btn.wa svg { width: 20px; height: 20px; fill: #fff; }
  .btn.ghost { background: transparent; color: var(--cream); border: 1.5px solid rgba(246,231,210,.45); }
  .btn.full { width: 100%; }
  .proof { position: relative; z-index: 2; display: grid; grid-template-columns: repeat(3, 1fr); gap: 1px; background: var(--line);
    border: 1px solid var(--line); border-radius: 20px; overflow: hidden; margin: 0 0 30px; }
  .proof div { background: rgba(8,15,13,.82); padding: 18px 16px; backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
  .proof b { display: block; font: 700 34px/1 "Cormorant Garamond", serif; color: var(--gold); }
  .proof span { display: block; margin-top: 8px; font-size: 13px; color: var(--muted); line-height: 1.35; }

  section { padding: 46px 0; }
  section h2 { font-size: clamp(34px, 6vw, 50px); line-height: 1.04; }
  section > .wrap > p.sub, .simwrap p.sub { color: var(--muted); margin: 12px 0 24px; }
  .grid { display: grid; gap: 12px; }
  .card { background: var(--card); border: 1px solid var(--line); border-radius: 22px; padding: 24px; }
  .card h3 { font-size: 28px; margin-bottom: 6px; }
  .card p { margin: 0; color: var(--muted); }
  .rule { width: 32px; height: 2px; background: var(--gold); margin-bottom: 16px; }
  .menu { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
  .menu span { background: var(--gold-soft); color: var(--cream); border: 1px solid var(--line); border-radius: 999px; padding: 8px 12px; font: 600 14px/1 Figtree; }
  /* Simulator */
  .sim { background: linear-gradient(180deg, rgba(237,213,185,.07), rgba(237,213,185,.03)); border: 1px solid var(--line); border-radius: 26px; padding: 24px;
    display: grid; gap: 20px; box-shadow: 0 30px 70px rgba(0,0,0,.35); }
  .field > label, .field > .label { display: block; font: 700 12px/1 Figtree; letter-spacing: .14em; text-transform: uppercase; color: var(--faint); margin-bottom: 10px; }
  .types { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
  .types button, .hours button { border: 1.5px solid var(--line); background: rgba(8,15,13,.5); color: var(--cream); border-radius: 16px; padding: 14px 10px; font: 600 15px/1.2 Figtree; cursor: pointer; }
  .types button.on, .hours button.on { border-color: var(--gold); background: linear-gradient(180deg, #ecc489, var(--gold-2)); color: #1d1407; }
  .hours { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; }
  .types button:last-child:nth-child(odd) { grid-column: 1 / -1; }
  .days { display: flex; align-items: center; gap: 12px; }
  .days button { width: 50px; height: 50px; border-radius: 50%; border: 1.5px solid var(--line); background: rgba(8,15,13,.5); color: var(--gold); font: 600 24px/1 Figtree; cursor: pointer; }
  .days button:disabled { opacity: .35; cursor: default; }
  .days output { min-width: 110px; text-align: center; font: 700 30px/1 "Cormorant Garamond", serif; color: var(--gold); }
  .hint { margin: 8px 0 0; font-size: 13px; color: var(--faint); }
  .guests { display: flex; align-items: center; gap: 14px; }
  .guests input[type=range] { flex: 1; accent-color: var(--gold); height: 28px; }
  .guests output { min-width: 64px; text-align: right; font: 700 30px/1 "Cormorant Garamond", serif; color: var(--gold); }
  .row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  input[type=date], input[type=text], input[type=number] { width: 100%; height: 50px; border-radius: 14px; border: 1.5px solid var(--line); background: rgba(8,15,13,.5);
    padding: 0 14px; font: 500 16px Figtree; color: var(--cream); color-scheme: dark; }
  input::placeholder { color: var(--faint); }
  .check { display: flex; gap: 12px; align-items: flex-start; background: rgba(8,15,13,.5); border: 1.5px solid var(--line); border-radius: 16px; padding: 14px; cursor: pointer; }
  .check input { width: 22px; height: 22px; accent-color: var(--gold); margin: 2px 0 0; flex: none; }
  .check b { display: block; font-weight: 600; }
  .check small { color: var(--muted); font-size: 14px; }
  .result { background: radial-gradient(500px 220px at 80% 0%, rgba(227,184,119,.22), transparent 70%), #0d1b17; border: 1px solid rgba(227,184,119,.45);
    color: var(--cream); border-radius: 22px; padding: 22px; }
  .result .k { font: 700 12px/1 Figtree; letter-spacing: .2em; text-transform: uppercase; color: var(--gold); }
  .result .v { font: 700 clamp(36px, 8vw, 50px)/1.05 "Cormorant Garamond", serif; margin: 10px 0 6px; }
  .result p { margin: 0; color: var(--muted); font-size: 14px; }
  .send { display: grid; gap: 10px; }
  .note { font-size: 13px; color: var(--faint); text-align: center; margin: 0; }
  .iglink { display: block; margin: 0 auto; padding: 6px 10px; background: none; border: 0; color: var(--muted); font: 500 14px/1.4 Figtree, system-ui, sans-serif; text-decoration: underline; text-underline-offset: 4px; text-decoration-color: rgba(227,184,119,.4); cursor: pointer; }
  .steps { counter-reset: s; display: grid; gap: 12px; }
  .steps .card { display: flex; gap: 16px; align-items: flex-start; }
  .steps .card::before { counter-increment: s; content: counter(s); flex: none; width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center;
    border: 1px solid var(--gold); color: var(--gold); font: 700 22px/1 "Cormorant Garamond", serif; }
  details { background: var(--card); border: 1px solid var(--line); border-radius: 18px; padding: 16px 18px; }
  details + details { margin-top: 10px; }
  summary { cursor: pointer; font-weight: 600; list-style: none; display: flex; justify-content: space-between; gap: 10px; }
  summary::-webkit-details-marker { display: none; }
  summary::after { content: "+"; color: var(--gold); font-size: 22px; line-height: 1; }
  details[open] summary::after { content: "–"; }
  details p { margin: 10px 0 0; color: var(--muted); }
  footer { padding: 40px 0 150px; text-align: center; color: var(--faint); font-size: 14px; border-top: 1px solid var(--line); margin-top: 20px; }
  footer svg { height: 34px; width: auto; display: block; margin: 0 auto 14px; }
  .float { position: fixed; right: 16px; bottom: calc(16px + env(safe-area-inset-bottom, 0px)); z-index: 5; width: 58px; height: 58px; border-radius: 50%;
    background: var(--wa); display: grid; place-items: center; box-shadow: 0 10px 30px rgba(0,0,0,.35); }
  .float svg { width: 30px; height: 30px; }
  .toast { position: fixed; left: 50%; bottom: 90px; transform: translateX(-50%); background: var(--cream); color: #10201b; padding: 12px 16px; border-radius: 14px;
    font-size: 14px; opacity: 0; transition: opacity .2s; pointer-events: none; z-index: 6; max-width: 90vw; text-align: center; }
  .toast.on { opacity: 1; }
  /* phones: the photo is a band at the top (the whole cup), the text below it */
  @media (max-width: 859px) {
    .top .photo { inset: 0 0 auto 0; height: 430px; object-position: 78% 55%; }
    .top .shade { background: linear-gradient(180deg, rgba(8,15,13,.5) 0px, rgba(8,15,13,0) 110px, rgba(8,15,13,0) 230px, rgba(11,22,19,1) 430px); }
    .hero { margin-top: 300px; }
    .eyebrow { letter-spacing: .18em; }
    .proof { grid-template-columns: 1fr; }
    .proof div { display: flex; align-items: center; gap: 16px; padding: 14px 16px; }
    .proof b { min-width: 92px; font-size: 32px; }
    .proof span { margin-top: 0; }
  }
  @media (min-width: 860px) {
    .top { min-height: 100vh; max-height: 980px; }
    .top .photo { object-position: 60% 50%; }
    .top .shade { background: linear-gradient(90deg, rgba(8,15,13,.94) 0%, rgba(8,15,13,.82) 30%, rgba(8,15,13,.35) 52%, rgba(8,15,13,0) 66%),
      linear-gradient(0deg, rgba(11,22,19,1) 0%, rgba(11,22,19,0) 26%), linear-gradient(180deg, rgba(8,15,13,.5) 0%, rgba(8,15,13,0) 18%); }
    .hero { margin-top: auto; margin-bottom: auto; padding: 40px 0 60px; max-width: 600px; }
    .proof { margin-bottom: 40px; }
    .grid.three { grid-template-columns: repeat(3, 1fr); }
    .grid.two { grid-template-columns: repeat(2, 1fr); }
    .simwrap { display: grid; grid-template-columns: .8fr 1.2fr; gap: 44px; align-items: start; }
    .steps { grid-template-columns: repeat(2, 1fr); }
  }
</style>
</head>
<body>
<div class="top">
  <img class="photo" src="/eventos/hero.webp" alt="" fetchpriority="high">
  <div class="shade"></div>
  <div class="wrap" style="position:relative;z-index:2;display:flex;flex-direction:column;flex:1;width:100%">
    <header>
      <!--WORDMARK-->
      <a class="ig" href="https://instagram.com/beachcoffee.co" target="_blank" rel="noopener">@beachcoffee.co</a>
    </header>
    <div class="hero">
      <p class="eyebrow">Coffee bar para eventos · Florianópolis</p>
      <h1>Coffee bar de café especial para o seu <em>evento</em></h1>
      <p class="lead">Casamentos, eventos corporativos, conferências e celebrações em Florianópolis e região. Levamos barista, máquina de espresso profissional e café especial, e cuidamos de toda a operação, da montagem ao último café.</p>
      <div class="ctas">
        <a class="btn primary" href="#orcamento">Simular orçamento</a>
        <a class="btn wa" id="heroWa" href="#" target="_blank" rel="noopener"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3zm0 23.6c-2 0-4-.6-5.7-1.6l-.4-.2-3.9 1 1-3.8-.3-.4A10.6 10.6 0 1 1 16 26.6z"/></svg>Falar pelo WhatsApp</a>
      </div>
    </div>
    <div class="proof">
      <div><b>2 mil+</b><span>cafés servidos em um mês de um evento internacional em Florianópolis</span></div>
      <div><b>14</b><span>bebidas no cardápio, quentes e geladas</span></div>
      <div><b>100%</b><span>montagem, serviço e desmontagem por nossa conta</span></div>
    </div>
  </div>
</div>

<section>
  <div class="wrap">
    <p class="eyebrow">Eventos que atendemos</p>
    <h2>Um coffee bar à altura do seu evento</h2>
    <p class="sub">Montamos, servimos e desmontamos. O serviço pode acompanhar a recepção, os intervalos de uma programação ou o evento inteiro.</p>
    <div class="grid two">
      <div class="card"><div class="rule"></div><h3>Casamentos</h3><p>Espresso, cappuccino e bebidas geladas para receber os convidados e acompanhar a recepção, o bolo e a festa.</p></div>
      <div class="card"><div class="rule"></div><h3>Corporativos</h3><p>Lançamentos, convenções, workshops e confraternizações, com um café à altura da sua marca.</p></div>
      <div class="card"><div class="rule"></div><h3>Conferências e hackathons</h3><p>Eventos de vários dias, com serviço contínuo para centenas de participantes. Foi assim que servimos mais de 2 mil cafés em um mês.</p></div>
      <div class="card"><div class="rule"></div><h3>Aniversários e celebrações</h3><p>Um bar de café especial que acompanha o estilo da festa, do brinde ao último pedaço de bolo.</p></div>
    </div>
  </div>
</section>

<section>
  <div class="wrap">
    <p class="eyebrow">O que está incluído</p>
    <h2>Tudo o que o bar precisa</h2>
    <div class="grid two" style="margin-top:22px">
      <div class="card"><div class="rule"></div><h3>Equipe e equipamento</h3><p>Barista dedicado ao seu evento e máquina de espresso profissional.</p></div>
      <div class="card"><div class="rule"></div><h3>Insumos e descartáveis</h3><p>Café especial em grão, leite integral, açúcar e adoçante, copos, tampas, mexedores e guardanapos.</p></div>
    </div>
    <div class="card" style="margin-top:12px">
      <div class="rule"></div>
      <h3>Cardápio</h3>
      <p>14 bebidas quentes e geladas, preparadas na hora. O cardápio pode ser ajustado ao perfil do evento.</p>
      <div class="menu"><span>Espresso</span><span>Espresso duplo</span><span>Americano</span><span>Carioca</span><span>Cappuccino</span><span>Latte</span><span>Flat white</span><span>Mocha</span><span>Chocolate quente</span><span>Matcha latte</span><span>Matcha gelado</span><span>Latte gelado</span><span>Café gelado</span><span>Freddo espresso</span></div>
    </div>
  </div>
</section>

<section id="orcamento">
  <div class="wrap simwrap">
    <div>
      <p class="eyebrow">Orçamento em 30 segundos</p>
      <h2>Simule o seu orçamento</h2>
      <p class="sub">Informe o tipo de evento, o número de convidados, os dias e as horas por dia. A estimativa aparece na hora e pode ser enviada pelo WhatsApp para confirmarmos a data.</p>
    </div>
    <form class="sim" id="sim" onsubmit="return false">
      <div class="field">
        <span class="label">Tipo de evento</span>
        <div class="types" id="types"></div>
      </div>
      <div class="field">
        <label for="guests">Convidados</label>
        <div class="guests"><input type="range" id="guests" min="20" max="300" step="10" value="50"><output id="guestsOut">50</output></div>
      </div>
      <div class="field">
        <span class="label">Dias de evento</span>
        <div class="days"><button type="button" id="daysMinus" aria-label="Menos um dia">−</button><output id="daysOut">1 dia</output><button type="button" id="daysPlus" aria-label="Mais um dia">+</button></div>
        <p class="hint">Hackathons, conferências e feiras podem ter vários dias. 3 dias: 10% de desconto. 4 dias ou mais: orçamento personalizado.</p>
      </div>
      <div class="field">
        <span class="label">Horas por dia</span>
        <div class="hours" id="hours"></div>
      </div>
      <div class="row2">
        <div class="field"><label for="date">Data</label><input type="date" id="date"></div>
        <div class="field"><label for="city">Local</label><input type="text" id="city" placeholder="Florianópolis"></div>
      </div>
      <div class="result">
        <div class="k" id="estimateK">Valor aproximado</div>
        <div class="v" id="estimate">R$ –</div>
        <p id="estimateNote"></p>
      </div>
      <div class="send">
        <a class="btn wa full" id="sendWa" href="#" target="_blank" rel="noopener">Solicitar orçamento pelo WhatsApp</a>
        <button class="iglink" id="sendIg" type="button">ou envie pelo Instagram</button>
        <p class="note">Valor aproximado. O orçamento final é confirmado na conversa, de acordo com a data e o local. Pagamento: 50% na reserva e 50% ao final do evento.</p>
      </div>
    </form>
  </div>
</section>

<section>
  <div class="wrap">
    <p class="eyebrow">Passo a passo</p>
    <h2>Como funciona</h2>
    <div class="steps" style="margin-top:22px">
      <div class="card"><div><h3>Simulação</h3><p>Escolha o tipo de evento, o número de convidados, os dias e as horas por dia.</p></div></div>
      <div class="card"><div><h3>Solicitação</h3><p>Envie o pedido pelo WhatsApp, já com todos os detalhes.</p></div></div>
      <div class="card"><div><h3>Proposta e reserva</h3><p>Confirmamos a disponibilidade e enviamos a proposta final. A data fica reservada com o pagamento de 50% do valor.</p></div></div>
      <div class="card"><div><h3>O evento</h3><p>No dia, montamos o bar e servimos durante todo o período contratado. Os 50% restantes são pagos ao final do evento.</p></div></div>
    </div>
  </div>
</section>

<section>
  <div class="wrap">
    <p class="eyebrow">Dúvidas</p>
    <h2>Perguntas frequentes</h2>
    <div style="margin-top:22px">
      <details><summary>Como funciona a contratação?</summary><p>Depois da simulação, você envia os detalhes pelo WhatsApp. Confirmamos a disponibilidade da data e enviamos a proposta final. Pagamento: 50% do valor na reserva da data e 50% ao final do evento.</p></details>
      <details><summary>Atendem eventos grandes ou de vários dias?</summary><p>Sim. Já servimos mais de 2 mil cafés em um mês em um evento internacional em Florianópolis. Para eventos de 4 dias ou mais, ou com mais de 300 convidados por dia, montamos uma proposta sob medida.</p></details>
      <details><summary>O que é necessário no local?</summary><p>Apenas um ponto de energia próximo ao bar. Levamos todo o restante e cuidamos da montagem e da desmontagem.</p></details>
      <details><summary>O cardápio pode ser personalizado?</summary><p>Sim. Ajustamos as bebidas ao perfil do evento e dos convidados, inclusive com opções sem lactose e vegetais, combinadas na proposta.</p></details>
      <details><summary>Oferecem brindes para os convidados?</summary><p>Sim: pacotes de 250 g do nosso café especial, produzidos sob encomenda. Informe a quantidade na solicitação para garantirmos a produção a tempo.</p></details>
      <details><summary>Atendem fora de Florianópolis?</summary><p>Atendemos Florianópolis e região. Para outras cidades, o deslocamento é incluído no orçamento.</p></details>
      <details><summary>Com quanta antecedência devo reservar?</summary><p>O quanto antes, principalmente para sábados e datas de alta temporada. Envie a data e confirmamos a disponibilidade.</p></details>
    </div>
  </div>
</section>

<footer class="wrap">
  <!--WORDMARK-->
  <p>Coffee bar para eventos · Florianópolis e região</p>
  <p><a href="https://instagram.com/beachcoffee.co" target="_blank" rel="noopener">@beachcoffee.co</a> · <a id="footWa" href="#" target="_blank" rel="noopener">WhatsApp</a></p>
</footer>

<a class="float" id="floatWa" href="#" target="_blank" rel="noopener" aria-label="WhatsApp">
  <svg viewBox="0 0 32 32" fill="#fff" aria-hidden="true"><path d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3zm0 23.6c-2 0-4-.6-5.7-1.6l-.4-.2-3.9 1 1-3.8-.3-.4A10.6 10.6 0 1 1 16 26.6zm5.8-7.9c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2l-1 1.2c-.2.2-.4.2-.7.1a8.7 8.7 0 0 1-4.3-3.8c-.3-.5.3-.5.9-1.6.1-.2 0-.4 0-.5l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8s1.2 3.2 1.4 3.4c.2.2 2.4 3.6 5.7 5 2.1.9 2.9 1 4 .8.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.3.2-1.5l-.6-.3z"/></svg>
</a>
<div class="toast" id="toast"></div>

<script>
  const C = /*CONFIG*/null;
  const $ = id => document.getElementById(id);
  const brl = n => "R$ " + Math.round(n).toLocaleString("pt-BR");
  const round50 = n => Math.round(n / 50) * 50;
  const state = { type: "casamento", guests: 50, hours: 3, days: 1 };
  const typeName = id => (C.types.find(t => t[0] === id) || [, "Evento"])[1];
  const hoursText = h => h + " horas";
  const guestsText = () => state.guests >= C.pricing.quoteGuests ? "mais de " + C.pricing.quoteGuests : String(state.guests);
  const daysText = d => d === 1 ? "1 dia" : d + " dias";
  const durationText = () => state.days === 1 ? hoursText(state.hours) : daysText(state.days) + " de " + hoursText(state.hours);
  const wa = text => "https://wa.me/" + C.contact.whatsapp + "?text=" + encodeURIComponent(text);

  $("types").innerHTML = C.types.map(t => '<button type="button" data-type="' + t[0] + '">' + t[1] + "</button>").join("");
  $("hours").innerHTML = Object.keys(C.pricing.hours).map(h => '<button type="button" data-hours="' + h + '">' + h + "h</button>").join("");

  // Set-up and travel are fixed (once per event); the hours a day and the days scale the per-guest part,
  // with 10% off it from 3 days on. The page shows only "a partir de" (the low end), never a closed price;
  // from 4 days on it shows no number: long events get a personalized quote in the chat.
  // Party favors and lactose-free or plant milk are agreed in the chat.
  function estimate() {
    const p = C.pricing;
    const discount = state.days >= p.longEvent.days;
    const total = Math.max(p.minimum, p.base + p.perGuest * state.guests * p.hours[state.hours] * state.days * (discount ? 1 - p.longEvent.discount : 1));
    return { discount, custom: state.days >= p.quoteDays || state.guests >= p.quoteGuests, low: Math.max(p.minimum, round50(total * (1 - p.range))), high: round50(total * (1 + p.range)) };
  }
  function message(e) {
    const d = $("date").value ? $("date").value.split("-").reverse().join("/") : "a definir";
    const lines = [
      "Olá! Gostaria de solicitar um orçamento de coffee bar.",
      "",
      "Evento: " + typeName(state.type),
      "Data: " + d,
      "Local: " + ($("city").value.trim() || "a definir"),
      "Convidados: " + guestsText() + (state.days > 1 ? " por dia" : ""),
      "Duração: " + durationText(),
    ];
    lines.push("", e.custom ? "Gostaria de um orçamento personalizado."
      : "Valor aproximado do site: a partir de " + brl(e.low) + (e.discount ? " (com 10% de desconto em 3 dias)" : ""));
    return lines.join("\n");
  }
  function render() {
    document.querySelectorAll("[data-type]").forEach(b => b.classList.toggle("on", b.dataset.type === state.type));
    document.querySelectorAll("[data-hours]").forEach(b => b.classList.toggle("on", Number(b.dataset.hours) === state.hours));
    $("guestsOut").textContent = state.guests >= C.pricing.quoteGuests ? C.pricing.quoteGuests + "+" : state.guests;
    const e = estimate();
    $("estimateK").textContent = e.custom ? "Orçamento personalizado" : "Valor aproximado";
    $("estimate").textContent = e.custom ? "Sob consulta" : "a partir de " + brl(e.low);
    $("sendWa").textContent = e.custom ? "Pedir orçamento personalizado pelo WhatsApp" : "Solicitar orçamento pelo WhatsApp";
    $("daysOut").textContent = daysText(state.days);
    $("daysMinus").disabled = state.days <= 1;
    $("daysPlus").disabled = state.days >= C.pricing.maxDays;
    $("estimateNote").textContent = e.custom
      ? (state.days >= C.pricing.quoteDays ? "Para eventos de " + C.pricing.quoteDays + " dias ou mais, montamos uma proposta sob medida, com valor por dia mais baixo. " : "Para mais de " + C.pricing.quoteGuests + " convidados, montamos uma proposta sob medida, com a equipe dimensionada para o evento. ") + typeName(state.type) + " · " + guestsText() + " convidados" + (state.days > 1 ? " por dia" : "") + " · " + durationText() + "."
      : typeName(state.type) + " · " + guestsText() + " convidados" + (state.days > 1 ? " por dia" : "") + " · " + durationText() + (e.discount ? " · 10% de desconto em 3 dias" : "");
    $("sendWa").href = wa(message(e));
  }

  $("types").addEventListener("click", e => { const b = e.target.closest("[data-type]"); if (b) { state.type = b.dataset.type; render(); } });
  $("hours").addEventListener("click", e => { const b = e.target.closest("[data-hours]"); if (b) { state.hours = Number(b.dataset.hours); render(); } });
  $("guests").addEventListener("input", e => { state.guests = Number(e.target.value); render(); });
  $("daysMinus").addEventListener("click", () => { state.days = Math.max(1, state.days - 1); render(); });
  $("daysPlus").addEventListener("click", () => { state.days = Math.min(C.pricing.maxDays, state.days + 1); render(); });
  ["date", "city"].forEach(id => $(id).addEventListener("input", render));

  // Instagram can't take a prefilled message: copy it, then open the DM.
  const toast = t => { $("toast").textContent = t; $("toast").classList.add("on"); setTimeout(() => $("toast").classList.remove("on"), 2600); };
  $("sendIg").addEventListener("click", async () => {
    const text = message(estimate());
    try { await navigator.clipboard.writeText(text); toast("Mensagem copiada. Cole na conversa do Instagram."); }
    catch (err) { toast("Envie na conversa a data, o número de convidados e a duração."); }
    setTimeout(() => window.open("https://ig.me/m/" + C.contact.instagram, "_blank"), 600);
  });

  const hello = wa("Olá! Gostaria de saber mais sobre o coffee bar da Beach Coffee para o meu evento.");
  ["heroWa", "footWa", "floatWa"].forEach(id => { $(id).href = hello; });
  render();
</script>
</body>
</html>`;
