import { createClient } from "@supabase/supabase-js"

// ⚠️ Configuración del proyecto Supabase
export const supabase = createClient(
  "https://leneljauwsjpupvduirz.supabase.co",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbmVsamF1d3NqcHVwdmR1aXJ6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYwMTAxOTgsImV4cCI6MjA5MTU4NjE5OH0.JpgpbYwVqRH1PbXcHwCZbxgLLAV692kCqTFBTwffeN4"
)