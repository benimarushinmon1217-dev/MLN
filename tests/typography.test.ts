import assert from "node:assert/strict";
import test from "node:test";
import { toTitleCase } from "../src/lib/typography.js";

test("toTitleCase formats headings consistently while preserving minor words, acronyms, brands, and units", () => {
  assert.equal(toTitleCase("Our management team"), "Our Management Team");
  assert.equal(toTitleCase("Company updates"), "Company Updates");
  assert.equal(toTitleCase("Sustainability and efficiency"), "Sustainability and Efficiency");
  assert.equal(toTitleCase("All products"), "All Products");
  assert.equal(toTitleCase("Product finder"), "Product Finder");
  assert.equal(toTitleCase("Compare products"), "Compare Products");
  assert.equal(toTitleCase("Your shortlist"), "Your Shortlist");
  assert.equal(toTitleCase("Product resources"), "Product Resources");
  assert.equal(toTitleCase("What brings you to MLN?"), "What Brings You to MLN?");
  assert.equal(toTitleCase("VoltShield capacitor-based products"), "VoltShield Capacitor-Based Products");
  assert.equal(toTitleCase("CardioVolt food supplement"), "CardioVolt Food Supplement");
  assert.equal(toTitleCase("SilverVolt · 30 µF"), "SilverVolt · 30 µF");
  assert.equal(toTitleCase("Print or save as PDF"), "Print or Save as PDF");
});
