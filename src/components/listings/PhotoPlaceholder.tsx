/**
 * A warm stand-in when a listing has no photo. It is deliberately patterned,
 * not a grey box, so a photo-less card still looks finished.
 */
export function PhotoPlaceholder({ className = "", label = "No photo yet" }: { className?: string; label?: string }) {
  return (
    <div
      className={`relative flex items-end overflow-hidden bg-[linear-gradient(150deg,var(--color-clay-soft),var(--color-accent-soft))] ${className}`}
    >
      <svg
        aria-hidden
        viewBox="0 0 960 420"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 h-full w-full opacity-70"
        fill="none"
      >
        <path d="M120 420V250a96 96 0 0 1 192 0v170" stroke="var(--color-clay)" strokeOpacity="0.18" strokeWidth="14" />
        <path d="M384 420V210a96 96 0 0 1 192 0v210" stroke="var(--color-accent)" strokeOpacity="0.3" strokeWidth="14" />
        <path d="M648 420V250a96 96 0 0 1 192 0v170" stroke="var(--color-brand)" strokeOpacity="0.1" strokeWidth="14" />
        <circle cx="838" cy="96" r="34" fill="var(--color-accent)" fillOpacity="0.24" />
      </svg>
      <p className="relative px-3 pb-2 text-[12px] font-medium text-clay">{label}</p>
    </div>
  );
}
