import { IllustratedFace } from "./Avatar";

const chips = [
  { t: "Arabic", c: "bg-mint-400 text-navy-950", pos: "left-[6%] top-[8%]" },
  { t: "Figma", c: "bg-white text-navy-900", pos: "right-[4%] top-[14%]" },
  { t: "Guitar", c: "bg-sun-400 text-navy-950", pos: "left-[2%] bottom-[30%]" },
  { t: "Python", c: "bg-sky-300 text-navy-950", pos: "right-[8%] bottom-[24%]" },
  { t: "Baking", c: "bg-coral-400 text-white", pos: "left-[34%] bottom-[4%]" },
];

/** Two members swapping skills, with an exchange loop between them. Pure SVG/CSS — no external images. */
export function HeroVisual() {
  return (
    <div className="relative mx-auto aspect-[5/4] w-full max-w-xl" aria-hidden>
      <div className="grain absolute inset-0 rounded-[2.5rem] bg-navy-900 shadow-lift" />
      <svg viewBox="0 0 500 400" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="loop" x1="0" x2="1"><stop offset="0" stopColor="#1FC99A" /><stop offset="1" stopColor="#38BDF8" /></linearGradient>
        </defs>
        <circle cx="250" cy="200" r="120" fill="none" stroke="#ffffff" strokeOpacity=".06" strokeWidth="60" />
        <path d="M150 190 C 190 110, 310 110, 350 190" stroke="url(#loop)" strokeWidth="5" fill="none" strokeLinecap="round" strokeDasharray="2 12" className="animate-[dash_3s_linear_infinite]" />
        <path d="M350 215 C 310 295, 190 295, 150 215" stroke="#ffffff" strokeOpacity=".7" strokeWidth="5" fill="none" strokeLinecap="round" strokeDasharray="2 12" />
        <path d="M338 176l14 14-17 8" stroke="#1FC99A" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M162 229l-14-14 17-8" stroke="#fff" strokeOpacity=".7" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {/* person A */}
      <div className="absolute left-[9%] top-[33%] w-[34%] animate-float">
        <div className="rounded-3xl bg-white p-3 shadow-lift">
          <div className="overflow-hidden rounded-2xl"><IllustratedFace seed="hero-amira" className="aspect-square w-full" /></div>
          <p className="mt-2 text-sm font-semibold text-navy-900">Amira</p>
          <p className="text-[11px] text-navy-500">Teaches <b className="text-mint-600">Arabic</b></p>
        </div>
      </div>
      {/* person B */}
      <div className="absolute right-[9%] top-[33%] w-[34%] animate-float [animation-delay:-3s]">
        <div className="rounded-3xl bg-white p-3 shadow-lift">
          <div className="overflow-hidden rounded-2xl"><IllustratedFace seed="hero-leo-b" className="aspect-square w-full" /></div>
          <p className="mt-2 text-sm font-semibold text-navy-900">Leo</p>
          <p className="text-[11px] text-navy-500">Teaches <b className="text-sky-600">Design</b></p>
        </div>
      </div>
      <div className="absolute left-1/2 top-[44%] -translate-x-1/2 rounded-2xl bg-mint-400 px-3 py-2 text-center shadow-lift">
        <p className="font-display text-xl font-bold leading-none text-navy-950">95%</p>
        <p className="text-[10px] font-semibold uppercase tracking-wide text-navy-900">match</p>
      </div>
      {chips.map((c) => (
        <span key={c.t} className={`absolute ${c.pos} rounded-full px-3 py-1.5 text-xs font-semibold shadow-card ${c.c}`}>{c.t}</span>
      ))}
    </div>
  );
}
