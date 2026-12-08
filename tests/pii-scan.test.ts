import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { scanJsonForPii, scanRawTextForPii } from "../scripts/lib/pii-scan.js";

describe("PII scan", () => {
  it("passes clean public operator metadata", () => {
    const clean = {
      operator_id: "example-op",
      name_en: "Example Committee",
      name_ne: "उदाहरण समिति",
      type: "regional_bus_samiti",
      office_area_en: "Butwal Bus Park area",
    };
    assert.equal(scanJsonForPii(clean).length, 0);
  });

  it("detects Nepali mobile numbers", () => {
    const bad = { contact: "call 9841234567 for booking" };
    const findings = scanJsonForPii(bad);
    assert.ok(findings.some((f) => f.rule === "nepal_mobile"));
  });

  it("detects +977 mobile format", () => {
    const findings = scanRawTextForPii("desk +977-9812345678", "test");
    assert.ok(findings.some((f) => f.rule === "nepal_mobile"));
  });

  it("detects forbidden sensitive keys", () => {
    const bad = { owner_name: "Someone Private" };
    const findings = scanJsonForPii(bad);
    assert.ok(findings.some((f) => f.rule === "sensitive_key"));
  });

  it("detects citizenship number pattern", () => {
    const findings = scanRawTextForPii("id 12-34-56-12345", "test");
    assert.ok(findings.some((f) => f.rule === "citizenship_number"));
  });

  it("detects personal email domains", () => {
    const findings = scanRawTextForPii("reach me at driver@gmail.com", "test");
    assert.ok(findings.some((f) => f.rule === "personal_email"));
  });
});