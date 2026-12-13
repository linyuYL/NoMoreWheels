const buckets = new Map<string, number>();
let minute = 0;
export function allowed(req: Request, kind: string, limit: number) {
  const now = Math.floor(Date.now() / 60000);
  if (now !== minute) {
    buckets.clear();
    minute = now;
  }
  const id = kind + (req.headers.get("x-vercel-forwarded-for") || "local");
  const count = (buckets.get(id) || 0) + 1;
  buckets.set(id, count);
  return count <= limit;
}
export async function body(req: Request) {
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    Number(req.headers.get("content-length")) > 4096
  )
    return null;
  const reader = req.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let raw = "";
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    raw += decoder.decode(chunk.value, { stream: true });
    if (raw.length > 4096) {
      await reader.cancel();
      return null;
    }
  }
  try {
    return JSON.parse(raw + decoder.decode());
  } catch {
    return null;
  }
}
