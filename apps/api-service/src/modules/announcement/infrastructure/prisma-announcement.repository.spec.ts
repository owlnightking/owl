import { describe, expect, it } from "vitest";
import { extractExcerpt, extractTitleFromMarkdown } from "./prisma-announcement.repository";

describe("announcement markdown helpers", () => {
  it("extracts first H1 as title", () => {
    expect(extractTitleFromMarkdown("# 春节放假通知\n\n正文")).toBe("春节放假通知");
  });

  it("falls back to first non-empty line without H1", () => {
    expect(extractTitleFromMarkdown("春节放假通知\n\n正文")).toBe("春节放假通知");
  });

  it("builds excerpt without heading markers", () => {
    expect(extractExcerpt("# 标题\n\n这是摘要内容")).toBe("标题 这是摘要内容");
  });
});
