import { useRef } from "react";
import { gsap, useGSAP, MOTION_OK } from "./motion.js";
import { ArrowIcon } from "./icons.jsx";

// The closing call to action. On hover (mouse only) it leans gently toward the cursor, grows a touch,
// a soft shine passes over it and the arrow slides. Only transform and opacity change.
export default function MagneticButton({ href, children }) {
  const ref = useRef(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(`${MOTION_OK} and (hover: hover) and (pointer: fine)`, () => {
      const el = ref.current;
      const label = el.querySelector(".mb-label");
      const shine = el.querySelector(".mb-shine");
      const xTo = gsap.quickTo(el, "x", { duration: 0.6, ease: "power3.out" });
      const yTo = gsap.quickTo(el, "y", { duration: 0.6, ease: "power3.out" });
      const lxTo = gsap.quickTo(label, "x", { duration: 0.6, ease: "power3.out" });
      const lyTo = gsap.quickTo(label, "y", { duration: 0.6, ease: "power3.out" });
      const move = e => {
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / r.width;
        const dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        xTo(dx * 14); yTo(dy * 10); lxTo(dx * 6); lyTo(dy * 4);
      };
      const enter = () => {
        gsap.to(el, { scale: 1.035, duration: 0.5, ease: "power3.out" });
        gsap.fromTo(shine, { xPercent: -120, opacity: 1 }, { xPercent: 120, duration: 1.1, ease: "power2.inOut" });
      };
      const leave = () => {
        xTo(0); yTo(0); lxTo(0); lyTo(0);
        gsap.to(el, { scale: 1, duration: 0.6, ease: "elastic.out(1, 0.5)" });
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerenter", enter);
      el.addEventListener("pointerleave", leave);
      return () => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerenter", enter);
        el.removeEventListener("pointerleave", leave);
      };
    });
    return () => mm.revert();
  }, { scope: ref });

  return (
    <a ref={ref} href={href} target="_blank" rel="noopener"
      className="btn-gold group relative inline-flex overflow-hidden rounded-full px-9 py-5 text-[17px] font-bold will-change-transform md:px-12 md:py-6 md:text-[19px]">
      <span className="mb-shine pointer-events-none absolute inset-y-0 -left-1/4 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/45 to-transparent opacity-0" />
      <span className="mb-label relative inline-flex items-center gap-3">
        {children}
        <ArrowIcon className="h-5 w-5 transition-transform duration-500 ease-out group-hover:translate-x-1.5" />
      </span>
    </a>
  );
}
