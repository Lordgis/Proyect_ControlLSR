import { useState } from "react";
import { supabase } from "../lib/supabase";
import { useNavigate } from "react-router-dom";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault(); // Evita que la página se recargue
    setLoading(true);
    setErrorMsg("");

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;
      navigate("/");
    } catch (error) {
      // Traducimos errores comunes para el usuario
      const message = error.message === "Invalid login credentials" 
        ? "Correo o contraseña incorrectos" 
        : error.message;
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={s.container}>
      <form onSubmit={handleLogin} style={s.card}>
        <div style={s.header}>
          <h1 style={s.title}>LSR SYSTEM</h1>
          <p style={s.subtitle}>Ingresa tus credenciales para continuar</p>
        </div>

        {errorMsg && <div style={s.errorBadge}>{errorMsg}</div>}

        <div style={s.inputGroup}>
          <label style={s.label}>Correo Electrónico</label>
          <input
            type="email"
            required
            placeholder="ejemplo@correo.com"
            style={s.input}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div style={s.inputGroup}>
          <label style={s.label}>Contraseña</label>
          <input
            type="password"
            required
            placeholder="••••••••"
            style={s.input}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <button type="submit" disabled={loading} style={loading ? s.buttonDisabled : s.button}>
          {loading ? "Verificando..." : "Iniciar Sesión"}
        </button>

        <p style={s.footerText}>Sistema de Gestión de Acopio v1.0</p>
      </form>
    </div>
  );
}

const s = {
  container: {
    height: "100vh",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    background: "#0b1220", // Fondo oscuro profundo
    fontFamily: "'Inter', sans-serif",
  },
  card: {
    width: "100%",
    maxHeight: "500px",
    maxWidth: "400px",
    padding: "40px",
    background: "#111827", // Gris azulado oscuro
    borderRadius: "16px",
    boxShadow: "0 10px 25px rgba(0,0,0,0.5)",
    border: "1px solid #1f2937",
    display: "flex",
    flexDirection: "column",
    gap: "20px",
  },
  header: { textAlign: "center", marginBottom: "10px" },
  title: { color: "#38bdf8", fontSize: "28px", fontWeight: "800", letterSpacing: "1px" },
  subtitle: { color: "#94a3b8", fontSize: "14px", marginTop: "5px" },
  inputGroup: { display: "flex", flexDirection: "column", gap: "8px" },
  label: { color: "#e2e8f0", fontSize: "14px", fontWeight: "500" },
  input: {
    padding: "12px",
    background: "#1f2937",
    border: "1px solid #374151",
    borderRadius: "8px",
    color: "#fff",
    fontSize: "15px",
    outline: "none",
    transition: "border 0.2s",
  },
  button: {
    padding: "12px",
    background: "#38bdf8",
    color: "#0b1220",
    border: "none",
    borderRadius: "8px",
    fontSize: "16px",
    fontWeight: "700",
    cursor: "pointer",
    marginTop: "10px",
    transition: "transform 0.1s, opacity 0.2s",
  },
  buttonDisabled: {
    padding: "12px",
    background: "#1e293b",
    color: "#64748b",
    border: "none",
    borderRadius: "8px",
    marginTop: "10px",
    cursor: "not-allowed",
  },
  errorBadge: {
    background: "rgba(239, 68, 68, 0.1)",
    border: "1px solid #ef4444",
    color: "#f87171",
    padding: "10px",
    borderRadius: "8px",
    fontSize: "13px",
    textAlign: "center",
  },
  footerText: {
    textAlign: "center",
    color: "#4b5563",
    fontSize: "12px",
    marginTop: "10px"
  }
};