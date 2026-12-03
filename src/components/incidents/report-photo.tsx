"use client";

import { ImageOff, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { useApp } from "@/components/providers/app-provider";

/** Shows a received report photo through a short-lived signed link. */
export function ReceivedPhoto({ path, name }: { path: string; name: string }) {
  const { backend, online } = useApp();
  const [state, setState] = useState<{ path: string; url: string | null; error: boolean }>({ path: "", url: null, error: false });

  useEffect(() => {
    let cancelled = false;
    if (!online) return;
    backend
      .photoUrl(path)
      .then((url) => !cancelled && setState({ path, url, error: false }))
      .catch(() => !cancelled && setState({ path, url: null, error: true }));
    return () => {
      cancelled = true;
    };
  }, [backend, path, online]);

  const current = state.path === path ? state : { url: null, error: false };
  if (current.url) {
    return (
      <a href={current.url} target="_blank" rel="noreferrer" className="mt-1 inline-block">
        {/* eslint-disable-next-line @next/next/no-img-element -- signed storage URL, not optimizable */}
        <img src={current.url} alt={`Photograph attached to the report (${name})`} className="max-h-72 rounded-md border object-contain" />
      </a>
    );
  }
  if (current.error || !online) {
    return (
      <span className="mt-1 inline-flex items-center gap-1.5 text-muted-foreground">
        <ImageOff className="size-4" aria-hidden /> {online ? "The photo could not be loaded." : "Connect to the internet to view the photo."}
      </span>
    );
  }
  return (
    <span className="mt-1 inline-flex items-center gap-1.5 text-muted-foreground">
      <LoaderCircle className="size-4 animate-spin" aria-hidden /> Loading photo…
    </span>
  );
}
