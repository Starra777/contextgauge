import type { Metadata } from "next";
import { Workbench } from "@/components/workbench";
import { isConfigured } from "@/lib/server/env";
import { getPricing } from "@/lib/server/prices";

export const metadata: Metadata = { title: "Check a prompt | ContextGauge" };
// Read the key per request, so the page reflects the running server.
export const dynamic = "force-dynamic";

export default async function Page() {
  // Only yes or no crosses to the browser, never the key.
  return <Workbench connected={isConfigured()} pricing={await getPricing()} now={new Date().toISOString()} />;
}
