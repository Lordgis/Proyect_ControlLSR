import { useState, useEffect } from "react";
import { Outlet, NavLink, useNavigate, useLocation } from "react-router-dom";
import { 
  LayoutDashboard, FileInput, Users, LogOut, ShieldCheck, 
  User, Flame, Scale, Menu, X, ChevronLeft, ChevronRight 
} from "lucide-react";
import { supabase } from "../lib/supabase";

export default function MainLayout({ session, userRole }) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  // Cerrar menú móvil al navegar
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location]);

  // Colapso automático según el tamaño de pantalla
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth <= 1024) setIsCollapsed(true);
      else setIsCollapsed(false);
    };
    window.addEventListener("resize", handleResize);
    handleResize();
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/login");
  };

  const navItems = [
    { to: "/", label: "Dashboard", icon: <LayoutDashboard size={20} />, roles: ['admin', 'trabajador'] },
    { to: "/entradas", label: "Entradas", icon: <FileInput size={20} />, roles: ['admin', 'trabajador'] },
    { to: "/humo", label: "Ahumado", icon: <Flame size={20} />, roles: ['admin', 'trabajador'] },
    { to: "/repeso", label: "Repeso", icon: <Scale size={20} />, roles: ['admin', 'trabajador'] },
    { to: "/proveedores", label: "Proveedores", icon: <Users size={20} />, roles: ['admin'] },
  ];

  return (
    <div style={s.layout}>
      {/* BOTÓN FLOTANTE MÓVIL */}
      <button style={s.mobileBtn} onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
        {isMobileMenuOpen ? <X /> : <Menu />}
      </button>

      {/* OVERLAY MÓVIL */}
      {isMobileMenuOpen && <div style={s.overlay} onClick={() => setIsMobileMenuOpen(false)} />}

      {/* SIDEBAR */}
      <aside style={{ 
        ...s.sidebar, 
        width: isCollapsed ? "80px" : "260px",
        left: isMobileMenuOpen ? "0" : (window.innerWidth <= 768 ? "-260px" : "0")
      }}>
        <div style={s.sidebarHeader}>
          {!isCollapsed && <h1 style={s.logo}>LSR <span style={s.proBadge}>PRO</span></h1>}
          <button style={s.collapseBtn} onClick={() => setIsCollapsed(!isCollapsed)}>
            {isCollapsed ? <ChevronRight size={18}/> : <ChevronLeft size={18}/>}
          </button>
        </div>

        <nav style={s.nav}>
          {navItems.map(item => (
            item.roles.includes(userRole) && (
              <NavLink 
                key={item.to} 
                to={item.to} 
                style={({isActive}) => isActive ? s.activeLink : s.link}
                title={isCollapsed ? item.label : ""}
              >
                {item.icon} {!isCollapsed && item.label}
              </NavLink>
            )
          ))}
        </nav>

        <button onClick={handleLogout} style={s.logoutBtn}>
          <LogOut size={20} /> {!isCollapsed && "Salir"}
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
        <div style={s.contentInner}>
          <Outlet />
        </div>
      </main>
    </div>
  );
}

const s = {
  layout: { display: "flex", height: "100vh", background: "#0b1220", position: "relative" },
  sidebar: { 
    background: "#111827", 
    borderRight: "1px solid #1e293b", 
    padding: "20px 10px", 
    display: "flex", 
    flexDirection: "column", 
    transition: "all 0.3s ease",
    zIndex: 1001,
    height: "100%",
    position: "relative"
  },
  sidebarHeader: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "30px", padding: "0 10px" },
  logo: { fontSize: "16px", color: "#fff", fontWeight: "900", margin: 0 },
  proBadge: { fontSize: "9px", background: "#38bdf8", color: "#000", padding: "2px 4px", borderRadius: "4px" },
  collapseBtn: { background: "#1e293b", border: "none", color: "#38bdf8", cursor: "pointer", borderRadius: "6px", padding: "4px" },
  nav: { display: "flex", flexDirection: "column", gap: "8px", flex: 1 },
  link: { display: "flex", alignItems: "center", gap: "12px", color: "#94a3b8", textDecoration: "none", padding: "12px", borderRadius: "10px", transition: "0.2s", fontSize: "14px" },
  activeLink: { display: "flex", alignItems: "center", gap: "12px", color: "#fff", background: "rgba(56, 189, 248, 0.1)", border: "1px solid rgba(56, 189, 248, 0.2)", textDecoration: "none", padding: "12px", borderRadius: "10px", fontWeight: "600" },
  logoutBtn: { display: "flex", alignItems: "center", gap: "12px", background: "none", border: "none", color: "#ef4444", cursor: "pointer", padding: "12px", fontSize: "14px" },
  main: { flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" },
  topbar: { height: "60px", display: "flex", justifyContent: "flex-end", alignItems: "center", padding: "0 20px", borderBottom: "1px solid #1e293b", background: "#0b1220" },
  contentInner: { flex: 1, overflowY: "auto", padding: "20px" },
  adminBadge: { background: "rgba(56, 189, 248, 0.1)", color: "#38bdf8", padding: "4px 12px", borderRadius: "6px", fontSize: "11px", fontWeight: "800", display: "flex", alignItems: "center", gap: "6px", border: "1px solid #38bdf8" },
  workerBadge: { background: "rgba(148, 163, 184, 0.1)", color: "#94a3b8", padding: "4px 12px", borderRadius: "6px", fontSize: "11px", fontWeight: "800", display: "flex", alignItems: "center", gap: "6px", border: "1px solid #334155" },
  mobileBtn: { 
    position: "fixed", bottom: "20px", right: "20px", width: "50px", height: "50px", borderRadius: "25px", 
    background: "#38bdf8", color: "#0b1220", border: "none", zIndex: 2000, boxShadow: "0 4px 15px rgba(0,0,0,0.3)",
    display: window.innerWidth <= 768 ? "flex" : "none", justifyContent: "center", alignItems: "center"
  },
  overlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", zIndex: 1000, backdropFilter: "blur(2px)" }
};