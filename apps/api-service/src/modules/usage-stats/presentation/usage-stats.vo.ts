import { ApiProperty } from "@nestjs/swagger";

export class UsageSummaryVo {
  @ApiProperty({ description: "活跃用户数", example: 12 })
  activeUsers!: number;

  @ApiProperty({ description: "页面访问次数", example: 340 })
  pageviews!: number;

  @ApiProperty({ description: "平均停留时长（毫秒）", example: 45000 })
  avgDurationMs!: number;

  @ApiProperty({ description: "操作次数", example: 88 })
  actions!: number;
}

export class UsageHeatmapCellVo {
  @ApiProperty({ description: "星期（0=周日 … 6=周六）", example: 1 })
  dayOfWeek!: number;

  @ApiProperty({ description: "小时（0-23）", example: 10 })
  hour!: number;

  @ApiProperty({ description: "访问次数", example: 23 })
  count!: number;
}

export class UsageDailyTrendVo {
  @ApiProperty({ description: "日期（YYYY-MM-DD）", example: "2026-11-20" })
  day!: string;

  @ApiProperty({ description: "当日活跃用户数", example: 8 })
  users!: number;

  @ApiProperty({ description: "当日访问次数", example: 56 })
  views!: number;
}

export class UsageTopItemVo {
  @ApiProperty({ description: "页面路径或操作名", example: "/users" })
  key!: string;

  @ApiProperty({ description: "出现次数", example: 42 })
  count!: number;

  @ApiProperty({ description: "平均停留时长（毫秒，仅页面维度）", nullable: true, example: 30000 })
  avgDurationMs?: number;
}

export class UsageTopUserVo {
  @ApiProperty({ description: "用户 id", example: 1 })
  userId!: number;

  @ApiProperty({ description: "用户姓名", example: "张三" })
  name!: string;

  @ApiProperty({ description: "飞书别名", nullable: true, example: "zhangsan" })
  nickname!: string | null;

  @ApiProperty({ description: "飞书 72 尺寸头像", nullable: true })
  avatar72!: string | null;

  @ApiProperty({ description: "页面访问次数", example: 56 })
  pageviews!: number;

  @ApiProperty({ description: "累计停留时长（毫秒）", example: 180000 })
  durationMs!: number;
}

export class UsageTopDwellVo {
  @ApiProperty({ description: "用户 id", example: 1 })
  userId!: number;

  @ApiProperty({ description: "用户姓名", example: "张三" })
  name!: string;

  @ApiProperty({ description: "飞书别名", nullable: true, example: "zhangsan" })
  nickname!: string | null;

  @ApiProperty({ description: "飞书 72 尺寸头像", nullable: true })
  avatar72!: string | null;

  @ApiProperty({ description: "页面名", example: "用户管理" })
  page!: string;

  @ApiProperty({ description: "累计停留时长（毫秒）", example: 300000 })
  durationMs!: number;
}

export class UsageDimensionModuleVo {
  @ApiProperty({ description: "模块名", example: "系统管理" })
  module!: string;

  @ApiProperty({ description: "页面名列表", type: [String], example: ["用户管理"] })
  pages!: string[];
}

export class UsageDimensionTreeVo {
  @ApiProperty({ description: "业务模块标识", example: "admin-web" })
  app!: string;

  @ApiProperty({ description: "模块及页面层级", type: [UsageDimensionModuleVo] })
  modules!: UsageDimensionModuleVo[];
}

export class UsageOverviewVo {
  @ApiProperty({ description: "汇总指标", type: UsageSummaryVo })
  summary!: UsageSummaryVo;

  @ApiProperty({ description: "时间热力图（星期 × 小时）", type: [UsageHeatmapCellVo] })
  heatmap!: UsageHeatmapCellVo[];

  @ApiProperty({ description: "按天趋势", type: [UsageDailyTrendVo] })
  dailyTrend!: UsageDailyTrendVo[];

  @ApiProperty({ description: "高频页面 TopN", type: [UsageTopItemVo] })
  topPages!: UsageTopItemVo[];

  @ApiProperty({ description: "高频操作 TopN", type: [UsageTopItemVo] })
  topActions!: UsageTopItemVo[];

  @ApiProperty({ description: "使用人 TopN（按访问次数）", type: [UsageTopUserVo] })
  topUsers!: UsageTopUserVo[];

  @ApiProperty({ description: "页面停留 TopN（按 人 × 页面 累计时长）", type: [UsageTopDwellVo] })
  topDwell!: UsageTopDwellVo[];

  @ApiProperty({ description: "级联筛选树（业务模块 → 模块 → 页面）", type: [UsageDimensionTreeVo] })
  dimensionTree!: UsageDimensionTreeVo[];
}

export class UsageEventRecordedVo {
  @ApiProperty({ description: "是否接收成功", example: true })
  accepted!: boolean;
}
