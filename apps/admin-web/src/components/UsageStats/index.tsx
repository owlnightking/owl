import { useCallback, useEffect, useState } from "react";
import { Button, Card, Cascader, Empty, Grid, Spin, Statistic, Tooltip } from "@arco-design/web-react";
import { IconRefresh } from "@arco-design/web-react/icon";
import {
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart,
  Bar,
  type YAxisTickContentProps,
} from "recharts";
import colors from "tailwindcss/colors";
import { USAGE_APPS, type UsageOverviewResult } from "@owl/shared";
import { fetchUsageOverview } from "../../api/usage-stats";
import { DateRangeWithShortcuts } from "../DateRangeWithShortcuts";
import { UsageHeatmap } from "./UsageHeatmap";

const { Row, Col } = Grid;

const APP_LABELS: Record<string, string> = Object.fromEntries(USAGE_APPS.map((item) => [item.app, item.label]));

// 横柱图轴标签（头像 + 人名 + 别名）占位尺寸与行高
const USER_TICK_LABEL_WIDTH = 180;
const DWELL_TICK_LABEL_WIDTH = 160;
const USAGE_TICK_ROW_HEIGHT = 30;
const USAGE_BAR_SIZE = 10;
const HALF_CARD_BAR_SIZE = 16;
const CHART_TICK_FONT_SIZE = 11;
/** 使用TOP / 页面停留 两榜固定为 Top10 行高，保证左右卡片等高 */
const TOP_LIST_CHART_HEIGHT = 10 * USAGE_TICK_ROW_HEIGHT + 48;

interface UsageAxisRow {
  name: string;
  nickname: string | null;
  avatar72: string | null;
  page?: string;
  /** 悬浮补充信息（如累计停留） */
  hint?: string;
}

function displayName(row: { name: string; nickname?: string | null }): string {
  return row.nickname && row.nickname !== row.name ? `${row.name}（${row.nickname}）` : row.name;
}

/**
 * 横柱图 Y 轴刻度：圆形飞书头像 + 人名（别名，停留榜附页面名）。
 * 用原生 SVG 元素渲染，避免 foreignObject 的 HTML 命名空间类型问题；
 * left 夹到 0 防止头像被 SVG 视口裁掉。
 */
function renderUsageAxisTick(rows: Map<string, UsageAxisRow>, labelWidth: number, idPrefix: string) {
  return function UsageAxisTick(props: YAxisTickContentProps) {
    const row = rows.get(String(props.payload.value));
    if (!row) return null;
    const x = Number(props.x);
    const y = Number(props.y);
    const left = Math.max(0, x - labelWidth);
    const clipId = `${idPrefix}-avatar-${props.index}`;
    return (
      <g>
        <defs>
          <clipPath id={clipId} clipPathUnits="objectBoundingBox">
            <circle cx="0.5" cy="0.5" r="0.5" />
          </clipPath>
        </defs>
        {row.avatar72 ? (
          <image
            href={row.avatar72}
            x={left}
            y={y - 11}
            width={22}
            height={22}
            preserveAspectRatio="xMidYMid slice"
            clipPath={`url(#${clipId})`}
          />
        ) : (
          <g>
            <circle cx={left + 11} cy={y} r={11} className="fill-gray-200" />
            <text x={left + 11} y={y + 4} textAnchor="middle" className="fill-gray-500 text-xs">
              {row.name.charAt(0)}
            </text>
          </g>
        )}
        <text x={left + 28} y={y + 4} className="fill-gray-700 text-xs">
          {displayName(row)}
          {row.page ? (
            <tspan className="fill-gray-400" dx="6">
              {row.page}
            </tspan>
          ) : null}
        </text>
      </g>
    );
  };
}

/**
 * 页面停留榜 Y 轴：只展示页面路径，不展示人名 / 头像。
 * key 仍为 人×页面（保证条目唯一），文案仅取 page。
 */
function renderPageOnlyAxisTick(rows: Map<string, UsageAxisRow>, labelWidth: number) {
  return function PageOnlyAxisTick(props: YAxisTickContentProps) {
    const row = rows.get(String(props.payload.value));
    if (!row?.page) return null;
    const x = Number(props.x);
    const y = Number(props.y);
    const left = Math.max(0, x - labelWidth);
    return (
      <text x={left} y={y + 4} className="fill-gray-700 text-xs">
        {row.page}
      </text>
    );
  };
}

interface UsageFilters {
  app?: string;
  module?: string;
  page?: string;
}

function formatLocalDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function defaultRange(): string[] {
  const to = new Date();
  const from = new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);
  return [formatLocalDate(from), formatLocalDate(to)];
}

function formatDuration(ms: number): string {
  if (ms <= 0) return "0s";
  const totalSeconds = Math.round(ms / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return seconds > 0 ? `${minutes}m${seconds}s` : `${minutes}m`;
}

function SummaryCard({ title, value, suffix }: { title: string; value: number | string; suffix?: string }) {
  return (
    <Card bordered>
      <Statistic title={title} value={value} suffix={suffix} />
    </Card>
  );
}

/**
 * 系统使用统计面板（公共展示组件）：
 * 级联筛选（业务模块 → 模块 → 页面）+ 日期范围与快捷区间，
 * 覆盖指标卡、时段热力图、使用/停留榜单、高频页面/操作与每日趋势。
 */
export function UsageStats() {
  const [filters, setFilters] = useState<UsageFilters>({});
  const [range, setRange] = useState<string[]>(() => defaultRange());
  const [data, setData] = useState<UsageOverviewResult | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [from, to] = range;
      const result = await fetchUsageOverview({
        app: filters.app,
        module: filters.module,
        page: filters.page,
        from,
        to,
      });
      setData(result);
    } finally {
      setLoading(false);
    }
  }, [filters, range]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCascaderChange = (value: (string | string[])[]) => {
    // 单选模式下每层是 string；类型联合为兼容多选重载，逐层取末级字符串
    const path = value
      .map((item) => (Array.isArray(item) ? item[item.length - 1] : item))
      .filter((item): item is string => Boolean(item));
    setFilters({ app: path[0], module: path[1], page: path[2] });
  };

  const handleReset = () => {
    setFilters({});
    setRange(defaultRange());
  };

  const trendData = data?.dailyTrend ?? [];
  const topPages = (data?.topPages ?? []).map((item) => ({ name: item.key, count: item.count }));
  const topActions = (data?.topActions ?? []).map((item) => ({ name: item.key, count: item.count }));
  const topUsers = data?.topUsers ?? [];
  const topDwell = data?.topDwell ?? [];
  const summary = data?.summary;

  const cascaderOptions = (data?.dimensionTree ?? []).map((appNode) => ({
    value: appNode.app,
    label: APP_LABELS[appNode.app] ?? appNode.app,
    children: appNode.modules.map((moduleNode) => ({
      value: moduleNode.module,
      label: moduleNode.module,
      children: moduleNode.pages.map((page) => ({ value: page, label: page })),
    })),
  }));
  const cascaderValue = [filters.app, filters.module, filters.page].filter((item): item is string => Boolean(item));

  const userRowMap = new Map<string, UsageAxisRow>(
    topUsers.map((user) => [
      String(user.userId),
      {
        name: user.name,
        nickname: user.nickname,
        avatar72: user.avatar72,
        hint: `停留 ${formatDuration(user.durationMs)}`,
      },
    ])
  );
  const userBarData = topUsers.map((user) => ({ key: String(user.userId), value: user.pageviews }));
  const dwellRowMap = new Map<string, UsageAxisRow>(
    topDwell.map((item) => [
      `${item.userId}|${item.page}`,
      { name: item.name, nickname: item.nickname, avatar72: item.avatar72, page: item.page },
    ])
  );
  const dwellBarData = topDwell.map((item) => ({
    key: `${item.userId}|${item.page}`,
    value: item.durationMs,
  }));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">使用统计</h1>
      </div>

      {/* 级联筛选（业务模块 → 模块 → 页面）+ 日期范围快捷区间，改动即时生效 */}
      <div className="flex items-center justify-between gap-3">
        <Cascader
          style={{ width: 360 }}
          placeholder="业务模块 / 模块 / 页面"
          allowClear
          changeOnSelect
          value={cascaderValue}
          options={cascaderOptions}
          onChange={(value: (string | string[])[]) => handleCascaderChange(value)}
        />
        <div className="flex items-center gap-2">
          <DateRangeWithShortcuts value={range} onChange={setRange} />
          <Tooltip content="重置">
            <Button icon={<IconRefresh />} onClick={handleReset} />
          </Tooltip>
        </div>
      </div>

      <Spin dot loading={loading}>
        {!data || !summary ? (
          <div className="flex h-40 items-center justify-center">
            <Empty description="暂无统计数据" />
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <Row gutter={[16, 16]}>
              <Col span={6}>
                <SummaryCard title="活跃用户" value={summary.activeUsers} suffix="人" />
              </Col>
              <Col span={6}>
                <SummaryCard title="页面访问" value={summary.pageviews} suffix="次" />
              </Col>
              <Col span={6}>
                <SummaryCard title="平均停留" value={formatDuration(summary.avgDurationMs)} />
              </Col>
              <Col span={6}>
                <SummaryCard title="操作次数" value={summary.actions} suffix="次" />
              </Col>
            </Row>

            {/* 热力图独占一行，格子随卡片宽度拉伸 */}
            <Card bordered title="使用时段热力图（星期 × 小时）">
              <UsageHeatmap cells={data.heatmap} />
            </Card>

            {/* 使用TOP | 页面停留：固定 Top10 图高，两栏等高 */}
            <Row gutter={[16, 16]}>
              <Col span={12} className="h-full">
                <Card bordered className="h-full" title="使用TOP">
                  {topUsers.length === 0 ? (
                    <div className="flex items-center justify-center" style={{ height: TOP_LIST_CHART_HEIGHT }}>
                      <Empty description="所选范围内暂无使用记录" />
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={TOP_LIST_CHART_HEIGHT}>
                      <BarChart data={userBarData} layout="vertical" margin={{ top: 8, right: 56, bottom: 8, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis type="number" allowDecimals={false} tick={{ fontSize: CHART_TICK_FONT_SIZE }} />
                        <YAxis
                          type="category"
                          dataKey="key"
                          width={USER_TICK_LABEL_WIDTH}
                          tickLine={false}
                          tick={renderUsageAxisTick(userRowMap, USER_TICK_LABEL_WIDTH, "usage-u")}
                        />
                        <ChartTooltip
                          labelFormatter={(label: unknown) => {
                            const row = userRowMap.get(String(label));
                            if (!row) return String(label);
                            const title = displayName(row);
                            return row.hint ? `${title}（${row.hint}）` : title;
                          }}
                        />
                        <Bar
                          dataKey="value"
                          name="访问次数"
                          fill={colors.blue[500]}
                          barSize={USAGE_BAR_SIZE}
                          label={{
                            position: "right",
                            formatter: (value: unknown) => `${Number(value)} 次`,
                          }}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </Card>
              </Col>
              <Col span={12} className="h-full">
                <Card bordered className="h-full" title="页面停留 Top10">
                  {topDwell.length === 0 ? (
                    <div className="flex items-center justify-center" style={{ height: TOP_LIST_CHART_HEIGHT }}>
                      <Empty description="所选范围内暂无停留记录" />
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={TOP_LIST_CHART_HEIGHT}>
                      <BarChart
                        data={dwellBarData}
                        layout="vertical"
                        margin={{ top: 8, right: 64, bottom: 8, left: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis
                          type="number"
                          allowDecimals={false}
                          tick={{ fontSize: CHART_TICK_FONT_SIZE }}
                          tickFormatter={(value: unknown) => formatDuration(Number(value))}
                        />
                        <YAxis
                          type="category"
                          dataKey="key"
                          width={DWELL_TICK_LABEL_WIDTH}
                          tickLine={false}
                          tick={renderPageOnlyAxisTick(dwellRowMap, DWELL_TICK_LABEL_WIDTH)}
                        />
                        <ChartTooltip
                          labelFormatter={(label: unknown) => {
                            const row = dwellRowMap.get(String(label));
                            return row?.page ?? String(label);
                          }}
                        />
                        <Bar
                          dataKey="value"
                          name="停留时长"
                          fill={colors.green[500]}
                          barSize={USAGE_BAR_SIZE}
                          label={{
                            position: "right",
                            formatter: (value: unknown) => formatDuration(Number(value)),
                          }}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </Card>
              </Col>
            </Row>

            {/* 高频页面 | 高频操作 */}
            <Row gutter={[16, 16]}>
              <Col span={12}>
                <Card bordered className="h-full" title="高频页面 Top10">
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={topPages} layout="vertical" margin={{ left: 8, right: 32 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: CHART_TICK_FONT_SIZE }} />
                      <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: CHART_TICK_FONT_SIZE }} />
                      <ChartTooltip />
                      <Bar dataKey="count" name="访问次数" fill={colors.blue[500]} barSize={HALF_CARD_BAR_SIZE} />
                    </BarChart>
                  </ResponsiveContainer>
                </Card>
              </Col>
              <Col span={12}>
                <Card bordered className="h-full" title="高频操作 Top10">
                  {topActions.length === 0 ? (
                    <div className="flex h-32 items-center justify-center">
                      <Empty description="所选范围内暂无操作记录" />
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart data={topActions} margin={{ top: 8, right: 16, bottom: 8 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis
                          dataKey="name"
                          tick={{ fontSize: CHART_TICK_FONT_SIZE }}
                          interval={0}
                          angle={-20}
                          textAnchor="end"
                          height={60}
                        />
                        <YAxis allowDecimals={false} tick={{ fontSize: CHART_TICK_FONT_SIZE }} width={40} />
                        <ChartTooltip />
                        <Bar dataKey="count" name="操作次数" fill={colors.green[500]} barSize={HALF_CARD_BAR_SIZE} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </Card>
              </Col>
            </Row>

            {/* 每日趋势独占一行 */}
            <Card bordered title="每日使用趋势">
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="day" tick={{ fontSize: CHART_TICK_FONT_SIZE }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: CHART_TICK_FONT_SIZE }} width={40} />
                  <ChartTooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="views"
                    name="访问次数"
                    stroke={colors.blue[500]}
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="users"
                    name="活跃用户"
                    stroke={colors.green[500]}
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </Card>
          </div>
        )}
      </Spin>
    </div>
  );
}
