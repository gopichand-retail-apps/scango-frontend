import { Info } from "lucide-react";
import { copy } from "../lib/format";
import type { PublicModel } from "../lib/types";

export function ContentFallbackNotice({ model, onRetry }: { model: PublicModel; onRetry: () => void }) {
  return (
    <div className="content-notice" role="status" aria-live="polite">
      <Info size={17} aria-hidden="true" />
      <p>{copy(model, "contentFallbackNotice")}</p>
      <button className="button button-secondary" type="button" onClick={onRetry}>
        {copy(model, "contentFallbackRetry")}
      </button>
    </div>
  );
}
