import type { ProjectTemplate } from "@/shared/project-templates";
import { apiServerFetch } from "@/shared/server/session";

export async function listProjectTemplates(): Promise<ProjectTemplate[] | null> {
  try {
    const response = await apiServerFetch("/v1/project-templates");
    if (!response.ok) return null;
    const { items } = (await response.json()) as { items: ProjectTemplate[] };
    return Array.isArray(items) ? items : null;
  } catch {
    return null;
  }
}
