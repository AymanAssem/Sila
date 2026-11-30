/** Two interlocking rings (cobalt + teal), recreated as SVG from the brand pack. */
export function LogoMark({ size = 36, mono = false, title }: { size?: number; mono?: boolean; title?: string }) {
  const id = `lg${size}${mono ? "m" : ""}`;
  return (
    <svg
      width={size}
      height={size * 0.72}
      viewBox="0 0 100 72"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      className="shrink-0"
    >
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={mono ? "currentColor" : "#1458DB"} />
          <stop offset="1" stopColor={mono ? "currentColor" : "#2F6BF0"} />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={mono ? "currentColor" : "#12B8AD"} />
          <stop offset="1" stopColor={mono ? "currentColor" : "#19D3B8"} />
        </linearGradient>
      </defs>
      {/* back half of the teal ring */}
      <path d="M62 10a26 26 0 1 1 0 52a26 26 0 1 1 0-52" fill="none" stroke={`url(#${id}b)`} strokeWidth="11" />
      {/* blue ring */}
      <circle cx="36" cy="36" r="26" fill="none" stroke={`url(#${id}a)`} strokeWidth="11" />
      {/* teal ring passing over the blue one at the top crossing → interlocked */}
      <path d="M40.2 15.3A26 26 0 0 1 62 10" fill="none" stroke={`url(#${id}b)`} strokeWidth="11" strokeLinecap="butt" />
    </svg>
  );
}

export function Wordmark({ light = false, size = "md" }: { light?: boolean; size?: "sm" | "md" | "lg" }) {
  const text = size === "lg" ? "text-3xl" : size === "sm" ? "text-lg" : "text-xl";
  return (
    <span className={`inline-flex items-center gap-2 font-extrabold tracking-tight ${text} ${light ? "text-white" : "text-deep"}`} dir="ltr">
      <LogoMark size={size === "lg" ? 52 : size === "sm" ? 28 : 38} />
      <span>SILA</span>
      <span aria-hidden className="opacity-60">|</span>
      <span lang="ar" style={{ fontFamily: "Cairo, sans-serif" }}>
        صِلَة
      </span>
    </span>
  );
}
