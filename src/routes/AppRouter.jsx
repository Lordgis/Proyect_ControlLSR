import { Routes, Route, Navigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import { dataService } from "./services/dataService";

// Importación de Páginas
import Login from "./auth/Login";
import Dashboard from "./pages/Dashboard";
import Entradas from "./pages/Entradas";
import ahumado from "./pages/ahumado";       // Envío a Humo
import Repeso from "./pages/Repeso";   // Nuevo: Repeso y Merma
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
    try {
      const profile = await dataService.getProfile(userId);
      setUserProfile(profile);
    } catch (error) {
      console.error("Error al obtener perfil:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Carga inicial de sesión
    supabase.auth.getSession().then(({ data: { session: initialSession } }) => {
      setSession(initialSession);
      if (initialSession) getProfile(initialSession);
      else setLoading(false);
    });

    // Escucha cambios de Auth (Login/Logout)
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

  if (loading) return <div style={s.loader}>LSR SYSTEM - Sincronizando...</div>;

  return (
    <Routes>
      {/* Ruta de Login: Si ya hay sesión, redirige al Dashboard */}
      <Route path="/login" element={!session ? <Login /> : <Navigate to="/" />} />

      {/* Rutas Protegidas bajo MainLayout */}
      <Route 
        path="/" 
        element={session ? <MainLayout session={session} userRole={userProfile?.rol} /> : <Navigate to="/login" />}
      >
        {/* Dashboard Principal */}
        <Route index element={<Dashboard session={session} userRole={userProfile?.rol} />} />

        {/* Proceso 1: Recibido de Producto */}
        <Route 
          path="entradas" 
          element={<Entradas session={session} user={session?.user} />} 
        />

        {/* Proceso 2: Envío al Humo (Selección de bultos) */}
        <Route 
          path="ahumado" 
          element={<ahumado session={session} user={session?.user} />} 
        />

        {/* Proceso 3: Repeso (Salida del humo y cálculo de merma) */}
        <Route 
          path="repeso" 
          element={<Repeso session={session} user={session?.user} />} 
        />

        {/* Administración: Solo para rol 'admin' */}
        <Route 
          path="proveedores" 
          element={userProfile?.rol === 'admin' ? <Proveedores userRole={userProfile.rol} /> : <Navigate to="/" />} 
        />
      </Route>

      {/* Manejo de rutas inexistentes */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

const s = { 
  loader: { 
    height: '100vh', 
    display: 'flex', 
    flexDirection: 'column',
    justifyContent: 'center', 
    alignItems: 'center', 
    background: '#0b1220', 
    color: '#38bdf8', 
    fontWeight: '900',
    fontSize: '20px',
    letterSpacing: '2px'
  } 
};