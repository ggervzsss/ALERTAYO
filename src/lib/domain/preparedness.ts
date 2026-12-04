/**
 * Preparedness guides shown on the resident home and under /prepare/<slug>.
 *
 * General public-safety guidance in plain language. It never replaces
 * instructions from PAGASA, PHIVOLCS, the barangay or City Operations, and each
 * guide says so.
 */

export type GuideIcon = "house" | "backpack" | "storm" | "sunrise" | "quake" | "flame" | "family";

export interface GuideSection {
  heading: string;
  items: string[];
}

export interface PreparednessGuide {
  slug: string;
  /** Button label on the home screen. */
  title: string;
  /** One line under the title. */
  summary: string;
  icon: GuideIcon;
  /** Tailwind classes for the icon tile. */
  tone: string;
  /** Shown above the sections, e.g. why this matters. */
  intro: string;
  sections: GuideSection[];
  /** A checklist the person can tick off on this phone. */
  checklist?: boolean;
  /** Short "never do this" warnings, shown in a highlighted box. */
  warnings?: string[];
}

export const GUIDES: PreparednessGuide[] = [
  {
    slug: "before-typhoon",
    title: "Things to do before a typhoon",
    summary: "Get your home and family ready while there is time",
    icon: "house",
    tone: "bg-blue-100 text-blue-800",
    intro:
      "Most typhoons are forecast days ahead. Use that time to prepare so you can leave quickly and safely if you are asked to evacuate.",
    sections: [
      {
        heading: "When a typhoon is forecast",
        items: [
          "Follow PAGASA weather bulletins and announcements from your barangay and City Operations.",
          "Know your nearest evacuation center and at least two ways to get there.",
          "Prepare or check your go-bag, and keep it near the door.",
          "Charge phones, power banks and flashlights. Save the emergency hotlines on your phone.",
          "Store enough drinking water and ready-to-eat food for at least three days.",
          "Refill maintenance medicines so you have enough for at least a week.",
        ],
      },
      {
        heading: "Prepare your home",
        items: [
          "Bring in or tie down loose objects outside: plants, roofing sheets, signboards, laundry poles.",
          "Clear gutters and nearby drainage of garbage and leaves if it is safe to do so.",
          "Move important documents, appliances and valuables to a higher place.",
          "Trim tree branches that could fall on your house or on power lines.",
          "Know where the main power switch and water valve are, and how to turn them off.",
        ],
      },
      {
        heading: "When a wind signal is raised in Laguna",
        items: [
          "Stay indoors and away from glass windows.",
          "Evacuate early if you live in a low-lying, flood-prone or riverside area, or if authorities tell you to.",
          "Bring your go-bag and lock your house when you leave.",
          "Check on elderly neighbors, persons with disabilities, pregnant women and families with young children.",
          "Bring pets with you or leave them in a safe, raised place with food and water.",
        ],
      },
    ],
    warnings: [
      "Do not wait for floodwater to rise before you leave. Evacuating at night or through water is far more dangerous.",
    ],
  },
  {
    slug: "go-bag",
    title: "Go-bag checklist",
    summary: "What to pack so you can leave in minutes",
    icon: "backpack",
    tone: "bg-amber-100 text-amber-800",
    intro:
      "A go-bag is a ready-packed bag for each member of your family, so you can leave home quickly. Tick off items as you pack them — your checklist is saved on this phone.",
    checklist: true,
    sections: [
      {
        heading: "Water and food",
        items: [
          "Drinking water — about 4 liters per person per day, for 3 days",
          "Ready-to-eat food: canned goods, crackers, biscuits, energy bars",
          "Can opener, spoon and a cup",
        ],
      },
      {
        heading: "Health and hygiene",
        items: [
          "Maintenance medicines for at least a week, with prescriptions",
          "First aid kit: bandages, antiseptic, paracetamol, oral rehydration salts",
          "Face masks and alcohol or hand sanitizer",
          "Toothbrush, soap, sanitary pads and toilet paper",
          "Items for babies, older people or persons with disabilities (milk, diapers, hearing aid batteries)",
        ],
      },
      {
        heading: "Light, power and communication",
        items: [
          "Flashlight with extra batteries",
          "Fully charged power bank and phone charger",
          "Battery-powered radio",
          "Whistle to call for help",
        ],
      },
      {
        heading: "Documents and money",
        items: [
          "Copies of IDs, birth certificates, land titles and insurance in a waterproof bag",
          "List of family contact numbers written on paper",
          "Cash in small bills and coins",
        ],
      },
      {
        heading: "Clothing and shelter",
        items: [
          "Extra clothes, underwear and socks",
          "Raincoat or poncho and sturdy closed shoes or boots",
          "Blanket or sleeping mat",
        ],
      },
    ],
  },
  {
    slug: "during-typhoon",
    title: "During a typhoon or flood",
    summary: "Stay safe while the storm is passing",
    icon: "storm",
    tone: "bg-indigo-100 text-indigo-800",
    intro: "Stay calm, stay informed, and follow instructions from the authorities. Evacuate right away when told to.",
    sections: [
      {
        heading: "If you are at home",
        items: [
          "Stay indoors, away from windows and glass doors.",
          "Keep listening to the radio or official announcements.",
          "If water starts entering your home, turn off the electricity at the main switch — only if you are standing on a dry spot.",
          "Move to the highest floor if you cannot leave. Bring your go-bag, water and a phone.",
          "If you are trapped, call 911 and use a whistle, flashlight or bright cloth to signal for help.",
        ],
      },
      {
        heading: "If you are told to evacuate",
        items: [
          "Leave right away. Bring your go-bag and your family's medicines.",
          "Use the routes given by your barangay. Avoid riverbanks, bridges and flooded roads.",
          "Tell a relative or neighbor where you are going.",
          "Register with the staff when you arrive at the evacuation center.",
        ],
      },
    ],
    warnings: [
      "Do not walk, swim or drive through floodwater. Just 15 cm of moving water can knock you down, and 60 cm can carry away a car.",
      "Stay away from fallen power lines, electric posts and damaged buildings.",
      "Floodwater can carry leptospirosis. If you had to wade through it, wash well with soap and see a health worker.",
    ],
  },
  {
    slug: "after-typhoon",
    title: "After a typhoon",
    summary: "Return home safely and report damage",
    icon: "sunrise",
    tone: "bg-emerald-100 text-emerald-800",
    intro: "The danger is not over when the rain stops. Floods can stay high, and damaged homes and power lines can still hurt you.",
    sections: [
      {
        heading: "Before you go home",
        items: [
          "Return only when the barangay or City Operations says it is safe.",
          "Watch out for damaged roads, debris, open manholes and fallen trees.",
        ],
      },
      {
        heading: "At home",
        items: [
          "Check your house for damage before going in. Leave if you smell gas or hear cracking.",
          "Have an electrician check wiring that got wet before turning the power back on.",
          "Throw away food that touched floodwater.",
          "Boil drinking water for at least 2 minutes, or use bottled water, until the supply is declared safe.",
          "Clean and dry your home to prevent mold. Empty containers and tires where mosquitoes could breed.",
        ],
      },
      {
        heading: "Report and get help",
        items: [
          "Report blocked roads, damaged infrastructure and people needing help through ALERTAYO.",
          "Take photos of damage to your home for assistance and insurance claims.",
          "See a health worker if you have fever, muscle pain or a wound after wading through floodwater.",
        ],
      },
    ],
  },
  {
    slug: "earthquake",
    title: "Earthquake: Drop, Cover and Hold On",
    summary: "What to do before, during and after shaking",
    icon: "quake",
    tone: "bg-orange-100 text-orange-800",
    intro:
      "Earthquakes strike without warning. San Pedro and nearby towns are close to the West Valley Fault, so every family should know what to do.",
    sections: [
      {
        heading: "Before",
        items: [
          "Secure heavy furniture, cabinets and water heaters to the wall.",
          "Keep heavy objects on low shelves.",
          "Find the safe spots in each room: under a sturdy table, away from windows.",
          "Practice Drop, Cover and Hold On with your family.",
        ],
      },
      {
        heading: "During the shaking",
        items: [
          "DROP to your hands and knees.",
          "COVER your head and neck under a sturdy table or desk.",
          "HOLD ON until the shaking stops.",
          "If you are outdoors, move to an open area away from buildings, trees and power lines.",
          "If you are in a vehicle, pull over away from bridges and overpasses and stay inside.",
        ],
      },
      {
        heading: "After",
        items: [
          "Leave the building calmly once the shaking stops. Use the stairs, not the elevator.",
          "Expect aftershocks. Stay away from damaged structures.",
          "Check for injuries and for gas leaks, fire and damaged wiring.",
          "Follow PHIVOLCS and City Operations announcements.",
        ],
      },
    ],
    warnings: ["Do not run outside while the ground is still shaking — most injuries happen from falling objects."],
  },
  {
    slug: "fire",
    title: "Fire safety",
    summary: "Prevent fires and get out safely",
    icon: "flame",
    tone: "bg-red-100 text-red-800",
    intro: "Fires spread in minutes, especially in closely built neighborhoods. Prevention and a quick exit save lives.",
    sections: [
      {
        heading: "Prevent fires",
        items: [
          "Do not overload outlets or use damaged extension cords.",
          "Never leave cooking, candles or mosquito coils unattended.",
          "Keep matches and lighters away from children.",
          "Check LPG tanks and hoses for leaks with soapy water, never with a flame.",
        ],
      },
      {
        heading: "If there is a fire",
        items: [
          "Shout to warn everyone and get out right away. Do not stop to collect belongings.",
          "Stay low under the smoke and cover your nose and mouth with a cloth.",
          "Feel doors with the back of your hand before opening. Do not open a hot door.",
          "If your clothes catch fire: Stop, Drop and Roll.",
          "Once outside, stay out and call 911.",
        ],
      },
    ],
  },
  {
    slug: "family-plan",
    title: "Make a family emergency plan",
    summary: "Agree on where to meet and how to reach each other",
    icon: "family",
    tone: "bg-sky-100 text-sky-800",
    intro: "Families are often apart when disaster strikes — at school, at work or in transit. A simple plan helps you find each other.",
    sections: [
      {
        heading: "Agree as a family",
        items: [
          "Choose a meeting place near home and one outside your barangay.",
          "Pick one relative outside San Pedro whom everyone will text or call to say they are safe.",
          "Know the evacuation center for your area and the route to get there.",
          "Know the emergency plans of your children's school and your workplace.",
        ],
      },
      {
        heading: "Write it down",
        items: [
          "Write important numbers on paper and keep a copy in every go-bag and wallet.",
          "List medicines, allergies and special needs of each family member.",
          "Teach children their full name, address and a parent's number.",
        ],
      },
      {
        heading: "Practice",
        items: [
          "Go over the plan every few months, and before the rainy season starts in June.",
          "Practice the evacuation route on foot.",
          "Check your go-bags and replace expired food, water and medicines.",
        ],
      },
    ],
  },
];

export function guideBySlug(slug: string): PreparednessGuide | undefined {
  return GUIDES.find((g) => g.slug === slug);
}

/** Stable id of a checklist item, used to remember ticks on this phone. */
export function checklistItemId(sectionIndex: number, itemIndex: number): string {
  return `${sectionIndex}.${itemIndex}`;
}
