import { z } from "zod";
import { allowed, body } from "../../../lib/guard";
const schema = z
  .object({
    event: z.enum([
      "page_view",
      "search_started",
      "search_completed",
      "solution_opened",
      "comparison_viewed",
      "report_exported",
      "prompt_copied",
      "returning_user",
      "feedback_submitted",
    ]),
    traffic: z.enum(["development", "example", "peer", "unverified"]),
    feedback: z.enum(["helpful", "irrelevant", "incorrect"]).optional(),
    source: z
      .string()
      .regex(/^(GitHub|Wikipedia|Official|Local|Brave Web|Hacker News)$/)
      .optional(),
  })
  .strict();
export async function POST(req: Request) {
  if (!allowed(req, "events", 150)) return new Response(null, { status: 429 });
  const data = schema.safeParse(await body(req));
  if (!data.success) return new Response(null, { status: 400 });
  console.info("nmw", JSON.stringify(data.data));
  return new Response(null, { status: 204 });
}
