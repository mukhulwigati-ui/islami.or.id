import { legacyNewsRedirect } from "@/lib/portal-links.mjs";

type Context = { params: Promise<{ slug: string }> };
export async function GET(_request: Request, { params }: Context) {
  return legacyNewsRedirect((await params).slug);
}
export const HEAD = GET;
