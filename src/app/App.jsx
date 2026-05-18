import { useEffect, useState } from "react";
import AppRouter from "./router/AppRouter";
import { supabase } from "../shared/lib/supabaseClient";
import { dataService } from "../shared/services/dataService";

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
    return <div style={styles.loader}>LSR Acopio - Sincronizando sesion...</div>;
  }

  return <AppRouter session={session} userProfile={userProfile} />;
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
