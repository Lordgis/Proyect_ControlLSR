import { Navigate, Route, Routes } from "react-router-dom";
import { useEffect, useState } from "react";
import { APP_ROUTES } from "./config/appConfig";
import { supabase } from "./lib/supabase";
import { dataService } from "./services/dataService";
import Login from "./auth/Login";
import MainLayout from "./layout/MainLayout";
import Dashboard from "./pages/Dashboard";
import Entradas from "./pages/Entradas";
import Ahumado from "./pages/ahumado";
import Repeso from "./pages/Repeso";
import Proveedores from "./pages/Proveedores";
import Usuarios from "./pages/Usuarios";
import NotFound from "./pages/NotFound";

function ProtectedRoute({ session, children }) {
  if (!session) {
    return <Navigate to={APP_ROUTES.login} replace />;
  }

  return children;
}

function RoleRoute({ userProfile, allowedRoles, children }) {
  const currentRole = userProfile?.rol || "trabajador";

  if (!allowedRoles.includes(currentRole)) {
    return <Navigate to={APP_ROUTES.home} replace />;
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
          const profile = await dataService.getProfile(currentSession.user);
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
      <Route
        path={APP_ROUTES.login}
        element={session ? <Navigate to={APP_ROUTES.home} replace /> : <Login />}
      />
      <Route
        path={APP_ROUTES.home}
        element={
          <ProtectedRoute session={session}>
            <MainLayout session={session} userProfile={userProfile} />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard session={session} userProfile={userProfile} />} />
        <Route path={APP_ROUTES.entradas.slice(1)} element={<Entradas user={session?.user} />} />
        <Route path={APP_ROUTES.ahumado.slice(1)} element={<Ahumado session={session} />} />
        <Route path={APP_ROUTES.repeso.slice(1)} element={<Repeso session={session} />} />
        <Route
          path={APP_ROUTES.proveedores.slice(1)}
          element={
            <RoleRoute userProfile={userProfile} allowedRoles={["admin"]}>
              <Proveedores />
            </RoleRoute>
          }
        />
        <Route
          path={APP_ROUTES.usuarios.slice(1)}
          element={
            <RoleRoute userProfile={userProfile} allowedRoles={["admin"]}>
              <Usuarios />
            </RoleRoute>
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
