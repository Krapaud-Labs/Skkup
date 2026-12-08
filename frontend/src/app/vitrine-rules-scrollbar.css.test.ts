import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";

const globalsCss = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");
const dashboardRules = readFileSync(resolve(process.cwd(), "src/components/legal/LocalizedReglementDocument.tsx"), "utf8");

test("the public rules scrollbar reuses violet tokens without styling the dashboard reader", () => {
  expect(globalsCss).toContain(".skuup-violet-scrollbar { scrollbar-color: var(--dashboard-scrollbar-thumb) var(--dashboard-scrollbar-track)");
  expect(globalsCss).toContain(".skuup-violet-scrollbar::-webkit-scrollbar-thumb");
  expect(globalsCss).toContain(".skuup-vitrine-rules-content { text-align: left; }");
  expect(dashboardRules).not.toContain("skuup-violet-scrollbar");
});
