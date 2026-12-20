import { useLayoutEffect, useState } from "react";

// Transient list preferences only. Never retain selections or document contents.
const views = new Map<string, Map<string, string | number | boolean>>();
export function clearViews() {
  views.clear();
}
export function useView<T extends string | boolean | number>(
  field: string,
  initial: T,
) {
  const key = location.pathname;
  const [value, set] = useState<T>(
    () => (views.get(key)?.get(field) as T | undefined) ?? initial,
  );
  useLayoutEffect(() => {
    if (!views.has(key)) {
      if (views.size >= 80) views.delete(views.keys().next().value!);
      views.set(key, new Map());
    }
    views.get(key)!.set(field, value);
  }, [field, key, value]);
  return [value, set] as const;
}
