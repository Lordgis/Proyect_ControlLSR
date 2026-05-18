import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { 
  LayoutDashboard, 
  Truck, 
  ChevronLeft, 
  ChevronRight, 
  Flame, 
  Scale, 
  Inbox, 
  LogOut 
} from "lucide-react";

export default function Sidebar({ userRole }) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const navigate = useNavigate();

  // Definición de rutas con iconos y roles específicos
  const NAVIGATION_ITEMS = [
    { path: "/", label: "Dashboard", icon: LayoutDashboard, roles: ["admin", "trabajador"] },
    { path: "/entradas", label: "Entradas", icon: Inbox, roles: ["admin", "trabajador"] },
    { path: "/humo", label: "Ahumado", icon: Flame, roles: ["admin", "trabajador"] },
    { path: "/repeso", label: "Repeso / Merma", icon: Scale, roles: ["admin", "trabajador"] },
    { path: "/proveedores", label: "Proveedores", icon: Truck, roles: ["admin"] },
  ];

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (!error) {
      localStorage.clear();
      navigate("/login", { replace: true });
    }
  };

  return (
    <aside style={{ ...s.aside, width: isCollapsed ? "80px" : "260px" }}>
      {/* HEADER: Logo y Botón de colapso */}
      <div style={s.header}>
        {!isCollapsed && (
          <div style={s.logoContainer}>
            <div style={s.logoIcon}>LSR</div>
            <h2 style={s.logoText}>SYSTEM</h2>
          </div>
        )}
        <button 
          onClick={() => setIsCollapsed(!isCollapsed)} 
          style={{ ...s.toggleBtn, margin: isCollapsed ? "0 auto" : "0" }}
        >
          {isCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>

      {/* NAVEGACIÓN */}
      <nav style={s.nav}>
        {NAVIGATION_ITEMS.map((item) => {
          if (!item.roles.includes(userRole)) return null;
          
          return (
            <NavLink 
              key={item.path} 
              to={item.path} 
              title={isCollapsed ? item.label : ""} // Tooltip al estar colapsado
              style={({ isActive }) => ({
                ...s.link,
                backgroundColor: isActive ? "rgba(56, 189, 248, 0.1)" : "transparent",
                color: isActive ? "#38bdf8" : "#94a3b8",
                borderLeft: isActive ? "4px solid #38bdf8" : "4px solid transparent",
                padding: isCollapsed ? "14px 0" : "14px 24px",
                justifyContent: isCollapsed ? "center" : "flex-start",
              })}
            >
              <item.icon size={isCollapsed ? 24 : 20} />
              {!isCollapsed && <span style={s.linkText}>{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* FOOTER: Botón Salir */}
      <div style={{ ...s.footer, padding: isCollapsed ? "20px 10px" : "20px" }}>
        <button 
          onClick={handleLogout} 
          style={{ 
            ...s.logoutBtn, 
            justifyContent: isCollapsed ? "center" : "flex-start",
            padding: isCollapsed ? "10px 0" : "10px 12px" 
          }}
          title="Cerrar Sesión"
        >
          <LogOut size={18} />
          {!isCollapsed && <span style={{fontWeight: '700'}}>Cerrar Sesión</span>}
        </button>
      </div>
    </aside>
  );
}

const s = {
  aside: { 
    height: "100vh", 
    backgroundColor: "#111827", 
    display: "flex", 
    flexDirection: "column", 
    transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)", 
    borderRight: "1px solid #1e293b", 
    position: "sticky", 
    top: 0 
  },
  header: { 
    padding: "24px 16px", 
    display: "flex", 
    alignItems: "center", 
    justifyContent: "space-between",
    minHeight: "80px"
  },
  logoContainer: { display: "flex", alignItems: "center", gap: "10px" },
  logoIcon: { background: "#38bdf8", color: "#0b1220", padding: "4px 8px", borderRadius: "6px", fontWeight: "900", fontSize: "12px" },
  logoText: { fontSize: "15px", fontWeight: "900", color: "#f8fafc", margin: 0, letterSpacing: "1px" },
  toggleBtn: { 
    background: "#1e293b", 
    border: "none", 
    color: "#38bdf8", 
    cursor: "pointer", 
    borderRadius: "8px", 
    padding: "6px", 
    display: "flex",
    transition: "transform 0.2s"
  },
  nav: { flex: 1, padding: "10px 0", display: "flex", flexDirection: "column", gap: "4px" },
  link: { 
    textDecoration: "none", 
    display: "flex", 
    alignItems: "center", 
    gap: "16px", 
    transition: "all 0.2s ease" 
  },
  linkText: { whiteSpace: "nowrap", fontSize: "14px", fontWeight: "600" },
  footer: { borderTop: "1px solid #1e293b" },
  logoutBtn: { 
    display: "flex", 
    alignItems: "center", 
    gap: "12px", 
    width: "100%", 
    background: "rgba(239, 68, 68, 0.05)", 
    border: "1px solid rgba(239, 68, 68, 0.1)", 
    color: "#ef4444", 
    borderRadius: "10px", 
    cursor: "pointer", 
    fontSize: "13px",
    transition: "0.2s"
  }
};