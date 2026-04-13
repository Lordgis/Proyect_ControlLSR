import { useEffect, useState } from "react"
import { supabase } from "../lib/supabase"

export default function TestConexion() {
  const [estado, setEstado] = useState("probando...")

  useEffect(() => {
    const test = async () => {
      const { data, error } = await supabase
        .from("proveedores")
        .select("*")
        .limit(1)

      if (error) {
        setEstado("❌ ERROR: " + error.message)
      } else {
        setEstado("✔ CONECTADO A SUPABASE")
      }
    }

    test()
  }, [])

  return <h1>{estado}</h1>
}