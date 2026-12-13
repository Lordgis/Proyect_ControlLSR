import { useEffect, useState } from "react";
import AppRouter from "./router/AppRouter";
import { supabase } from "../shared/lib/supabaseClient";
import { dataService } from "../shared/services/dataService";
import { ENV } from "../config/env";

export default function App() {
  const [session, setSession] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ENV.supabaseConfigured) {
      return undefined;
    }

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

  if (!ENV.supabaseConfigured) {
    return (
      <main style={styles.configurationPage}>
        <section style={styles.configurationCard}>
          <p style={styles.configurationEyebrow}>Configuracion pendiente</p>
          <h1 style={styles.configurationTitle}>Conecta el proyecto con Supabase</h1>
          <p style={styles.configurationText}>
            La aplicacion se publico, pero faltan variables de entorno. Agrega las siguientes en
            Vercel y vuelve a desplegar:
          </p>
          <ul style={styles.configurationList}>
            {!ENV.supabaseUrl && <li>VITE_SUPABASE_URL</li>}
            {!ENV.supabaseAnonKey && <li>VITE_SUPABASE_ANON_KEY</li>}
          </ul>
        </section>
      </main>
    );
  }

  if (loading) {
    return <div style={styles.loader}>LSR Acopio - Sincronizando sesion...</div>;
  }

  return <AppRouter session={session} userProfile={userProfile} />;
}

const styles = {
  configurationPage: {
    minHeight: "100vh",
    display: "grid",
    placeItems: "center",
    padding: "24px",
    background: "radial-gradient(circle at top, rgba(56, 189, 248, 0.18), transparent 45%), #07111f",
    color: "#e2e8f0",
  },
  configurationCard: {
    width: "min(100%, 560px)",
    padding: "32px",
    border: "1px solid rgba(148, 163, 184, 0.2)",
    borderRadius: "20px",
    background: "rgba(15, 23, 42, 0.92)",
    boxShadow: "0 24px 80px rgba(0, 0, 0, 0.3)",
  },
  configurationEyebrow: {
    color: "#38bdf8",
    fontSize: "0.75rem",
    fontWeight: 800,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
  },
  configurationTitle: { margin: "12px 0", fontSize: "clamp(1.5rem, 5vw, 2rem)" },
  configurationText: { color: "#cbd5e1", lineHeight: 1.6 },
  configurationList: { color: "#fbbf24", fontFamily: "monospace", lineHeight: 1.8 },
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
