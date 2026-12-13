// Keep the project's existing public Supabase configuration as a deployment fallback.
const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL?.trim() || "https://leneljauwsjpupvduirz.supabase.co";
const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbmVsamF1d3NqcHVwdmR1aXJ6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYwMTAxOTgsImV4cCI6MjA5MTU4NjE5OH0.JpgpbYwVqRH1PbXcHwCZbxgLLAV692kCqTFBTwffeN4";

export const ENV = {
  appName: import.meta.env.VITE_APP_NAME || "LSR Acopio y Trazabilidad",
  supabaseUrl,
  supabaseAnonKey,
  supabaseConfigured: Boolean(supabaseUrl && supabaseAnonKey),
};
