/**
 * 飞书人员模糊搜索下拉（公共）。
 * 远程 keyword 搜索（姓名/别称/邮箱）+ 头像/人名回显；支持单选与多选。
 * 已选标签缓存在组件内，搜索后仍可正确展示。
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Select, type SelectProps } from "@arco-design/web-react";
import { get } from "../api/client";
import { PersonName } from "./PersonName";

export interface PersonOption {
  id: number;
  name: string;
  nickname?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
}

type SelectValue = SelectProps["value"];

export interface PersonSelectProps {
  /** 多选：number[]；单选：number[]（取第一个）或空数组 */
  value: number[];
  onChange: (ids: number[]) => void;
  placeholder?: string;
  disabled?: boolean;
  loading?: boolean;
  /** 默认多选；false 为单选 */
  multiple?: boolean;
  style?: CSSProperties;
  /** 自定义候选拉取；默认 GET /users?keyword= */
  fetchOptions?: (keyword: string) => Promise<PersonOption[]>;
  /** 外部已知人员（当前成员等），打开/变更时并入标签缓存用于回显 */
  presetLabels?: PersonOption[];
}

const SEARCH_DELAY_MS = 300;
const OPTION_PAGE_SIZE = 50;

async function defaultFetchOptions(keyword: string): Promise<PersonOption[]> {
  const result = await get<{ list: PersonOption[] }>("/users", {
    page: 1,
    pageSize: OPTION_PAGE_SIZE,
    keyword: keyword || undefined,
  });
  return result.list;
}

function mergeOptions(primary: PersonOption[], secondary: PersonOption[]): PersonOption[] {
  const seen = new Set<number>();
  const merged: PersonOption[] = [];
  for (const item of [...primary, ...secondary]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    merged.push(item);
  }
  return merged;
}

function optionLabel(person: PersonOption) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <PersonName name={person.name} avatarUrl={person.avatarUrl} size={20} className="min-w-0" />
      {person.nickname && person.nickname !== person.name ? (
        <span className="shrink-0 text-xs text-gray-400">{person.nickname}</span>
      ) : null}
    </span>
  );
}

export function PersonSelect({
  value,
  onChange,
  placeholder = "搜索姓名 / 别称 / 邮箱",
  disabled = false,
  loading = false,
  multiple = true,
  style,
  fetchOptions = defaultFetchOptions,
  presetLabels,
}: PersonSelectProps) {
  const [options, setOptions] = useState<PersonOption[]>([]);
  const [searching, setSearching] = useState(false);
  const searchTimer = useRef<number | null>(null);
  const labelCache = useRef(new Map<number, PersonOption>());

  const applyOptions = useCallback((incoming: PersonOption[]) => {
    for (const person of incoming) labelCache.current.set(person.id, person);
    setOptions((prev) => mergeOptions(incoming, prev));
  }, []);

  const loadOptions = useCallback(
    async (keyword: string) => {
      setSearching(true);
      try {
        const incoming = await fetchOptions(keyword);
        applyOptions(incoming);
      } catch {
        // 搜索失败保留已有候选，避免下拉被清空
      } finally {
        setSearching(false);
      }
    },
    [applyOptions, fetchOptions]
  );

  useEffect(() => {
    if (presetLabels?.length) {
      for (const person of presetLabels) labelCache.current.set(person.id, person);
      setOptions((prev) => mergeOptions(presetLabels, prev));
    }
  }, [presetLabels]);

  useEffect(() => {
    void loadOptions("");
  }, [loadOptions]);

  useEffect(() => {
    return () => {
      if (searchTimer.current !== null) window.clearTimeout(searchTimer.current);
    };
  }, []);

  const handleSearch = useCallback(
    (keyword: string) => {
      if (searchTimer.current !== null) window.clearTimeout(searchTimer.current);
      searchTimer.current = window.setTimeout(() => {
        void loadOptions(keyword);
      }, SEARCH_DELAY_MS);
    },
    [loadOptions]
  );

  const handleChange = (next: SelectValue) => {
    const raw = Array.isArray(next) ? next : next == null ? [] : [next];
    let ids = raw.map(Number);
    if (!multiple) ids = ids.slice(0, 1);
    for (const id of ids) {
      if (labelCache.current.has(id)) continue;
      const found = options.find((item) => item.id === id);
      if (found) labelCache.current.set(id, found);
    }
    onChange(ids);
  };

  const selectProps: SelectProps = {
    mode: multiple ? "multiple" : undefined,
    placeholder,
    style: { width: "100%", ...style },
    value: multiple ? value : (value[0] ?? undefined),
    onChange: handleChange,
    options: options.map((person) => ({
      label: optionLabel(person),
      value: person.id,
    })),
    renderFormat: (_option, selected) => {
      const id = Number(selected);
      const person = options.find((item) => item.id === id) ?? labelCache.current.get(id);
      if (!person) return String(selected);
      return (
        <span className="inline-flex min-w-0 items-center gap-2">
          <PersonName name={person.name} avatarUrl={person.avatarUrl} size={18} className="min-w-0" />
          {person.nickname && person.nickname !== person.name ? (
            <span className="shrink-0 text-xs text-gray-400">{person.nickname}</span>
          ) : null}
        </span>
      );
    },
    filterOption: false,
    showSearch: true,
    onSearch: handleSearch,
    loading: loading || searching,
    disabled,
    allowClear: true,
  };

  return <Select {...selectProps} />;
}
