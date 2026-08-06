interface KPICardProps {
  title: string;
  value: string | number;
  suffix?: string;
  trend?: "up" | "down" | "neutral";
  trendValue?: string;
  contextMessage?: string;
  isLoading?: boolean;
}

export function KPICard({ title, value, suffix, trend, trendValue, contextMessage, isLoading }: KPICardProps) {
  const isPositive = trend === "up";
  const isNegative = trend === "down";

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl shadow-sm p-6 border border-slate-200">
        <div className="flex justify-between items-start mb-4">
          <div className="h-4 w-24 bg-slate-200 animate-pulse rounded" />
        </div>
        <div className="h-8 w-32 bg-slate-200 animate-pulse rounded mb-2" />
        <div className="h-3 w-40 bg-slate-100 animate-pulse rounded" />
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm p-6 border border-slate-200 flex flex-col justify-between hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start mb-4">
        <p className="text-sm font-semibold text-slate-500 uppercase tracking-wider">{title}</p>
        
        {trend && trendValue && (
          <div
            className={`px-2 py-0.5 rounded-md text-xs font-bold ${
              isPositive
                ? "bg-green-100 text-green-700"
                : isNegative
                ? "bg-red-100 text-red-700"
                : "bg-amber-100 text-amber-700"
            }`}
          >
            {isPositive ? "+" : isNegative ? "-" : ""}{trendValue}
          </div>
        )}
      </div>

      <div>
        <p className="text-3xl leading-none font-bold text-slate-900 mb-1.5 flex items-baseline gap-1">
          {value}
          {suffix && <span className="text-sm font-semibold text-slate-500">{suffix}</span>}
        </p>

        {contextMessage && (
          <p className="text-xs font-medium text-slate-400">
            {contextMessage}
          </p>
        )}
      </div>
    </div>
  );
}
