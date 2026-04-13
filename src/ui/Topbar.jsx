import { User, Bell, Settings } from "lucide-react";

export default function Topbar({ user, module, userProfile }) {
  return (
    <header style={s.topbar}>
      <div style={s.left}>
        <div style={s.indicator} />
        <h3 style={s.moduleName}>{module || "Panel Principal"}</h3>
      </div>

      <div style={s.right}>
        {/* Acciones Rápidas */}
        <button style={s.iconBtn} title="Notificaciones">
          <Bell size={20} />
        </button>
        <button style={s.iconBtn} title="Configuración">
          <Settings size={20} />
        </button>
        
        <div style={s.divider} />

        {/* Perfil de Usuario */}
        <div style={s.profile}>
          <div style={s.textRight}>
            <span style={s.userName}>
              {userProfile?.nombre || "Usuario LSR"}
            </span>
            <span style={s.userEmail}>
              {user?.email || "Sin correo"}
            </span>
          </div>
          <div style={s.avatar}>
            <User size={20} color="#0b1220" strokeWidth={2.5} />
          </div>
        </div>
      </div>
    </header>
  );
}

const s = {
  topbar: {
    height: "70px",
    padding: "0 30px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    background: "#0b1220",
    borderBottom: "1px solid #1e293b",
    position: "sticky",
    top: 0,
    zIndex: 100,
  },
  left: { display: "flex", alignItems: "center", gap: "12px" },
  indicator: { 
    width: "4px", 
    height: "20px", 
    background: "#38bdf8", 
    borderRadius: "10px",
    boxShadow: "0 0 10px rgba(56, 189, 248, 0.3)" 
  },
  moduleName: { 
    margin: 0, 
    fontSize: "13px", 
    fontWeight: "900", 
    color: "#f8fafc", 
    textTransform: "uppercase", 
    letterSpacing: "1.5px" 
  },
  right: { display: "flex", alignItems: "center", gap: "20px" },
  iconBtn: { 
    background: "transparent", 
    border: "none", 
    color: "#475569", 
    cursor: "pointer",
    transition: "color 0.2s",
    display: "flex",
    alignItems: "center"
  },
  divider: { width: "1px", height: "30px", background: "#1e293b" },
  profile: { display: "flex", alignItems: "center", gap: "14px" },
  textRight: { display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "2px" },
  userName: { fontSize: "13px", fontWeight: "800", color: "#f8fafc" },
  userEmail: { fontSize: "10px", color: "#64748b", fontWeight: "500" },
  avatar: { 
    width: "38px", 
    height: "38px", 
    background: "#38bdf8", 
    borderRadius: "12px", 
    display: "flex", 
    justifyContent: "center", 
    alignItems: "center",
    boxShadow: "0 4px 12px rgba(56, 189, 248, 0.2)"
  }
};