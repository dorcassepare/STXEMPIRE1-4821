import { useState, type ReactNode } from "react";
import { cn } from "../lib/utils";

export const pct = (p: number | null | undefined, d = 1) =>
  p === null || p === undefined || !isFinite(p) ? "Non disponible" : `${(p * 100).toFixed(d).replace(".", ",")} %`;
export const dec = (v: number | null | undefined, d = 2) =>
  v === null || v === undefined || !isFinite(v) ? "Non disponible" : v.toFixed(d).replace(".", ",");
export const signedPct = (p: number) => `${p >= 0 ? "+" : ""}${(p * 100).toFixed(1).replace(".", ",")} pts`;
export const dt = (ms: number | null | undefined) =>
  ms ? new Date(ms).toLocaleString("fr-FR", { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "Non disponible";
export const ago = (ms: number | null | undefined) => {
  if (!ms) return "jamais";
  const m = Math.round((Date.now() - ms) / 60000);
  return m < 1 ? "à l'instant" : m < 60 ? `il y a ${m} min` : `il y a ${Math.round(m / 60)} h`;
};

export function Panel({ children, className, title, tag, delay = 0 }: { children: ReactNode; className?: string; title?: string; tag?: ReactNode; delay?: number }) {
  return (
    <section className={cn("panel rise p-4 sm:p-5", className)} style={{ animationDelay: `${delay}ms` }}>
      {(title || tag) && (
        <header className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="eyebrow">{title}</h2>}
          {tag}
        </header>
      )}
      {children}
    </section>
  );
}

const SRC: Record<string, string> = {
  real: "border-win/30 text-win",
  calc: "border-cyan/30 text-cyan",
  na: "border-white/15 text-mute",
};
export function Source({ kind, children }: { kind: "real" | "calc" | "na"; children: ReactNode }) {
  return <span className={cn("rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest", SRC[kind])}>{children}</span>;
}

export function Conf({ level }: { level: string }) {
  const c = level === "élevée" ? "bg-gold/15 text-gold-soft border-gold/40" : level === "moyenne" ? "bg-cyan/10 text-cyan border-cyan/30" : "bg-white/5 text-mute border-white/10";
  return <span className={cn("whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-medium", c)}>Confiance {level}</span>;
}

export function Outcome({ state }: { state: "won" | "lost" | "pending" }) {
  const m = { won: ["Gagné", "bg-win/15 text-win border-win/30"], lost: ["Perdu", "bg-loss/15 text-loss border-loss/30"], pending: ["En attente", "bg-pending/15 text-[#A1A7B5] border-pending/30"] }[state];
  return <span className={cn("rounded-md border px-2 py-0.5 text-[11px] font-semibold", m[1])}>{m[0]}</span>;
}

export function Bar1N2({ p, labels }: { p: { home: number; draw: number; away: number }; labels?: [string, string, string] }) {
  const l = labels ?? ["1", "N", "2"];
  const items = [
    { k: l[0], v: p.home, c: "bg-gold" },
    { k: l[1], v: p.draw, c: "bg-white/30" },
    { k: l[2], v: p.away, c: "bg-cyan" },
  ];
  return (
    <div>
      <div className="flex h-2 overflow-hidden rounded-full bg-white/5">
        {items.map((i) => <div key={i.k} className={i.c} style={{ width: `${i.v * 100}%` }} />)}
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[11px] text-mute">
        {items.map((i) => <span key={i.k}><span className="text-bone">{i.k}</span> {pct(i.v)}</span>)}
      </div>
    </div>
  );
}

export function Stat({ label, value, hint, accent }: { label: string; value: ReactNode; hint?: ReactNode; accent?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] text-mute">{label}</div>
      <div className={cn("num mt-1 truncate text-2xl font-medium", accent ? "text-gold-soft" : "text-bone")}>{value}</div>
      {hint && <div className="mt-0.5 text-[11px] text-mute">{hint}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} aria-hidden />;
}
export function Loading({ rows = 4 }: { rows?: number }) {
  return <output className="block space-y-3" aria-label="Chargement">{Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-20" />)}</output>;
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="grid-lines rounded-[14px] border border-dashed border-white/10 px-6 py-12 text-center">
      <div className="text-sm font-medium text-bone">{title}</div>
      {children && <div className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-mute">{children}</div>}
    </div>
  );
}
export function ErrorBox({ error }: { error: unknown }) {
  return <div className="rounded-xl border border-loss/30 bg-loss/10 p-4 text-sm text-loss">Erreur de chargement : {String((error as Error)?.message ?? error)}. Réessayez dans un instant.</div>;
}

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <path d="M32 6 56 19.5v25L32 58 8 44.5v-25Z" fill="none" stroke="#D4AF37" strokeWidth="2.5" />
      <path d="M32 16 47 24.5v15L32 48 17 39.5v-15Z" fill="#D4AF37" opacity=".14" />
      <path d="M24 36c2 2.5 4.6 3.6 8 3.6 3.8 0 6.2-1.7 6.2-4.2 0-5.6-13.6-2.8-13.6-9.4 0-2.8 2.8-4.8 7-4.8 3 0 5.4 1 7.2 2.8" fill="none" stroke="#F1D57A" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Crest({ src, name }: { src: string | null; name: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  return src && failed !== src ? <img src={src} onError={() => setFailed(src)} alt="" className="h-7 w-7 shrink-0 object-contain" loading="lazy" /> : <div className="crest grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/5 text-[10px] text-mute">{name.slice(0, 2)}</div>;
}
