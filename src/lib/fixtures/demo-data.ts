/**
 * Seed data for the demo system. Everything here is synthetic.
 * Timestamps are generated relative to the moment of seeding so the demo
 * always shows a mix of recent and outdated information.
 */
import type {
  Advisory,
  Assignment,
  EvacuationCenter,
  Incident,
  IncidentEvent,
  IncidentCategory,
  BarangayId,
  Priority,
  ResponseState,
  VerificationState,
} from "../domain/types";
import { formatReferenceNo } from "../ids";
import { getPersona } from "./personas";

export const SEED_VERSION = 1;
export const SAMPLE_SOURCE_LABEL = "ALERTAYO demo content (sample — not an official source)";

export interface SeedBundle {
  advisories: Advisory[];
  centers: EvacuationCenter[];
  incidents: Incident[];
  events: IncidentEvent[];
  nextReferenceNo: number;
}

export function buildSeed(nowMs: number = Date.now()): SeedBundle {
  const ago = (hours: number) => new Date(nowMs - hours * 3_600_000).toISOString();
  const city = getPersona("city-ops")!;

  const advisories: Advisory[] = [
    {
      id: "adv-seed-1",
      title: "Sample: Heavy rainfall advisory for demo areas",
      message:
        "SAMPLE TEXT FOR THE DEMO. Moderate to heavy rain is being simulated over the demo barangays. Low-lying demo streets may experience flooding.",
      level: "caution",
      affectedAreas: ["Demo Barangay A", "Demo Barangay B"],
      sourceLabel: SAMPLE_SOURCE_LABEL,
      recommendedActions: [
        "Monitor official channels for real advisories.",
        "Prepare a go-bag with water, food, medicine, and documents.",
        "Avoid walking or driving through floodwater.",
      ],
      issuedAt: ago(14),
      updatedAt: ago(5),
      status: "superseded",
      supersedesId: null,
      supersededById: "adv-seed-2",
      changeSummary: null,
      origin: "seeded_sample",
      createdById: city.id,
      createdByName: city.name,
    },
    {
      id: "adv-seed-2",
      title: "Sample update: Heavy rainfall advisory — flooding reported in demo low-lying areas",
      message:
        "SAMPLE TEXT FOR THE DEMO. This update replaces the earlier sample rainfall advisory. Simulated flooding is reported in low-lying parts of Demo Barangay A. Demo evacuation centers are open.",
      level: "warning",
      affectedAreas: ["Demo Barangay A", "Demo Barangay B"],
      sourceLabel: SAMPLE_SOURCE_LABEL,
      recommendedActions: [
        "If your area floods, move to higher ground or a demo evacuation center.",
        "Bring your go-bag and essential medicines.",
        "Follow instructions from authorities in real emergencies.",
      ],
      issuedAt: ago(5),
      updatedAt: ago(5),
      status: "active",
      supersedesId: "adv-seed-1",
      supersededById: null,
      changeSummary: "Raised from caution to warning; added information on simulated flooding and open demo centers.",
      origin: "seeded_sample",
      createdById: city.id,
      createdByName: city.name,
    },
    {
      id: "adv-seed-3",
      title: "Sample: Typhoon season preparedness reminder",
      message:
        "SAMPLE TEXT FOR THE DEMO. Review your household plan, know where your nearest evacuation center is, and keep emergency supplies ready.",
      level: "information",
      affectedAreas: ["All demo areas"],
      sourceLabel: SAMPLE_SOURCE_LABEL,
      recommendedActions: [
        "Agree on a family meeting place.",
        "Keep phones charged and a flashlight ready.",
        "Check on elderly neighbors and persons with disabilities.",
      ],
      issuedAt: ago(30),
      updatedAt: ago(30),
      status: "active",
      supersedesId: null,
      supersededById: null,
      changeSummary: null,
      origin: "seeded_sample",
      createdById: city.id,
      createdByName: city.name,
    },
  ];

  const centers: EvacuationCenter[] = [
    {
      id: "ctr-1",
      name: "Demo Covered Court A (fictional)",
      barangay: "demo-a",
      addressLabel: "Demo location — fictional site in Demo Barangay A",
      location: { lat: 14.3632, lng: 121.0388 },
      capacity: 200,
      occupancy: 186,
      status: "open",
      resources: [
        { id: "r1", name: "Drinking water", quantity: 120, unit: "liters", level: "low" },
        { id: "r2", name: "Food packs", quantity: 150, unit: "packs", level: "adequate" },
        { id: "r3", name: "Sleeping mats", quantity: 40, unit: "pcs", level: "low" },
      ],
      needs: ["Additional sleeping mats", "Drinking water"],
      notes: "Nearly full in this demo scenario.",
      updatedAt: ago(1),
      updatedById: city.id,
      updatedByName: city.name,
    },
    {
      id: "ctr-2",
      name: "Demo Elementary School B (fictional)",
      barangay: "demo-b",
      addressLabel: "Demo location — fictional site in Demo Barangay B",
      location: { lat: 14.3478, lng: 121.0508 },
      capacity: 350,
      occupancy: 120,
      status: "open",
      resources: [
        { id: "r4", name: "Drinking water", quantity: 0, unit: "liters", level: "out" },
        { id: "r5", name: "Food packs", quantity: 60, unit: "packs", level: "low" },
        { id: "r6", name: "Hygiene kits", quantity: 0, unit: "kits", level: "out" },
        { id: "r7", name: "First aid kits", quantity: 6, unit: "kits", level: "adequate" },
      ],
      needs: ["Drinking water", "Hygiene kits", "Infant formula and diapers", "Food packs"],
      notes: "Outstanding supply needs in this demo scenario.",
      updatedAt: ago(3),
      updatedById: city.id,
      updatedByName: city.name,
    },
    {
      id: "ctr-3",
      name: "Demo Multi-purpose Hall A2 (fictional)",
      barangay: "demo-a",
      addressLabel: "Demo location — fictional site in Demo Barangay A",
      location: { lat: 14.3572, lng: 121.0352 },
      capacity: 120,
      occupancy: 0,
      status: "standby",
      resources: [
        { id: "r8", name: "Food packs", quantity: 80, unit: "packs", level: "adequate" },
        { id: "r9", name: "Folding beds", quantity: 20, unit: "pcs", level: "adequate" },
      ],
      needs: [],
      notes: "On standby. Information not updated recently in this demo scenario.",
      updatedAt: ago(26),
      updatedById: city.id,
      updatedByName: city.name,
    },
  ];

  // ---- Incidents -------------------------------------------------------
  interface Spec {
    owner: string | null;
    desk?: { by: string; alias: string };
    category: IncidentCategory;
    barangay: BarangayId;
    description: string;
    location: string;
    pin: { lat: number; lng: number } | null;
    needs: boolean;
    needsDetails?: string;
    verification: VerificationState;
    priority: Priority;
    response: ResponseState;
    hoursAgo: number;
    responder?: string;
    resolution?: string;
    progress?: string;
  }

  const specs: Spec[] = [
    {
      owner: "res-ana",
      category: "flooding",
      barangay: "demo-a",
      description: "Water is rising quickly on our street. An elderly neighbor cannot leave the house alone.",
      location: "Near the demo chapel, Sample Street",
      pin: { lat: 14.3601, lng: 121.0462 },
      needs: true,
      needsDetails: "Elderly neighbor needs help moving to the demo center.",
      verification: "unverified",
      priority: "urgent",
      response: "acknowledged",
      hoursAgo: 0.6,
    },
    {
      owner: "res-ana",
      category: "blocked_road",
      barangay: "demo-a",
      description: "A fallen tree is blocking one lane of the road near the demo market.",
      location: "Demo market entrance",
      pin: null,
      needs: false,
      verification: "unverified",
      priority: "unassessed",
      response: "new",
      hoursAgo: 1.2,
    },
    {
      owner: "res-ben",
      category: "damaged_infrastructure",
      barangay: "demo-b",
      description: "Drainage cover is broken and open beside the footpath. Dangerous at night.",
      location: "Beside the demo basketball court",
      pin: { lat: 14.3512, lng: 121.0531 },
      needs: false,
      verification: "verified",
      priority: "routine",
      response: "acknowledged",
      hoursAgo: 4,
    },
    {
      owner: "res-ben",
      category: "assistance_request",
      barangay: "demo-b",
      description: "Family of five needs transport to the evacuation center. Water is knee-deep.",
      location: "End of Sample Lane",
      pin: { lat: 14.3489, lng: 121.0577 },
      needs: true,
      needsDetails: "Transport for five people including two children.",
      verification: "verified",
      priority: "urgent",
      response: "assigned",
      hoursAgo: 2.5,
      responder: "resp-alpha",
    },
    {
      owner: "res-carla",
      category: "flooding",
      barangay: "demo-a",
      description: "Flooding inside several houses along the creek side.",
      location: "Creek-side row, Sample Purok 2",
      pin: { lat: 14.3592, lng: 121.0481 },
      needs: true,
      needsDetails: "Help moving belongings to higher ground.",
      verification: "verified",
      priority: "routine",
      response: "in_progress",
      hoursAgo: 6,
      responder: "resp-alpha",
      progress: "Team Alpha (demo) on site, helping residents move belongings.",
    },
    {
      owner: "res-ben",
      category: "blocked_road",
      barangay: "demo-b",
      description: "Road reported blocked by debris near the demo school.",
      location: "Demo school gate",
      pin: null,
      needs: false,
      verification: "disputed",
      priority: "routine",
      response: "acknowledged",
      hoursAgo: 8,
    },
    {
      owner: "res-ben",
      category: "flooding",
      barangay: "demo-b",
      description: "Street flooding near the demo plaza made the road impassable to small vehicles.",
      location: "Demo plaza, east side",
      pin: { lat: 14.3521, lng: 121.0566 },
      needs: true,
      needsDetails: "Request to clear the drainage.",
      verification: "verified",
      priority: "routine",
      response: "resolved",
      hoursAgo: 20,
      responder: "resp-bravo",
      progress: "Team Bravo (demo) clearing debris from the drainage inlet.",
      resolution: "Drainage inlet cleared in the simulation; water receded. No further action needed.",
    },
    {
      owner: null,
      desk: { by: "brgy-a", alias: "Mr. T (walk-in)" },
      category: "assistance_request",
      barangay: "demo-a",
      description: "Walk-in at the barangay desk asking for food packs for a household of three.",
      location: "Sample Purok 4",
      pin: null,
      needs: true,
      needsDetails: "Food packs for three people.",
      verification: "unverified",
      priority: "unassessed",
      response: "new",
      hoursAgo: 0.3,
    },
    {
      owner: "res-carla",
      category: "damaged_infrastructure",
      barangay: "demo-a",
      description: "Electric post leaning after strong winds; wires hanging low.",
      location: "Corner of Sample Street and Example Road",
      pin: { lat: 14.3618, lng: 121.0418 },
      needs: true,
      needsDetails: "Area needs to be cordoned off.",
      verification: "verified",
      priority: "urgent",
      response: "assigned",
      hoursAgo: 3,
      responder: "resp-bravo",
    },
    {
      owner: "res-ben",
      category: "flooding",
      barangay: "demo-b",
      description: "Water starting to enter the ground floor of houses along Sample Lane.",
      location: "Sample Lane, middle section",
      pin: null,
      needs: false,
      verification: "unverified",
      priority: "unassessed",
      response: "new",
      hoursAgo: 0.8,
    },
  ];

  const staffFor = (b: BarangayId) => getPersona(b === "demo-a" ? "brgy-a" : "brgy-b")!;
  const incidents: Incident[] = [];
  const events: IncidentEvent[] = [];
  let evN = 0;

  specs.forEach((s, idx) => {
    const id = `inc-seed-${idx + 1}`;
    const receivedH = s.hoursAgo;
    const staff = staffFor(s.barangay);
    const enteredBy = s.desk ? getPersona(s.desk.by)! : getPersona(s.owner)!;
    const ev = (
      hoursAgo: number,
      actorId: string,
      type: IncidentEvent["type"],
      visibility: IncidentEvent["visibility"],
      note: string | null,
      data: Record<string, string> = {},
    ) => {
      const actor = getPersona(actorId)!;
      events.push({
        id: `ev-seed-${++evN}`,
        incidentId: id,
        at: ago(hoursAgo),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        type,
        note,
        visibility,
        data,
      });
    };

    let t = receivedH;
    const step = () => (t = Math.max(0.05, t - Math.max(0.1, receivedH / 6)));
    ev(t, enteredBy.id, "received", "resident", null, s.desk ? { source: "assistance_desk" } : {});

    const reached = (r: ResponseState) => {
      const order: ResponseState[] = ["new", "acknowledged", "assigned", "in_progress", "resolved"];
      return order.indexOf(s.response) >= order.indexOf(r);
    };

    if (reached("acknowledged")) ev(step(), staff.id, "acknowledged", "resident", null);
    if (s.verification !== "unverified") {
      ev(step(), staff.id, "verification_changed", "resident", null, { from: "unverified", to: s.verification });
      if (s.verification === "disputed") {
        ev(t, staff.id, "note", "internal", "Barangay patrol (simulated) found the road passable. Awaiting photo confirmation.");
      }
    }
    if (s.priority !== "unassessed") {
      ev(step(), staff.id, "priority_changed", "internal", s.priority === "urgent" ? "Possible risk to life — treat as urgent." : null, {
        from: "unassessed",
        to: s.priority,
      });
    }

    const assignments: Assignment[] = [];
    if (s.responder && reached("assigned")) {
      const resp = getPersona(s.responder)!;
      const at = step();
      assignments.push({
        id: `asg-seed-${idx + 1}`,
        responderId: resp.id,
        responderName: resp.name,
        assignedById: city.id,
        assignedByName: city.name,
        assignedAt: ago(at),
        instructions: "Coordinate with barangay staff on arrival (demo instruction).",
        endedAt: null,
        endReason: null,
      });
      ev(at, city.id, "assigned", "resident", null, { responderId: resp.id, responderName: resp.name, reassigned: "false" });
      if (s.progress && reached("in_progress")) ev(step(), resp.id, "progress", "resident", s.progress);
      if (s.resolution) {
        const rAt = step();
        assignments[0].endedAt = ago(rAt);
        assignments[0].endReason = "resolved";
        ev(rAt, resp.id, "resolved", "resident", s.resolution);
      }
    }

    const owner = s.owner ? getPersona(s.owner)! : null;
    incidents.push({
      id,
      referenceNo: formatReferenceNo(idx + 1),
      clientSubmissionId: `sub_seed_${idx + 1}`,
      ownerId: owner?.id ?? null,
      source: s.desk ? "assistance_desk" : "resident_app",
      enteredById: enteredBy.id,
      enteredByName: enteredBy.name,
      assistedPersonAlias: s.desk?.alias ?? null,
      category: s.category,
      description: s.description,
      barangay: s.barangay,
      locationText: s.location,
      pin: s.pin ? { ...s.pin, source: "map" } : null,
      needsAssistance: s.needs,
      assistanceDetails: s.needsDetails ?? "",
      photo: { status: "none" },
      verification: s.verification,
      response: s.response,
      priority: s.priority,
      assignments,
      reportedAt: ago(receivedH + 0.02),
      receivedAt: ago(receivedH),
      updatedAt: ago(t),
    });
  });

  return { advisories, centers, incidents, events, nextReferenceNo: specs.length + 1 };
}
