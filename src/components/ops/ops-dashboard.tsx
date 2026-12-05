"use client";

import { PageLayout } from "@/components/layout/page";
import { useMemo, useState } from "react";
import { ChevronDown, CircleDot, CircleQuestionMark, Inbox, Search, SlidersHorizontal, Siren, X } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { RoleGate } from "@/components/common/role-gate";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { useApp } from "@/components/providers/app-provider";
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
import type { Incident, Priority, ResponseState, VerificationState } from "@/lib/domain/types";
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

/** Filters other than search and order, for the count on the Filters button. */
const PANEL_KEYS = ["barangay", "category", "verification", "priority", "response", "dateFrom", "dateTo"] as const;

function QuickFilter({
  label,
  count,
  icon: Icon,
  active,
  onClick,
}: {
  label: string;
  count: number;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors",
        active ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
      )}
    >
      <Icon className="size-4" aria-hidden />
      {label}
      <span className={cn("tabular-nums", !active && "text-muted-foreground")}>{count}</span>
    </button>
  );
}

function IncidentList({ items }: { items: Incident[] }) {
  return (
    <ul className="space-y-2">
      {items.map((i) => (
        <li key={i.id}>
          <IncidentRow incident={i} href={`/admin/incidents/${i.id}`} />
        </li>
      ))}
    </ul>
  );
}

function Group({ id, title, hint, items, empty }: { id: string; title: string; hint: string; items: Incident[]; empty: string }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="flex items-baseline gap-2 text-base font-bold">
        {title} <span className="text-sm font-semibold text-muted-foreground tabular-nums">{items.length}</span>
      </h2>
      <p className="mb-2 text-sm text-muted-foreground">{hint}</p>
      {items.length ? <IncidentList items={items} /> : <p className="rounded-xl border border-dashed px-4 py-3 text-sm text-muted-foreground">{empty}</p>}
    </section>
  );
}

function Inbox_() {
  const { backend, persona } = useApp();
  const [filters, setFilters] = useState<IncidentFilters>(EMPTY);
  const [panelOpen, setPanelOpen] = useState(false);
  const q = useLiveQuery(() => backend.listIncidents(persona), [backend, persona], ["incidents"]);

  const all = useMemo(() => q.data ?? [], [q.data]);
  const summary = useMemo(() => summarizeIncidents(all), [all]);
  const shown = useMemo(() => filterIncidents(all, filters), [all, filters]);
  const set = (patch: Partial<IncidentFilters>) => setFilters((f) => ({ ...f, ...patch }));
  // A quick filter replaces the other filters (but keeps the order); pressing it again clears it.
  const isQuick = (patch: Partial<IncidentFilters>) =>
    JSON.stringify({ ...EMPTY, ...patch, sort: filters.sort }) === JSON.stringify(filters);
  const quick = (patch: Partial<IncidentFilters>) =>
    setFilters((f) => (isQuick(patch) ? { ...EMPTY, sort: f.sort } : { ...EMPTY, ...patch, sort: f.sort }));
  const filtered = JSON.stringify({ ...filters, sort: EMPTY.sort }) !== JSON.stringify(EMPTY);
  const panelCount = PANEL_KEYS.filter((k) => filters[k] !== EMPTY[k]).length;
  const clearFilters = () => setFilters((f) => ({ ...EMPTY, sort: f.sort }));

  if (q.loading) return <LoadingState label="Loading incidents…" />;
  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />;

  const needsAction = shown.filter((i) => i.response === "new" || i.response === "acknowledged");
  const withTeam = shown.filter((i) => i.response === "assigned" || i.response === "in_progress");
  const resolved = shown.filter((i) => i.response === "resolved");

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Label htmlFor="f-search" className="sr-only">
              Search by reference, description or location
            </Label>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              id="f-search"
              type="search"
              placeholder="Search reference, place or words"
              className="pl-9"
              value={filters.search}
              onChange={(e) => set({ search: e.target.value })}
            />
          </div>
          <Button variant="outline" className="min-h-11 shrink-0" aria-expanded={panelOpen} aria-controls="filter-panel" onClick={() => setPanelOpen((o) => !o)}>
            <SlidersHorizontal aria-hidden /> Filters
            {panelCount ? <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground tabular-nums">{panelCount}</span> : null}
            <ChevronDown className={cn("transition-transform", panelOpen && "rotate-180")} aria-hidden />
          </Button>
        </div>

        <div role="group" aria-label="Quick filters" className="flex flex-wrap items-center gap-2">
          <QuickFilter label="Urgent" count={summary.urgentUnresolved} icon={Siren} active={isQuick({ priority: "urgent" })} onClick={() => quick({ priority: "urgent" })} />
          <QuickFilter label="New" count={summary.newReports} icon={CircleDot} active={isQuick({ response: "new" })} onClick={() => quick({ response: "new" })} />
          <QuickFilter
            label="Unverified"
            count={summary.unverified}
            icon={CircleQuestionMark}
            active={isQuick({ verification: "unverified" })}
            onClick={() => quick({ verification: "unverified" })}
          />
          {filtered ? (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X aria-hidden /> Clear filters
            </Button>
          ) : null}
        </div>

        {panelOpen ? (
          <section id="filter-panel" aria-label="Filters" className="grid grid-cols-2 gap-3 rounded-xl border bg-card p-3 sm:p-4 md:grid-cols-4">
            {persona.role === "city" ? (
              <FilterSelect id="f-brgy" label="Barangay" value={filters.barangay!} onChange={(v) => set({ barangay: v as IncidentFilters["barangay"] })}>
                <option value="all">All barangays</option>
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
              <option value="all">Any</option>
              {(Object.keys(VERIFICATION_LABELS) as VerificationState[]).map((k) => (
                <option key={k} value={k}>
                  {VERIFICATION_LABELS[k]}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect id="f-pri" label="Priority" value={filters.priority!} onChange={(v) => set({ priority: v as IncidentFilters["priority"] })}>
              <option value="all">Any</option>
              {(Object.keys(PRIORITY_LABELS) as Priority[]).map((k) => (
                <option key={k} value={k}>
                  {PRIORITY_LABELS[k]}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect id="f-resp" label="Response" value={filters.response!} onChange={(v) => set({ response: v as IncidentFilters["response"] })}>
              <option value="all">Any</option>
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
            <FilterSelect id="f-sort" label="Order" value={filters.sort!} onChange={(v) => set({ sort: v as IncidentFilters["sort"] })}>
              <option value="urgent_first">Urgent first</option>
              <option value="updated_desc">Last updated</option>
              <option value="received_desc">Newest received</option>
            </FilterSelect>
          </section>
        ) : null}
      </div>

      <p className="sr-only" aria-live="polite">
        Showing {shown.length} of {all.length} incidents
      </p>

      {shown.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={all.length === 0 ? "No incidents yet" : "No incidents match these filters"}
          action={filtered ? <Button variant="outline" onClick={clearFilters}>Clear filters</Button> : undefined}
        />
      ) : (
        <>
          <Group id="g-action" title="Needs action" hint="New reports, and acknowledged ones without a team." items={needsAction} empty="Nothing waiting." />
          <Group id="g-team" title="With a team" hint="A response team is assigned or working on it." items={withTeam} empty="No team is out on a case." />
          {resolved.length ? (
            <details key={String(filtered)} open={filtered} className="group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-base font-bold [&::-webkit-details-marker]:hidden">
                Resolved <span className="text-sm font-semibold text-muted-foreground tabular-nums">{resolved.length}</span>
                <ChevronDown className="size-5 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="mt-2">
                <IncidentList items={resolved} />
              </div>
            </details>
          ) : null}
        </>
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
  const { persona, hydrated } = useApp();
  return (
    <PageLayout width="wide">
      <PageHeader
        title="Incident dashboard"
        description={hydrated && persona.role === "barangay" ? `Barangay ${barangayName(persona.barangay)}. Updates appear live.` : "All 27 barangays. Updates appear live."}
      />
      <RoleGate roles={["barangay", "city"]}>
        <Inbox_ />
      </RoleGate>
    </PageLayout>
  );
}
