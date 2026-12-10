export interface CoachMessage {
  role: "user" | "assistant";
  content: string;
}

export interface CoachStatus {
  configured: boolean;
  model: string | null;
}

export class CoachError extends Error {
  code: string;
  constructor(message: string, code = "error") {
    super(message);
    this.name = "CoachError";
    this.code = code;
  }
}

async function parseJson(response: Response): Promise<Record<string, unknown>> {
  try {
    return (await response.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** Server-side configuration status. Never includes credentials. */
export async function getCoachStatus(): Promise<CoachStatus> {
  try {
    const response = await fetch("/api/coach", { method: "GET", headers: { accept: "application/json" } });
    if (!response.ok) return { configured: false, model: null };
    const data = await parseJson(response);
    return {
      configured: Boolean(data.configured),
      model: typeof data.model === "string" ? data.model : null,
    };
  } catch {
    return { configured: false, model: null };
  }
}

export async function sendCoachMessage(
  messages: CoachMessage[],
  context: unknown,
): Promise<{ reply: string; model: string | null }> {
  let response: Response;
  try {
    response = await fetch("/api/coach", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ messages: messages.slice(-10), context }),
    });
  } catch {
    throw new CoachError("Can't reach the coach service. Check your connection and try again.", "network");
  }

  const data = await parseJson(response);
  if (!response.ok) {
    const message =
      typeof data.error === "string" && data.error.trim()
        ? data.error
        : "The coach could not answer that right now. Please try again.";
    throw new CoachError(message, typeof data.code === "string" ? data.code : `http_${response.status}`);
  }

  const reply = typeof data.reply === "string" ? data.reply.trim() : "";
  if (!reply) {
    throw new CoachError("The coach returned an empty answer. Please try again.", "empty");
  }
  return { reply, model: typeof data.model === "string" ? data.model : null };
}
