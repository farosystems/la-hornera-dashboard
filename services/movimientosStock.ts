import { supabase } from "@/lib/supabaseClient";
import { MovimientoStock } from "@/types/movimientoStock";

export async function getMovimientosStock(): Promise<MovimientoStock[]> {
  const { data, error } = await supabase
    .from("movimientos_stock")
    .select("*")
    .order("creado_el", { ascending: false });
  if (error) throw error;
  return data as MovimientoStock[];
}

export interface MovimientoStockInsert {
  fk_id_orden: number | null;
  fk_id_articulos: number;
  origen: "FACTURA" | "NOTA DE CREDITO" | "AJUSTE";
  tipo: "entrada" | "salida";
  cantidad: number;
  creado_el?: string;
}

export async function createMovimientoStock(mov: MovimientoStockInsert): Promise<void> {
  const { data: prod, error } = await supabase
    .from("productos")
    .select("*")
    .eq("id", mov.fk_id_articulos)
    .maybeSingle();
  if (error) throw error;
  if (!prod) throw new Error("Producto no encontrado");

  const row = prod as Record<string, unknown>;
  const stockRaw = row.stock;
  let stockActual: number | null = null;

  const stockNum =
    typeof stockRaw === "number" && !Number.isNaN(stockRaw)
      ? stockRaw
      : typeof stockRaw === "string" && stockRaw.trim() !== ""
        ? parseFloat(stockRaw)
        : NaN;

  if (Number.isFinite(stockNum)) {
    let nuevoStock = stockNum + mov.cantidad;
    if (nuevoStock < 0) nuevoStock = 0;
    stockActual = nuevoStock;
    const { error: upErr } = await supabase.from("productos").update({ stock: nuevoStock }).eq("id", mov.fk_id_articulos);
    if (upErr) throw upErr;
  }

  const { error: insErr } = await supabase.from("movimientos_stock").insert([
    {
      fk_id_orden: mov.fk_id_orden,
      fk_id_articulos: mov.fk_id_articulos,
      origen: mov.origen,
      tipo: mov.tipo,
      cantidad: mov.cantidad,
      creado_el: mov.creado_el || new Date().toISOString(),
      stock_actual: stockActual,
    },
  ]);
  if (insErr) throw insErr;
}
