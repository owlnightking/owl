import { Button, DatePicker } from "@arco-design/web-react";

const RANGE_PLACEHOLDER = ["开始日期", "结束日期"];

interface ShortcutDef {
  label: string;
  /** 快捷区间天数（含当日）；今日为 1 */
  days: number;
}

const SHORTCUTS: ShortcutDef[] = [
  { label: "今日", days: 1 },
  { label: "7日", days: 7 },
  { label: "30日", days: 30 },
  { label: "60日", days: 60 },
];

function formatLocalDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function shortcutRange(days: number): string[] {
  const to = new Date();
  const from = new Date(to.getTime() - (days - 1) * 24 * 60 * 60 * 1000);
  return [formatLocalDate(from), formatLocalDate(to)];
}

/** RangePicker 回调可能是字符串数组，也可能是 dayjs 对象，统一归一成 YYYY-MM-DD */
function toDateString(value: unknown): string | undefined {
  if (typeof value === "string" && value) return value;
  if (value && typeof value === "object" && "format" in value) {
    return (value as { format: (pattern: string) => string }).format("YYYY-MM-DD");
  }
  return undefined;
}

function toRangeStrings(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  return values.map((item) => toDateString(item) ?? "").filter(Boolean);
}

interface DateRangeWithShortcutsProps {
  /** [起始日, 结束日]，YYYY-MM-DD */
  value: string[];
  onChange: (range: string[]) => void;
}

/**
 * 日期范围 + 快捷区间（今日 / 7日 / 30日 / 60日）公共组件。
 * 点击快捷按钮覆盖当前范围并高亮命中的区间；手选日期后快捷高亮自动消失。
 */
export function DateRangeWithShortcuts({ value, onChange }: DateRangeWithShortcutsProps) {
  const activeShortcut = SHORTCUTS.find(
    (shortcut) =>
      value.length === 2 && value[0] === shortcutRange(shortcut.days)[0] && value[1] === shortcutRange(shortcut.days)[1]
  );

  return (
    <div className="flex items-center gap-2">
      <DatePicker.RangePicker
        allowClear={false}
        format="YYYY-MM-DD"
        placeholder={RANGE_PLACEHOLDER}
        value={value}
        onChange={(values: unknown) => {
          const next = toRangeStrings(values);
          if (next.length === 2) onChange(next);
        }}
      />
      <div className="flex shrink-0 items-center gap-1">
        {SHORTCUTS.map((shortcut) => (
          <Button
            key={shortcut.label}
            size="small"
            type={activeShortcut?.label === shortcut.label ? "primary" : "secondary"}
            onClick={() => onChange(shortcutRange(shortcut.days))}
          >
            {shortcut.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
