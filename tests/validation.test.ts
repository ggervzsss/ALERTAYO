import { describe, expect, it } from "vitest";
import { LIMITS, validatePhotoFile, validateReportInput, errorsForStep } from "@/lib/domain/validation";
import { EMPTY_REPORT_INPUT } from "@/lib/domain/validation";
import { persona, validInput } from "./helpers";

describe("report validation", () => {
  it("accepts a complete report", () => {
    expect(validateReportInput(validInput())).toEqual({});
  });

  it("reports every missing required field without changing the input", () => {
    const input = { ...EMPTY_REPORT_INPUT, description: "short" };
    const snapshot = JSON.stringify(input);
    const errors = validateReportInput(input);
    expect(Object.keys(errors).sort()).toEqual(
      ["barangay", "category", "description", "locationText", "needsAssistance"].sort(),
    );
    expect(JSON.stringify(input)).toBe(snapshot);
  });

  it("scopes errors to the current form step", () => {
    const errors = validateReportInput(EMPTY_REPORT_INPUT);
    expect(Object.keys(errorsForStep(errors, 0))).toEqual(["category"]);
    expect(Object.keys(errorsForStep(errors, 2))).toEqual(["needsAssistance"]);
  });

  it("checks photo type and size", () => {
    expect(validatePhotoFile({ type: "image/jpeg", size: 1000 })).toBeNull();
    expect(validatePhotoFile({ type: "application/pdf", size: 1000 })).toMatch(/JPG, PNG, or WebP/);
    expect(validatePhotoFile({ type: "image/png", size: LIMITS.photoMaxBytes + 1 })).toMatch(/too large/);
  });

  it("rejects an invalid map pin but allows no pin", () => {
    expect(validateReportInput(validInput({ pin: null })).pin).toBeUndefined();
    expect(validateReportInput(validInput({ pin: { lat: 200, lng: 0, source: "map" } })).pin).toBeDefined();
  });

  it("requires an alias for assistance-desk entries and scopes barangay personnel", () => {
    const desk = validateReportInput(validInput(), { mode: "desk", actor: persona("brgy-a") });
    expect(desk.assistedPersonAlias).toBeDefined();
    const wrongBarangay = validateReportInput(validInput({ barangay: "demo-b", assistedPersonAlias: "J.D." }), {
      mode: "desk",
      actor: persona("brgy-a"),
    });
    expect(wrongBarangay.barangay).toMatch(/own demo barangay/);
  });
});
