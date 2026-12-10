/**
 * 人才中心招聘字典 —— 前后端共用的唯一事实源（P2-2）。
 * 候选人状态机在 application 层按 CANDIDATE_STATUS_TRANSITIONS 校验，前端只做展示与选项。
 */
export const REQUIREMENT_STATUS = {
  open: "招聘中",
  paused: "暂停",
  closed: "已关闭",
} as const;

export type RequirementStatus = keyof typeof REQUIREMENT_STATUS;
export const REQUIREMENT_STATUS_KEYS = Object.keys(REQUIREMENT_STATUS) as RequirementStatus[];

export const CANDIDATE_STATUS = {
  screening: "初筛",
  interview: "面试中",
  offer: "Offer",
  hired: "已入职",
  rejected: "已淘汰",
  pool: "人才库",
} as const;

export type CandidateStatus = keyof typeof CANDIDATE_STATUS;
export const CANDIDATE_STATUS_KEYS = Object.keys(CANDIDATE_STATUS) as CandidateStatus[];

/** 允许的状态流转（终态为空数组：已入职不可再改状态） */
export const CANDIDATE_STATUS_TRANSITIONS: Record<CandidateStatus, CandidateStatus[]> = {
  screening: ["interview", "rejected", "pool"],
  interview: ["offer", "rejected", "pool"],
  offer: ["hired", "rejected"],
  hired: [],
  rejected: ["pool"],
  pool: ["interview", "rejected"],
};

export const CANDIDATE_SOURCES = {
  boss: "BOSS直聘",
  referral: "内部推荐",
  lagou: "拉勾",
  campus: "校招",
  other: "其他",
} as const;

export type CandidateSource = keyof typeof CANDIDATE_SOURCES;
export const CANDIDATE_SOURCE_KEYS = Object.keys(CANDIDATE_SOURCES) as CandidateSource[];

export const INTERVIEW_RESULT = {
  pending: "待面试",
  pass: "通过",
  fail: "未通过",
} as const;

export type InterviewResult = keyof typeof INTERVIEW_RESULT;
export const INTERVIEW_RESULT_KEYS = Object.keys(INTERVIEW_RESULT) as InterviewResult[];

export const OFFER_STATUS = {
  draft: "草稿",
  sent: "已发出",
  accepted: "已接受",
  rejected: "已拒绝",
  onboarded: "已入职",
} as const;

export type OfferStatus = keyof typeof OFFER_STATUS;
export const OFFER_STATUS_KEYS = Object.keys(OFFER_STATUS) as OfferStatus[];
