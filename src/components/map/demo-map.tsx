"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";
import type { LeafletMapProps } from "./leaflet-map";

/** Leaflet touches `window` on import, so it is loaded only in the browser. */
export const DemoMap = dynamic<LeafletMapProps>(() => import("./leaflet-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-full min-h-64 w-full" />,
});
