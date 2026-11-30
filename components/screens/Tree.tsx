"use client";
import Link from "next/link";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { List, Minus, Network, Plus, ShieldCheck, UserPlus, UserRound, GitFork, Maximize2 } from "lucide-react";
import { AppShell } from "../AppShell";
import { Avatar, Button, Card, EmptyState, LinkButtonClass, PageHeader, Segmented, StatusBadge, cx } from "../ui";
import { AddRelativeDialog } from "../AddRelativeDialog";
import { KinshipBlock, KinshipText, PersonRowLink } from "../shared";
import { useHref, useMe } from "@/lib/hooks";
import { familyTree, labelFor, type Branch, type TreeEdge, type TreeNode } from "@/lib/demo/logic";
import type { World } from "@/lib/model";

type Filter = "all" | "paternal" | "maternal";

function genLabelKey(gen: number) {
  if (gen <= -3) return "genGreat";
  if (gen === -2) return "genGrandparents";
  if (gen === -1) return "genParents";
  if (gen === 0) return "genSelf";
  if (gen === 1) return "genChildren";
  return "genGrandchildren";
}

const BRANCH_ORDER: Record<Branch, number> = { paternal: 0, own: 1, maternal: 2 };

/** Orders each generation so children sit under their parents and spouses side by side. */
function layoutRows(nodes: TreeNode[], edges: TreeEdge[], meId: string) {
  const gens = [...new Set(nodes.map((n) => n.gen))].sort((a, b) => a - b);
  const pos = new Map<string, number>();
  const rows: TreeNode[][] = [];
  for (const g of gens) {
    const row = nodes.filter((n) => n.gen === g);
    const key = (n: TreeNode) => {
      const parents = edges.filter((e) => e.kind === "parent" && e.to === n.person.id && pos.has(e.from)).map((e) => pos.get(e.from)!);
      if (parents.length) return parents.reduce((a, b) => a + b, 0) / parents.length;
      if (n.person.id === meId) return 1000 + BRANCH_ORDER.own * 100 + 50;
      return 1000 + BRANCH_ORDER[n.branch] * 100 + (n.person.birthYear ?? 0) / 10000;
    };
    const keyed = row.map((n) => ({ n, k: key(n) }));
    // Spouses without parents in the tree follow their partner.
    for (const item of keyed) {
      const hasParents = edges.some((e) => e.kind === "parent" && e.to === item.n.person.id && pos.has(e.from));
      if (hasParents) continue;
      const spouse = edges.find((e) => e.kind === "spouse" && (e.from === item.n.person.id || e.to === item.n.person.id));
      if (!spouse) continue;
      const other = spouse.from === item.n.person.id ? spouse.to : spouse.from;
      const partner = keyed.find((x) => x.n.person.id === other);
      if (partner && partner !== item) {
        const partnerHasParents = edges.some((e) => e.kind === "parent" && e.to === other && pos.has(e.from));
        if (partnerHasParents || other === meId) item.k = partner.k + 0.01;
      }
    }
    keyed.sort((a, b) => a.k - b.k);
    const ordered = keyed.map((x) => x.n);
    ordered.forEach((n, i) => pos.set(n.person.id, i + (ordered.length > 1 ? 0 : 0.5)));
    // normalise positions to a common scale so parent averages stay comparable
    ordered.forEach((n, i) => pos.set(n.person.id, (i + 0.5) / ordered.length));
    rows.push(ordered);
  }
  return { gens, rows };
}

export default function TreeScreen() {
  return (
    <AppShell>
      <TreeInner />
    </AppShell>
  );
}

function TreeInner() {
  const t = useTranslations("tree");
  const { w, accountId, person: me } = useMe();
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setView] = useState<"tree" | "list">("tree");
  const [zoom, setZoom] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const tree = useMemo(() => (w && accountId ? familyTree(w, accountId) : { nodes: [], edges: [] }), [w, accountId]);
  const nodes = tree.nodes.filter((n) => filter === "all" || n.branch === filter || n.branch === "own");
  const ids = new Set(nodes.map((n) => n.person.id));
  const edges = tree.edges.filter((e) => ids.has(e.from) && ids.has(e.to));
  if (!w || !accountId || !me) return null;
  const sel = nodes.find((n) => n.person.id === selected) ?? null;

  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <>
            <Segmented
              label={t("branch")}
              value={filter}
              onChange={setFilter}
              options={[
                { value: "paternal", label: t("paternal") },
                { value: "maternal", label: t("maternal") },
                { value: "all", label: t("all") },
              ]}
            />
            <Segmented
              label={t("treeView")}
              value={view}
              onChange={setView}
              options={[
                { value: "tree", label: t("treeView"), icon: <Network className="size-4" /> },
                { value: "list", label: t("listView"), icon: <List className="size-4" /> },
              ]}
            />
            <Button icon={<Plus className="size-5" />} onClick={() => setAdding(true)}>
              {t("addRelative")}
            </Button>
          </>
        }
      />

      {nodes.length <= 1 ? (
        <Card>
          <EmptyState
            icon={<GitFork className="size-7" />}
            title={t("empty")}
            desc={t("emptyDesc")}
            action={
              <Button icon={<UserPlus className="size-5" />} onClick={() => setAdding(true)}>
                {t("addRelative")}
              </Button>
            }
          />
        </Card>
      ) : view === "list" ? (
        <TreeList w={w} me={accountId} nodes={nodes} />
      ) : (
        <div className="grid gap-5 xl:grid-cols-[1fr_300px]">
          <div className="relative overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="absolute end-3 top-3 z-10 flex overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
              <button type="button" className="grid size-10 place-items-center hover:bg-surface-2" onClick={() => setZoom((z) => Math.max(0.5, z - 0.15))} aria-label={t("zoomOut")}>
                <Minus className="size-4" />
              </button>
              <button type="button" className="grid size-10 place-items-center hover:bg-surface-2" onClick={() => setZoom(1)} aria-label={t("fit")}>
                <Maximize2 className="size-4" />
              </button>
              <button type="button" className="grid size-10 place-items-center hover:bg-surface-2" onClick={() => setZoom((z) => Math.min(1.6, z + 0.15))} aria-label={t("zoomIn")}>
                <Plus className="size-4" />
              </button>
            </div>
            <TreeCanvas nodes={nodes} edges={edges} meId={me.id} zoom={zoom} selected={selected} onSelect={setSelected} w={w} viewer={accountId} />
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line bg-mint/30 px-4 py-3 text-sm font-medium text-deep dark:bg-mint/40 dark:text-ink">
              <span className="flex items-center gap-2">
                <ShieldCheck className="size-5 text-teal" aria-hidden /> {t("shareNote")}
              </span>
              <span className="flex items-center gap-2">
                <svg width="28" height="6" aria-hidden>
                  <line x1="0" y1="3" x2="28" y2="3" stroke="var(--teal)" strokeWidth="3" />
                </svg>
                {t("legendConfirmed")}
              </span>
              <span className="flex items-center gap-2">
                <svg width="28" height="6" aria-hidden>
                  <line x1="0" y1="3" x2="28" y2="3" stroke="var(--primary)" strokeWidth="3" strokeDasharray="5 4" />
                </svg>
                {t("legendPending")}
              </span>
            </div>
          </div>
          <Inspector node={sel} w={w} viewer={accountId} onAdd={() => setAdding(true)} />
        </div>
      )}

      <AddRelativeDialog
        open={adding}
        onClose={() => setAdding(false)}
        anchorId={sel?.person.accountId && sel.person.id !== me.id ? undefined : sel?.person.id}
        candidates={tree.nodes.map((n) => n.person)}
        onAdded={(p) => setSelected(p.id)}
      />
    </>
  );
}

function TreeCanvas({
  nodes,
  edges,
  meId,
  zoom,
  selected,
  onSelect,
  w,
  viewer,
}: {
  nodes: TreeNode[];
  edges: TreeEdge[];
  meId: string;
  zoom: number;
  selected: string | null;
  onSelect: (id: string) => void;
  w: World;
  viewer: string;
}) {
  const t = useTranslations("tree");
  const { gens, rows } = useMemo(() => layoutRows(nodes, edges, meId), [nodes, edges, meId]);
  const wrap = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<Array<{ d: string; pending: boolean; key: string }>>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });

  const measure = useCallback(() => {
    const root = wrap.current;
    if (!root) return;
    const rb = root.getBoundingClientRect();
    const box = (id: string) => {
      const el = root.querySelector<HTMLElement>(`[data-pid="${id}"]`);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { x: (b.left - rb.left) / zoom, y: (b.top - rb.top) / zoom, w: b.width / zoom, h: b.height / zoom };
    };
    const out: Array<{ d: string; pending: boolean; key: string }> = [];
    // Parent → child elbows; when both parents are spouses, start from the couple's midpoint.
    const childParents = new Map<string, TreeEdge[]>();
    for (const e of edges) if (e.kind === "parent") childParents.set(e.to, [...(childParents.get(e.to) ?? []), e]);
    for (const [child, pes] of childParents) {
      const c = box(child);
      if (!c) continue;
      const ps = pes.map((e) => ({ e, b: box(e.from) })).filter((x) => x.b) as Array<{ e: TreeEdge; b: NonNullable<ReturnType<typeof box>> }>;
      if (!ps.length) continue;
      const pending = pes.some((e) => e.pending);
      let sx: number, sy: number;
      if (ps.length >= 2 && Math.abs(ps[0].b.y - ps[1].b.y) < 4) {
        const a = ps[0].b, b = ps[1].b;
        const left = a.x < b.x ? a : b;
        const right = a.x < b.x ? b : a;
        sx = (left.x + left.w + right.x) / 2;
        sy = left.y + left.h / 2;
      } else {
        sx = ps[0].b.x + ps[0].b.w / 2;
        sy = ps[0].b.y + ps[0].b.h;
      }
      const ex = c.x + c.w / 2;
      const ey = c.y;
      const my = ey - 18;
      out.push({ key: `p${child}`, pending, d: `M${sx},${sy} V${my} H${ex} V${ey}` });
    }
    for (const e of edges) {
      if (e.kind !== "spouse") continue;
      const a = box(e.from), b = box(e.to);
      if (!a || !b || Math.abs(a.y - b.y) > 4) continue;
      const left = a.x < b.x ? a : b;
      const right = a.x < b.x ? b : a;
      out.push({ key: `s${e.rel.id}`, pending: e.pending, d: `M${left.x + left.w},${left.y + left.h / 2} H${right.x}` });
    }
    setLines(out);
    setSize({ w: root.scrollWidth / 1, h: root.scrollHeight / 1 });
  }, [edges, zoom]);

  const centered = useRef(false);
  useLayoutEffect(() => {
    measure();
    if (!centered.current && wrap.current) {
      centered.current = true;
      wrap.current.querySelector<HTMLElement>(`[data-pid="${meId}"]`)?.scrollIntoView({ block: "nearest", inline: "center" });
    }
    const ro = new ResizeObserver(measure);
    if (wrap.current) ro.observe(wrap.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure, rows, meId]);

  const minGen = gens[0] ?? 0;
  return (
    <div className="max-h-[70dvh] overflow-auto">
      <div style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }} className="transition-transform">
        <div ref={wrap} className="relative min-w-max px-4 pb-8 pt-16 sm:px-6">
          <svg className="pointer-events-none absolute inset-0" width={size.w} height={size.h} aria-hidden>
            {lines.map((l) => (
              <path
                key={l.key}
                d={l.d}
                fill="none"
                stroke={l.pending ? "var(--primary)" : "var(--teal)"}
                strokeOpacity={l.pending ? 0.8 : 0.65}
                strokeWidth={2.5}
                strokeDasharray={l.pending ? "6 5" : undefined}
                strokeLinejoin="round"
              />
            ))}
          </svg>
          <div className="relative flex flex-col gap-12">
            {rows.map((row, i) => (
              <section key={gens[i]} aria-label={`${t("generation", { n: gens[i] - minGen + 1 })} — ${t(genLabelKey(gens[i]))}`} className="flex items-center gap-5">
                <div className="sticky start-0 z-[1] hidden w-36 shrink-0 rounded-xl bg-surface-2/90 px-3 py-2 backdrop-blur md:block">
                  <p className="text-sm font-bold text-ink">{t("generation", { n: gens[i] - minGen + 1 })}</p>
                  <p className="text-xs text-ink-2">{t(genLabelKey(gens[i]))}</p>
                </div>
                <ul className="flex flex-1 items-center justify-center gap-4">
                  {row.map((n) => (
                    <li key={n.person.id}>
                      <PersonCard node={n} selected={selected === n.person.id} onSelect={() => onSelect(n.person.id)} w={w} viewer={viewer} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function PersonCard({ node, selected, onSelect, w, viewer }: { node: TreeNode; selected: boolean; onSelect: () => void; w: World; viewer: string }) {
  const tc = useTranslations("common");
  const label = node.status === "self" ? null : labelFor(w, viewer, node.person.id)?.label;
  return (
    <button
      type="button"
      data-pid={node.person.id}
      onClick={onSelect}
      aria-pressed={selected}
      className={cx(
        "flex w-44 items-center gap-2.5 rounded-2xl border bg-surface p-2.5 text-start shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md sm:w-52",
        node.status === "self" ? "border-primary/60 bg-primary/5 ring-2 ring-primary/30" : selected ? "border-teal ring-2 ring-teal/40" : "border-line",
        node.status === "local" || node.status === "invited" ? "border-dashed" : "",
      )}
    >
      <Avatar id={node.person.id} name={node.person.displayName} size={44} minor={node.person.isMinor} deceased={node.person.isDeceased} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold text-ink">{node.status === "self" ? tc("you") : node.person.displayName}</span>
        <span className="block truncate text-xs text-ink-2">{label ? <KinshipText label={label} /> : node.person.displayName}</span>
        <span className="mt-1 block">
          <StatusBadge status={node.status} />
        </span>
      </span>
    </button>
  );
}

function Inspector({ node, w, viewer, onAdd }: { node: TreeNode | null; w: World; viewer: string; onAdd: () => void }) {
  const t = useTranslations("tree");
  const tc = useTranslations("common");
  const href = useHref();
  const { person: me } = useMe();
  if (!node || !me)
    return (
      <Card className="hidden xl:block">
        <EmptyState icon={<UserRound className="size-7" />} title={t("viewProfile")} desc={t("shareNote")} />
      </Card>
    );
  const lf = node.status === "self" ? null : labelFor(w, viewer, node.person.id);
  const canInvite = !node.person.accountId && node.person.createdBy === viewer && !node.person.isMinor;
  return (
    <Card className="flex flex-col items-center text-center">
      <Avatar id={node.person.id} name={node.person.displayName} size={104} minor={node.person.isMinor} deceased={node.person.isDeceased} ring />
      <h2 className="mt-3 text-2xl font-extrabold">{node.person.displayName}</h2>
      {node.person.birthYear && <p className="text-sm text-ink-3">{tc("born", { year: node.person.birthYear })}</p>}
      <div className="mt-2">
        <StatusBadge status={node.status} />
      </div>
      {lf && (
        <div className="mt-4 w-full rounded-2xl bg-surface-2/60 p-3 text-start">
          <KinshipBlock label={lf.label} path={lf.path} me={me} />
        </div>
      )}
      <p className="mt-3 flex items-center gap-2 text-sm text-ink-2">
        <GitFork className="size-4" aria-hidden /> {t("branch")}: <b className="text-ink">{t(node.branch === "own" ? "all" : node.branch)}</b>
      </p>
      <div className="mt-5 flex w-full flex-col gap-2">
        <Link href={href(`/person/?id=${node.person.id}`)} className={LinkButtonClass("primary")}>
          <UserRound className="size-5" /> {t("viewProfile")}
        </Link>
        {canInvite ? (
          <Link href={href(`/person/?id=${node.person.id}#invite`)} className={LinkButtonClass("outline")}>
            <UserPlus className="size-5" /> {t("invite")}
          </Link>
        ) : (
          <Button variant="outline" icon={<Plus className="size-5" />} onClick={onAdd}>
            {t("addRelative")}
          </Button>
        )}
      </div>
    </Card>
  );
}

function TreeList({ w, me, nodes }: { w: World; me: string; nodes: TreeNode[] }) {
  const t = useTranslations("tree");
  const gens = [...new Set(nodes.map((n) => n.gen))].sort((a, b) => a - b);
  return (
    <div className="space-y-4">
      {gens.map((g, i) => (
        <Card key={g}>
          <h2 className="mb-1 font-bold">
            {t("generation", { n: i + 1 })} · <span className="text-ink-2">{t(genLabelKey(g))}</span>
          </h2>
          <ul className="divide-y divide-line">
            {nodes
              .filter((n) => n.gen === g)
              .map((n) => (
                <li key={n.person.id}>
                  <PersonRowLink person={n.person} status={n.status} label={n.status === "self" ? null : labelFor(w, me, n.person.id)?.label} />
                </li>
              ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
