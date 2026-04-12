"use client";

import { UsuariosContent } from "@/components/usuarios/usuarios-content";

/** Usuarios POS (Supabase + Clerk). Solo supervisores pueden crear/editar. */
export function UsuariosSection() {
  return <UsuariosContent />;
}
