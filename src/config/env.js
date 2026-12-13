const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || "";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || "";

export const ENV = {
  appName: import.meta.env.VITE_APP_NAME || "LSR Acopio y Trazabilidad",
  supabaseUrl,
  supabaseAnonKey,
  supabaseConfigured: Boolean(supabaseUrl && supabaseAnonKey),
};
