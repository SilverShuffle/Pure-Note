import { Request, Response } from "express";
import { Types } from "mongoose";
import { resolveTargetUserId, searchContent } from "../services/search.service";
import { findByIds, findByIntent } from "../services/library.service";
import { groqChat } from "../services/llm.service";
import { buildRagMessages } from "../services/prompt.builder";
import { newCanary, readUserKey, sanitizeQuery } from "../utils/promptGaurd";
import { AppError } from "../utils/AppError";

const FOLLOW_UP =
  /\b(it|that one|this one|those|these|them|(first|second|third|last) one|elaborate|more details?)\b|^tell me more\W*$/i;

function readHistory(raw: unknown) {
  return (Array.isArray(raw) ? raw : []).slice(-6).map((t) => ({
    role: t?.role === "user" ? "user" : "assistant",
    text: String(t?.text ?? "").slice(0, 600),
  }));
}

export async function ask(req: Request, res: Response) {
  const query = sanitizeQuery(req.body?.query);
  const userKey = readUserKey(req.header("x-groq-api-key"));
  const userId = new Types.ObjectId(await resolveTargetUserId(req, req.body?.hash));
  const history = readHistory(req.body?.history);

  let found: Record<string, unknown>[] | null = await findByIntent(userId, query);
  if (!found && FOLLOW_UP.test(query)) {
    const previous = await findByIds(userId, req.body?.contextIds);
    if (previous.length) found = previous;
  }
  const results = (found ?? (await searchContent(userId, query, 5))).map((r) => {
    const item = { ...r };
    delete item.embedding;
    return item;
  });

  if (!results.length) {
    res.json({
      results,
      answer:
        "I couldn't find anything saved that matches. Try other words, or save something first.",
    });
    return;
  }

  const canary = newCanary();
  const answer = await groqChat(buildRagMessages(query, results, canary, history), userKey);
  if (answer.includes(canary)) throw new AppError(422, "Response blocked");

  res.json({ results, answer });
}
