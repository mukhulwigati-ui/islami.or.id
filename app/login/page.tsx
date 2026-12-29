import IdentityOnlyLogin from "@/components/IdentityOnlyLogin";
import RestrictedServicePage from "@/components/RestrictedServicePage";
import { getIdentityConfig } from "@/lib/service-availability";

export const dynamic = "force-dynamic";
export default function LoginPage() {
  const config = getIdentityConfig();
  return config ? <IdentityOnlyLogin config={config} /> : <RestrictedServicePage account />;
}
