"use client";

import { Megaphone } from "lucide-react";
import { PageHeader, SectionTitle } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { useDemo } from "@/components/providers/demo-provider";
import { useLiveQuery } from "@/hooks/use-live-query";
import { AdvisoryCard } from "./advisory-card";

export function AdvisoriesScreen() {
  const { backend } = useDemo();
  const q = useLiveQuery(() => backend.listAdvisories(), [backend], ["advisories"]);
  const current = q.data?.filter((a) => a.status === "active") ?? [];
  const outdated = q.data?.filter((a) => a.status !== "active") ?? [];

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Advisories"
        description="Sample warnings for the demo. They are not official warnings. In a real emergency, follow official government channels."
      />
      {q.loading ? (
        <LoadingState label="Loading advisories…" />
      ) : q.error ? (
        <ErrorState message={q.error} onRetry={q.reload} />
      ) : (
        <div className="space-y-6">
          <section aria-labelledby="current-adv">
            <SectionTitle>
              <span id="current-adv">Current demo advisories ({current.length})</span>
            </SectionTitle>
            {current.length === 0 ? (
              <EmptyState icon={Megaphone} title="No current demo advisories" />
            ) : (
              <div className="space-y-3">
                {current.map((a) => (
                  <AdvisoryCard key={a.id} advisory={a} href={`/advisories/${a.id}`} />
                ))}
              </div>
            )}
          </section>
          {outdated.length > 0 ? (
            <section aria-labelledby="old-adv">
              <SectionTitle>
                <span id="old-adv">Outdated — replaced by updates ({outdated.length})</span>
              </SectionTitle>
              <p className="mb-2 text-sm text-muted-foreground">
                Kept for the record with their original wording. Do not act on these; read the newer update instead.
              </p>
              <div className="space-y-3">
                {outdated.map((a) => (
                  <AdvisoryCard key={a.id} advisory={a} href={`/advisories/${a.id}`} compact />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
