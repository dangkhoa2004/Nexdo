import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/globals.css";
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
