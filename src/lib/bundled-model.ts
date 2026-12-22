import contentModel from "../../public/scango-model.json";
import { loadModel } from "./api";
import { publicModelSchema } from "./schemas";
import type { PublicModel } from "./types";

// The kiosk and attendant console share this validated copy when the served model cannot be used.
export const bundledModel: PublicModel = publicModelSchema.parse(contentModel);

export function loadModelOrBundled(signal: AbortSignal) {
  return loadModel(signal).then(
    (model) => ({ model, fallback: false }),
    () => ({ model: bundledModel, fallback: true }),
  );
}
