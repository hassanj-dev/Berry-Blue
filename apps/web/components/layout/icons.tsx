import {
  BookOpen,
  CircleHelp,
  FileText,
  Flame,
  Heart,
  House,
  Info,
  LayoutGrid,
  Mail,
  Moon,
  Newspaper,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  ThumbsUp,
  Users,
  type LucideIcon,
} from "lucide-react";

export type IconName =
  | "home"
  | "grid"
  | "search"
  | "heart"
  | "sun"
  | "moon"
  | "flame"
  | "sparkles"
  | "info"
  | "mail"
  | "news"
  | "book"
  | "help"
  | "shield"
  | "file"
  | "users";

const icons: Record<IconName, LucideIcon> = {
  home: House,
  grid: LayoutGrid,
  search: Search,
  heart: Heart,
  sun: Sun,
  moon: Moon,
  flame: Flame,
  sparkles: Sparkles,
  info: Info,
  mail: Mail,
  news: Newspaper,
  book: BookOpen,
  help: CircleHelp,
  shield: ShieldCheck,
  file: FileText,
  users: Users,
};

type IconProps = { name: IconName; size?: number; filled?: boolean; strokeWidth?: number };

export function Icon({ name, size = 20, filled = false, strokeWidth = 1.5 }: IconProps) {
  const Component = icons[name];
  return (
    <Component
      size={size}
      strokeWidth={strokeWidth}
      fill={filled ? "currentColor" : "none"}
      aria-hidden="true"
    />
  );
}

export function NavIcon({ name }: { name: IconName }) {
  return <Icon name={name} />;
}

export function PlayIcon({ size = 16 }: { size?: number }) {
  return <Play size={size} strokeWidth={1.5} fill="currentColor" aria-hidden="true" />;
}

export function ThumbIcon({ size = 16 }: { size?: number }) {
  return <ThumbsUp size={size} strokeWidth={1.5} fill="currentColor" aria-hidden="true" />;
}
