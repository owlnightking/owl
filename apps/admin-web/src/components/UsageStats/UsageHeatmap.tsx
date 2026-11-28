import type { UsageHeatmapCell } from "@owl/shared";

// 强度分档对应 Tailwind 蓝色系（完整类名字符串，保证 JIT 能扫到）
const HEAT_LEVEL_CLASSES = [
  "bg-blue-50",
  "bg-blue-100",
  "bg-blue-200",
  "bg-blue-300",
  "bg-blue-400",
  "bg-blue-500",
  "bg-blue-600",
];

const LEVEL_EMPTY_CLASS = "bg-gray-100";

// 按中文习惯周一打头，周日收尾（dayOfWeek 与 JS Date.getDay 一致：0=周日）
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const WEEKDAY_LABELS: Record<number, string> = {
  0: "周日",
  1: "周一",
  2: "周二",
  3: "周三",
  4: "周四",
  5: "周五",
  6: "周六",
};

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

function heatLevel(count: number, max: number): string {
  if (count <= 0 || max <= 0) return LEVEL_EMPTY_CLASS;
  const ratio = count / max;
  const level = Math.min(Math.floor(ratio * HEAT_LEVEL_CLASSES.length), HEAT_LEVEL_CLASSES.length - 1);
  return HEAT_LEVEL_CLASSES[level];
}

interface UsageHeatmapProps {
  cells: UsageHeatmapCell[];
}

/** 时间热力图：行=星期，列=小时，颜色深浅=访问次数 */
export function UsageHeatmap({ cells }: UsageHeatmapProps) {
  const lookup = new Map(cells.map((cell) => [`${cell.dayOfWeek}-${cell.hour}`, cell.count]));
  const max = cells.reduce((peak, cell) => Math.max(peak, cell.count), 0);

  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex items-center gap-1">
        <span className="w-8 shrink-0" />
        {HOURS.map((hour) => (
          <span key={hour} className="flex-1 text-center text-[10px] text-gray-400">
            {hour % 3 === 0 ? hour : ""}
          </span>
        ))}
      </div>
      {WEEKDAY_ORDER.map((day) => (
        <div key={day} className="flex items-center gap-1">
          <span className="w-8 shrink-0 text-xs text-gray-500">{WEEKDAY_LABELS[day]}</span>
          {HOURS.map((hour) => {
            const count = lookup.get(`${day}-${hour}`) ?? 0;
            return (
              <div
                key={hour}
                title={`${WEEKDAY_LABELS[day]} ${hour}:00 · ${count} 次`}
                className={`h-5 min-w-0 flex-1 rounded-sm ${heatLevel(count, max)}`}
              />
            );
          })}
        </div>
      ))}
      <div className="flex items-center gap-2 pl-9 text-xs text-gray-400">
        <span>少</span>
        {HEAT_LEVEL_CLASSES.map((className) => (
          <div key={className} className={`h-3 w-3 rounded-sm ${className}`} />
        ))}
        <span>多</span>
      </div>
    </div>
  );
}
