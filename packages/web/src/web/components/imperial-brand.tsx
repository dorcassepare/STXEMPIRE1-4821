import { useEffect, useRef } from "react";
import { ArrowRight, Crown, Gem, Pause, Play } from "lucide-react";

type V = [number, number, number];
const unit = ([x, y, z]: V): V => { const n = Math.hypot(x, y, z); return [x / n, y / n, z / n]; };
const mix = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const g = (1 + Math.sqrt(5)) / 2;
const vertices: V[] = [-1, 1].flatMap((s) => [-g, g].flatMap((t): V[] => [[0, s, t], [s, t, 0], [t, 0, s]]));
const near = (a: V, b: V) => Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) - 2) < .001;
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mesh: { dark: boolean; line: V[]; normal: V }[] = [];
function panel(points: V[], dark: boolean) {
  const center = unit(points.reduce((p, v): V => [p[0] + v[0], p[1] + v[1], p[2] + v[2]], [0, 0, 0]));
  const u = unit(cross(center, points[0]));
  const v = cross(center, u);
  points.sort((p, q) => Math.atan2(dot(p, v), dot(p, u)) - Math.atan2(dot(q, v), dot(q, u)));
  mesh.push({ dark, normal: center, line: points.flatMap((p, i) => [0, .2, .4, .6, .8].map((x) => unit(mix(p, points[(i + 1) % points.length], x)))) });
}
for (let i = 0; i < vertices.length; i++) {
  const a = vertices[i];
  panel(vertices.filter((b) => near(a, b)).map((b) => mix(a, b, 1 / 3)), true);
  for (let j = i + 1; j < vertices.length; j++) for (let k = j + 1; k < vertices.length; k++) {
    const b = vertices[j], c = vertices[k];
    if (near(a, b) && near(a, c) && near(b, c)) panel([mix(a, b, 1 / 3), mix(b, a, 1 / 3), mix(b, c, 1 / 3), mix(c, b, 1 / 3), mix(c, a, 1 / 3), mix(a, c, 1 / 3)], false);
  }
}

function Football({ paused }: { paused: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const angle = useRef(.65);
  useEffect(() => {
    const el = canvas.current, ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    function paint(a: number) {
      if (!ctx) return;
      const c = Math.cos(a), s = Math.sin(a);
      const tilt = .28, ct = Math.cos(tilt), st = Math.sin(tilt);
      const rotate = ([x, y, z]: V): V => { const zz = x * s + z * c; return [x * c - z * s, y * ct - zz * st, y * st + zz * ct]; };
      ctx.clearRect(0, 0, 320, 320);
      ctx.save(); ctx.beginPath(); ctx.arc(160, 160, 152, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = "#77511a"; ctx.fillRect(0, 0, 320, 320);
      for (const p of mesh.map((m) => ({ ...m, n: rotate(m.normal) })).sort((x, y) => x.n[2] - y.n[2])) {
        if (p.n[2] < -.22) continue;
        const light = Math.max(0, dot(p.n, [-.42, -.55, .68]));
        ctx.fillStyle = `hsl(${p.dark ? 35 : 43} ${p.dark ? 75 : 88}% ${p.dark ? 25 + light * 24 : 45 + light * 35}%)`;
        ctx.strokeStyle = "#4c2a0cc9"; ctx.lineWidth = 2.3;
        ctx.beginPath();
        p.line.forEach((v, i) => { const [x, y] = rotate(v); if (i === 0) ctx.moveTo(160 + x * 152, 160 + y * 152); else ctx.lineTo(160 + x * 152, 160 + y * 152); });
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      const sheen = ctx.createRadialGradient(108, 86, 1, 154, 155, 165);
      sheen.addColorStop(0, "#fff1b6a0"); sheen.addColorStop(.42, "#ffeaa013"); sheen.addColorStop(.8, "#3b1e0010"); sheen.addColorStop(1, "#301600b0");
      ctx.fillStyle = sheen; ctx.fillRect(0, 0, 320, 320); ctx.restore();
      ctx.beginPath(); ctx.arc(160, 160, 151, 0, Math.PI * 2); ctx.strokeStyle = "#ffd87c85"; ctx.lineWidth = 2; ctx.stroke();
    }
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0, visible = false, last = 0;
    const step = (t: number) => { if (t - last > 30) { angle.current = (angle.current + Math.min(t - last, 40) / 1250) % (Math.PI * 2); paint(angle.current); last = t; } raf = requestAnimationFrame(step); };
    const toggle = () => { cancelAnimationFrame(raf); last = 0; if (!paused && !media.matches && visible && !document.hidden) raf = requestAnimationFrame(step); };
    paint(angle.current);
    const observer = new IntersectionObserver(([e]) => { visible = e.isIntersecting; toggle(); });
    observer.observe(el);
    media.addEventListener("change", toggle); document.addEventListener("visibilitychange", toggle);
    return () => { cancelAnimationFrame(raf); observer.disconnect(); media.removeEventListener("change", toggle); document.removeEventListener("visibilitychange", toggle); };
  }, [paused]);
  return <canvas className="imperial-ball" ref={canvas} width={320} height={320} aria-hidden="true" />;
}

export function ImperialBrand({ paused, toggle }: { paused: boolean; toggle: () => void }) {
  return <section className="imperial panel" aria-label="STX Empire, édition Or impérial">
    <div className="imperial-copy"><p className="eyebrow flex items-center gap-2"><Gem size={14} /> ÉDITION OR IMPÉRIAL</p><div className="imperial-wordmark">STX<span aria-hidden="true">.</span></div><p className="imperial-empire"><span /> EMPIRE <span /></p><h1 className="mt-4 max-w-sm text-xs font-medium text-bone sm:text-base">Pronostics football · prévisions calculées, cotes vérifiables</h1><a href="#programme" className="omni-action mt-3 inline-flex items-center gap-2 rounded-lg px-2.5 py-2 text-[10px] font-semibold sm:px-3.5 sm:text-xs">Voir les matchs <ArrowRight size={13} /></a></div>
    <div className="imperial-art" aria-hidden="true"><div className="imperial-halo" /><div className="imperial-orbit" /><div className="imperial-orbit orbit-two" />
      <Football paused={paused} /><Crown className="imperial-crown" strokeWidth={1.3} />
      {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className={`imperial-spinner imperial-spinner-${i}`}><i className={i % 2 ? "stx-coin" : "stx-gem"} /></div>)}
      <Gem className="imperial-gem" strokeWidth={1} />
    </div>
    <button type="button" className="imperial-motion motion-control" aria-label={paused ? "Réactiver les animations" : "Mettre les animations en pause"} aria-pressed={paused} onClick={toggle}>{paused ? <Play size={15} /> : <Pause size={15} />}</button>
  </section>;
}
