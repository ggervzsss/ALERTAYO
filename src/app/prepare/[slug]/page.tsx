import type { Metadata } from "next";
import { PageLayout } from "@/components/layout/page";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, CircleCheckBig, Info, TriangleExclamationPoint } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { Checklist } from "@/components/prepare/checklist";
import { EmergencyHotlines, GUIDE_ICONS } from "@/components/prepare/prepare-ui";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { GUIDES, guideBySlug } from "@/lib/domain/preparedness";
import { cn } from "@/lib/utils";

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return { title: guideBySlug(slug)?.title ?? "Preparedness" };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = guideBySlug(slug);
  if (!guide) notFound();
  const Icon = GUIDE_ICONS[guide.icon];
  const index = GUIDES.indexOf(guide);
  const nextGuide = GUIDES[(index + 1) % GUIDES.length];

  return (
    <PageLayout className="space-y-4">
      <PageHeader title={guide.title} backHref="/" backLabel="Home" />
      <div className="flex items-start gap-3">
        <span className={cn("inline-flex size-12 shrink-0 items-center justify-center rounded-xl", guide.tone)}>
          <Icon className="size-7" aria-hidden />
        </span>
        <p className="text-sm leading-relaxed sm:text-base">{guide.intro}</p>
      </div>

      {guide.checklist ? (
        <Checklist slug={guide.slug} sections={guide.sections} />
      ) : (
        guide.sections.map((s) => (
          <Card key={s.heading} className="p-4">
            <h2 className="text-lg font-bold">{s.heading}</h2>
            <ul className="mt-2 space-y-2">
              {s.items.map((it) => (
                <li key={it} className="flex gap-2 text-sm leading-relaxed">
                  <CircleCheckBig className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  {it}
                </li>
              ))}
            </ul>
          </Card>
        ))
      )}

      {guide.warnings?.length ? (
        <Alert tone="danger">
          <TriangleExclamationPoint aria-hidden />
          <AlertTitle>Important</AlertTitle>
          <AlertDescription>
            <ul className="list-disc space-y-1 pl-4">
              {guide.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}

      <Alert tone="neutral">
        <Info aria-hidden />
        <AlertDescription>
          <p>This is general guidance. Always follow instructions from PAGASA, PHIVOLCS, your barangay and City Operations.</p>
        </AlertDescription>
      </Alert>

      <EmergencyHotlines />

      <Link
        href={`/prepare/${nextGuide.slug}`}
        className="flex min-h-14 items-center gap-3 rounded-xl border bg-card p-4 shadow-sm hover:bg-accent"
      >
        <span className="flex-1">
          <span className="block text-xs text-muted-foreground">Next guide</span>
          <span className="block font-semibold">{nextGuide.title}</span>
        </span>
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
      </Link>
    </PageLayout>
  );
}
