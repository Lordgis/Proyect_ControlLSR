import { Navigate, Route, Routes } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import { dataService } from "./services/dataService";
import Login from "./auth/Login";
import MainLayout from "./layout/MainLayout";
import Dashboard from "./pages/Dashboard";
import Entradas from "./pages/Entradas";
import Ahumado from "./pages/ahumado";
import Repeso from "./pages/Repeso";
import Proveedores from "./pages/Proveedores";
import NotFound from "./pages/NotFound";

function ProtectedRoute({ session, children }) {
  if (!session) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

export default function App() {
  const [session, setSession] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function syncSession(currentSession) {
      if (!mounted) {
        return;
      }

      setSession(currentSession);

      if (!currentSession?.user?.id) {
        setUserProfile(null);
        setLoading(false);
        return;
      }

      try {
        const profile = await dataService.getProfile(currentSession.user.id);
        if (mounted) {
          setUserProfile(profile);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    supabase.auth.getSession().then(({ data }) => {
      syncSession(data.session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      syncSession(currentSession);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  if (loading) {
    return <div style={styles.loader}>LSR SYSTEM - Sincronizando...</div>;
  }

  return (
    <Routes>
      <Route path="/login" element={session ? <Navigate to="/" replace /> : <Login />} />
      <Route
        path="/"
        element={
          <ProtectedRoute session={session}>
            <MainLayout session={session} userProfile={userProfile} />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard session={session} userProfile={userProfile} />} />
        <Route path="entradas" element={<Entradas user={session?.user} />} />
        <Route path="ahumado" element={<Ahumado session={session} />} />
        <Route path="repeso" element={<Repeso session={session} />} />
        <Route
          path="proveedores"
          element={
            userProfile?.rol === "admin" ? <Proveedores /> : <Navigate to="/" replace />
          }
        />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

const styles = {
  loader: {
    minHeight: "100vh",
    display: "grid",
    placeItems: "center",
    background:
      "radial-gradient(circle at top, rgba(56, 189, 248, 0.18), transparent 45%), #07111f",
    color: "#38bdf8",
    fontWeight: 800,
    letterSpacing: "0.08em",
  },
};
