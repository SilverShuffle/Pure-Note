import { Router } from "express";
import { authRouter } from "./auth.routes";
import { brainRouter } from "./brain.routes";
import { contentRouter } from "./content.routes";
import { searchRouter } from "./search.routes";

/** Mounted at /api/v1 */
export const apiRouter = Router();

apiRouter.use(authRouter);
apiRouter.use(contentRouter);
apiRouter.use(searchRouter);
apiRouter.use("/brain", brainRouter);
