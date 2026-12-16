import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bath,
  BedDouble,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Compass,
  Eye,
  Flag,
  Heart,
  House,
  Image as ImageIcon,
  ImagePlus,
  Inbox,
  Layers,
  LayoutGrid,
  List,
  ListChecks,
  MapPin,
  Maximize,
  Menu as MenuIcon,
  Pencil,
  Phone,
  Plus,
  Ruler,
  Search,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Sofa,
  Star,
  Trash2,
  X,
} from "lucide-react";

/**
 * One wrapper around lucide-react (SRS 6.2, plan Phase 1).
 * Pages import icons from here only: 16 or 20 px, stroke 1.75, outline style.
 */
const icons = {
  "arrow-left": ArrowLeft,
  "arrow-right": ArrowRight,
  "arrow-up-right": ArrowUpRight,
  bath: Bath,
  bed: BedDouble,
  building: Building2,
  calendar: CalendarClock,
  check: Check,
  "check-circle": CheckCircle2,
  "chevron-down": ChevronDown,
  clock: Clock3,
  compass: Compass,
  eye: Eye,
  flag: Flag,
  heart: Heart,
  grid: LayoutGrid,
  house: House,
  photo: ImageIcon,
  "image-plus": ImagePlus,
  inbox: Inbox,
  layers: Layers,
  list: List,
  "list-checks": ListChecks,
  "map-pin": MapPin,
  maximize: Maximize,
  menu: MenuIcon,
  pencil: Pencil,
  phone: Phone,
  plus: Plus,
  ruler: Ruler,
  search: Search,
  share: Share2,
  shield: ShieldCheck,
  sliders: SlidersHorizontal,
  sofa: Sofa,
  star: Star,
  trash: Trash2,
  close: X,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof icons;

export function Icon({
  name,
  size = 20,
  className = "",
  label,
  filled = false,
}: {
  name: IconName;
  size?: 16 | 20;
  className?: string;
  /** When set, the icon is announced with this label. Otherwise it is hidden from readers. */
  label?: string;
  /** Solid fill for the saved-heart state only. */
  filled?: boolean;
}) {
  const Glyph = icons[name];
  return (
    <Glyph
      size={size}
      strokeWidth={1.75}
      className={`shrink-0 ${className}`}
      aria-hidden={label ? undefined : true}
      role={label ? "img" : undefined}
      aria-label={label}
      fill={filled ? "currentColor" : "none"}
    />
  );
}
