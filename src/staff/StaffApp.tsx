import { useEffect, useState } from "react";
import "../App.css";
import "../styles/kiosk-layout.css";
import "../styles/kiosk-controls.css";
import "./staff.css";
import { loadModelOrBundled } from "../lib/bundled-model";
import { copy } from "../lib/format";
import type { PublicModel } from "../lib/types";
import { StaffConsole } from "./StaffConsole";

// Separate entry for /staff: nothing in the kiosk UI links here.
export function StaffApp() {
  const [content, setContent] = useState<{ model: PublicModel; fallback: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void loadModelOrBundled(controller.signal).then((loaded) => {
      if (controller.signal.aborted) return;
      const { model } = loaded;
      document.documentElement.lang = model.locale;
      document.title = `${copy(model, "staffConsoleTitle")} · ${model.data.app.name}`;
      setContent(loaded);
    });
    return () => controller.abort();
  }, [attempt]);

  if (!content) {
    return (
      <main className="boot-state" role="status">
        <span className="loading-spinner" aria-hidden="true" />
      </main>
    );
  }

  const { model, fallback } = content;
  return (
    <div className="scango-shell staff-app" data-theme={model.data.app.defaultTheme}>
      <StaffConsole model={model} onRetryModel={fallback ? () => setAttempt((value) => value + 1) : undefined} />
    </div>
  );
}
