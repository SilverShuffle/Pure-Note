import cors from "cors";
import express from "express";
import { env } from "./config/env";
import { errorHandler, notFound } from "./middleware/errorHandler";
import { apiRouter } from "./routes";

export const app = express();

// Needed so rate limiting sees the real client IP when behind Nginx / a load balancer.
// app.set("trust proxy", env.trustProxy);

app.use(cors({ origin: env.corsOrigin }));
app.use(express.json({ limit: "20kb" }));
app.get("/", (_req, res) => {
  res.send("Hello from Backend");
});
app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/v1", apiRouter);

app.use(notFound);
app.use(errorHandler);
