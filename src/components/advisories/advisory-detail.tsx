"use client";

import { PageLayout } from "@/components/layout/page";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, CircleCheckBig, FileClock, FilePen } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { useLiveQuery } from "@/hooks/use-live-query";
import { canManageAdvisories, isStaff } from "@/lib/domain/permissions";
import { formatManila } from "@/lib/time";
import { AdvisoryCard } from "./advisory-card";
import { AdvisoryFormDialog } from "./advisory-form";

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
  const [editing, setEditing] = useState<number | null>(null);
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
    <PageLayout className="space-y-4">
      <PageHeader title="Advisory" backHref={staff ? "/admin/advisories" : "/advisories"} backLabel="Advisories" />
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
      {canManageAdvisories(persona) && a.status === "active" ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1">
          <Button variant="outline" onClick={() => setEditing(Date.now())}>
            <FilePen aria-hidden /> Issue update or correction
          </Button>
          <span className="text-xs text-muted-foreground">Publishes a new version; this one is kept and marked outdated.</span>
        </div>
      ) : null}
      {editing ? <AdvisoryFormDialog key={editing} open onOpenChange={(v) => !v && setEditing(null)} original={a} /> : null}
      {a.changeSummary ? (
        <p className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-950">
          <span className="font-semibold">What changed: </span>
          {a.changeSummary}
          {prev && staff ? (
            <>
              {" "}
              <Link href={`/advisories/${prev.id}`} className="font-semibold text-primary underline">
                Earlier wording
              </Link>
            </>
          ) : null}
        </p>
      ) : null}
      {a.recommendedActions.length > 0 ? (
        <section aria-labelledby="todo" className="px-1">
          <h3 id="todo" className="text-base font-bold">
            What to do
          </h3>
          <ul className="mt-2 space-y-2">
            {a.recommendedActions.map((r, i) => (
              <li key={i} className="flex gap-2 text-sm leading-relaxed">
                <CircleCheckBig className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                {r}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <p className="px-1 text-xs text-muted-foreground">For life-threatening emergencies, call 911.</p>
    </PageLayout>
  );
}
