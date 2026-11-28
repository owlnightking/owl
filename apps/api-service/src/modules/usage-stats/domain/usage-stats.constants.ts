// 使用统计领域常量（阈值集中定义，避免散落裸数字）

/** 概览默认统计窗口（天） */
export const DEFAULT_OVERVIEW_RANGE_DAYS = 30;

// 单次上报停留时长上限（毫秒，一天）
export const MAX_PAGEVIEW_DURATION_MS = 24 * 60 * 60 * 1000;

/** 概览 TopN 榜单条数 */
export const USAGE_TOP_LIMIT = 10;

/** 日期查询参数格式 YYYY-MM-DD */
export const USAGE_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
