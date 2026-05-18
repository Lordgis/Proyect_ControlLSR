import { Link } from "react-router-dom";
import { APP_ROUTES } from "../../config/routes";

export default function NotFoundPage() {
  return (
    <main style={styles.page}>
      <div style={styles.card}>
        <p style={styles.code}>404</p>
        <h1 style={styles.title}>La ruta no existe</h1>
        <p style={styles.text}>
          Revisa la navegacion o vuelve al panel principal para continuar trabajando.
        </p>
        <Link to={APP_ROUTES.home} style={styles.link}>
          Ir al inicio
        </Link>
      </div>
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
      "radial-gradient(circle at top, rgba(56, 189, 248, 0.14), transparent 40%), #07111f",
  },
  card: {
    width: "min(460px, 100%)",
    padding: "32px",
    borderRadius: "28px",
    background: "rgba(15, 23, 42, 0.92)",
    border: "1px solid rgba(148, 163, 184, 0.14)",
    textAlign: "center",
  },
  code: {
    color: "#7dd3fc",
    fontWeight: 900,
    letterSpacing: "0.12em",
    marginBottom: "8px",
  },
  title: {
    margin: 0,
    color: "#f8fafc",
  },
  text: {
    marginTop: "12px",
    color: "#94a3b8",
  },
  link: {
    display: "inline-block",
    marginTop: "20px",
    padding: "12px 16px",
    borderRadius: "16px",
    background: "#38bdf8",
    color: "#03121f",
    textDecoration: "none",
    fontWeight: 800,
  },
};
