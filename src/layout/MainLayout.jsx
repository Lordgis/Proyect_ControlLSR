import { useState, useEffect } from "react";
import { Outlet, NavLink, useNavigate, useLocation } from "react-router-dom";
import { 
  LayoutDashboard, FileInput, Users, LogOut, 
  ShieldCheck, User, Flame, Scale 
} from "lucide-react";
import { supabase } from "../lib/supabase";

export default function MainLayout({ session, userRole }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/login");
  };

  const navItems = [
    { to: "/", label: "Inicio", icon: <LayoutDashboard size={isMobile ? 24 : 20} />, roles: ['admin', 'trabajador'] },
    { to: "/entradas", label: "Recibo", icon: <FileInput size={isMobile ? 24 : 20} />, roles: ['admin', 'trabajador'] },
    { to: "/humo", label: "Humo", icon: <Flame size={isMobile ? 24 : 20} />, roles: ['admin', 'trabajador'] },
    { to: "/repeso", label: "Repeso", icon: <Scale size={isMobile ? 24 : 20} />, roles: ['admin', 'trabajador'] },
    { to: "/proveedores", label: "Provs", icon: <Users size={isMobile ? 24 : 20} />, roles: ['admin'] },
  ];

  // Título dinámico para la Topbar
  const getTitle = () => {
    const active = navItems.find(item => item.to === location.pathname);
    return active ? active.label : "LSR SYSTEM";
  };

  return (
    <div style={s.layout}>
      {/* TOPBAR: Más delgada en móvil */}
      <header style={s.topbar}>
        <div style={s.brand}>
          <span style={s.logoText}>LSR</span>
          <span style={s.proBadge}>PRO</span>
        </div>
        
        <div style={s.headerRight}>
          <div style={userRole === 'admin' ? s.adminBadge : s.workerBadge}>
            {userRole === 'admin' ? <ShieldCheck size={12} /> : <User size={12} />}
            <span style={s.roleText}>{userRole?.toUpperCase()}</span>
          </div>
          {isMobile && (
            <button onClick={handleLogout} style={s.mobileLogout}>
              <LogOut size={18} color="#ef4444" />
            </button>
          )}
        </div>
      </header>

      <div style={s.wrapper}>
        {/* SIDEBAR (Desktop) */}
        {!isMobile && (
          <aside style={s.sidebar}>
            <nav style={s.desktopNav}>
              {navItems.map(item => (
                item.roles.includes(userRole) && (
                  <NavLink 
                    key={item.to} 
                    to={item.to} 
                    style={({isActive}) => isActive ? s.activeLink : s.link}
                  >
                    {item.icon} {item.label}
                  </NavLink>
                )
              ))}
            </nav>
            <button onClick={handleLogout} style={s.logoutBtn}>
              <LogOut size={20} /> Cerrar Sesión
            </button>
          </aside>
        )}

        {/* CONTENIDO: Scroll independiente */}
        <main style={s.main}>
          <div style={s.scrollContainer}>
            <Outlet context={{ isMobile }} />
          </div>
        </main>

        {/* BOTTOM NAV (Móvil): Estilo iOS/Android */}
        {isMobile && (
          <nav style={s.bottomNav}>
            {navItems.map(item => (
              item.roles.includes(userRole) && (
                <NavLink 
                  key={item.to} 
                  to={item.to} 
                  style={({isActive}) => ({
                    ...s.mobileLink,
                    color: isActive ? "#38bdf8" : "#64748b"
                  })}
                >
                  <div style={location.pathname === item.to ? s.mobileIconActive : {}}>
                    {item.icon}
                  </div>
                  <span style={s.mobileLabel}>{item.label}</span>
                </NavLink>
              )
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}

const s = {
  layout: { 
    height: "100vh", 
    display: "flex", 
    flexDirection: "column", 
    background: "#0b1220", 
    color: "#f8fafc",
    fontFamily: "'Inter', sans-serif",
    overflow: "hidden" 
  },
  topbar: {
    height: "60px",
    background: "#111827",
    borderBottom: "1px solid #1e293b",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "0 20px",
    zIndex: 100
  },
  brand: { display: "flex", alignItems: "center", gap: "6px" },
  logoText: { fontWeight: "900", fontSize: "18px", letterSpacing: "1px" },
  proBadge: { background: "#38bdf8", color: "#0b1220", fontSize: "10px", fontWeight: "900", padding: "2px 6px", borderRadius: "5px" },
  headerRight: { display: "flex", alignItems: "center", gap: "12px" },
  roleText: { fontSize: "10px", fontWeight: "800", marginLeft: "5px" },
  
  wrapper: { display: "flex", flex: 1, overflow: "hidden" },
  
  // Desktop Sidebar
  sidebar: { width: "260px", background: "#111827", borderRight: "1px solid #1e293b", display: "flex", flexDirection: "column", padding: "20px" },
  desktopNav: { display: "flex", flexDirection: "column", gap: "10px", flex: 1 },
  link: { display: "flex", alignItems: "center", gap: "12px", padding: "12px", borderRadius: "12px", color: "#94a3b8", textDecoration: "none", transition: "0.2s", fontWeight: "600" },
  activeLink: { display: "flex", alignItems: "center", gap: "12px", padding: "12px", borderRadius: "12px", color: "#fff", background: "rgba(56, 189, 248, 0.15)", textDecoration: "none", border: "1px solid rgba(56, 189, 248, 0.2)" },
  
  // Main Content
  main: { flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", position: "relative" },
  scrollContainer: { flex: 1, overflowY: "auto", padding: window.innerWidth <= 768 ? "15px" : "30px", paddingBottom: window.innerWidth <= 768 ? "90px" : "30px" },

  // Bottom Nav (Mobile)
  bottomNav: {
    position: "fixed",
    bottom: 0,
    left: 0,
    right: 0,
    height: "75px",
    background: "#111827",
    borderTop: "1px solid #1e293b",
    display: "flex",
    justifyContent: "space-around",
    alignItems: "center",
    paddingBottom: "15px", // Espacio para el indicador de iPhone
    zIndex: 1000
  },
  mobileLink: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    textDecoration: "none",
    gap: "4px",
    flex: 1
  },
  mobileLabel: { fontSize: "10px", fontWeight: "700" },
  mobileIconActive: { color: "#38bdf8", transform: "translateY(-2px)", transition: "0.2s" },

  // Badges
  adminBadge: { background: "rgba(56, 189, 248, 0.1)", color: "#38bdf8", padding: "5px 12px", borderRadius: "8px", border: "1px solid #38bdf8", display: "flex", alignItems: "center" },
  workerBadge: { background: "#1e293b", color: "#94a3b8", padding: "5px 12px", borderRadius: "8px", display: "flex", alignItems: "center" },
  
  mobileLogout: { background: "rgba(239, 68, 68, 0.1)", border: "none", padding: "8px", borderRadius: "8px", display: "flex", alignItems: "center" },
  logoutBtn: { marginTop: "auto", display: "flex", alignItems: "center", gap: "10px", color: "#ef4444", background: "none", border: "none", cursor: "pointer", fontWeight: "bold", padding: "10px" }
};