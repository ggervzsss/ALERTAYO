import type { Metadata } from "next";
import { Backpack, CircleCheckBig, House, Info, Phone } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = { title: "Preparedness" };

const SECTIONS = [
  {
    title: "Before a typhoon",
    icon: House,
    items: [
      "Know your nearest evacuation center and how to get there by more than one way.",
      "Agree on a family meeting place and how you will contact each other.",
      "Secure loose objects outside your home and clear nearby drainage if safe to do so.",
      "Keep phones and power banks charged. Save official hotlines from your local government.",
      "Check on elderly neighbors, persons with disabilities, and families with young children.",
    ],
  },
  {
    title: "Go-bag checklist",
    icon: Backpack,
    items: [
      "Drinking water and ready-to-eat food for at least three days",
      "Medicines, prescriptions and a basic first aid kit",
      "Flashlight, batteries, whistle and a battery-powered radio",
      "Copies of important documents in a waterproof bag",
      "Extra clothes, blanket, hygiene items, and items for infants or older people",
      "Some cash in small denominations",
    ],
  },
  {
    title: "During a typhoon or flood",
    icon: Info,
    items: [
      "Follow instructions from authorities. Evacuate early when advised.",
      "Do not walk, swim or drive through floodwater. It may be deeper or faster than it looks.",
      "Stay away from fallen power lines and damaged structures.",
      "Turn off electricity at the main switch if water is entering your home and it is safe to do so.",
    ],
  },
  {
    title: "After a typhoon",
    icon: CircleCheckBig,
    items: [
      "Return home only when authorities say it is safe.",
      "Watch out for damaged roads, debris and electrical hazards.",
      "Boil or treat drinking water if supply may be contaminated.",
      "Report damage and needs through official channels.",
    ],
  },
];

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Preparedness information"
        description="General preparedness tips for the demo. Always follow guidance from official government sources."
      />
      <div className="space-y-4">
        {SECTIONS.map((s) => (
          <Card key={s.title} className="p-4">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <s.icon className="size-5 text-primary" aria-hidden /> {s.title}
            </h2>
            <ul className="mt-2 space-y-2">
              {s.items.map((it) => (
                <li key={it} className="flex gap-2 text-sm leading-relaxed">
                  <CircleCheckBig className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  {it}
                </li>
              ))}
            </ul>
          </Card>
        ))}
        <Card className="border-yellow-400 bg-yellow-50 p-4">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Phone className="size-5" aria-hidden /> Emergency contacts
          </h2>
          <p className="mt-1 text-sm">
            Placeholder: official local hotlines are not listed in this prototype because they must be confirmed with the
            City of San Pedro before any real use. Use the numbers published by your local government.
          </p>
        </Card>
      </div>
    </div>
  );
}
