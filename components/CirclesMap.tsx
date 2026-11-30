"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Maximize2, Minus, Plus } from "lucide-react";
import type { Circle, Person } from "@/lib/model";
import { useHref } from "@/lib/hooks";
import { initials } from "./ui";
import { useCircleName } from "./shared";

const FILLS = [
  { fill: "rgba(20,88,219,0.13)", stroke: "rgba(20,88,219,0.35)" },
  { fill: "rgba(18,184,173,0.16)", stroke: "rgba(18,184,173,0.45)" },
  { fill: "rgba(120,230,205,0.28)", stroke: "rgba(18,184,173,0.35)" },
  { fill: "rgba(58,123,255,0.12)", stroke: "rgba(58,123,255,0.35)" },
  { fill: "rgba(14,143,135,0.14)", stroke: "rgba(14,143,135,0.4)" },
  { fill: "rgba(91,95,239,0.12)", stroke: "rgba(91,95,239,0.35)" },
];
const AVATAR = ["#1458DB", "#12B8AD", "#083956", "#3A7BFF", "#0E8F87", "#5B5FEF"];

export type MapCircle = { circle: Circle; members: Person[] };

/**
 * Overlapping circles (design 03/04). People in several circles sit in the
 * intersection. A list alternative is always offered next to it.
 */
export function CirclesMap({ data, height = 460 }: { data: MapCircle[]; height?: number }) {
  const href = useHref();
  const name = useCircleName();
  const t = useTranslations("tree");
  const [zoom, setZoom] = useState(1);
  const shown = data.slice(0, 6);
  const n = shown.length;
  const W = 640;
  const H = 540;
  const cx = W / 2;
  const cy = H / 2;
  const r = n <= 1 ? 190 : n <= 3 ? 160 : 140;
  const R = n <= 1 ? 0 : r * 0.72;
  const centers = shown.map((_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(n, 1);
    return { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a), dx: Math.cos(a), dy: Math.sin(a) };
  });

  // Group people by the exact set of circles they belong to.
  const groups = new Map<string, { idx: number[]; people: Person[] }>();
  const seen = new Set<string>();
  for (const c of shown)
    for (const p of c.members) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      const idx = shown.map((x, j) => (x.members.some((m) => m.id === p.id) ? j : -1)).filter((j) => j >= 0);
      const key = idx.join(",");
      const g = groups.get(key) ?? { idx, people: [] };
      g.people.push(p);
      groups.set(key, g);
    }

  const nodes: Array<{ p: Person; x: number; y: number }> = [];
  const more: Array<{ x: number; y: number; n: number }> = [];
  for (const g of groups.values()) {
    let ax = 0,
      ay = 0;
    for (const j of g.idx) {
      ax += centers[j].x;
      ay += centers[j].y;
    }
    ax /= g.idx.length;
    ay /= g.idx.length;
    if (g.idx.length === 1 && n > 1) {
      const c = centers[g.idx[0]];
      ax = c.x + c.dx * r * 0.32;
      ay = c.y + c.dy * r * 0.32;
    } else if (g.idx.length === n && n > 1) {
      ay += 64; // keep the centre free for the logo
    } else if (n > 2) {
      // Partial overlaps: push outwards from the centre so they never cover the logo.
      let vx = 0,
        vy = 0;
      for (const j of g.idx) {
        vx += centers[j].dx;
        vy += centers[j].dy;
      }
      let len = Math.hypot(vx, vy);
      if (len < 0.2) {
        vx = -centers[g.idx[0]].dy;
        vy = centers[g.idx[0]].dx;
        len = 1;
      }
      ax = cx + (vx / len) * r * 0.62;
      ay = cy + (vy / len) * r * 0.62;
    }
    const max = g.idx.length === 1 ? 7 : 3;
    const list = g.people.slice(0, max);
    const step = 44;
    list.forEach((p, k) => {
      // small hex-ish spiral
      const ring = k === 0 ? 0 : k <= 6 ? 1 : 2;
      const pos = k === 0 ? 0 : k - 1;
      const ang = (pos / 6) * 2 * Math.PI;
      nodes.push({ p, x: ax + ring * step * Math.cos(ang), y: ay + ring * step * Math.sin(ang) * 0.9 });
    });
    if (g.people.length > max) more.push({ x: ax + step * 1.2, y: ay + step * 1.1, n: g.people.length - max });
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="absolute end-3 top-3 z-10 flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
        <button type="button" className="grid size-10 place-items-center hover:bg-surface-2" onClick={() => setZoom((z) => Math.min(2, z + 0.2))} aria-label={t("zoomIn")}>
          <Plus className="size-4" />
        </button>
        <button type="button" className="grid size-10 place-items-center hover:bg-surface-2" onClick={() => setZoom((z) => Math.max(0.6, z - 0.2))} aria-label={t("zoomOut")}>
          <Minus className="size-4" />
        </button>
        <button type="button" className="grid size-10 place-items-center hover:bg-surface-2" onClick={() => setZoom(1)} aria-label={t("fit")}>
          <Maximize2 className="size-4" />
        </button>
      </div>
      <div className="overflow-auto" style={{ maxHeight: height }}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="mx-auto block h-auto w-full transition-[width] duration-200"
          style={{ width: `${zoom * 100}%`, maxWidth: zoom === 1 ? 720 : undefined }}
          role="group"
        >
          <defs>
            {AVATAR.map((c, i) => (
              <linearGradient key={c} id={`av${i}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor={c} />
                <stop offset="1" stopColor="#12B8AD" />
              </linearGradient>
            ))}
          </defs>
          {shown.map((c, i) => (
            <circle key={c.circle.id} cx={centers[i].x} cy={centers[i].y} r={r} fill={FILLS[i % 6].fill} stroke={FILLS[i % 6].stroke} strokeWidth={1.5} />
          ))}
          {/* faint links from centre to people (design 03) */}
          {nodes.map(({ p, x, y }) => (
            <line key={`l${p.id}`} x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(18,184,173,0.25)" strokeWidth={1} />
          ))}
          <circle cx={cx} cy={cy} r={34} fill="#083956" />
          <circle cx={cx - 8} cy={cy} r={13} fill="none" stroke="#3A7BFF" strokeWidth={5} />
          <circle cx={cx + 8} cy={cy} r={13} fill="none" stroke="#12B8AD" strokeWidth={5} />
          {nodes.map(({ p, x, y }, i) => (
            <a key={p.id} href={href(`/person/?id=${p.id}`)} aria-label={p.displayName}>
              <title>{p.displayName}</title>
              <circle cx={x} cy={y} r={21} fill={`url(#av${(p.id.length + i) % AVATAR.length})`} stroke="var(--surface)" strokeWidth={3} />
              <text x={x} y={y + 5} textAnchor="middle" fontSize={13} fontWeight={800} fill="#fff" style={{ fontFamily: "var(--font-sans)" }}>
                {initials(p.displayName)}
              </text>
            </a>
          ))}
          {shown.map((c, i) => {
            const lx = centers[i].x + centers[i].dx * r * (n > 1 ? 0.84 : 0);
            const ly = n > 1 ? centers[i].y + centers[i].dy * r * 0.84 : cy - r * 0.78;
            const label = name(c.circle);
            return (
              <g key={`t${c.circle.id}`}>
                <rect x={lx - label.length * 5.4 - 14} y={ly - 17} rx={16} width={label.length * 10.8 + 28} height={32} fill="var(--surface)" opacity={0.92} />
                <text x={lx} y={ly + 5} textAnchor="middle" fontSize={15} fontWeight={800} fill="var(--deep)" style={{ fontFamily: "var(--font-sans)" }}>
                  {label}
                </text>
              </g>
            );
          })}
          {more.map((m, i) => (
            <g key={`m${i}`}>
              <circle cx={m.x} cy={m.y} r={17} fill="var(--surface)" stroke="var(--line)" />
              <text x={m.x} y={m.y + 4} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--ink-2)">
                +{m.n}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <p className="sr-only">
        {shown.map((c) => `${name(c.circle)}: ${c.members.map((m) => m.displayName).join(", ")}`).join(". ")}
      </p>
    </div>
  );
}
