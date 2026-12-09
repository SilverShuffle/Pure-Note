import { Request, Response } from "express";
import { ContentModel } from "../models";

export async function createContent(req: Request, res: Response) {
  const { title, link, type, description } = req.body;
  await ContentModel.create({ title, link, type, description, userId: req.userId, tags: [] });
  res.json({ message: "Content Added" });
}

export async function listContents(req: Request, res: Response) {
  const contents = await ContentModel.find({ userId: req.userId }).select("-embedding");
  res.json(contents);
}

export async function deleteContent(req: Request, res: Response) {
  await ContentModel.deleteOne({ _id: req.query.id, userId: req.userId });
  res.json({ message: "Content deleted successfully" });
}
