import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/globals.css";
// Be Vietnam Pro: designed for Vietnamese and Latin text, bundled so it looks the same on every PC.
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import { App } from "./app/App";

// Focus rings are for keyboard users: mark the document while the keyboard is in use, so the CSS
// can hide the ring after mouse clicks (WebView2 shows it for those too).
const html = document.documentElement;
window.addEventListener(
  "keydown",
  (e) => {
    if (e.key === "Tab" || e.key.startsWith("Arrow")) html.dataset["input"] = "keyboard";
  },
  true,
);
window.addEventListener(
  "pointerdown",
  () => {
    delete html.dataset["input"];
  },
  true,
);

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element in index.html");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
