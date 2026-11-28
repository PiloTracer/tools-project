import { proxyToApi } from "@/shared/server/proxy-api";

export async function GET(request: Request) {
  const { search } = new URL(request.url);
  return proxyToApi(`/v1/me/search${search}`, { method: "GET" });
}
