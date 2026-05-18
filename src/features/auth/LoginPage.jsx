import { useState } from "react";
import { KeyRound, Loader2, Mail } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { APP_ROUTES } from "../../config/routes";
import { supabase } from "../../shared/lib/supabaseClient";

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  async function handleLogin(event) {
    event.preventDefault();
    setLoading(true);
    setErrorMsg("");

    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        throw error;
      }

      navigate(APP_ROUTES.home, { replace: true });
    } catch (error) {
      setErrorMsg(
        error.message === "Invalid login credentials"
          ? "Correo o contrasena incorrectos."
          : error.message
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={styles.page}>
      <section style={styles.hero}>
        <div style={styles.copy}>
          <p style={styles.eyebrow}>LSR Acopio</p>
          <h1 style={styles.title}>Control operativo para acopio, humo y repeso</h1>
          <p style={styles.text}>
            Inicia sesion para continuar con el seguimiento del producto y la trazabilidad del lote.
          </p>
        </div>

        <form style={styles.card} onSubmit={handleLogin}>
          <div>
            <h2 style={styles.cardTitle}>Iniciar sesion</h2>
            <p style={styles.cardText}>Usa tus credenciales de trabajo para entrar.</p>
          </div>

          {errorMsg ? <div style={styles.error}>{errorMsg}</div> : null}

          <label style={styles.label}>Correo</label>
          <div style={styles.fieldWrap}>
            <Mail size={18} color="#94a3b8" />
            <input
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="usuario@empresa.com"
              style={styles.field}
            />
          </div>

          <label style={styles.label}>Contrasena</label>
          <div style={styles.fieldWrap}>
            <KeyRound size={18} color="#94a3b8" />
            <input
              type="password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Ingresa tu contrasena"
              style={styles.field}
            />
          </div>

          <button type="submit" style={styles.button} disabled={loading}>
            {loading ? <Loader2 size={18} className="spin" /> : null}
            {loading ? "Verificando..." : "Entrar al sistema"}
          </button>
        </form>
      </section>
    </main>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    display: "grid",
    placeItems: "center",
    padding: "24px",
    background:
      "radial-gradient(circle at top left, rgba(56, 189, 248, 0.18), transparent 30%), #07111f",
  },
  hero: {
    width: "min(1080px, 100%)",
    display: "grid",
    gridTemplateColumns: "minmax(0, 1.1fr) minmax(320px, 420px)",
    gap: "24px",
    alignItems: "center",
  },
  copy: {
    padding: "24px",
  },
  eyebrow: {
    color: "#7dd3fc",
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    fontWeight: 800,
    fontSize: "0.8rem",
  },
  title: {
    margin: "10px 0 12px",
    color: "#f8fafc",
    fontSize: "clamp(2rem, 4vw, 3.4rem)",
    lineHeight: 1.05,
  },
  text: {
    maxWidth: "560px",
    color: "#cbd5e1",
    fontSize: "1rem",
  },
  card: {
    display: "grid",
    gap: "12px",
    padding: "28px",
    borderRadius: "28px",
    background: "rgba(15, 23, 42, 0.92)",
    border: "1px solid rgba(148, 163, 184, 0.14)",
    boxShadow: "0 24px 60px rgba(2, 6, 23, 0.35)",
  },
  cardTitle: {
    margin: 0,
    color: "#f8fafc",
  },
  cardText: {
    marginTop: "6px",
    color: "#94a3b8",
  },
  error: {
    padding: "12px 14px",
    borderRadius: "14px",
    background: "rgba(127, 29, 29, 0.32)",
    color: "#fecaca",
    border: "1px solid rgba(248, 113, 113, 0.24)",
  },
  label: {
    color: "#cbd5e1",
    fontWeight: 700,
    fontSize: "0.92rem",
    marginTop: "4px",
  },
  fieldWrap: {
    display: "grid",
    gridTemplateColumns: "auto 1fr",
    gap: "10px",
    alignItems: "center",
    padding: "0 14px",
    borderRadius: "16px",
    border: "1px solid rgba(148, 163, 184, 0.16)",
    background: "rgba(2, 6, 23, 0.56)",
  },
  field: {
    width: "100%",
    padding: "14px 0",
    border: "none",
    outline: "none",
    background: "transparent",
    color: "#f8fafc",
  },
  button: {
    display: "inline-flex",
    justifyContent: "center",
    alignItems: "center",
    gap: "8px",
    marginTop: "8px",
    padding: "14px 16px",
    borderRadius: "16px",
    border: "none",
    background: "linear-gradient(135deg, #38bdf8, #22c55e)",
    color: "#03121f",
    fontWeight: 900,
    cursor: "pointer",
  },
};
