interface BadgeProps {
  label: string;
  color?: "green" | "yellow" | "red" | "blue" | "gray";
}

const colorMap = {
  green: "bg-mesob-success/10 text-mesob-success",
  yellow: "bg-mesob-warning/10 text-mesob-warning",
  red: "bg-mesob-danger/10 text-mesob-danger",
  blue: "bg-mesob-brand/10 text-mesob-brand",
  gray: "bg-mesob-textMuted/10 text-mesob-textMuted",
};

export function Badge({ label, color = "gray" }: BadgeProps) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${colorMap[color]}`}>
      {label}
    </span>
  );
}
