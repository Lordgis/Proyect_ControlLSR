import { useState, useEffect } from "react";
import { Outlet, NavLink, useNavigate, useLocation } from "react-router-dom";
import { 
  LayoutDashboard, FileInput, Users, LogOut, 
  ShieldCheck, User, Flame, Scale, Menu, X 
} from "lucide-react";
import { supabase } from "../lib/supabase";

export default function MainLayout({ session, userRole }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  // Escuchar el tamaño de la pantalla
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
    { to: "/", label: "Dashboard", icon: <LayoutDashboard size={22} />, roles: ['admin', 'trabajador'] },
    { to: "/entradas", label: "Recibo", icon: <FileInput size={22} />, roles: ['admin', 'trabajador'] },
    { to: "/humo", label: "Humo", icon: <Flame size={22} />, roles: ['admin', 'trabajador'] },
    { to: "/repeso", label: "Repeso", icon: <Scale size={22} />, roles: ['admin', 'trabajador'] },
    { to: "/proveedores", label: "Provs", icon: <Users size={22} />, roles: ['admin'] },
  ];

  return (
    <div style={s.layout}>
      {/* TOPBAR COMPACTA */}
      <header style={s.topbar}>
        <h1 style={s.logo}>LSR <span style={s.proBadge}>PRO</span></h1>
        <div style={userRole === 'admin' ? s.adminBadge : s.workerBadge}>
          {userRole === 'admin' ? <ShieldCheck size={12} /> : <User size={12} />}
          {isMobile ? userRole?.charAt(0).toUpperCase() : userRole?.toUpperCase()}
        </div>
      </header>

      <div style={s.container}>
        {/* SIDEBAR (Desktop) / BOTTOM NAV (Mobile) */}
        <nav style={isMobile ? s.bottomNav : s.sidebar}>
          {!isMobile && <div style={{height: '20px'}} />}
          {navItems.map(item => (
            item.roles.includes(userRole) && (
              <NavLink 
                key={item.to} 
                to={item.to} 
                style={({isActive}) => ({
                  ...(isMobile ? s.mobileNavLink : s.desktopNavLink),
                  color: isActive ? "#38bdf8" : "#94a3b8",
                  background: isActive && !isMobile ? "rgba(56, 189, 248, 0.1)" : "transparent",
                })}
              >
                {item.icon}
                <span style={s.navLabel}>{item.label}</span>
              </NavLink>
            )
          ))}
          {!isMobile && (
            <button onClick={handleLogout} style={s.logoutBtn}>
              <LogOut size={20} /> Salir
            </button>
          )}
        </nav>

        {/* CONTENIDO PRINCIPAL */}
        <main style={s.main}>
          <div style={s.contentScroll}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

const s = {
  layout: { 
    display: "flex", 
    flexDirection: "column", 
    height: "100vh", 
    background: "#0b1220", 
    color: "#fff",
    overflow: "hidden"
  },
  topbar: { 
    height: "60px", 
    minHeight: "60px",
    display: "flex", 
    justifyContent: "space-between", 
    alignItems: "center", 
    padding: "0 20px", 
    borderBottom: "1px solid #1e293b",
    background: "#111827"
  },
  logo: { fontSize: "18px", fontWeight: "900", letterSpacing: "1px", margin: 0 },
  proBadge: { fontSize: "10px", background: "#38bdf8", color: "#000", padding: "2px 6px", borderRadius: "4px" },
  container: { display: "flex", flex: 1, overflow: "hidden", flexDirection: window.innerWidth <= 768 ? "column" : "row" },
  
  // Sidebar para PC
  sidebar: { 
    width: "240px", 
    background: "#111827", 
    borderRight: "1px solid #1e293b", 
    display: "flex", 
    flexDirection: "column", 
    padding: "10px",
    gap: "5px"
  },
  
  // Navegación Inferior para Celulares
  bottomNav: { 
    position: "fixed", 
    bottom: 0, 
    left: 0, 
    right: 0, 
    height: "70px", 
    background: "#111827", 
    borderTop: "1px solid #1e293b", 
    display: "flex", 
    justifyContent: "space-around", 
    alignItems: "center", 
    zIndex: 1000,
    padding: "0 10px"
  },

  desktopNavLink: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "14px",
    borderRadius: "12px",
    textDecoration: "none",
    fontSize: "14px",
    fontWeight: "600",
    transition: "0.2s"
  },

  mobileNavLink: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "4px",
    textDecoration: "none",
    fontSize: "10px",
    fontWeight: "700",
    flex: 1
  },

  navLabel: {
    whiteSpace: "nowrap"
  },

  main: { 
    flex: 1, 
    overflow: "hidden", 
    display: "flex", 
    flexDirection: "column",
    paddingBottom: window.innerWidth <= 768 ? "75px" : "0" // Espacio para la barra inferior
  },
  contentScroll: { 
    flex: 1, 
    overflowY: "auto", 
    padding: window.innerWidth <= 768 ? "15px" : "30px" 
  },

  adminBadge: { background: "rgba(56, 189, 248, 0.1)", color: "#38bdf8", padding: "4px 10px", borderRadius: "6px", fontSize: "10px", fontWeight: "800", display: "flex", alignItems: "center", gap: "5px", border: "1px solid #38bdf8" },
  workerBadge: { background: "#1e293b", color: "#94a3b8", padding: "4px 10px", borderRadius: "6px", fontSize: "10px", fontWeight: "800", display: "flex", alignItems: "center", gap: "5px" },
  
  logoutBtn: { 
    marginTop: "auto", 
    display: "flex", 
    alignItems: "center", 
    gap: "10px", 
    padding: "15px", 
    color: "#ef4444", 
    background: "transparent", 
    border: "none", 
    cursor: "pointer", 
    fontWeight: "bold" 
  }
};