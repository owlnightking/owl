const WEEKEND_SUNDAY = 0;
const SATURDAY_INDEX = 6;

/**
 * 生成月度表时计算工作日：默认周一至周五为工作日，工作日历例外表（key=YYYY-MM-DD）覆盖。
 * 纯函数放 domain，application 与测试直接调用。
 */
export function countWorkDays(year: number, month: number, exceptions: Map<string, boolean>): number {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  let workDays = 0;
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(Date.UTC(year, month - 1, day));
    const key = date.toISOString().slice(0, 10);
    const weekday = date.getUTCDay();
    const isDefaultWorkday = weekday !== WEEKEND_SUNDAY && weekday !== SATURDAY_INDEX;
    const isWorkday = exceptions.get(key) ?? isDefaultWorkday;
    if (isWorkday) workDays += 1;
  }
  return workDays;
}
