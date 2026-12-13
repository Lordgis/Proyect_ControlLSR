import { createClient } from "@supabase/supabase-js";
import { ENV } from "../../config/env";

export const supabase = createClient(
  ENV.supabaseUrl || "https://configuration-missing.supabase.co",
  ENV.supabaseAnonKey || "configuration-missing"
);
