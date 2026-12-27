/**
 * CID 商业投资决策 —— 最小可用占位页。
 *
 * 当前阶段仅提供独立入口与说明，投决数据（GTM 反馈摘要、ISC 供应情况、目标定价、
 * 单位成本、投决结果）仍通过 IPD 产品线详情的「投决」页签维护，避免在本页重复一套读写逻辑。
 */
import { Alert, Button, Empty } from "@arco-design/web-react";
import { useNavigate } from "react-router-dom";

export function CidPage() {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800">CID 商业投资决策</h1>
      </div>
      <Alert
        type="info"
        content="CID 汇总产品线的商业投资决策信息。当前投决记录在 IPD 产品线详情的「投决」页签中维护，本页暂作为独立入口与占位。"
      />
      <Empty description="暂无 CID 投资决策数据" />
      <div className="flex justify-center">
        <Button type="primary" onClick={() => navigate("/ipd")}>
          前往 IPD 产品线查看投决
        </Button>
      </div>
    </div>
  );
}
