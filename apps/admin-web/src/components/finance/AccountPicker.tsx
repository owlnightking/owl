/** 财务科目选择器：加载 /finance/accounts/flat，只列出启用的明细科目（可选全部） */
import { useEffect, useState, type CSSProperties } from "react";
import { Select, Notification } from "@arco-design/web-react";
import { get } from "../../api/client";

export interface AccountOption {
  id: number;
  code: string;
  name: string;
  isLeaf: boolean;
  enabled: boolean;
  direction: string;
  category: string;
}

export function useAccountOptions(): { options: AccountOption[]; loading: boolean } {
  const [options, setOptions] = useState<AccountOption[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    void (async () => {
      try {
        setOptions(await get<AccountOption[]>("/finance/accounts/flat"));
      } catch (error) {
        Notification.error({ title: "失败", content: error instanceof Error ? error.message : "加载科目失败" });
      } finally {
        setLoading(false);
      }
    })();
  }, []);
  return { options, loading };
}

interface AccountPickerProps {
  value?: number;
  onChange?: (value: number | undefined) => void;
  leafOnly?: boolean;
  style?: CSSProperties;
  placeholder?: string;
}

export function AccountPicker({ value, onChange, leafOnly = true, style, placeholder }: AccountPickerProps) {
  const { options, loading } = useAccountOptions();
  const filtered = leafOnly ? options.filter((item) => item.isLeaf && item.enabled) : options;
  return (
    <Select
      showSearch
      filterOption
      loading={loading}
      allowClear
      style={style ?? { width: "100%" }}
      placeholder={placeholder ?? "选择科目"}
      value={value}
      onChange={(next) => onChange?.(next as number | undefined)}
    >
      {filtered.map((item) => (
        <Select.Option key={item.id} value={item.id}>
          {item.code} {item.name}
        </Select.Option>
      ))}
    </Select>
  );
}
