import { Navigate, Route, Routes } from "react-router-dom";
import { APP_ROUTES } from "../../config/routes";
import LoginPage from "../../features/auth/LoginPage";
import AhumadoPage from "../../features/ahumado/AhumadoPage";
import DashboardPage from "../../features/dashboard/DashboardPage";
import EntradasPage from "../../features/entradas/EntradasPage";
import ProveedoresPage from "../../features/proveedores/ProveedoresPage";
import RepesoPage from "../../features/repeso/RepesoReportPage";
import RecepcionPage from "../../features/repeso/RepesoPage";
import UsuariosPage from "../../features/usuarios/UsuariosPage";
import MainLayout from "../../shared/layout/MainLayout";
import NotFoundPage from "../../shared/pages/NotFoundPage";

function ProtectedRoute({ session, children }) {
  if (!session) {
    return <Navigate to={APP_ROUTES.login} replace />;
  }

  return children;
}

function RoleRoute({ userProfile, allowedRoles, children }) {
  const currentRole = userProfile?.rol || "trabajador";

  if (!allowedRoles.includes(currentRole)) {
    return <Navigate to={APP_ROUTES.home} replace />;
  }

  return children;
}

export default function AppRouter({ session, userProfile }) {
  return (
    <Routes>
      <Route
        path={APP_ROUTES.login}
        element={session ? <Navigate to={APP_ROUTES.home} replace /> : <LoginPage />}
      />
      <Route
        path={APP_ROUTES.home}
        element={
          <ProtectedRoute session={session}>
            <MainLayout userProfile={userProfile} />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage session={session} userProfile={userProfile} />} />
        <Route path={APP_ROUTES.entradas.slice(1)} element={<EntradasPage user={session?.user} />} />
        <Route path={APP_ROUTES.ahumado.slice(1)} element={<AhumadoPage session={session} />} />
        <Route path={APP_ROUTES.recepcion.slice(1)} element={<RecepcionPage session={session} />} />
        <Route path={APP_ROUTES.repeso.slice(1)} element={<RepesoPage />} />
        <Route
          path={APP_ROUTES.proveedores.slice(1)}
          element={
            <RoleRoute userProfile={userProfile} allowedRoles={["admin"]}>
              <ProveedoresPage />
            </RoleRoute>
          }
        />
        <Route
          path={APP_ROUTES.usuarios.slice(1)}
          element={
            <RoleRoute userProfile={userProfile} allowedRoles={["admin"]}>
              <UsuariosPage />
            </RoleRoute>
          }
        />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
