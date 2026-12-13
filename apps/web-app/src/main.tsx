import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./assets/styles/globals.css";
import "./services/api/client";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
