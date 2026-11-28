import { proxyToApi } from "@/shared/server/proxy-api";

export async function POST(request: Request) {
  const body = await request.text();
  return proxyToApi("/v1/projects", { method: "POST", body });
}
