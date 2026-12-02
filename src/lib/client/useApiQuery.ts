"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "@/lib/errors";

interface Settled {
  /** which request this result belongs to */
  tag: string;
  error: string | null;
}

export interface ApiQuery<T> {
  /** the latest successful result; kept while a newer request (filter change, reload) is loading */
  data: T | undefined;
  /** the error of the current request, if it failed */
  error: string | null;
  /** true until the current request settles */
  loading: boolean;
  /** run the request again */
  reload: () => void;
}

/**
 * Fetch data when a page mounts and again whenever `key` changes (for example a filter). Pass
 * `null` as the key to skip fetching.
 *
 *   const { data, error, loading } = useApiQuery(`stories:${genre}`, () => api(`/api/content?…`, StoryList));
 *
 * `load` and `onData` can be inline functions: the latest ones are used, and only `key` (or
 * `reload`) starts a request. `onData` runs before the data is stored, for pages that seed local
 * state from it (e.g. the chapter to resume at).
 *
 * State is only set when a request settles, never synchronously in the effect, and `loading`
 * is derived by comparing the settled request with the current one. That is what the React
 * `set-state-in-effect` rule asks for. A response for a superseded key is dropped.
 */
export function useApiQuery<T>(key: string | null, load: () => Promise<T>, opts: { onData?: (data: T) => void } = {}): ApiQuery<T> {
  const [settled, setSettled] = useState<Settled | null>(null);
  const [data, setData] = useState<T>();
  const [nonce, setNonce] = useState(0);
  const loadRef = useRef(load);
  const onDataRef = useRef(opts.onData);
  useEffect(() => {
    loadRef.current = load;
    onDataRef.current = opts.onData;
  });

  const tag = `${key}#${nonce}`;
  useEffect(() => {
    if (key === null) return;
    let live = true;
    loadRef.current().then(
      (result) => {
        if (!live) return;
        onDataRef.current?.(result);
        setData(result);
        setSettled({ tag, error: null });
      },
      (e: unknown) => {
        if (live) setSettled({ tag, error: errorMessage(e) });
      },
    );
    return () => {
      live = false;
    };
  }, [key, tag]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const current = settled?.tag === tag ? settled : null;
  return { data, error: current?.error ?? null, loading: key !== null && !current, reload };
}
