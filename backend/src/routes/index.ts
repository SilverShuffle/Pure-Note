import { Router } from "express";
import { aiRouter } from "./ai.routes";
import { authRouter } from "./auth.routes";
import { brainRouter } from "./brain.routes";
import { brainsRouter } from "./brains.routes";
import { collectionRouter } from "./collection.routes";
import { contentRouter } from "./content.routes";
import { oauthRouter } from "./oauth.routes";
import { passkeyRouter } from "./passkey.routes";
import { previewRouter } from "./preview.routes";
import { searchRouter } from "./search.routes";
import { userRouter } from "./user.routes";

/** Mounted at /api/v1 */
export const apiRouter = Router();

apiRouter.use(authRouter);
apiRouter.use("/auth", oauthRouter);
apiRouter.use("/auth", passkeyRouter);
apiRouter.use(userRouter);
apiRouter.use(contentRouter);
apiRouter.use(brainsRouter);
apiRouter.use(collectionRouter);
apiRouter.use(previewRouter);
apiRouter.use(searchRouter);
apiRouter.use("/brain", brainRouter);
apiRouter.use("/ai", aiRouter);
