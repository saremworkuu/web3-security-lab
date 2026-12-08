import { Navigate, Route, Routes } from "react-router-dom";
import { SecurityModeProvider } from "./context/SecurityModeContext.jsx";
import { WalletProvider } from "./context/WalletContext.jsx";
import Header from "./components/Header.jsx";
import NetworkWarning from "./components/NetworkWarning.jsx";
import Sidebar from "./components/Sidebar.jsx";
import HomePage from "./pages/HomePage.jsx";
import Lab1AirdropPage from "./pages/Lab1AirdropPage.jsx";
import Lab2PermitPage from "./pages/Lab2PermitPage.jsx";
import Lab3ScriptAttackPage from "./pages/Lab3ScriptAttackPage.jsx";
import Lab4KeySafetyPage from "./pages/Lab4KeySafetyPage.jsx";
import GlossaryPage from "./pages/GlossaryPage.jsx";

/**
 * Main app layout:
 * - Header (logo, Unsafe/Safe switch, Connect wallet)
 * - Wrong-network notice (if not on practice network 31337)
 * - Left menu (Home, Words you will meet, Labs 1-4) and main page
 */
export default function App() {
  return (
    <SecurityModeProvider>
      <WalletProvider>
        <div className="app-shell">
          <Header />
          <NetworkWarning />

          <div className="workspace-layout">
            <Sidebar />
            <main className="main-content">
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/glossary" element={<GlossaryPage />} />
                <Route path="/lab/1" element={<Lab1AirdropPage />} />
                <Route path="/lab/2" element={<Lab2PermitPage />} />
                <Route path="/lab/3" element={<Lab3ScriptAttackPage />} />
                <Route path="/lab/4" element={<Lab4KeySafetyPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
          </div>
        </div>
      </WalletProvider>
    </SecurityModeProvider>
  );
}
