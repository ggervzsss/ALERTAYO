"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { subscribeToChanges, type ChangeTopic } from "@/lib/data/change-bus";
import { errorMessage } from "@/lib/domain/errors";
import { useApp } from "@/components/providers/app-provider";

export interface LiveQuery<T> {
  data: T | undefined;
  error: string | null;
  loading: boolean;
  reload: () => void;
}

/**
 * Loads data once the session check is done and re-loads it whenever a relevant
 * change is announced (in this tab or another tab of the same browser).
 */
export function useLiveQuery<T>(
  loader: () => Promise<T>,
  deps: React.DependencyList,
  topics: ChangeTopic[] = ["incidents", "advisories", "centers", "outbox", "reset"],
): LiveQuery<T> {
  const { ready } = useApp();
  const [state, setState] = useState<{ data: T | undefined; error: string | null; loading: boolean }>({
    data: undefined,
    error: null,
    loading: true,
  });
  const [version, setVersion] = useState(0);
  const loaderRef = useRef(loader);
  const topicsKey = topics.join(",");

  useEffect(() => {
    loaderRef.current = loader;
  });

  useEffect(() => {
    const wanted = topicsKey.split(",");
    return subscribeToChanges((t) => {
      if (t === "reset" || wanted.includes(t)) setVersion((v) => v + 1);
    });
  }, [topicsKey]);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    loaderRef
      .current()
      .then((data) => {
        if (!cancelled) setState({ data, error: null, loading: false });
      })
      .catch((err: unknown) => {
        if (!cancelled) setState((s) => ({ data: s.data, error: errorMessage(err), loading: false }));
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, version, ...deps]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { ...state, reload };
}
