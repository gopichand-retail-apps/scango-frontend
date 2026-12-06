import contentModel from "../../public/scango-model.json";
import { publicModelSchema } from "./schemas";
import type { PublicModel } from "./types";

// The last-known-valid content model shipped with this build. The kiosk renders from it when the served model is
// unreachable or fails validation. It is checked by the same schema as a fetched model, so a build that bundles an
// invalid file fails at start-up and in the unit tests rather than on a kiosk.
export const bundledModel: PublicModel = publicModelSchema.parse(contentModel);
