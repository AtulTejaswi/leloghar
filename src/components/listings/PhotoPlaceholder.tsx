import { Icon } from "@/components/ui";

/** Neutral stand-in when a listing has no photo: an outline house and plain words. */
export function PhotoPlaceholder({ className = "", label = "No photo yet" }: { className?: string; label?: string }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-2 bg-well text-ink-faint ${className}`}>
      <Icon name="house" size={20} />
      <p className="text-[12px] font-medium">{label}</p>
    </div>
  );
}
