import { useState } from "react";
import { getStoredToken, setStoredToken } from "./lib/api";
import { DashboardPage } from "./pages/DashboardPage";
import { LoginPage } from "./pages/LoginPage";

export default function App() {
  const [authenticated, setAuthenticated] = useState<boolean>(
    () => Boolean(getStoredToken())
  );

  const handleLogout = () => {
    setStoredToken(null);
    setAuthenticated(false);
  };

  if (!authenticated) {
    return <LoginPage onLoginSuccess={() => setAuthenticated(true)} />;
  }

  return <DashboardPage onLogout={handleLogout} />;
}