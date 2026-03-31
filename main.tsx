import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import SmartChoiceApp from "./SmartChoice_App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SmartChoiceApp />
  </StrictMode>
);
