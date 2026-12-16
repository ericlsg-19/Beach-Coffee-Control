import { useRef } from "react";
import { gsap, ScrollTrigger, useGSAP, MOTION_OK, REDUCE } from "./motion.js";
import { WORDMARK, CONTACT, wa, DRINKS, ICONS, EVENT_TYPES, INCLUDED, PRODUCTS, CLOSING_MESSAGE } from "./data.js";
import { ArrowIcon, CheckIcon, DrinkIcon, EVENT_MARKS, InstagramIcon, WhatsAppIcon } from "./icons.jsx";
import Process from "./Process.jsx";
import Marquee from "./Marquee.jsx";
import MagneticButton from "./MagneticButton.jsx";

const Wordmark = ({ className = "" }) => (
  <span className={`wordmark-box block ${className}`} dangerouslySetInnerHTML={{ __html: WORDMARK }} />
);

// Splits a line into words that rise from behind a mask on load.
const Words = ({ children }) => children.split(" ").map((w, i, all) => (
  <span key={i} className="inline-block overflow-hidden pb-[0.14em] -mb-[0.14em] align-top">
    <span className="hero-word inline-block will-change-transform">{w}{i < all.length - 1 ? " " : ""}</span>
  </span>
));

export default function App() {
  const root = useRef(null);

  useGSAP(() => {
    // Fonts change line heights a little: measure the scroll again once they're in.
    document.fonts?.ready.then(() => ScrollTrigger.refresh());

    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      // Hero: the photo settles, the title rises word by word, then the rest.
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".hero-photo", { scale: 1.12, opacity: 0, duration: 2.2, ease: "power2.out" }, 0)
        .from(".hero-eyebrow", { y: 16, opacity: 0, duration: 0.9 }, 0.35)
        .from(".hero-word", { yPercent: 110, duration: 1.1, stagger: 0.07 }, 0.45)
        .from(".hero-fade", { y: 22, opacity: 0, duration: 1, stagger: 0.12 }, 1.05)
        .from(".hero-cue", { opacity: 0, duration: 1 }, 1.6);

      // Leaving the hero: the photo drifts slower than the page, the text fades up.
      gsap.to(".hero-photo-wrap", { yPercent: 14, ease: "none",
        scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
      gsap.to(".hero-content", { y: -60, opacity: 0, ease: "none",
        scrollTrigger: { trigger: ".hero", start: "20% top", end: "75% top", scrub: true } });

      // Everything marked data-reveal rises in once when it enters the screen.
      const items = gsap.utils.toArray("[data-reveal]");
      gsap.set(items, { y: 36, opacity: 0 });
      ScrollTrigger.batch(items, {
        start: "top 88%", once: true,
        onEnter: batch => gsap.to(batch, { y: 0, opacity: 1, duration: 1, ease: "power3.out", stagger: 0.08, overwrite: true }),
      });
    });

    // Asked for less motion: nothing travels, but the page still unfolds with fades.
    mm.add(REDUCE, () => {
      gsap.timeline()
        .from(".hero-photo", { opacity: 0, duration: 1.4 }, 0)
        .from(".hero-word", { opacity: 0, duration: 0.8, stagger: 0.06 }, 0.3)
        .from(".hero-fade, .hero-eyebrow, .hero-cue", { opacity: 0, duration: 0.8, stagger: 0.1 }, 0.8);
      gsap.to(".hero-content", { opacity: 0, ease: "none",
        scrollTrigger: { trigger: ".hero", start: "30% top", end: "80% top", scrub: true } });
      const items = gsap.utils.toArray("[data-reveal]");
      gsap.set(items, { opacity: 0 });
      ScrollTrigger.batch(items, {
        start: "top 90%", once: true,
        onEnter: batch => gsap.to(batch, { opacity: 1, duration: 0.9, ease: "power1.out", stagger: 0.08, overwrite: true }),
      });
    });

    // The bar gets its backdrop once the hero is behind.
    ScrollTrigger.create({
      trigger: ".hero", start: "bottom 80px",
      onEnter: () => gsap.to(".nav-bg", { opacity: 1, duration: 0.4 }),
      onLeaveBack: () => gsap.to(".nav-bg", { opacity: 0, duration: 0.4 }),
    });
    return () => mm.revert();
  }, { scope: root });

  return (
    <div ref={root}>
      <Nav />
      <main>
        <Hero />
        <About />
        <Process />
        <Menu />
        <Events />
        <Marquee />
        <Shop />
        <Closing />
      </main>
      <Footer />
    </div>
  );
}

function Nav() {
  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div className="nav-bg pointer-events-none absolute inset-0 border-b border-gold/15 bg-ink/[0.94] opacity-0" />
      <nav className="relative mx-auto flex h-16 max-w-7xl items-center justify-between px-5 md:h-20 md:px-10" aria-label="Principal">
        <a href="#top" className="text-cream" aria-label="Beach Coffee Co., início"><Wordmark className="w-[104px] md:w-[124px]" /></a>
        <div className="flex items-center gap-7">
          <ul className="hidden items-center gap-7 text-[14px] font-medium text-sand md:flex">
            <li><a className="transition-opacity hover:opacity-70" href="#sobre">Sobre</a></li>
            <li><a className="transition-opacity hover:opacity-70" href="#cardapio">Cardápio</a></li>
            <li><a className="transition-opacity hover:opacity-70" href="#eventos">Eventos</a></li>
            <li><a className="transition-opacity hover:opacity-70" href="#loja">Loja</a></li>
          </ul>
          <a href="/eventos#orcamento" className="btn-ghost rounded-full px-4 py-2.5 text-[13px] font-semibold tracking-wide transition-transform duration-300 hover:-translate-y-0.5 md:px-5">
            Orçamento
          </a>
        </div>
      </nav>
    </header>
  );
}

function Hero() {
  return (
    <section id="top" className="hero grain relative isolate flex h-[100svh] min-h-[560px] overflow-hidden">
      <div className="hero-photo-wrap absolute inset-x-0 top-0 -z-10 h-[66%] will-change-transform md:inset-0 md:h-auto">
        <picture>
          <source media="(max-width: 767px)" srcSet="/site/hero-m.webp" />
          <img src="/site/hero.webp" alt="Xícara de cappuccino com latte art sobre um balcão de mármore verde"
            className="hero-photo h-full w-full object-cover object-[50%_40%] md:object-[60%_50%]" fetchPriority="high" />
        </picture>
      </div>
      {/* Shade for the text: from the bottom on the phone, from the left on larger screens. */}
      <div className="hero-shade absolute inset-0 -z-10" />

      <div className="hero-content mx-auto flex w-full max-w-7xl flex-col justify-end px-5 pb-10 pt-28 md:justify-center md:px-10 md:pb-0">
        <p className="hero-eyebrow eyebrow mb-5 md:mb-6">Café especial · Florianópolis</p>
        <h1 className="max-w-[11ch] text-[clamp(46px,12.4vw,128px)] font-semibold leading-[0.92] text-cream md:max-w-[12ch]">
          <span className="block"><Words>Café especial,</Words></span>
          <span className="block">
            <Words>servido com</Words>{" "}<span className="inline-block overflow-hidden pb-[0.14em] -mb-[0.14em] align-top"><em className="hero-word inline-block pr-[0.06em] will-change-transform">cuidado.</em></span>
          </span>
        </h1>
        <p className="hero-fade mt-5 max-w-[34em] text-[16px] leading-relaxed text-sand md:mt-8 md:text-[19px]">
          Um coffee bar de café especial em Florianópolis. Barista, máquina de espresso profissional e grãos selecionados, preparados na hora, xícara por xícara.
        </p>
        <div className="hero-fade mt-7 flex flex-col gap-3 sm:flex-row sm:items-center md:mt-10">
          <a href="/eventos" className="btn-gold group inline-flex items-center justify-center gap-3 rounded-full px-7 py-4 text-[15px] font-bold transition-transform duration-300 hover:-translate-y-0.5">
            Leve o coffee bar para o seu evento
            <ArrowIcon className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
          </a>
          <a href="#cardapio" className="btn-ghost inline-flex items-center justify-center rounded-full px-7 py-4 text-[15px] font-semibold transition-transform duration-300 hover:-translate-y-0.5">
            Ver cardápio
          </a>
        </div>
      </div>

      <a href="#sobre" className="hero-cue absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.3em] text-muted md:flex" aria-label="Rolar para Sobre">
        Role
        <span className="relative block h-10 w-px overflow-hidden bg-gold/20">
          <span className="absolute inset-x-0 top-0 h-1/2 bg-gold animate-[cue_2.2s_ease-in-out_infinite]" />
        </span>
      </a>
    </section>
  );
}

function SectionHead({ eyebrow, children, text, center = false }) {
  return (
    <div className={center ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}>
      <p data-reveal className="eyebrow">{eyebrow}</p>
      <h2 data-reveal className="mt-6 text-[clamp(40px,7vw,76px)] leading-[0.98] text-cream">{children}</h2>
      {text && <p data-reveal className={`mt-6 max-w-[38em] text-[17px] leading-relaxed text-muted ${center ? "mx-auto" : ""}`}>{text}</p>}
    </div>
  );
}

function About() {
  const facts = [
    ["Café especial", "Grãos selecionados, de torra cuidadosa."],
    ["Barista", "Cada bebida preparada na hora, por quem entende."],
    ["Espresso", "Máquina profissional, extração no ponto."],
  ];
  return (
    <section id="sobre" className="relative py-28 md:py-44">
      <div className="mx-auto grid max-w-7xl gap-14 px-5 md:px-10 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-6">
          <p data-reveal className="eyebrow">Quem somos</p>
          <h2 data-reveal className="mt-6 text-[clamp(40px,6.6vw,80px)] leading-[0.98] text-cream">
            Um coffee bar feito de <em>detalhes</em>.
          </h2>
        </div>
        <div className="lg:col-span-5 lg:col-start-8 lg:pt-16">
          <p data-reveal className="text-[19px] leading-relaxed text-sand md:text-[21px]">
            A Beach Coffee Co. nasceu em Florianópolis para servir café especial do jeito certo, onde as pessoas estiverem.
          </p>
          <p data-reveal className="mt-5 text-[17px] leading-relaxed text-muted">
            Trazemos barista, máquina de espresso profissional e grãos especiais, e preparamos cada bebida na hora. Atenção à extração, ao ponto do leite e a quem recebe a xícara: é isso que faz um bom café.
          </p>
        </div>
        <ul className="grid gap-px overflow-hidden rounded-[22px] border border-gold/15 bg-gold/15 sm:grid-cols-3 lg:col-span-12 lg:mt-10">
          {facts.map(([t, d]) => (
            <li data-reveal key={t} className="bg-ink px-7 py-8 md:px-9 md:py-10">
              <p className="font-serif text-[30px] font-semibold italic text-gold">{t}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{d}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Menu() {
  return (
    <section id="cardapio" className="relative bg-ink-2 py-28 md:py-40">
      <div className="rule absolute inset-x-0 top-0" />
      <div className="mx-auto max-w-7xl px-5 md:px-10">
        <SectionHead eyebrow="Cardápio" text="Catorze bebidas, preparadas na hora por barista. Nas bebidas com leite, você escolhe: integral, sem lactose ou vegetal.">
          Os clássicos do espresso, <em>bem feitos</em>.
        </SectionHead>
        {/* Compact rows on the phone, cards from sm up. */}
        <ul className="mt-14 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4 md:mt-20">
          {DRINKS.map((d, i) => (
            <li data-reveal key={d.id} data-drink={d.id}
              className="card-line group relative flex items-center gap-4 overflow-hidden rounded-[20px] px-4 py-4 transition-transform duration-500 ease-out hover:-translate-y-1 sm:block sm:rounded-[22px] sm:p-6 md:p-7">
              {/* Hover glow: only its opacity changes. */}
              <span className="pointer-events-none absolute inset-0 rounded-[inherit] border border-gold/50 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
              <span className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[radial-gradient(closest-side,rgba(227,184,119,.16),transparent)] opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
              <div className="flex shrink-0 items-start justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-full border border-gold/25 text-gold sm:h-12 sm:w-12">
                  <DrinkIcon paths={ICONS[d.id]} className="h-6 w-6" />
                </span>
                <span className="hidden font-serif text-[15px] italic text-faint sm:inline">{String(i + 1).padStart(2, "0")}</span>
              </div>
              <div className="min-w-0">
                <h3 className="text-[23px] leading-tight text-cream sm:mt-7 sm:text-[28px]">{d.name}</h3>
                <p className="mt-0.5 text-[14.5px] leading-snug text-muted sm:mt-2 sm:text-[15px] sm:leading-relaxed">{d.desc}</p>
                <p className="mt-5 hidden gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-faint sm:flex">
                  <span>{d.temp}</span>{d.milk && <><span aria-hidden="true">·</span><span>com leite</span></>}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Events() {
  return (
    <section id="eventos" className="relative overflow-hidden py-28 md:py-44">
      <div className="pointer-events-none absolute -left-40 top-20 h-[520px] w-[520px] rounded-full bg-[radial-gradient(closest-side,rgba(227,184,119,.13),rgba(227,184,119,.05)_55%,transparent)]" />
      <div className="mx-auto grid max-w-7xl gap-16 px-5 md:px-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-6">
          <SectionHead eyebrow="Eventos" text="Montamos um coffee bar completo no seu evento e servimos café especial do primeiro ao último convidado. Você só aproveita.">
            Leve o coffee bar para o seu <em>evento</em>.
          </SectionHead>
          <div data-reveal className="mt-12 border-l border-gold/40 pl-6 md:mt-14">
            <p className="font-serif text-[clamp(64px,10vw,112px)] font-semibold leading-none text-gold">2 mil+</p>
            <p className="mt-3 max-w-[26em] text-[16px] leading-relaxed text-sand">
              cafés servidos em um mês de um evento internacional em Florianópolis.
            </p>
          </div>
          <div data-reveal className="mt-12 flex flex-col gap-3 sm:flex-row">
            <a href="/eventos#orcamento" className="btn-gold group inline-flex items-center justify-center gap-3 rounded-full px-7 py-4 text-[15px] font-bold transition-transform duration-300 hover:-translate-y-0.5">
              Simular orçamento
              <ArrowIcon className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </a>
            <a href={wa(CLOSING_MESSAGE)} target="_blank" rel="noopener" className="btn-ghost inline-flex items-center justify-center gap-2.5 rounded-full px-7 py-4 text-[15px] font-semibold transition-transform duration-300 hover:-translate-y-0.5">
              <WhatsAppIcon className="h-[18px] w-[18px] text-gold" /> Falar no WhatsApp
            </a>
          </div>
        </div>

        <div className="lg:col-span-6 lg:pt-4">
          <ul className="grid gap-4 sm:grid-cols-2">
            {EVENT_TYPES.map((e, i) => (
              <li data-reveal key={e.name} className="card-line rounded-[22px] p-6 md:p-7">
                <span className="block h-9 w-9 text-gold">{EVENT_MARKS[i]}</span>
                <h3 className="mt-6 text-[26px] leading-tight text-cream">{e.name}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{e.text}</p>
              </li>
            ))}
          </ul>
          <div data-reveal className="mt-4 rounded-[22px] border border-gold/30 bg-ink-3/70 p-7 md:p-9">
            <p className="eyebrow">Tudo incluso</p>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {INCLUDED.map(t => (
                <li key={t} className="flex items-start gap-3 text-[16px] text-cream">
                  <CheckIcon className="mt-0.5 h-5 w-5 shrink-0 text-gold" />{t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

function Shop() {
  return (
    <section id="loja" className="relative py-28 md:py-44">
      <div className="mx-auto max-w-7xl px-5 md:px-10">
        <SectionHead eyebrow="Loja" text="Ainda não temos loja online: escolha o item e encomende pelo WhatsApp, com a mensagem já pronta.">
          Leve a Beach <em>para casa</em>.
        </SectionHead>
        <ul className="mt-16 grid gap-5 md:mt-20 md:grid-cols-2 lg:grid-cols-3">
          {PRODUCTS.map(p => (
            <li data-reveal key={p.id} data-product={p.id} className="card-line group flex flex-col overflow-hidden rounded-[26px]">
              <div className={`relative aspect-[4/5] overflow-hidden ${p.tone === "photo" ? "bg-[#e0dad2]" : "bg-[radial-gradient(120%_80%_at_50%_30%,#1c3a31,#0d1a16)]"}`}>
                <img src={p.img} alt={p.alt} loading="lazy" decoding="async"
                  className={`absolute inset-0 h-full w-full transition-transform duration-700 ease-out group-hover:scale-[1.04] ${p.tone === "photo" ? "object-cover" : "object-contain p-10 drop-shadow-[0_30px_40px_rgba(0,0,0,.5)]"}`} />
              </div>
              <div className="flex flex-1 flex-col p-7">
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-gold">{p.detail}</p>
                <h3 className="mt-3 text-[30px] leading-tight text-cream">{p.name}</h3>
                <p className="mt-2 flex-1 text-[15px] leading-relaxed text-muted">{p.text}</p>
                <a href={wa(p.message)} target="_blank" rel="noopener"
                  className="btn-ghost group/btn mt-7 inline-flex items-center justify-center gap-2.5 rounded-full px-6 py-3.5 text-[14px] font-semibold transition-transform duration-300 hover:-translate-y-0.5">
                  <WhatsAppIcon className="h-[18px] w-[18px] text-gold" /> Encomendar pelo WhatsApp
                </a>
              </div>
            </li>
          ))}
          <li data-reveal className="flex min-h-[260px] flex-col items-center justify-center rounded-[26px] border border-dashed border-gold/30 p-10 text-center md:col-span-2 lg:col-span-1">
            <p className="font-serif text-[34px] italic text-gold">Em breve</p>
            <p className="mt-3 max-w-[22em] text-[15px] leading-relaxed text-muted">
              Novos itens da Beach Coffee Co. Siga{" "}
              <a className="text-sand underline decoration-gold/40 underline-offset-4" href={`https://instagram.com/${CONTACT.instagram}`} target="_blank" rel="noopener">@{CONTACT.instagram}</a>{" "}
              para saber primeiro.
            </p>
          </li>
        </ul>
      </div>
    </section>
  );
}

function Closing() {
  return (
    <section id="contato" className="relative overflow-hidden border-t border-gold/15 py-32 text-center md:py-48">
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[640px] w-[900px] max-w-[160vw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(227,184,119,.15),rgba(227,184,119,.07)_55%,transparent)]" />
      <div className="relative mx-auto max-w-4xl px-5">
        <p data-reveal className="eyebrow">Vamos conversar</p>
        <h2 data-reveal className="mt-7 text-[clamp(44px,8.5vw,104px)] leading-[0.96] text-cream">
          Vamos servir o seu <em>próximo evento</em>?
        </h2>
        <p data-reveal className="mx-auto mt-7 max-w-[30em] text-[17px] leading-relaxed text-muted md:text-[19px]">
          Conte a data, o lugar e quantas pessoas. A gente responde pelo WhatsApp e monta a proposta com você.
        </p>
        <div data-reveal className="mt-12 flex justify-center">
          <MagneticButton href={wa(CLOSING_MESSAGE)}>
            <WhatsAppIcon className="h-6 w-6" /> Chamar no WhatsApp
          </MagneticButton>
        </div>
        <p data-reveal className="mt-8 text-[14px] text-faint">
          {CONTACT.whatsappLabel} · <a className="underline decoration-gold/30 underline-offset-4 transition-opacity hover:opacity-70" href="/eventos#orcamento">ou simule o orçamento</a>
        </p>
      </div>
    </section>
  );
}

function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-gold/15 bg-[#08110e]">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 pb-10 pt-16 md:grid-cols-12 md:px-10 md:pt-20">
        <div className="md:col-span-5">
          <Wordmark className="w-[150px] text-cream" />
          <p className="mt-5 max-w-[22em] text-[15px] leading-relaxed text-muted">Café especial, barista e coffee bar para eventos. Florianópolis, SC.</p>
        </div>
        <div className="md:col-span-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-gold">Navegue</p>
          <ul className="mt-5 space-y-3 text-[15px] text-sand">
            <li><a className="transition-opacity hover:opacity-70" href="/eventos">Coffee bar para eventos</a></li>
            <li><a className="transition-opacity hover:opacity-70" href="#cardapio">Cardápio</a></li>
            <li><a className="transition-opacity hover:opacity-70" href="#loja">Loja</a></li>
          </ul>
        </div>
        <div className="md:col-span-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-gold">Contato</p>
          <ul className="mt-5 space-y-3 text-[15px] text-sand">
            <li><a className="inline-flex items-center gap-2.5 transition-opacity hover:opacity-70" href={`https://instagram.com/${CONTACT.instagram}`} target="_blank" rel="noopener"><InstagramIcon className="h-[18px] w-[18px] text-gold" />@{CONTACT.instagram}</a></li>
            <li><a className="inline-flex items-center gap-2.5 transition-opacity hover:opacity-70" href={wa("Olá! Vim pelo site da Beach Coffee Co.")} target="_blank" rel="noopener"><WhatsAppIcon className="h-[18px] w-[18px] text-gold" />{CONTACT.whatsappLabel}</a></li>
          </ul>
        </div>
      </div>
      <div className="mx-auto flex max-w-7xl flex-col gap-4 border-t border-gold/10 px-5 py-7 text-[13px] text-faint sm:flex-row sm:items-center sm:justify-between md:px-10">
        <p>© {year} Beach Coffee Co. · <a className="hover:text-muted" href="/privacy">Privacidade</a> · <a className="hover:text-muted" href="/terms">Termos</a></p>
        <a className="transition-opacity hover:opacity-70" href="/web3">Eventos web3 →</a>
      </div>
    </footer>
  );
}
