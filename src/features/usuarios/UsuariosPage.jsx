import { useCallback, useEffect, useMemo, useState } from "react";
import { Edit2, Loader2, Plus, Save, Search, Trash2, UserCog, X } from "lucide-react";
import { supabase } from "../../shared/lib/supabaseClient";
import { dataService } from "../../shared/services/dataService";

const EMPTY_USER = {
  id: null,
  nombre: "",
  email: "",
  rol: "trabajador",
  password: "",
};

export default function UsuariosPage() {
  const [usuarios, setUsuarios] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedUser, setSelectedUser] = useState(EMPTY_USER);
  const [password, setPassword] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const loadUsers = useCallback(async () => {
    try {
      const data = await dataService.getUsuarios();
      setUsuarios(data);
      setFeedback({ type: "", text: "" });
    } catch (error) {
      setFeedback({
        type: "error",
        text: dataService.getReadableError(error, "No se pudo cargar la lista de usuarios."),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();

    const channel = supabase
      .channel("usuarios-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "usuarios" }, loadUsers)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const normalized = searchTerm.trim().toLowerCase();
    if (!normalized) {
      return usuarios;
    }

    return usuarios.filter((user) => user.nombre?.toLowerCase().includes(normalized));
  }, [usuarios, searchTerm]);

  function openCreateModal() {
    setSelectedUser(EMPTY_USER);
    setShowEditor(true);
    setFeedback({ type: "", text: "" });
  }

  function openEditModal(user) {
    setSelectedUser({ ...user, password: "" });
    setShowEditor(true);
    setFeedback({ type: "", text: "" });
  }

  async function handleSave(event) {
    event.preventDefault();
    setSaving(true);

    try {
      const result = await dataService.saveUsuario(selectedUser);
      setShowEditor(false);
      setSelectedUser(EMPTY_USER);
      setFeedback({
        type: result.warning ? "warning" : "success",
        text: result.warning || "Usuario guardado correctamente.",
      });
      await loadUsers();
    } catch (error) {
      setFeedback({
        type: "error",
        text: dataService.getReadableError(error, "No se pudo guardar el usuario."),
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!selectedUser.id) {
      return;
    }

    setSaving(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const isValid = await dataService.verificarPassword(user?.email, password);
      if (!isValid) {
        throw new Error("La contrasena es incorrecta.");
      }

      const result = await dataService.deleteUsuario(selectedUser.id);
      setShowDeleteDialog(false);
      setPassword("");
      setSelectedUser(EMPTY_USER);
      setFeedback({
        type: result.warning ? "warning" : "success",
        text: result.warning || "Usuario eliminado correctamente.",
      });
      await loadUsers();
    } catch (error) {
      setFeedback({
        type: "error",
        text: dataService.getReadableError(error, "No se pudo eliminar el usuario."),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section style={styles.page}>
      <header style={styles.header}>
        <div>
          <p style={styles.eyebrow}>Administracion</p>
          <h1 style={styles.title}>Usuarios</h1>
          <p style={styles.subtitle}>
            Gestiona quienes usan el sistema y define si trabajan como administradores o trabajadores.
          </p>
        </div>
        <button type="button" style={styles.primaryButton} onClick={openCreateModal}>
          <Plus size={18} />
          Nuevo usuario
        </button>
      </header>

      {feedback.text ? (
        <div style={feedback.type === "error" ? styles.error : feedback.type === "warning" ? styles.warning : styles.success}>
          {feedback.text}
        </div>
      ) : null}

      <div style={styles.searchBar}>
        <Search size={18} color="#94a3b8" />
        <input
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder="Buscar usuario..."
          style={styles.searchInput}
        />
      </div>

      <article style={styles.card}>
        {loading ? (
          <div style={styles.centered}>
            <Loader2 size={32} color="#38bdf8" className="spin" />
          </div>
        ) : filteredUsers.length === 0 ? (
          <div style={styles.empty}>No hay usuarios que coincidan con la busqueda.</div>
        ) : (
          <div style={styles.table}>
            {filteredUsers.map((user) => (
              <div key={user.id} style={styles.row}>
                <div style={styles.userInfo}>
                  <p style={styles.userName}>{user.nombre}</p>
                  <p style={styles.userMeta}>ID {user.id?.slice(0, 8)}</p>
                </div>

                <div style={styles.rowActions}>
                  <span style={user.rol === "admin" ? styles.adminBadge : styles.workerBadge}>
                    {user.rol}
                  </span>
                  <button type="button" style={styles.iconButton} onClick={() => openEditModal(user)}>
                    <Edit2 size={16} />
                  </button>
                  <button
                    type="button"
                    style={styles.deleteButton}
                    onClick={() => {
                      setSelectedUser(user);
                      setShowDeleteDialog(true);
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </article>

      {showEditor ? (
        <div style={styles.overlay}>
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <h2 style={styles.modalTitle}>
                {selectedUser.id ? "Editar usuario" : "Nuevo usuario"}
              </h2>
              <button type="button" style={styles.closeButton} onClick={() => setShowEditor(false)}>
                <X size={18} />
              </button>
            </div>

            <form style={styles.form} onSubmit={handleSave}>
              <label style={styles.label}>Nombre</label>
              <input
                required
                value={selectedUser.nombre}
                onChange={(event) =>
                  setSelectedUser((current) => ({ ...current, nombre: event.target.value }))
                }
                style={styles.field}
                placeholder="Nombre del usuario"
              />

              {!selectedUser.id ? (
                <>
                  <label style={styles.label}>Correo</label>
                  <input
                    required
                    type="email"
                    value={selectedUser.email}
                    onChange={(event) =>
                      setSelectedUser((current) => ({ ...current, email: event.target.value }))
                    }
                    style={styles.field}
                    placeholder="correo@empresa.com"
                  />
                </>
              ) : (
                <p style={styles.helperText}>
                  El correo de acceso no se almacena en la tabla `usuarios`. Si necesitas cambiarlo,
                  debes hacerlo desde Supabase Auth.
                </p>
              )}

              <label style={styles.label}>Rol</label>
              <select
                value={selectedUser.rol}
                onChange={(event) =>
                  setSelectedUser((current) => ({ ...current, rol: event.target.value }))
                }
                style={styles.field}
              >
                <option value="trabajador">Trabajador</option>
                <option value="admin">Administrador</option>
              </select>

              {!selectedUser.id ? (
                <>
                  <label style={styles.label}>Contrasena temporal</label>
                  <input
                    required
                    type="password"
                    value={selectedUser.password}
                    onChange={(event) =>
                      setSelectedUser((current) => ({ ...current, password: event.target.value }))
                    }
                    style={styles.field}
                    placeholder="Minimo 6 caracteres"
                  />
                </>
              ) : null}

              <button type="submit" style={styles.primaryButton} disabled={saving}>
                {saving ? <Loader2 size={18} className="spin" /> : <Save size={18} />}
                Guardar usuario
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {showDeleteDialog ? (
        <div style={styles.overlay}>
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <h2 style={styles.modalTitle}>Eliminar usuario</h2>
              <button
                type="button"
                style={styles.closeButton}
                onClick={() => {
                  setShowDeleteDialog(false);
                  setPassword("");
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={styles.deleteInfo}>
              <UserCog size={18} />
              <span>Confirma tu contrasena para eliminar el perfil de {selectedUser.nombre}.</span>
            </div>

            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              style={styles.field}
              placeholder="Contrasena actual"
            />

            <button type="button" style={styles.deleteAction} disabled={saving} onClick={handleDelete}>
              {saving ? <Loader2 size={18} className="spin" /> : <Trash2 size={18} />}
              Eliminar perfil
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

const styles = {
  page: { display: "grid", gap: "20px", paddingBottom: "96px" },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "16px",
    flexWrap: "wrap",
  },
  eyebrow: {
    color: "#7dd3fc",
    textTransform: "uppercase",
    fontWeight: 800,
    letterSpacing: "0.08em",
    fontSize: "0.8rem",
  },
  title: { margin: "8px 0", color: "#f8fafc", fontSize: "clamp(1.8rem, 3vw, 2.5rem)" },
  subtitle: { color: "#94a3b8", maxWidth: "680px" },
  primaryButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    padding: "12px 16px",
    borderRadius: "16px",
    border: "none",
    background: "linear-gradient(135deg, #38bdf8, #22c55e)",
    color: "#03121f",
    fontWeight: 800,
    cursor: "pointer",
  },
  error: {
    padding: "14px 16px",
    borderRadius: "16px",
    background: "rgba(127, 29, 29, 0.3)",
    color: "#fecaca",
    border: "1px solid rgba(248, 113, 113, 0.22)",
  },
  warning: {
    padding: "14px 16px",
    borderRadius: "16px",
    background: "rgba(245, 158, 11, 0.18)",
    color: "#fde68a",
    border: "1px solid rgba(245, 158, 11, 0.22)",
  },
  success: {
    padding: "14px 16px",
    borderRadius: "16px",
    background: "rgba(20, 83, 45, 0.3)",
    color: "#bbf7d0",
    border: "1px solid rgba(74, 222, 128, 0.24)",
  },
  searchBar: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "14px 16px",
    borderRadius: "18px",
    background: "rgba(15, 23, 42, 0.88)",
    border: "1px solid rgba(148, 163, 184, 0.12)",
  },
  searchInput: {
    width: "100%",
    border: "none",
    background: "transparent",
    color: "#f8fafc",
    outline: "none",
  },
  card: {
    padding: "24px",
    borderRadius: "24px",
    background: "rgba(15, 23, 42, 0.88)",
    border: "1px solid rgba(148, 163, 184, 0.12)",
  },
  centered: { minHeight: "220px", display: "grid", placeItems: "center" },
  empty: {
    padding: "28px",
    borderRadius: "18px",
    textAlign: "center",
    background: "rgba(30, 41, 59, 0.35)",
    color: "#94a3b8",
  },
  table: { display: "grid", gap: "12px" },
  row: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
    padding: "16px",
    borderRadius: "18px",
    background: "rgba(30, 41, 59, 0.55)",
    border: "1px solid rgba(148, 163, 184, 0.08)",
  },
  userInfo: { display: "grid", gap: "6px" },
  userName: { margin: 0, color: "#f8fafc", fontWeight: 800 },
  userMeta: { margin: 0, color: "#94a3b8" },
  rowActions: { display: "flex", alignItems: "center", gap: "8px" },
  adminBadge: {
    padding: "8px 10px",
    borderRadius: "999px",
    background: "rgba(56, 189, 248, 0.18)",
    color: "#7dd3fc",
    fontWeight: 800,
    fontSize: "0.75rem",
  },
  workerBadge: {
    padding: "8px 10px",
    borderRadius: "999px",
    background: "rgba(148, 163, 184, 0.18)",
    color: "#cbd5e1",
    fontWeight: 800,
    fontSize: "0.75rem",
  },
  iconButton: {
    width: "38px",
    height: "38px",
    display: "grid",
    placeItems: "center",
    borderRadius: "12px",
    border: "none",
    background: "rgba(56, 189, 248, 0.16)",
    color: "#7dd3fc",
    cursor: "pointer",
  },
  deleteButton: {
    width: "38px",
    height: "38px",
    display: "grid",
    placeItems: "center",
    borderRadius: "12px",
    border: "none",
    background: "rgba(239, 68, 68, 0.16)",
    color: "#fca5a5",
    cursor: "pointer",
  },
  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(2, 6, 23, 0.8)",
    display: "grid",
    placeItems: "center",
    padding: "16px",
    zIndex: 40,
  },
  modal: {
    width: "min(420px, 100%)",
    display: "grid",
    gap: "16px",
    padding: "24px",
    borderRadius: "24px",
    background: "#081221",
    border: "1px solid rgba(148, 163, 184, 0.14)",
  },
  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
  },
  modalTitle: { margin: 0, color: "#f8fafc" },
  closeButton: {
    width: "38px",
    height: "38px",
    display: "grid",
    placeItems: "center",
    borderRadius: "12px",
    border: "none",
    background: "rgba(30, 41, 59, 0.8)",
    color: "#cbd5e1",
    cursor: "pointer",
  },
  form: { display: "grid", gap: "12px" },
  label: { color: "#cbd5e1", fontWeight: 700 },
  helperText: {
    margin: 0,
    padding: "12px 14px",
    borderRadius: "14px",
    background: "rgba(56, 189, 248, 0.08)",
    border: "1px solid rgba(56, 189, 248, 0.16)",
    color: "#bae6fd",
    fontSize: "0.88rem",
  },
  field: {
    width: "100%",
    boxSizing: "border-box",
    padding: "14px 16px",
    borderRadius: "16px",
    border: "1px solid rgba(148, 163, 184, 0.16)",
    background: "rgba(2, 6, 23, 0.56)",
    color: "#f8fafc",
    outline: "none",
  },
  deleteInfo: {
    display: "grid",
    gridTemplateColumns: "auto 1fr",
    gap: "10px",
    alignItems: "center",
    color: "#cbd5e1",
  },
  deleteAction: {
    display: "inline-flex",
    justifyContent: "center",
    alignItems: "center",
    gap: "8px",
    padding: "12px 16px",
    borderRadius: "16px",
    border: "none",
    background: "#ef4444",
    color: "#fff",
    fontWeight: 800,
    cursor: "pointer",
  },
};
