import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button, Skeleton } from "@arco-design/web-react";
import { IconLeft, IconEdit } from "@arco-design/web-react/icon";
import { VditorPreview } from "../components/VditorPreview";
import { get } from "../api/client";

interface AnnouncementDetail {
  id: number;
  title: string;
  content: string;
}

export function AnnouncementPreviewPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [item, setItem] = useState<AnnouncementDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    get<AnnouncementDetail>(`/announcements/${id}`)
      .then(setItem)
      .catch(() => navigate("/talent/announcements"))
      .finally(() => setLoading(false));
  }, [id, navigate]);

  if (loading) {
    return (
      <div className="flex h-64 flex-col gap-4">
        <Skeleton text={{ rows: 3 }} />
        <Skeleton text={{ rows: 6 }} />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 flex items-center justify-between border-b border-gray-100 pb-3">
        <Button icon={<IconLeft />} onClick={() => navigate("/talent/announcements")}>
          返回列表
        </Button>
        <Button icon={<IconEdit />} onClick={() => navigate(`/talent/announcements/${id}/edit`)}>
          编辑
        </Button>
      </div>
      <div className="flex-1 overflow-auto">
        <VditorPreview content={item?.content ?? ""} />
      </div>
    </div>
  );
}
