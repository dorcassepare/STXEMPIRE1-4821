import { useState } from "react";
import type { CSSProperties } from "react";
import { Trophy } from "lucide-react";

const accents: Record<string, string> = {
  "eng.1": "#b881dc", "esp.1": "#ff7666", "ita.1": "#52b9f4", "ger.1": "#f56767",
  "fra.1": "#65a1ff", "ned.1": "#6aa9ee", "por.1": "#61cf94", "eng.2": "#cba4f9",
  "fra.2": "#a4cf70", "jpn.1": "#f77c89", "usa.1": "#83baff", "bra.1": "#e9c55d",
  "uefa.champions": "#a8b6ff", "uefa.europa": "#ff9d57",
};

export function Competition({ slug, name, compact = false }: { slug: string; name: string; compact?: boolean }) {
  const [failed, setFailed] = useState<string | null>(null);
  const accent = Object.hasOwn(accents, slug) ? accents[slug] : undefined;
  return <span className={`competition${compact ? " competition--compact" : ""}`} data-competition={slug} style={accent ? { "--league-accent": accent } as CSSProperties : undefined}>
    <span className="competition-emblem" aria-hidden="true">
      {accent && failed !== slug ? <img src={`/images/competitions/${slug}.webp`} alt="" loading="lazy" decoding="async" onError={() => setFailed(slug)} /> : <Trophy size={15} />}
    </span>
    <span className="competition-name">{name}</span>
  </span>;
}