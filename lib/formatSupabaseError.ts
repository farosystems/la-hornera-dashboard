/**
 * Texto legible para errores de Supabase/PostgREST u otros valores lanzados en el cliente.
 * PostgrestError extiende Error; algunos objetos solo muestran "{}" en console/JSON.stringify.
 */
export function formatSupabaseOrUnknownError(e: unknown): string {
  if (e == null) return "Error desconocido";
  if (typeof e === "string") return e;
  if (typeof e === "number" || typeof e === "boolean") return String(e);
  if (e instanceof Error) {
    const any = e as Error & { details?: string; hint?: string; code?: string };
    const parts = [e.message, any.details, any.hint, any.code && `(${any.code})`].filter(Boolean);
    return parts.length ? parts.join(" — ") : e.name || "Error";
  }
  if (typeof e === "object") {
    const o = e as Record<string, unknown>;
    const msg = o.message ?? o.error_description ?? o.msg;
    const details = o.details ?? o.hint ?? o.code;
    if (typeof msg === "string" && msg.trim()) {
      const extra =
        typeof details === "string" && details !== msg
          ? details
          : typeof o.code === "string"
            ? o.code
            : "";
      return extra ? `${msg} — ${extra}` : msg;
    }
    try {
      const s = JSON.stringify(e);
      if (s && s !== "{}") return s;
    } catch {
      /* ignore */
    }
  }
  return String(e);
}
