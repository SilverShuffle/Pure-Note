import { env } from "../config/env";
import { AppError } from "../utils/AppError";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

export interface ChatMessage {
  role: "system" | "user";
  content: string;
}

export async function groqChat(messages: ChatMessage[], userKey?: string): Promise<string> {
  const apiKey = userKey || env.groq.apiKey;
  if (!apiKey) throw new AppError(503, "AI not configured. Add your own Groq key in settings.");

  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model: env.groq.model, messages, temperature: 0.3, max_tokens: 1024 }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!res.ok) {
    // Never echo Groq's body/headers: they can contain key fragments
    console.error("Groq error:", res.status, (await res.text()).slice(0, 300));
    if (res.status === 401)
      throw new AppError(
        userKey ? 400 : 502,
        userKey ? "Invalid Groq API key" : "AI service error",
      );
    if (res.status === 429) throw new AppError(429, "AI rate limit hit, try again shortly");
    throw new AppError(502, "AI service error");
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return data.choices?.[0]?.message?.content?.trim() ?? "";
}
