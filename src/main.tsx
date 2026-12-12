import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, HashRouter } from "react-router-dom";
import App from "./App";
import { AuthProvider } from "@/lib/auth";
import { SpendlyProvider } from "@/lib/store";
import { ToastProvider } from "@/components/ui/Toast";
import "./index.css";

// The single-file build has no server, so it uses hash routes.
const Router = import.meta.env.VITE_SINGLE_FILE ? HashRouter : BrowserRouter;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Router>
      <AuthProvider>
        <SpendlyProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </SpendlyProvider>
      </AuthProvider>
    </Router>
  </StrictMode>,
);
