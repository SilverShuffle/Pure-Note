import { Request, Response } from "express";
import { Types } from "mongoose";
import { resolveTargetUserId, searchContent } from "../services/search.service";
import { groqChat } from "../services/llm.service";
import { buildRagMessages } from "../services/prompt.builder"
import { newCanary, readUserKey, sanitizeQuery } from "../utils/promptGaurd";
import { AppError } from "../utils/AppError";

export async function ask(req: Request, res: Response) {
  const query = sanitizeQuery(req.body?.query);
  const userKey = readUserKey(req.header("x-groq-api-key"));
  const userId = new Types.ObjectId(await resolveTargetUserId(req, req.body?.hash));

  const results = await searchContent(userId, query, 5);
  if (!results.length) {
    res.json({ results, answer: "No relevant content found in your library for this query." });
    return;
  }

  const canary = newCanary();
  const answer = await groqChat(buildRagMessages(query, results, canary), userKey);
  if (answer.includes(canary)) throw new AppError(422, "Response blocked");

  res.json({ results, answer });
}