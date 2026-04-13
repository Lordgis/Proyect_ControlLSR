import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, FileInput, Users, LogOut, ShieldCheck, User } from "lucide-react";
import { supabase } from "../lib/supabase"; // Importación explícita

export default function MainLayout({ session, userRole }) {
  const navigate = useNavigate();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/login");
  };

  return (
    <div style={s.layout}>
      {/* SIDEBAR */}
      <aside style={s.sidebar}>
        <h1 style={s.logo}>LSR SYSTEM <span style={s.proBadge}>PRO</span></h1>
        <nav style={s.nav}>
          <NavLink to="/" style={({isActive}) => isActive ? s.activeLink : s.link}>
            <LayoutDashboard size={20} /> Dashboard
          </NavLink>
          <NavLink to="/entradas" style={({isActive}) => isActive ? s.activeLink : s.link}>
            <FileInput size={20} /> Entradas
          </NavLink>
          {/* SOLO VISIBLE PARA ADMIN */}
          {userRole === 'admin' && (
            <NavLink to="/proveedores" style={({isActive}) => isActive ? s.activeLink : s.link}>
              <Users size={20} /> Proveedores
            </NavLink>
          )}
        </nav>
        <button onClick={handleLogout} style={s.logoutBtn}>
          <LogOut size={20} /> Salir
        </button>
      </aside>
      {/* CONTENIDO PRINCIPAL */}
      <main style={s.main}>
        <header style={s.topbar}>
          <div style={userRole === 'admin' ? s.adminBadge : s.workerBadge}>
            {userRole === 'admin' ? <ShieldCheck size={14} /> : <User size={14} />}
            {userRole?.toUpperCase()}
          </div>
        </header>
        <Outlet />
      </main>
    </div>
  );
}

const s = {
  layout: { display: "flex", height: "100vh", background: "#0b1220" },
  sidebar: { width: "260px", background: "#111827", borderRight: "1px solid #1e293b", padding: "20px", display: "flex", flexDirection: "column" },
  logo: { fontSize: "18px", color: "#fff", marginBottom: "40px", fontWeight: "900" },
  proBadge: { fontSize: "10px", background: "#38bdf8", color: "#000", padding: "2px 6px", borderRadius: "4px", marginLeft: "5px" },
  nav: { display: "flex", flexDirection: "column", gap: "10px", flex: 1 },
  link: { display: "flex", alignItems: "center", gap: "12px", color: "#94a3b8", textDecoration: "none", padding: "12px", borderRadius: "10px", transition: "0.3s" },
  activeLink: { display: "flex", alignItems: "center", gap: "12px", color: "#fff", background: "#1e293b", textDecoration: "none", padding: "12px", borderRadius: "10px" },
  logoutBtn: { display: "flex", alignItems: "center", gap: "12px", background: "none", border: "none", color: "#ef4444", cursor: "pointer", padding: "12px" },
  main: { flex: 1, overflowY: "auto" },
  topbar: { height: "60px", display: "flex", justifyContent: "flex-end", alignItems: "center", padding: "0 30px", borderBottom: "1px solid #1e293b" },
  adminBadge: { background: "rgba(56, 189, 248, 0.1)", color: "#38bdf8", padding: "4px 12px", borderRadius: "6px", fontSize: "11px", fontWeight: "800", display: "flex", alignItems: "center", gap: "6px", border: "1px solid #38bdf8" },
  workerBadge: { background: "rgba(148, 163, 184, 0.1)", color: "#94a3b8", padding: "4px 12px", borderRadius: "6px", fontSize: "11px", fontWeight: "800", display: "flex", alignItems: "center", gap: "6px", border: "1px solid #334155" }
};