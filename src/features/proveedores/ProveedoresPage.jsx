import { useCallback, useEffect, useMemo, useState } from "react";
import { Edit2, Loader2, Phone, Plus, Save, Search, Trash2, X } from "lucide-react";
import { supabase } from "../../shared/lib/supabaseClient";
import { dataService } from "../../shared/services/dataService";

const EMPTY_PROVIDER = { id: null, nombre: "", telefono: "" };

export default function ProveedoresPage() {
  const [proveedores, setProveedores] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState(EMPTY_PROVIDER);
  const [password, setPassword] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const loadProviders = useCallback(async () => {
    try {
      const data = await dataService.getProveedores(true);
      setProveedores(data);
      setFeedback({ type: "", text: "" });
    } catch (error) {
      setFeedback({
        type: "error",
        text: dataService.getReadableError(error, "No se pudo cargar el catalogo de proveedores."),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProviders();

    const channel = supabase
      .channel("proveedores-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "proveedores" },
        loadProviders
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadProviders]);

  const filteredProviders = useMemo(() => {
    const normalized = searchTerm.trim().toLowerCase();
    if (!normalized) {
      return proveedores;
    }

    return proveedores.filter((provider) =>
      provider.nombre?.toLowerCase().includes(normalized)
    );
  }, [proveedores, searchTerm]);

  function openCreateModal() {
    setSelectedProvider(EMPTY_PROVIDER);
    setShowEditor(true);
    setFeedback({ type: "", text: "" });
  }

  function openEditModal(provider) {
    setSelectedProvider(provider);
    setShowEditor(true);
    setFeedback({ type: "", text: "" });
  }

  async function handleSave(event) {
    event.preventDefault();
    setSaving(true);

    try {
      await dataService.saveProveedor(selectedProvider);
      setShowEditor(false);
      setSelectedProvider(EMPTY_PROVIDER);
      setFeedback({
        type: "success",
        text: selectedProvider.id
          ? "Proveedor actualizado correctamente."
          : "Proveedor creado correctamente.",
      });
      await loadProviders();
    } catch (error) {
      setFeedback({
        type: "error",
        text: dataService.getReadableError(error, "No se pudo guardar el proveedor."),
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!selectedProvider.id) {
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

      await dataService.deleteProveedor(selectedProvider.id);
      setShowDeleteDialog(false);
      setPassword("");
      setSelectedProvider(EMPTY_PROVIDER);
      setFeedback({ type: "success", text: "Proveedor desactivado correctamente." });
      await loadProviders();
    } catch (error) {
      setFeedback({
        type: "error",
        text: dataService.getReadableError(error, "No se pudo desactivar el proveedor."),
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
          <h1 style={styles.title}>Proveedores</h1>
          <p style={styles.subtitle}>
            Mantiene actualizado el catalogo que alimenta el registro de entradas.
          </p>
        </div>
        <button type="button" style={styles.primaryButton} onClick={openCreateModal}>
          <Plus size={18} />
          Nuevo proveedor
        </button>
      </header>

      {feedback.text ? (
        <div style={feedback.type === "error" ? styles.error : styles.success}>{feedback.text}</div>
      ) : null}

      <div style={styles.searchBar}>
        <Search size={18} color="#94a3b8" />
        <input
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder="Buscar proveedor..."
          style={styles.searchInput}
        />
      </div>

      <article style={styles.card}>
        {loading ? (
          <div style={styles.centered}>
            <Loader2 size={32} color="#38bdf8" className="spin" />
          </div>
        ) : filteredProviders.length === 0 ? (
          <div style={styles.empty}>No hay proveedores que coincidan con la busqueda.</div>
        ) : (
          <div style={styles.table}>
            {filteredProviders.map((provider) => (
              <div key={provider.id} style={styles.row}>
                <div style={styles.providerInfo}>
                  <p style={styles.providerName}>{provider.nombre}</p>
                  <p style={styles.providerMeta}>
                    <Phone size={14} /> {provider.telefono || "Sin telefono"}
                  </p>
                </div>

                <div style={styles.rowActions}>
                  <span style={provider.activo ? styles.activeBadge : styles.inactiveBadge}>
                    {provider.activo ? "Activo" : "Inactivo"}
                  </span>
                  <button type="button" style={styles.iconButton} onClick={() => openEditModal(provider)}>
                    <Edit2 size={16} />
                  </button>
                  <button
                    type="button"
                    style={styles.deleteButton}
                    onClick={() => {
                      setSelectedProvider(provider);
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
                {selectedProvider.id ? "Editar proveedor" : "Nuevo proveedor"}
              </h2>
              <button type="button" style={styles.closeButton} onClick={() => setShowEditor(false)}>
                <X size={18} />
              </button>
            </div>

            <form style={styles.form} onSubmit={handleSave}>
              <label style={styles.label}>Nombre</label>
              <input
                required
                value={selectedProvider.nombre}
                onChange={(event) =>
                  setSelectedProvider((current) => ({ ...current, nombre: event.target.value }))
                }
                style={styles.field}
                placeholder="Nombre del proveedor"
              />

              <label style={styles.label}>Telefono</label>
              <input
                value={selectedProvider.telefono || ""}
                onChange={(event) =>
                  setSelectedProvider((current) => ({ ...current, telefono: event.target.value }))
                }
                style={styles.field}
                placeholder="Numero de contacto"
              />

              <button type="submit" style={styles.primaryButton} disabled={saving}>
                {saving ? <Loader2 size={18} className="spin" /> : <Save size={18} />}
                Guardar proveedor
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {showDeleteDialog ? (
        <div style={styles.overlay}>
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <h2 style={styles.modalTitle}>Desactivar proveedor</h2>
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

            <p style={styles.modalText}>
              Confirma tu contrasena para desactivar a <strong>{selectedProvider.nombre}</strong>.
            </p>

            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              style={styles.field}
              placeholder="Contrasena actual"
            />

            <button type="button" style={styles.deleteAction} disabled={saving} onClick={handleDelete}>
              {saving ? <Loader2 size={18} className="spin" /> : <Trash2 size={18} />}
              Desactivar proveedor
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

const styles = {
  page: {
    display: "grid",
    gap: "20px",
    paddingBottom: "96px",
  },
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
  title: {
    margin: "8px 0",
    color: "#f8fafc",
    fontSize: "clamp(1.8rem, 3vw, 2.5rem)",
  },
  subtitle: {
    color: "#94a3b8",
    maxWidth: "640px",
  },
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
  centered: {
    minHeight: "220px",
    display: "grid",
    placeItems: "center",
  },
  empty: {
    padding: "28px",
    borderRadius: "18px",
    textAlign: "center",
    background: "rgba(30, 41, 59, 0.35)",
    color: "#94a3b8",
  },
  table: {
    display: "grid",
    gap: "12px",
  },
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
  providerInfo: {
    display: "grid",
    gap: "6px",
  },
  providerName: {
    margin: 0,
    color: "#f8fafc",
    fontWeight: 800,
  },
  providerMeta: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    margin: 0,
    color: "#94a3b8",
  },
  rowActions: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  activeBadge: {
    padding: "8px 10px",
    borderRadius: "999px",
    background: "rgba(34, 197, 94, 0.18)",
    color: "#86efac",
    fontWeight: 800,
    fontSize: "0.75rem",
  },
  inactiveBadge: {
    padding: "8px 10px",
    borderRadius: "999px",
    background: "rgba(239, 68, 68, 0.18)",
    color: "#fca5a5",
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
  modalTitle: {
    margin: 0,
    color: "#f8fafc",
  },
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
  form: {
    display: "grid",
    gap: "12px",
  },
  label: {
    color: "#cbd5e1",
    fontWeight: 700,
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
  modalText: {
    color: "#cbd5e1",
    margin: 0,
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
