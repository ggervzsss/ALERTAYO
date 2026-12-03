"use client";

import { RoleGate } from "@/components/common/role-gate";
import { IncidentWorkspace } from "./incident-workspace";

export function StaffIncidentScreen() {
  return (
    <RoleGate roles={["barangay", "city"]} stayOnPage title="For operations personnel">
      <IncidentWorkspace perspective="staff" />
    </RoleGate>
  );
}

export function ResponderIncidentScreen() {
  return (
    <RoleGate roles={["responder"]} stayOnPage title="For responders">
      <IncidentWorkspace perspective="responder" />
    </RoleGate>
  );
}
