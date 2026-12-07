import { createContext, useContext } from "react";
import type { AdminShell } from "../shell";
import { shellHomePath } from "../shell";

interface ShellContextValue {
  shell: AdminShell;
  homePath: string;
}

const ShellContext = createContext<ShellContextValue>({ shell: "admin", homePath: "/home" });

export function ShellProvider({ shell, children }: { shell: AdminShell; children: React.ReactNode }) {
  return <ShellContext.Provider value={{ shell, homePath: shellHomePath(shell) }}>{children}</ShellContext.Provider>;
}

export function useShell(): ShellContextValue {
  return useContext(ShellContext);
}
