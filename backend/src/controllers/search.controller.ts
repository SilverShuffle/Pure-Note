import { Request, Response } from "express";
import { resolveBrainScope } from "../services/brainAccess.service";
import { searchContent } from "../services/search.service";

/** GET /search?q=&hash= (a shared brain) or &brainId= (one of the caller's own). Neither means the default brain. */
export async function search(req: Request, res: Response) {
  const term = String(req.query.q ?? "");
  const limit = Math.min(Number(req.query.limit) || 10, 50);
  const scope = await resolveBrainScope(req, { hash: req.query.hash, brainId: req.query.brainId });
  res.json(await searchContent(scope, term, limit));
}
