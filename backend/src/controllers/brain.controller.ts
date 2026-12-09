import crypto from "crypto";
import { Request, Response } from "express";
import { ContentModel, LinkModel } from "../models";
import { AppError } from "../utils/AppError";

export async function getShareStatus(req: Request, res: Response) {
  const link = await LinkModel.findOne({ userId: req.userId });
  res.json(link ? { type: "public", hash: link.hash } : { type: "private", hash: "" });
}

export async function shareBrain(req: Request, res: Response) {
  let link = await LinkModel.findOne({ userId: req.userId });
  if (!link) {
    link = await LinkModel.create({
      userId: req.userId,
      hash: crypto.randomBytes(5).toString("hex"),
      brainName: req.body.brainName,
    });
  }
  res.json({ hash: link.hash });
}

export async function unshareBrain(req: Request, res: Response) {
  await LinkModel.deleteOne({ userId: req.userId });
  res.json({ message: "Brain unshared successfully" });
}

export async function listPublicBrains(_req: Request, res: Response) {
  res.json(await LinkModel.find().lean());
}

export async function getSharedBrain(req: Request, res: Response) {
  const link = await LinkModel.findOne({ hash: String(req.params.shareLink).trim() });
  if (!link) throw new AppError(404, "Not found");
  const content = await ContentModel.find({ userId: link.userId }).select("-embedding").lean();
  res.json({ content });
}
