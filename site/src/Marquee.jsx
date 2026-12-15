import { useRef } from "react";
import { gsap, ScrollTrigger, useGSAP, MOTION_OK } from "./motion.js";

const WORDS = ["Café especial", "Eventos", "Barista", "Florianópolis"];

// Two rows of the same words: one in cream, one in gold outline going the other way.
// Each row holds two copies, so moving it by half its width loops without a seam.
// Scrolling speeds the band up for a moment. With reduced motion it stands still.
function Row({ outline = false }) {
  const group = (copy) => (
    <span className="flex shrink-0 items-center" aria-hidden={copy > 0 ? "true" : undefined}>
      {WORDS.map((w, i) => (
        <span key={i} className="flex items-center">
          <span className={`px-[0.35em] ${outline ? "outline-text italic" : i % 2 ? "italic text-gold" : "text-cream"}`}>{w}</span>
          <span className="text-gold/70">·</span>
        </span>
      ))}
    </span>
  );
  return (
    <div className={`m-row flex w-max whitespace-nowrap will-change-transform ${outline ? "m-rev" : ""}`}>
      {group(0)}{group(1)}
    </div>
  );
}

export default function Marquee() {
  const ref = useRef(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const loops = gsap.utils.toArray(".m-row").map(row => {
        const rev = row.classList.contains("m-rev");
        return gsap.fromTo(row, { xPercent: rev ? -50 : 0 }, { xPercent: rev ? 0 : -50, duration: rev ? 46 : 38, ease: "none", repeat: -1 });
      });
      let reset;
      ScrollTrigger.create({
        trigger: ref.current, start: "top bottom", end: "bottom top",
        onUpdate: self => {
          const boost = 1 + Math.min(Math.abs(self.getVelocity()) / 400, 5);
          loops.forEach(l => gsap.to(l, { timeScale: boost, duration: 0.2, overwrite: true }));
          clearTimeout(reset);
          reset = setTimeout(() => loops.forEach(l => gsap.to(l, { timeScale: 1, duration: 0.8, overwrite: true })), 120);
        },
      });
      return () => clearTimeout(reset);
    });
    return () => mm.revert();
  }, { scope: ref });

  return (
    <section ref={ref} aria-label="Café especial · Eventos · Barista · Florianópolis"
      className="relative overflow-hidden border-y border-gold/15 bg-ink-2 py-10 font-serif text-[clamp(52px,10vw,136px)] font-semibold uppercase leading-[1.05] tracking-[-0.01em] md:py-14">
      <Row />
      <Row outline />
    </section>
  );
}
