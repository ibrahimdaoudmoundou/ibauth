import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App";
import "./index.css";
import { usePwa } from "./state/pwa";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Service worker : IBAuth fonctionne hors ligne ; une nouvelle version est proposée, jamais imposée en plein usage.
const updateSW = registerSW({
  onNeedRefresh() {
    usePwa.setState({ needRefresh: true, update: () => updateSW(true) });
  },
  onRegisteredSW(_url, reg) {
    if (reg) setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
  },
});
