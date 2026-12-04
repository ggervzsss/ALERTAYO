"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { ArrowRight, CircleCheckBig, FileClock } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { useApp } from "@/components/providers/app-provider";
import { useLiveQuery } from "@/hooks/use-live-query";
import { isStaff } from "@/lib/domain/permissions";
import { formatManila } from "@/lib/time";
import { AdvisoryCard } from "./advisory-card";

export function AdvisoryDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { backend, persona } = useApp();
  // Operations staff keep the full history; everyone else only sees the current wording.
  const staff = isStaff(persona);
  const q = useLiveQuery(
    async () => {
      let a = await backend.getAdvisory(id);
      if (!a) return null;
      // An outdated advisory opened from an old link: follow the updates to the current one.
      for (let hops = 0; !staff && a.supersededById && hops < 20; hops++) {
        const newer: Awaited<ReturnType<typeof backend.getAdvisory>> = await backend.getAdvisory(a.supersededById);
        if (!newer) break;
        a = newer;
      }
      const [prev, next] = await Promise.all([
        a.supersedesId ? backend.getAdvisory(a.supersedesId) : null,
        a.supersededById ? backend.getAdvisory(a.supersededById) : null,
      ]);
      return { a, prev, next };
    },
    [backend, id, staff],
    ["advisories"],
  );
  const currentId = q.data?.a.id;
  useEffect(() => {
    if (currentId && currentId !== id) router.replace(`/advisories/${currentId}`);
  }, [currentId, id, router]);

  if (q.loading) return <LoadingState label="Loading advisory…" />;
  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />;
  if (!q.data) {
    return (
      <EmptyState
        title="Advisory not found"
        description="It may have been removed or the link is incorrect."
        action={<Link className="font-semibold text-primary underline" href="/advisories">See all advisories</Link>}
      />
    );
  }
  const { a, prev, next } = q.data;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader title="Advisory details" backHref="/advisories" backLabel="All advisories" />
      {next && staff ? (
        <Alert tone="warning">
          <FileClock aria-hidden />
          <AlertTitle>This advisory is outdated</AlertTitle>
          <AlertDescription>
            <p>
              It was replaced on {formatManila(next.issuedAt)}. The original wording is kept below for the record.
            </p>
            <Link href={`/advisories/${next.id}`} className="inline-flex min-h-10 items-center gap-1 font-semibold underline">
              Read the current update <ArrowRight className="size-4" aria-hidden />
            </Link>
          </AlertDescription>
        </Alert>
      ) : null}
      <AdvisoryCard advisory={a} headingLevel="h2" />
      {a.changeSummary ? (
        <Card className="p-4">
          <h3 className="font-semibold">What changed in this update</h3>
          <p className="mt-1 text-sm">{a.changeSummary}</p>
          {prev && staff ? (
            <Link href={`/advisories/${prev.id}`} className="mt-1 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-primary underline">
              View the earlier advisory (original wording)
            </Link>
          ) : null}
        </Card>
      ) : null}
      <Card className="p-4">
        <h3 className="font-semibold">Recommended actions</h3>
        {a.recommendedActions.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">No specific actions listed.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {a.recommendedActions.map((r, i) => (
              <li key={i} className="flex gap-2 text-sm">
                <CircleCheckBig className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                {r}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <p className="text-xs text-muted-foreground">
        Weather forecasts and tropical cyclone bulletins are issued by PAGASA. For life-threatening emergencies, call 911.
      </p>
    </div>
  );
}
