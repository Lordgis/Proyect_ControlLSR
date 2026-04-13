import { Routes, Route, Navigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import { dataService } from "./services/dataService";

// Importación de Páginas
import Login from "./auth/Login";
import Dashboard from "./pages/Dashboard";
import Entradas from "../src/pages/Entradas";
import ahumado from "./pages/ahumado";
import Proveedores from "./pages/Proveedores";
import NotFound from "./pages/NotFound";
import MainLayout from "./layout/MainLayout";

export default function AppRouter() {
  const [session, setSession] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // Obtiene el perfil del usuario autenticado
  const getProfile = async (currentSession) => {
    const userId = currentSession?.user?.id;
    if (!userId) return;
    const profile = await dataService.getProfile(userId);
    setUserProfile(profile);
    setLoading(false);
  };

  useEffect(() => {
    // Carga inicial
    supabase.auth.getSession().then(({ data: { session: initialSession } }) => {
      setSession(initialSession);
      if (initialSession) getProfile(initialSession);
      else setLoading(false);
    });

    // Escucha cambios de Auth
    const { data: listener } = supabase.auth.onAuthStateChange(async (event, currentSession) => {
      if (event === 'SIGNED_OUT') {
        setSession(null);
        setUserProfile(null);
        setLoading(false);
      } else if (currentSession) {
        setSession(currentSession);
        await getProfile(currentSession);
      }
    });

    return () => listener?.subscription.unsubscribe();
  }, []);

  if (loading) return <div style={s.loader}>LSR SYSTEM - Cargando...</div>;

  return (
    <Routes>
      <Route path="/login" element={!session ? <Login /> : <Navigate to="/" />} />
      <Route path="/" element={session ? <MainLayout session={session} userRole={userProfile?.rol} /> : <Navigate to="/login" />}>
        <Route index element={<Dashboard session={session} userRole={userProfile?.rol} />} />
        <Route path="entradas" element={session?.user ? <Entradas session={session} user={session.user} /> : <Navigate to="/login" />} />
        <Route path="ahumado" element={session?.user ? <ahumado session={session} user={session.user} /> : <Navigate to="/login" />} />
        <Route path="proveedores" element={userProfile?.rol === 'admin' ? <Proveedores userRole={userProfile.rol} /> : <Navigate to="/" />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

const s = { loader: { height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', background: '#0b1220', color: '#38bdf8', fontWeight: 'bold' } };