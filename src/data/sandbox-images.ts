import type { CohubClient, SpaceFsFileResponse } from "@neta-art/cohub";

export function fileImageUri(file: SpaceFsFileResponse): string | null {
  if (!file.mimeType?.toLowerCase().startsWith("image/")) return null;
  if (file.delivery === "url") return file.url || null;
  if (file.encoding !== "base64" || !file.content) return null;
  return `data:${file.mimeType};base64,${file.content}`;
}

const PATHS_KEPT = 500;
/** The workspace path behind each loaded image URL, so asking about one names the file rather than a signed URL. */
const pathsByUrl = new Map<string, string>();

export function sandboxImagePath(url: string): string | null {
  return pathsByUrl.get(url) ?? null;
}

function rememberPath(url: string, path: string) {
  pathsByUrl.delete(url);
  pathsByUrl.set(url, path);
  if (pathsByUrl.size > PATHS_KEPT) pathsByUrl.delete(pathsByUrl.keys().next().value as string);
}

type SandboxImage = { url: string; expiresAt?: number };

export async function resolveSandboxImage(client: CohubClient, spaceId: string, path: string): Promise<SandboxImage | null> {
  try {
    const file = await client.space(spaceId).files.read(path);
    if (!("content" in file)) return null;
    const url = fileImageUri(file);
    if (!url) return null;
    rememberPath(url, path);
    return { url, expiresAt: file.urlExpiresAt };
  } catch {
    return null;
  }
}

const REFRESH_MARGIN_MS = 60_000;
type ImageQuery = { state: { data?: SandboxImage | null; dataUpdatedAt: number } };

// Only temporary Runtime links need refreshing. CDN and inline images survive blanket invalidations.
function imageStaleTime({ state }: ImageQuery): number | "static" {
  const expiresAt = state.data?.expiresAt;
  return expiresAt ? Math.max(0, expiresAt - state.dataUpdatedAt - REFRESH_MARGIN_MS) : "static";
}

function refreshDelay({ state }: ImageQuery): number | false {
  const expiresAt = state.data?.expiresAt;
  return expiresAt ? Math.max(5_000, expiresAt - Date.now() - REFRESH_MARGIN_MS) : false;
}

export function sandboxImageQuery(client: CohubClient | null, spaceId: string | null, path: string) {
  return {
    queryKey: [`space:${spaceId}:message-image:${path}`],
    queryFn: () => resolveSandboxImage(client!, spaceId!, path),
    enabled: Boolean(client && spaceId),
    select: (image: SandboxImage | null) => image?.url ?? null,
    staleTime: imageStaleTime,
    refetchInterval: refreshDelay,
    gcTime: Infinity,
    retry: false,
  };
}
