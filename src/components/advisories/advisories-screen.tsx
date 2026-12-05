"use client";

import { PageLayout } from "@/components/layout/page";
import { MapPin, Megaphone } from "lucide-react";
import { PageHeader, SectionTitle } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { useApp } from "@/components/providers/app-provider";
import { useLiveQuery } from "@/hooks/use-live-query";
import { affectsBarangay, currentAdvisoriesFor } from "@/lib/domain/advisories";
import { barangayName } from "@/lib/domain/constants";
import { useMarkAdvisoriesSeen } from "./advisory-badge";
import { AdvisoryCard } from "./advisory-card";

/**
 * Advisories for residents and response teams: only the current ones. An
 * advisory that was replaced by an update is outdated and is not listed here
 * (operations staff still see the full history in the admin console).
 */
export function AdvisoriesScreen() {
  const { backend, persona } = useApp();
  const q = useLiveQuery(() => backend.listAdvisories(), [backend], ["advisories"]);
  const current = currentAdvisoriesFor(q.data ?? [], persona.barangay);
  const mine = persona.barangay ? current.filter((a) => affectsBarangay(a, persona.barangay)) : current;
  const others = persona.barangay ? current.filter((a) => !affectsBarangay(a, persona.barangay)) : [];
  // Opening this page clears the count on the Advisories tab.
  useMarkAdvisoriesSeen(q.data ? current.map((a) => a.id) : undefined);

  return (
    <PageLayout>
      <PageHeader title="Advisories" />
      {q.loading ? (
        <LoadingState label="Loading advisories…" />
      ) : q.error ? (
        <ErrorState message={q.error} onRetry={q.reload} />
      ) : current.length === 0 ? (
        <EmptyState icon={Megaphone} title="No current advisories" description="You will see new advisories here as soon as they are issued." />
      ) : (
        <div className="space-y-6">
          {mine.length > 0 ? (
            <section aria-labelledby="my-adv">
              <SectionTitle>
                <span id="my-adv" className="inline-flex items-center gap-1.5">
                  {persona.barangay ? (
                    <>
                      <MapPin className="size-4 text-primary" aria-hidden /> For {barangayName(persona.barangay)}
                    </>
                  ) : (
                    "Current advisories"
                  )}
                </span>
              </SectionTitle>
              <div className="space-y-3">
                {mine.map((a) => (
                  <AdvisoryCard key={a.id} advisory={a} href={`/advisories/${a.id}`} />
                ))}
              </div>
            </section>
          ) : null}
          {others.length > 0 ? (
            <section aria-labelledby="other-adv">
              <SectionTitle>
                <span id="other-adv">Other areas of San Pedro</span>
              </SectionTitle>
              <div className="space-y-3">
                {others.map((a) => (
                  <AdvisoryCard key={a.id} advisory={a} href={`/advisories/${a.id}`} />
                ))}
              </div>
            </section>
          ) : null}
          <p className="text-xs text-muted-foreground">From San Pedro City Operations. For weather bulletins, follow PAGASA.</p>
        </div>
      )}
    </PageLayout>
  );
}
