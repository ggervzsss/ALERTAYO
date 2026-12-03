import { MockBackend } from "./mock/mock-backend";
import { DeviceStore } from "@/lib/data/outbox";
import type { FailureMode, NetworkConditions } from "@/lib/data/network";
import type { ReportInput } from "@/lib/domain/types";
import { getPersona } from "./mock/personas";

let n = 0;

export function makeEnv() {
  n++;
  const net: NetworkConditions = { online: true, failureMode: "none" };
  const backend = new MockBackend({ dbName: `test-system-${n}-${Math.random()}`, network: () => net });
  const device = new DeviceStore(backend, {
    dbName: `test-device-${n}-${Math.random()}`,
    network: () => net,
    resolveActor: (id) => getPersona(id) ?? null,
  });
  return {
    backend,
    device,
    net,
    setOnline(v: boolean) {
      net.online = v;
    },
    setFailure(mode: FailureMode) {
      net.failureMode = mode;
    },
  };
}

export const persona = (id: string) => {
  const p = getPersona(id);
  if (!p) throw new Error(`unknown persona ${id}`);
  return p;
};

export function validInput(overrides: Partial<ReportInput> = {}): ReportInput {
  return {
    category: "flooding",
    description: "Water is rising near the demo chapel.",
    barangay: "landayan",
    locationText: "Sample Street",
    pin: null,
    needsAssistance: false,
    assistanceDetails: "",
    photo: null,
    ...overrides,
  };
}

export const tinyPhoto = {
  name: "photo.jpg",
  type: "image/jpeg",
  size: 1200,
  dataUrl: "data:image/jpeg;base64,AAAA",
};
