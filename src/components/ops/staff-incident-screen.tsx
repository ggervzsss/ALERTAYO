"use client";

import { RoleGate } from "@/components/common/role-gate";
import { IncidentWorkspace } from "./incident-workspace";

export function StaffIncidentScreen() {
  return (
    <RoleGate roles={["barangay", "city"]}>
      <IncidentWorkspace perspective="staff" />
    </RoleGate>
  );
}

export function ResponderIncidentScreen() {
  return (
    <RoleGate roles={["responder"]}>
      <IncidentWorkspace perspective="responder" />
    </RoleGate>
  );
}
