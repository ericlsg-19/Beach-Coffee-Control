import { useRef } from "react";
import { gsap, useGSAP, useReducedMotion } from "./motion.js";
import { STEPS } from "./data.js";

// "Do grão à xícara": pinned while the three steps play. Each step swaps the text and brings the next
// card forward; the cards scale and turn a little as the page scrolls. Only transform and opacity move.
// With reduced motion it still pins and steps through, but the cards and texts only cross-fade.
export default function Process() {
  const reduce = useReducedMotion();
  return <ProcessPinned key={reduce ? "soft" : "full"} soft={reduce} />;
}

const Heading = () => (
  <>
    <p className="eyebrow">O processo</p>
    <h2 className="mt-5 text-[clamp(38px,6vw,72px)] leading-[0.98] text-cream">Do grão à <em>xícara</em>.</h2>
  </>
);

const Card = ({ step, className = "" }) => (
  <figure className={`overflow-hidden rounded-[26px] border border-gold/25 bg-ink-3 shadow-[0_40px_80px_-30px_rgba(0,0,0,.8)] ${className}`}>
    <img src={step.img} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
    <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-transparent to-transparent" />
    <span className="absolute left-5 top-5 rounded-full border border-cream/25 bg-ink/70 px-3 py-1.5 font-serif text-[15px] italic text-cream">{step.n}</span>
    <figcaption className="absolute inset-x-5 bottom-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-gold">{step.caption}</figcaption>
  </figure>
);

function ProcessPinned({ soft = false }) {
  const ref = useRef(null);

  useGSAP(() => {
    const cards = gsap.utils.toArray(".p-card");
    const texts = gsap.utils.toArray(".p-text");
    const dots = gsap.utils.toArray(".p-dot");
    // soft: same rhythm, opacity only.
    const m = (moving) => (soft ? {} : moving);
    gsap.set(cards, { transformOrigin: "50% 60%" });
    gsap.set(cards.slice(1), { opacity: 0, ...m({ scale: 0.86, rotation: 7, yPercent: 10 }) });
    gsap.set(cards[0], m({ rotation: -2 }));
    gsap.set(texts.slice(1), { opacity: 0, ...m({ y: 40 }) });
    gsap.set(dots.slice(1), { opacity: 0.35 });

    const tl = gsap.timeline({
      defaults: { ease: "power2.inOut" },
      scrollTrigger: { trigger: ref.current, pin: ".p-pin", start: "top top", end: soft ? "+=200%" : "+=260%", scrub: 0.8, anticipatePin: 1 },
    });
    // The whole stack turns and grows slowly across the section.
    if (!soft) tl.fromTo(".p-stage", { rotation: -3, scale: 0.94 }, { rotation: 3, scale: 1.04, ease: "none", duration: 3.2 }, 0);
    tl.fromTo(".p-progress", { scaleX: 0 }, { scaleX: 1, ease: "none", duration: 3.2 }, 0);
    [1, 2].forEach(i => {
      const at = i === 1 ? 0.5 : 1.85;
      tl.to(cards[i - 1], { opacity: 0, ...m({ scale: 0.9, rotation: -9, yPercent: -6 }), duration: 0.85 }, at)
        .to(cards[i], { opacity: 1, ...m({ scale: 1, rotation: i === 1 ? 2 : -1, yPercent: 0 }), duration: 0.85 }, at)
        .to(texts[i - 1], { opacity: 0, ...m({ y: -40 }), duration: 0.6 }, at)
        .to(texts[i], { opacity: 1, ...m({ y: 0 }), duration: 0.6 }, at + 0.25)
        .to(dots[i - 1], { opacity: 0.35, duration: 0.4 }, at)
        .to(dots[i], { opacity: 1, duration: 0.4 }, at + 0.25);
    });
  }, { scope: ref });

  return (
    <section ref={ref} id="processo" className="relative bg-ink" aria-label="Do grão à xícara">
      <div className="p-pin flex h-[100svh] items-center overflow-hidden">
        <div className="mx-auto grid w-full max-w-7xl items-center gap-6 px-5 pt-16 md:grid-cols-2 md:gap-16 md:px-10 md:pt-0">
          <div className="order-2 md:order-1">
            <div className="hidden md:block"><Heading /></div>
            {/* All three texts share one grid cell, so the block keeps the tallest height: no jumps. */}
            <div className="grid md:mt-12">
              {STEPS.map(s => (
                <div key={s.n} className="p-text [grid-area:1/1]">
                  <h3 className="text-[clamp(28px,4vw,46px)] leading-[1.05] text-cream">{s.title} <em>{s.em}</em></h3>
                  <p className="mt-3 max-w-[30em] text-[15px] leading-relaxed text-muted md:mt-5 md:text-[18px]">{s.text}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 md:mt-12">
              <div className="flex gap-6 text-[12px] font-semibold tracking-[0.2em] text-gold">
                {STEPS.map(s => <span key={s.n} className="p-dot">{s.n}</span>)}
              </div>
              <div className="mt-3 h-px w-full max-w-[220px] bg-gold/20">
                <div className="p-progress h-px origin-left bg-gold" />
              </div>
            </div>
          </div>
          <div className="order-1 md:order-2">
            <div className="mb-5 md:hidden"><Heading /></div>
            <div className="p-stage relative mx-auto will-change-transform aspect-[4/5] w-[min(62vw,34svh)] md:w-[min(100%,460px,60svh)]">
              {STEPS.map(s => <Card key={s.n} step={s} className="p-card absolute inset-0 will-change-transform" />)}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
