import { createClient } from "@supabase/supabase-js";
import { ENV } from "../../config/env";

const supabaseUrl = ENV.supabaseUrl || "https://configuration-missing.supabase.co";
const supabaseAnonKey = ENV.supabaseAnonKey || "configuration-missing";

export const createSupabaseClient = (options) =>
  createClient(supabaseUrl, supabaseAnonKey, options);

export const supabase = createSupabaseClient();
