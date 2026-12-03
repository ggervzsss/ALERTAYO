"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CircleCheckBig, CircleDot, CircleQuestionMark, Headset, Inbox, Search, Siren, UserCheck, X } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { RoleGate } from "@/components/common/role-gate";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { useDemo } from "@/components/providers/demo-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { useLiveQuery } from "@/hooks/use-live-query";
import {
  BARANGAYS,
  barangayName,
  CATEGORIES,
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  RESPONSE_LABELS,
  VERIFICATION_LABELS,
} from "@/lib/domain/constants";
import { filterIncidents, summarizeIncidents, type IncidentFilters } from "@/lib/domain/incident-query";
import type { Priority, ResponseState, VerificationState } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { IncidentRow } from "./incident-row";

const EMPTY: IncidentFilters = {
  search: "",
  barangay: "all",
  category: "all",
  verification: "all",
  priority: "all",
  response: "all",
  dateFrom: "",
  dateTo: "",
  sort: "urgent_first",
};

function SummaryCard({
  label,
  value,
  icon: Icon,
  tone,
  active,
  onClick,
}: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  tone: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex min-h-20 flex-col items-start gap-1 rounded-xl border bg-card p-3 text-left shadow-sm hover:bg-accent",
        active && "ring-2 ring-primary",
      )}
    >
      <span className={cn("flex items-center gap-1.5 text-xs font-semibold", tone)}>
        <Icon className="size-4" aria-hidden /> {label}
      </span>
      <span className="text-2xl font-bold">{value}</span>
    </button>
  );
}

function Inbox_() {
  const { backend, persona } = useDemo();
  const [filters, setFilters] = useState<IncidentFilters>(EMPTY);
  const q = useLiveQuery(() => backend.listIncidents(persona), [backend, persona], ["incidents"]);

  const all = useMemo(() => q.data ?? [], [q.data]);
  const summary = useMemo(() => summarizeIncidents(all), [all]);
  const shown = useMemo(() => filterIncidents(all, filters), [all, filters]);
  const set = (patch: Partial<IncidentFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const quick = (patch: Partial<IncidentFilters>) => setFilters({ ...EMPTY, ...patch });
  const isQuick = (patch: Partial<IncidentFilters>) =>
    JSON.stringify({ ...EMPTY, ...patch }) === JSON.stringify(filters);
  const filtered = JSON.stringify(filters) !== JSON.stringify(EMPTY);

  if (q.loading) return <LoadingState label="Loading incidents…" />;
  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />;

  return (
    <div className="space-y-4">
      <section aria-label="Summary" className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
        <SummaryCard label="New reports" value={summary.newReports} icon={CircleDot} tone="text-yellow-800" active={isQuick({ response: "new" })} onClick={() => quick({ response: "new" })} />
        <SummaryCard label="Urgent, unresolved" value={summary.urgentUnresolved} icon={Siren} tone="text-red-800" active={isQuick({ priority: "urgent", response: "open" })} onClick={() => quick({ priority: "urgent", response: "open" })} />
        <SummaryCard label="Unverified, open" value={summary.unverified} icon={CircleQuestionMark} tone="text-slate-700" active={isQuick({ verification: "unverified", response: "open" })} onClick={() => quick({ verification: "unverified", response: "open" })} />
        <SummaryCard label="Assigned / in progress" value={summary.assigned} icon={UserCheck} tone="text-blue-800" active={isQuick({ response: "active_assignment" })} onClick={() => quick({ response: "active_assignment" })} />
        <SummaryCard label="Resolved" value={summary.resolved} icon={CircleCheckBig} tone="text-[#0b1f3a]" active={isQuick({ response: "resolved" })} onClick={() => quick({ response: "resolved" })} />
      </section>
      <p className="text-xs text-muted-foreground">Counts are calculated from the demo records you can access. Select a card to filter.</p>

      <section aria-label="Filters" className="space-y-3 rounded-xl border bg-card p-3 sm:p-4">
        <div className="relative">
          <Label htmlFor="f-search" className="sr-only">
            Search
          </Label>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            id="f-search"
            type="search"
            placeholder="Search reference, description or location"
            className="pl-9"
            value={filters.search}
            onChange={(e) => set({ search: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {persona.role === "city" ? (
            <FilterSelect id="f-brgy" label="Barangay" value={filters.barangay!} onChange={(v) => set({ barangay: v as IncidentFilters["barangay"] })}>
              <option value="all">All demo barangays</option>
              {BARANGAYS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </FilterSelect>
          ) : null}
          <FilterSelect id="f-cat" label="Category" value={filters.category!} onChange={(v) => set({ category: v as IncidentFilters["category"] })}>
            <option value="all">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect id="f-ver" label="Verification" value={filters.verification!} onChange={(v) => set({ verification: v as IncidentFilters["verification"] })}>
            <option value="all">Any verification</option>
            {(Object.keys(VERIFICATION_LABELS) as VerificationState[]).map((k) => (
              <option key={k} value={k}>
                {VERIFICATION_LABELS[k]}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect id="f-pri" label="Priority" value={filters.priority!} onChange={(v) => set({ priority: v as IncidentFilters["priority"] })}>
            <option value="all">Any priority</option>
            {(Object.keys(PRIORITY_LABELS) as Priority[]).map((k) => (
              <option key={k} value={k}>
                {PRIORITY_LABELS[k]}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect id="f-resp" label="Response status" value={filters.response!} onChange={(v) => set({ response: v as IncidentFilters["response"] })}>
            <option value="all">Any status</option>
            <option value="open">All unresolved</option>
            <option value="active_assignment">Assigned or in progress</option>
            {(Object.keys(RESPONSE_LABELS) as ResponseState[]).map((k) => (
              <option key={k} value={k}>
                {RESPONSE_LABELS[k]}
              </option>
            ))}
          </FilterSelect>
          <div className="space-y-1">
            <Label htmlFor="f-from" className="text-xs">
              Received from
            </Label>
            <Input id="f-from" type="date" value={filters.dateFrom} onChange={(e) => set({ dateFrom: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="f-to" className="text-xs">
              Received to
            </Label>
            <Input id="f-to" type="date" value={filters.dateTo} onChange={(e) => set({ dateTo: e.target.value })} />
          </div>
          <FilterSelect id="f-sort" label="Sort" value={filters.sort!} onChange={(v) => set({ sort: v as IncidentFilters["sort"] })}>
            <option value="urgent_first">Urgent first</option>
            <option value="updated_desc">Last updated</option>
            <option value="received_desc">Newest received</option>
          </FilterSelect>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm" aria-live="polite">
            Showing <strong>{shown.length}</strong> of {all.length} incidents
          </p>
          {filtered ? (
            <Button variant="ghost" size="sm" onClick={() => setFilters(EMPTY)}>
              <X aria-hidden /> Clear filters
            </Button>
          ) : null}
        </div>
      </section>

      {shown.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={all.length === 0 ? "No incidents yet" : "No incidents match these filters"}
          action={filtered ? <Button variant="outline" onClick={() => setFilters(EMPTY)}>Clear filters</Button> : undefined}
        />
      ) : (
        <ul className="space-y-2">
          {shown.map((i) => (
            <li key={i.id}>
              <IncidentRow incident={i} href={`/ops/incidents/${i.id}`} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FilterSelect({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <NativeSelect id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </NativeSelect>
    </div>
  );
}

export function OpsDashboard() {
  const { persona, hydrated } = useDemo();
  return (
    <div>
      <PageHeader
        title="Incident inbox"
        description={
          hydrated && persona.role === "barangay"
            ? `Scoped to ${barangayName(persona.barangay)} (your assigned demo barangay). Reports still waiting on residents’ devices are never shown.`
            : "All demo barangays. Reports still waiting on residents’ devices are never shown."
        }
        actions={
          <Button asChild variant="outline">
            <Link href="/ops/desk">
              <Headset aria-hidden /> Assistance desk
            </Link>
          </Button>
        }
      />
      <RoleGate roles={["barangay", "city"]} title="For operations personnel">
        <Inbox_ />
      </RoleGate>
    </div>
  );
}
