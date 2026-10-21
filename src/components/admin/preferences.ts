import { useCallback, useEffect, useState, type RefObject } from "react";

// The admin renders client-only (see _authenticated/route.tsx), so these
// preferences can live in localStorage without a server/client mismatch.
const THEME_KEY = "triad_admin_theme";
const SIDEBAR_KEY = "triad_admin_sidebar";

export type AdminTheme = "light" | "dark";

function readStorage(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode or blocked storage: the preference just won't stick.
  }
}

/** Saved choice first, then the operating system's preference. */
export function useAdminTheme() {
  const [theme, setTheme] = useState<AdminTheme>(() => {
    const saved = readStorage(THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });

  useEffect(() => {
    if (readStorage(THEME_KEY)) return;
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!media) return;
    const onChange = (event: MediaQueryListEvent) => setTheme(event.matches ? "dark" : "light");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const toggle = useCallback(() => {
    setTheme((current) => {
      const next = current === "dark" ? "light" : "dark";
      writeStorage(THEME_KEY, next);
      return next;
    });
  }, []);

  return { theme, toggle };
}

export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(() => readStorage(SIDEBAR_KEY) === "collapsed");
  const toggle = useCallback(() => {
    setCollapsed((current) => {
      writeStorage(SIDEBAR_KEY, current ? "expanded" : "collapsed");
      return !current;
    });
  }, []);
  return { collapsed, toggle };
}

/** Close a popover on Escape or a pointer press outside `ref`. */
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [ref, open, close]);
}
