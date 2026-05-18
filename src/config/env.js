function getRequiredEnvVariable(name) {
  const value = import.meta.env[name];

  if (!value) {
    throw new Error(
      `[config] Falta la variable ${name}. Crea un archivo .env usando .env.example.`
    );
  }

  return value;
}

export const ENV = {
  appName: import.meta.env.VITE_APP_NAME || "LSR Acopio y Trazabilidad",
  supabaseUrl: getRequiredEnvVariable("VITE_SUPABASE_URL"),
  supabaseAnonKey: getRequiredEnvVariable("VITE_SUPABASE_ANON_KEY"),
};
