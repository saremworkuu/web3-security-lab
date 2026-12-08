import { createContext, useContext, useState } from "react";

/**
 * SecurityModeContext stores whether the user is currently viewing
 * "vulnerable" mode or "fixed" mode across all 4 labs.
 */
const SecurityModeContext = createContext(null);

export function SecurityModeProvider({ children }) {
  // Default to "vulnerable" so beginners see the flaw first, then switch to "fixed"
  const [mode, setMode] = useState("vulnerable");

  const value = {
    mode,
    isVulnerable: mode === "vulnerable",
    isFixed: mode === "fixed",
    setMode,
    toggleMode: () =>
      setMode((prev) => (prev === "vulnerable" ? "fixed" : "vulnerable")),
  };

  return (
    <SecurityModeContext.Provider value={value}>
      {children}
    </SecurityModeContext.Provider>
  );
}

export function useSecurityMode() {
  const ctx = useContext(SecurityModeContext);
  if (!ctx) {
    throw new Error("useSecurityMode must be used inside SecurityModeProvider");
  }
  return ctx;
}
