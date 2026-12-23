import { LoadCalculator } from "@/components/silva/load-calculator";
import { SilvaPage } from "@/components/silva/page-frame";
import { getProductDiscovery } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";

const title = "Electricity Calculator";
const description = "Estimate monthly electricity use and explore documented VoltShield options with MLN.";

export const metadata = createPageMetadata({ title, description, pathname: "/calculator/" });

export default function CalculatorPage() {
  const { choices } = getProductDiscovery();
  return <SilvaPage title={title} description={description} eyebrow="Customer tools"
    kinetic={{ variant: "orbital", intensity: "medium", density: "balanced", placement: "right" }}>
    <LoadCalculator choices={choices.filter((choice) => choice.kind === "electrical" && choice.specifications.capacitance !== undefined)} />
  </SilvaPage>;
}
