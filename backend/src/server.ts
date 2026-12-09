import { app } from "./app";
import { connectDatabase } from "./config/database";
import { env } from "./config/env";
import { loadEmbeddingModel } from "./services/embedding.service";

async function bootstrap(): Promise<void> {
  await connectDatabase();
  await loadEmbeddingModel();
  app.listen(env.port, () => console.log(`Server listening on port ${env.port}`));
}

bootstrap().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
