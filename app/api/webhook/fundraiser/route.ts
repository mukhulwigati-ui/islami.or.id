import { deniedServiceResponse } from "@/lib/service-availability";

// Intentionally fail closed. The retained legacy-handler.ts is not connected
// to this public route until authorization and data isolation have been reviewed.
export const dynamic = "force-dynamic";
export function POST(): Response {
  return deniedServiceResponse("fundraiser");
}
