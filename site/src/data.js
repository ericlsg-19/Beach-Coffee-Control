// Content of the home page. The drinks follow the bot's menu (DRINKS in telegram-bot/src/worker.js):
// same ids and order; the test "home page lists the bot's menu" fails if they drift.
// Icons are the mini app's (ICONS in telegram-bot/src/miniapp.js).
import { WORDMARK_SVG } from "../../telegram-bot/src/wordmark.js";

export const WORDMARK = WORDMARK_SVG.replace('fill="#ffffff"', 'fill="currentColor"');

export const CONTACT = {
  whatsapp: "5548998300443",
  whatsappLabel: "(48) 99830-0443",
  instagram: "beachcoffee.co",
};

export const wa = text => `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(text)}`;

export const DRINKS = [
  { id: "espresso",   name: "Espresso",         desc: "Uma dose curta e intensa de café",   temp: "quente" },
  { id: "double",     name: "Espresso duplo",   desc: "Duas doses de espresso",             temp: "quente" },
  { id: "freddo",     name: "Freddo espresso",  desc: "Espresso batido com gelo",           temp: "gelado" },
  { id: "americano",  name: "Americano",        desc: "Espresso com água quente",           temp: "quente" },
  { id: "carioca",    name: "Carioca",          desc: "Espresso mais suave, com água quente", temp: "quente" },
  { id: "cappuccino", name: "Cappuccino",       desc: "Espresso, leite e espuma cremosa",   temp: "quente", milk: true },
  { id: "flatwhite",  name: "Flat white",       desc: "Espresso duplo e leite sedoso",      temp: "quente", milk: true },
  { id: "latte",      name: "Latte",            desc: "Espresso com bastante leite",        temp: "quente", milk: true },
  { id: "icedlatte",  name: "Latte gelado",     desc: "Espresso e leite gelado, com gelo",  temp: "gelado", milk: true },
  { id: "icedcoffee", name: "Café gelado",      desc: "Café servido sobre gelo",            temp: "gelado" },
  { id: "mocha",      name: "Mocha",            desc: "Espresso, chocolate e leite",        temp: "quente", milk: true },
  { id: "matcha",     name: "Matcha latte",     desc: "Chá verde com leite vaporizado",     temp: "quente", milk: true },
  { id: "icedmatcha", name: "Matcha gelado",    desc: "Chá verde e leite gelado, com gelo", temp: "gelado", milk: true },
  { id: "chocolate",  name: "Chocolate quente", desc: "Chocolate quente, sem café",         temp: "quente", milk: true },
];

export const ICONS = {
  espresso:   '<path d="M6 10h9v3a4 4 0 0 1-4 4h-1a4 4 0 0 1-4-4z"/><path d="M15 11h1.5a2 2 0 0 1 0 4H15M4 20h14"/>',
  double:     '<path d="M3 10h7v3a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z"/><path d="M13 10h7v3a3 3 0 0 1-3 3h-1a3 3 0 0 1-3-3z"/><path d="M3 20h17"/>',
  freddo:     '<path d="M6 6h12l-1.6 14a2 2 0 0 1-2 1.8H9.6a2 2 0 0 1-2-1.8z"/><path d="M15 2l-2 9"/><rect x="8.5" y="10" width="3.5" height="3.5" rx=".6"/><rect x="11.8" y="14" width="3.2" height="3.2" rx=".6"/>',
  americano:  '<path d="M6 7h11v9a4 4 0 0 1-4 4h-3a4 4 0 0 1-4-4z"/><path d="M17 9h1a2.5 2.5 0 0 1 0 5h-1M9 3v2M13 3v2"/>',
  carioca:    '<path d="M5 11h11v2a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 12h1.5a2 2 0 0 1 0 4H16M10.5 3.5c1.2 1.6 2 2.7 2 3.6a2 2 0 0 1-4 0c0-.9.8-2 2-3.6zM4 21h14"/>',
  cappuccino: '<path d="M4 11h13v2a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6z"/><path d="M17 12h1.5a2.5 2.5 0 0 1 0 5H16M7 8c0-1.5 2-1.5 2-3M11 8c0-1.5 2-1.5 2-3"/>',
  flatwhite:  '<path d="M3 10h14v1a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6z"/><path d="M17 11h1a2 2 0 0 1 0 4h-2M10 13.5c-1.2-.9-2-1.5-2-2.3a1 1 0 0 1 2-.4 1 1 0 0 1 2 .4c0 .8-.8 1.4-2 2.3zM3 20h15"/>',
  latte:      '<path d="M7 4h10l-1.5 16h-7z"/><path d="M7.6 10h8.8"/>',
  icedlatte:  '<path d="M7 4h10l-1.5 16h-7z"/><path d="M7.5 8.5h9"/><rect x="9" y="11" width="3" height="3" rx=".5"/><rect x="12.2" y="14.4" width="2.8" height="2.8" rx=".5"/>',
  icedcoffee: '<path d="M7 5h10l-1.6 15h-6.8z"/><path d="M14.5 2l-1.5 7"/><rect x="9" y="11" width="3" height="3" rx=".5"/><rect x="12.4" y="13.8" width="2.6" height="2.6" rx=".5"/>',
  mocha:      '<path d="M7 10h10l-1.5 10h-7z"/><path d="M6.5 10c0-2 1.5-3 3-3 .4-1.6 1.4-2.5 2.5-2.5s2.1.9 2.5 2.5c1.5 0 3 1 3 3M8 14h8"/>',
  matcha:     '<path d="M12 21c-5-2-7-6-7-10 4 0 7 2 7 6 0-4 3-6 7-6 0 4-2 8-7 10z"/><path d="M12 17V5"/>',
  icedmatcha: '<path d="M7 4h10l-1.5 16h-7z"/><path d="M7.5 8.5h9"/><path d="M12 18c-2.2-.9-3.1-2.7-3.1-4.5 1.8 0 3.1.9 3.1 2.7 0-1.8 1.3-2.7 3.1-2.7 0 1.8-.9 3.6-3.1 4.5z"/><path d="M12 16.2V11.5"/>',
  chocolate:  '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M6 9h12M6 15h12M12 3v18"/>',
};

export const STEPS = [
  {
    n: "01", title: "Escolhemos", em: "grãos especiais",
    text: "Trabalhamos só com café especial, de grãos selecionados e torra cuidadosa, para cada xícara ter doçura, corpo e aroma de verdade.",
    img: "/site/step-1.webp", caption: "Grãos selecionados",
  },
  {
    n: "02", title: "Preparamos", em: "na hora",
    text: "Cada bebida é extraída no momento, por barista, numa máquina de espresso profissional. Leite vaporizado no ponto, sem pressa e sem atalhos.",
    img: "/site/step-2.webp", caption: "Feito por barista",
  },
  {
    n: "03", title: "Servimos", em: "no seu evento",
    text: "Levamos o coffee bar completo até você, ou servimos no seu dia a dia. Do primeiro ao último café, com a mesma atenção.",
    img: "/site/step-3.webp", caption: "Do primeiro ao último café",
  },
];

export const EVENT_TYPES = [
  { name: "Casamentos", text: "Um coffee bar elegante para receber os convidados e acompanhar a festa." },
  { name: "Aniversários", text: "Café especial feito na hora, do brinde ao último pedaço de bolo." },
  { name: "Corporativos", text: "Reuniões, lançamentos e confraternizações com café à altura da sua marca." },
  { name: "Hackathons e conferências", text: "Dias inteiros de café, servido com ritmo para muita gente." },
];

export const INCLUDED = [
  "Barista dedicado",
  "Máquina de espresso profissional",
  "Café especial e todos os insumos",
  "Montagem e desmontagem",
];

// The shop. No online checkout yet: each item opens WhatsApp with a ready message.
// To add an item, add one more entry here (image in public/site/, made by scripts/images.mjs).
export const PRODUCTS = [
  {
    id: "bag",
    name: "Café especial",
    detail: "Arábica · 250 g",
    text: "O mesmo café que servimos no balcão, num pacote para você preparar em casa.",
    img: "/site/bag.webp",
    alt: "Pacote de café especial Beach Coffee Co.",
    tone: "dark",
    message: "Olá! Quero encomendar o pacote de café especial Beach Coffee Co. (250 g). Pode me passar o valor e como recebo?",
  },
  {
    id: "shirt",
    name: "Camiseta Beach Coffee Co.",
    detail: "Frente e costas",
    text: "A logo na frente e Hebreus 6:19 nas costas: “uma âncora para a alma, firme e segura”.",
    img: "/site/shirt.webp",
    alt: "Camiseta Beach Coffee Co., frente e costas",
    tone: "photo",
    message: "Olá! Quero encomendar a camiseta Beach Coffee Co. Quais tamanhos e cores vocês têm, e qual o valor?",
  },
];

export const CLOSING_MESSAGE = "Olá! Vim pelo site da Beach Coffee Co. e quero levar o coffee bar para o meu evento. Podemos conversar?";
