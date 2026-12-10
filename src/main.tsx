import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { SpendlyProvider } from "@/lib/store";
import { ToastProvider } from "@/components/ui/Toast";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <SpendlyProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </SpendlyProvider>
    </BrowserRouter>
  </StrictMode>,
);
