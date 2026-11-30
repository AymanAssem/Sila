"use client";
import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { Baby, CheckCircle2, Clock, Lock, Send, UserRound, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { NodeStatus } from "@/lib/demo/logic";

export function cx(...c: Array<string | false | null | undefined>) {
  return c.filter(Boolean).join(" ");
}

// ---------------------------------------------------------------- Button

type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "teal" | "dangerSoft";
const VARIANT: Record<Variant, string> = {
  primary: "bg-primary text-white hover:bg-primary-strong shadow-sm shadow-primary/20",
  secondary: "bg-surface-2 text-ink hover:bg-line",
  outline: "border border-line bg-surface text-ink hover:bg-surface-2",
  ghost: "text-ink-2 hover:bg-surface-2",
  danger: "bg-danger text-white hover:opacity-90",
  dangerSoft: "bg-danger-bg text-danger hover:opacity-90",
  teal: "bg-teal text-white hover:opacity-90",
};

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg"; icon?: ReactNode }
>(function Button({ variant = "primary", size = "md", icon, className, children, type = "button", ...rest }, ref) {
  const sz = size === "sm" ? "min-h-9 px-3 text-sm" : size === "lg" ? "min-h-13 px-6 text-base" : "min-h-11 px-4 text-[15px]";
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        sz,
        VARIANT[variant],
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
});

export function LinkButtonClass(variant: Variant = "primary", size: "sm" | "md" | "lg" = "md") {
  const sz = size === "sm" ? "min-h-9 px-3 text-sm" : size === "lg" ? "min-h-13 px-6 text-base" : "min-h-11 px-4 text-[15px]";
  return cx("inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors", sz, VARIANT[variant]);
}

// ---------------------------------------------------------------- Card

export function Card({ className, children, as: As = "section", ...rest }: { className?: string; children: ReactNode; as?: "section" | "div" | "article" | "li" } & Record<string, unknown>) {
  return (
    <As className={cx("rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_2px_rgba(8,57,86,0.04),0_8px_24px_-12px_rgba(8,57,86,0.12)] sm:p-5", className)} {...rest}>
      {children}
    </As>
  );
}

export function CardHeader({ icon, title, desc, action }: { icon?: ReactNode; title: ReactNode; desc?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      {icon && <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint/60 text-teal dark:bg-mint">{icon}</div>}
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-bold leading-tight text-ink">{title}</h2>
        {desc && <p className="mt-0.5 text-sm text-ink-2">{desc}</p>}
      </div>
      {action}
    </div>
  );
}

// ---------------------------------------------------------------- Badges

export function Badge({ tone = "neutral", children, icon }: { tone?: "neutral" | "success" | "warning" | "primary" | "danger" | "teal"; children: ReactNode; icon?: ReactNode }) {
  const tones = {
    neutral: "bg-surface-2 text-ink-2",
    success: "bg-success-bg text-success",
    warning: "bg-warning-bg text-warning",
    primary: "bg-primary/10 text-primary",
    danger: "bg-danger-bg text-danger",
    teal: "bg-mint/60 text-deep dark:bg-mint dark:text-teal",
  };
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", tones[tone])}>
      {icon}
      {children}
    </span>
  );
}

/** Never status by colour alone: icon + text (design README §5). */
export function StatusBadge({ status }: { status: NodeStatus | "declined" }) {
  const t = useTranslations("status");
  switch (status) {
    case "confirmed":
      return <Badge tone="success" icon={<CheckCircle2 className="size-3.5" aria-hidden />}>{t("confirmed")}</Badge>;
    case "pending":
      return <Badge tone="warning" icon={<Clock className="size-3.5" aria-hidden />}>{t("pending")}</Badge>;
    case "invited":
      return <Badge tone="primary" icon={<Send className="size-3.5 flip-rtl" aria-hidden />}>{t("invited")}</Badge>;
    case "local":
      return <Badge tone="neutral" icon={<Lock className="size-3.5" aria-hidden />}>{t("local")}</Badge>;
    case "self":
      return <Badge tone="teal" icon={<UserRound className="size-3.5" aria-hidden />}>{t("self")}</Badge>;
    case "declined":
      return <Badge tone="danger">{t("declined")}</Badge>;
  }
}

// ---------------------------------------------------------------- Avatar

const GRADIENTS = [
  "from-[#1458DB] to-[#12B8AD]",
  "from-[#12B8AD] to-[#7FE3CF]",
  "from-[#083956] to-[#1458DB]",
  "from-[#3A7BFF] to-[#8FB4FF]",
  "from-[#0E8F87] to-[#12B8AD]",
  "from-[#5B5FEF] to-[#1458DB]",
];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

export function Avatar({
  name,
  id,
  size = 44,
  minor,
  deceased,
  ring,
}: {
  name: string | null;
  id: string;
  size?: number;
  minor?: boolean;
  deceased?: boolean;
  ring?: boolean;
}) {
  const g = GRADIENTS[hash(id) % GRADIENTS.length];
  return (
    <span
      aria-hidden
      className={cx(
        "inline-grid shrink-0 place-items-center rounded-full bg-gradient-to-br font-bold text-white select-none",
        g,
        deceased && "grayscale",
        ring && "ring-4 ring-primary/25",
      )}
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.36) }}
    >
      {minor ? <Baby style={{ width: size * 0.5, height: size * 0.5 }} /> : name ? initials(name) : <UserRound style={{ width: size * 0.5, height: size * 0.5 }} />}
    </span>
  );
}

// ---------------------------------------------------------------- Form fields

export function Field({ label, hint, error, children, htmlFor }: { label: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-ink">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-ink-3">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

const inputCls =
  "min-h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-[16px] text-ink placeholder:text-ink-3 focus:border-primary focus:outline-none focus:ring-3 focus:ring-primary/20";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cx(inputCls, className)} {...rest} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cx(inputCls, "min-h-28 py-3", className)} {...rest} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...rest }, ref) {
  return (
    <select ref={ref} className={cx(inputCls, "appearance-auto", className)} {...rest}>
      {children}
    </select>
  );
});

export function Toggle({ checked, onChange, label, desc }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; desc?: ReactNode }) {
  const id = useId();
  return (
    <div className="flex items-center gap-3 rounded-xl bg-surface-2/60 px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="block text-sm font-semibold text-ink">
          {label}
        </label>
        {desc && <p className="text-xs text-ink-2">{desc}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx("relative h-7 w-12 shrink-0 rounded-full transition-colors", checked ? "bg-teal" : "bg-line")}
      >
        <span
          className={cx(
            "absolute top-0.5 size-6 rounded-full bg-white shadow transition-all",
            checked ? "start-[1.375rem]" : "start-0.5",
          )}
        />
      </button>
    </div>
  );
}

/** Segmented control / chip group (radio semantics). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: ReactNode; icon?: ReactNode }>;
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cx("inline-flex flex-wrap gap-1 rounded-xl border border-line bg-surface p-1", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition-colors",
            value === o.value ? "bg-primary text-white" : "text-ink-2 hover:bg-surface-2",
          )}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chip({ selected, onClick, children, icon }: { selected?: boolean; onClick?: () => void; children: ReactNode; icon?: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cx(
        "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors",
        selected ? "border-primary bg-primary text-white" : "border-line bg-surface text-ink-2 hover:bg-surface-2",
      )}
    >
      {icon}
      {children}
    </button>
  );
}

// ---------------------------------------------------------------- Empty / loading

export function EmptyState({ icon, title, desc, action }: { icon?: ReactNode; title: ReactNode; desc?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
      {icon && <div className="grid size-14 place-items-center rounded-2xl bg-mint/60 text-teal dark:bg-mint">{icon}</div>}
      <p className="text-base font-bold text-ink">{title}</p>
      {desc && <p className="max-w-sm text-sm text-ink-2">{desc}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-xl bg-surface-2", className)} />;
}

export function PageLoading() {
  const t = useTranslations("common");
  return (
    <div className="space-y-3 p-4" aria-busy="true" aria-live="polite">
      <span className="sr-only">{t("loading")}</span>
      <Skeleton className="h-10 w-1/2" />
      <Skeleton className="h-28" />
      <Skeleton className="h-28" />
    </div>
  );
}

// ---------------------------------------------------------------- Dialog (native <dialog>)

export function Dialog({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const t = useTranslations("common");
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cx(
        "m-auto w-[calc(100%-2rem)] rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-deep/50 backdrop:backdrop-blur-[2px]",
        wide ? "max-w-2xl" : "max-w-lg",
      )}
    >
      {open && (
        <div className="max-h-[85dvh] overflow-y-auto p-5">
          <div className="mb-4 flex items-center gap-3">
            <h2 className="flex-1 text-lg font-bold">{title}</h2>
            <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-xl text-ink-2 hover:bg-surface-2" aria-label={t("close")}>
              <X className="size-5" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function PageHeader({ title, subtitle, actions, icon }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end gap-3">
      {icon && <div className="grid size-12 place-items-center rounded-2xl bg-mint/60 text-teal dark:bg-mint">{icon}</div>}
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Notice({ icon, children, tone = "teal" }: { icon?: ReactNode; children: ReactNode; tone?: "teal" | "warning" | "danger" | "primary" }) {
  const tones = {
    teal: "bg-mint/50 text-deep dark:bg-mint dark:text-ink",
    warning: "bg-warning-bg text-warning",
    danger: "bg-danger-bg text-danger",
    primary: "bg-primary/10 text-ink",
  };
  return (
    <div className={cx("flex items-start gap-3 rounded-2xl px-4 py-3 text-sm font-medium", tones[tone])}>
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
