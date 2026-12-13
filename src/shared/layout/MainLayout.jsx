import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { APP_ROUTES } from "../../config/routes";
import {
  LayoutDashboard,
  LogOut,
  Flame,
  Scale,
  PackageCheck,
  ShieldCheck,
  Truck,
  User,
  Users,
  Warehouse,
} from "lucide-react";
import { supabase } from "../lib/supabaseClient";

const MOBILE_BREAKPOINT = 920;
const NAVIGATION_ITEMS = [
  {
    to: APP_ROUTES.home,
    label: "Inicio",
    icon: LayoutDashboard,
    roles: ["admin", "trabajador"],
  },
  {
    to: APP_ROUTES.entradas,
    label: "Entradas",
    icon: Warehouse,
    roles: ["admin", "trabajador"],
  },
  {
    to: APP_ROUTES.ahumado,
    label: "Ahumado",
    icon: Flame,
    roles: ["admin", "trabajador"],
  },
  {
    to: APP_ROUTES.recepcion,
    label: "Recepción",
    icon: PackageCheck,
    roles: ["admin", "trabajador"],
  },
  {
    to: APP_ROUTES.repeso,
    label: "Repeso",
    icon: Scale,
    roles: ["admin", "trabajador"],
  },
  {
    to: APP_ROUTES.proveedores,
    label: "Proveedores",
    icon: Truck,
    roles: ["admin"],
  },
  {
    to: APP_ROUTES.usuarios,
    label: "Usuarios",
    icon: Users,
    roles: ["admin"],
  },
];

export default function MainLayout({ userProfile }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= MOBILE_BREAKPOINT);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= MOBILE_BREAKPOINT);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const visibleNavigation = NAVIGATION_ITEMS.filter((item) =>
    item.roles.includes(userProfile?.rol || "trabajador")
  );

  const currentLabel =
    visibleNavigation.find((item) => item.to === location.pathname)?.label || "LSR Acopio";

  async function handleLogout() {
    await supabase.auth.signOut();
    navigate(APP_ROUTES.login, { replace: true });
  }

  return (
    <div style={styles.shell}>
      <header style={styles.topbar}>
        <div>
          <div style={styles.brandRow}>
            <span style={styles.brand}>LSR</span>
            <span style={styles.brandTag}>Acopio</span>
          </div>
          <p style={styles.routeLabel}>{currentLabel}</p>
        </div>

        <div style={styles.userBox}>
          <div style={userProfile?.rol === "admin" ? styles.roleAdmin : styles.roleWorker}>
            {userProfile?.rol === "admin" ? <ShieldCheck size={14} /> : <User size={14} />}
            <span>{(userProfile?.rol || "trabajador").toUpperCase()}</span>
          </div>
          {!isMobile && (
            <button type="button" style={styles.logoutButton} onClick={handleLogout}>
              <LogOut size={16} />
              Cerrar sesion
            </button>
          )}
        </div>
      </header>

      <div style={isMobile ? styles.bodyMobile : styles.bodyDesktop}>
        {!isMobile && (
          <aside style={styles.sidebar}>
            <div style={styles.sidebarPanel}>
              <p style={styles.sidebarTitle}>Operacion diaria</p>
              <nav style={styles.nav}>
                {visibleNavigation.map((item) => {
                  const Icon = item.icon;

                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      style={({ isActive }) => ({
                        ...styles.link,
                        ...(isActive ? styles.linkActive : null),
                      })}
                    >
                      <Icon size={18} />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
            </div>
          </aside>
        )}

        <main style={styles.main}>
          <Outlet />
        </main>
      </div>

      {isMobile && (
        <nav
          style={{
            ...styles.mobileNav,
            gridTemplateColumns: `repeat(${Math.max(visibleNavigation.length + 1, 2)}, minmax(0, 1fr))`,
          }}
        >
          {visibleNavigation.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.to;

            return (
              <NavLink key={item.to} to={item.to} style={styles.mobileLink}>
                <div style={isActive ? styles.mobileIconActive : styles.mobileIcon}>
                  <Icon size={18} />
                </div>
                <span style={isActive ? styles.mobileTextActive : styles.mobileText}>
                  {item.label}
                </span>
              </NavLink>
            );
          })}
          <button type="button" style={styles.mobileLogout} onClick={handleLogout}>
            <LogOut size={18} />
            Salir
          </button>
        </nav>
      )}
    </div>
  );
}

const styles = {
  shell: {
    minHeight: "100vh",
    background:
      "radial-gradient(circle at top, rgba(14, 165, 233, 0.12), transparent 40%), #07111f",
    color: "#e2e8f0",
  },
  topbar: {
    position: "sticky",
    top: 0,
    zIndex: 20,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "16px",
    padding: "18px 24px",
    background: "rgba(7, 17, 31, 0.92)",
    backdropFilter: "blur(14px)",
    borderBottom: "1px solid rgba(148, 163, 184, 0.12)",
  },
  brandRow: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },
  brand: {
    fontSize: "1.2rem",
    fontWeight: 900,
    letterSpacing: "0.08em",
  },
  brandTag: {
    fontSize: "0.75rem",
    fontWeight: 700,
    padding: "4px 8px",
    borderRadius: "999px",
    background: "rgba(56, 189, 248, 0.18)",
    color: "#7dd3fc",
  },
  routeLabel: {
    marginTop: "4px",
    fontSize: "0.9rem",
    color: "#94a3b8",
  },
  userBox: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },
  roleAdmin: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    borderRadius: "999px",
    padding: "8px 12px",
    background: "rgba(56, 189, 248, 0.12)",
    color: "#7dd3fc",
    border: "1px solid rgba(56, 189, 248, 0.24)",
    fontSize: "0.8rem",
    fontWeight: 800,
  },
  roleWorker: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    borderRadius: "999px",
    padding: "8px 12px",
    background: "rgba(148, 163, 184, 0.12)",
    color: "#cbd5e1",
    border: "1px solid rgba(148, 163, 184, 0.16)",
    fontSize: "0.8rem",
    fontWeight: 800,
  },
  logoutButton: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    border: "1px solid rgba(248, 113, 113, 0.24)",
    background: "rgba(127, 29, 29, 0.22)",
    color: "#fca5a5",
    borderRadius: "12px",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 700,
  },
  bodyDesktop: {
    display: "grid",
    gridTemplateColumns: "280px minmax(0, 1fr)",
    minHeight: "calc(100vh - 84px)",
  },
  bodyMobile: {
    minHeight: "calc(100vh - 84px)",
  },
  sidebar: {
    padding: "24px 0 24px 24px",
  },
  sidebarPanel: {
    height: "100%",
    borderRadius: "24px",
    background: "rgba(15, 23, 42, 0.86)",
    border: "1px solid rgba(148, 163, 184, 0.12)",
    padding: "24px 18px",
  },
  sidebarTitle: {
    fontSize: "0.85rem",
    fontWeight: 800,
    color: "#94a3b8",
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    marginBottom: "16px",
  },
  nav: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },
  link: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "14px 16px",
    borderRadius: "16px",
    color: "#cbd5e1",
    textDecoration: "none",
    border: "1px solid transparent",
  },
  linkActive: {
    background: "linear-gradient(135deg, rgba(14, 165, 233, 0.18), rgba(16, 185, 129, 0.1))",
    border: "1px solid rgba(56, 189, 248, 0.24)",
    color: "#f8fafc",
  },
  main: {
    padding: "24px",
  },
  mobileNav: {
    position: "fixed",
    left: "12px",
    right: "12px",
    bottom: "12px",
    zIndex: 30,
    display: "grid",
    gap: "8px",
    padding: "10px",
    borderRadius: "24px",
    background: "rgba(15, 23, 42, 0.95)",
    backdropFilter: "blur(14px)",
    border: "1px solid rgba(148, 163, 184, 0.14)",
  },
  mobileLink: {
    display: "grid",
    justifyItems: "center",
    gap: "4px",
    textDecoration: "none",
    color: "#94a3b8",
  },
  mobileIcon: {
    width: "36px",
    height: "36px",
    display: "grid",
    placeItems: "center",
    borderRadius: "12px",
  },
  mobileIconActive: {
    width: "36px",
    height: "36px",
    display: "grid",
    placeItems: "center",
    borderRadius: "12px",
    background: "rgba(56, 189, 248, 0.16)",
    color: "#7dd3fc",
  },
  mobileText: {
    fontSize: "0.65rem",
  },
  mobileTextActive: {
    fontSize: "0.65rem",
    color: "#e2e8f0",
    fontWeight: 700,
  },
  mobileLogout: {
    display: "grid",
    justifyItems: "center",
    alignContent: "center",
    gap: "4px",
    border: "none",
    borderRadius: "16px",
    background: "rgba(127, 29, 29, 0.16)",
    color: "#fca5a5",
    cursor: "pointer",
    fontSize: "0.65rem",
    fontWeight: 700,
  },
};
