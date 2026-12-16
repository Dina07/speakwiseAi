import { z } from "zod";
import { callAi } from "@/lib/ai";
import { runCoach } from "@/lib/coach-runner";
import { describeProvider, getProviderConfig } from "@/lib/provider-config";
import { ProviderError } from "@/lib/provider-error";

const requestSchema = z.object({
  engine: z.enum(["auto", "builtin", "ai"]),
  task: z.enum(["conversation", "roleplay", "grammar", "vocabulary", "pronunciation", "meeting", "business", "live", "live-summary", "review"]),
  input: z.string().max(20_000),
  turn: z.number().int().min(0).max(100).optional(),
  scenarioId: z.string().max(64).optional(),
  topicId: z.string().max(64).optional(),
  level: z.enum(["beginner", "intermediate", "advanced"]).optional(),
  name: z.string().max(60).optional(),
  feedbackStyle: z.enum(["balanced", "gentle", "direct"]).optional(),
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(8_000) }))
    .max(80)
    .optional(),
  segments: z
    .array(z.object({ speaker: z.enum(["me", "others"]), text: z.string().max(4_000), start: z.number(), end: z.number() }))
    .max(3_000)
    .optional(),
  contextId: z.string().max(32).optional(),
  focus: z.string().max(300).optional(),
});

/** Secret-free provider status for the UI. Never includes the key. */
export async function GET() {
  return Response.json(describeProvider(getProviderConfig()));
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be JSON." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid request.", details: parsed.error.issues.map((i) => i.message) }, { status: 400 });
  }

  const config = getProviderConfig();
  try {
    const result = await runCoach(parsed.data, {
      hasKey: config.apiKey.length > 0,
      modelLabel: config.model,
      call: (messages, options) => callAi(config, messages, options),
    });
    return Response.json(result);
  } catch (error) {
    if (error instanceof ProviderError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    return Response.json({ error: "Unexpected server error while contacting the AI provider." }, { status: 500 });
  }
}
