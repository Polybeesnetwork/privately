import {
  Combine,
  Scissors,
  LayoutGrid,
  FileImage,
  Images,
  Minimize2,
  Stamp,
  LockKeyhole,
  LockKeyholeOpen,
  type LucideIcon,
} from "lucide-react";

const icons: Record<string, LucideIcon> = {
  merge: Combine,
  split: Scissors,
  organize: LayoutGrid,
  image: FileImage,
  images: Images,
  compress: Minimize2,
  watermark: Stamp,
  lock: LockKeyhole,
  unlock: LockKeyholeOpen,
};

export function ToolIcon({ name, size = 22, strokeWidth = 1.8, className }: {
  name: string;
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  const Icon = icons[name] ?? LayoutGrid;
  return <Icon size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" />;
}
