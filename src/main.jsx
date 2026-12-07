import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { AuthProvider } from "./app/context/AuthContext";
import { AppPreferencesProvider } from "./app/context/AppPreferencesContext";
import "./styles/index.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AppPreferencesProvider>
      <AuthProvider><App /></AuthProvider>
    </AppPreferencesProvider>
  </StrictMode>
);
