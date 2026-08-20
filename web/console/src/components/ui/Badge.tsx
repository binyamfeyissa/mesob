interface BadgeProps {
  label?: string;
  color?: "green" | "yellow" | "red" | "blue" | "gray" | "amber" | "purple" | "cyan" | "orange" | string;
  className?: string;
  children?: React.ReactNode;
  variant?: string;
}

const colorMap: Record<string, string> = {
  green: "bg-mesob-success/10 text-mesob-success",
  yellow: "bg-mesob-warning/10 text-mesob-warning",
  amber: "bg-amber-100 text-amber-800",
  orange: "bg-orange-100 text-orange-800",
  purple: "bg-purple-100 text-purple-800",
  cyan: "bg-cyan-100 text-cyan-800",
  red: "bg-mesob-danger/10 text-mesob-danger",
  blue: "bg-mesob-brand/10 text-mesob-brand",
  gray: "bg-mesob-textMuted/10 text-mesob-textMuted",
};

export function Badge({ label, color = "gray", className = "", children, variant }: BadgeProps) {
  const chosenColor = color || variant || "gray";
  const colorClass = colorMap[chosenColor] || colorMap.gray;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${colorClass} ${className}`}>
      {children || label}
    </span>
  );
}
