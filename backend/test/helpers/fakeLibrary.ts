/**
 * `import { library } from "../helpers/fakeLibrary"` BEFORE src imports.
 * library.service is what the AI endpoint uses to answer "what did I save this week?" style questions.
 * Set `library.intent` to the rows you want findByIntent to return (null = "not an intent question").
 */
import { fakeModule } from "./http";

export const library = {
  intent: null as Record<string, unknown>[] | null,
  byIds: [] as Record<string, unknown>[],
};

fakeModule("services/library.service", {
  findByIntent: async () => library.intent,
  findByIds: async () => library.byIds,
});
