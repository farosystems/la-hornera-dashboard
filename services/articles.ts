import { supabase } from "@/lib/supabaseClient";
import { Article, CreateArticleData, UpdateArticleData } from "@/types/article";

/** Mapea filas de `productos` (catálogo La Hornera) al tipo usado por el formulario de venta. */
function mapProductoToArticle(p: {
  id: number;
  descripcion: string;
  precio: number | string | null;
  activo?: boolean | null;
  codigo?: string | null;
  fk_id_categoria?: number | null;
  stock?: number | string | null;
}): Article {
  const precio = typeof p.precio === "number" ? p.precio : parseFloat(String(p.precio ?? 0)) || 0;
  const stockNum =
    p.stock !== undefined && p.stock !== null
      ? typeof p.stock === "number"
        ? p.stock
        : parseFloat(String(p.stock)) || 0
      : 0;
  return {
    id: typeof p.id === "string" ? parseInt(p.id, 10) || 0 : Number(p.id),
    descripcion: p.descripcion,
    codigo: p.codigo ?? undefined,
    precio_unitario: precio,
    fk_id_agrupador: p.fk_id_categoria ?? 0,
    activo: p.activo !== false,
    stock: stockNum,
    agrupador_nombre: "",
  };
}

/**
 * Productos del catálogo para facturación (antes `articulos` del demo POS).
 */
export async function getArticles() {
  const { data, error } = await supabase
    .from("productos")
    .select("id, descripcion, precio, activo, codigo, fk_id_categoria, stock")
    .order("descripcion", { ascending: true });
  if (error) {
    const { data: data2, error: err2 } = await supabase
      .from("productos")
      .select("id, descripcion, precio, activo, codigo, fk_id_categoria")
      .order("descripcion", { ascending: true });
    if (err2) throw err2;
    const rows2 = (data2 ?? []) as Array<{
      id: number;
      descripcion: string;
      precio: number | string | null;
      activo?: boolean | null;
      codigo?: string | null;
      fk_id_categoria?: number | null;
    }>;
    return rows2.map((p) => mapProductoToArticle({ ...p, stock: 0 }));
  }
  const rows = (data ?? []) as Array<{
    id: number;
    descripcion: string;
    precio: number | string | null;
    activo?: boolean | null;
    codigo?: string | null;
    fk_id_categoria?: number | null;
    stock?: number | string | null;
  }>;
  return rows.map(mapProductoToArticle);
}

export async function createArticle(article: CreateArticleData) {
  const { data, error } = await supabase
    .from("productos")
    .insert([
      {
        descripcion: article.descripcion,
        precio: article.precio_unitario,
        activo: article.activo,
        fk_id_categoria: article.fk_id_agrupador || null,
        stock: article.stock,
      },
    ])
    .select()
    .single();
  if (error) throw error;
  return mapProductoToArticle(data as Parameters<typeof mapProductoToArticle>[0]);
}

export async function updateArticle(id: number, article: UpdateArticleData) {
  const payload: Record<string, unknown> = {};
  if (article.descripcion !== undefined) payload.descripcion = article.descripcion;
  if (article.precio_unitario !== undefined) payload.precio = article.precio_unitario;
  if (article.fk_id_agrupador !== undefined) payload.fk_id_categoria = article.fk_id_agrupador;
  if (article.activo !== undefined) payload.activo = article.activo;
  if (article.stock !== undefined) payload.stock = article.stock;
  if (Object.keys(payload).length === 0) return;
  const { data, error } = await supabase.from("productos").update(payload).eq("id", id).select().single();
  if (error) throw error;
  return mapProductoToArticle(data as Parameters<typeof mapProductoToArticle>[0]);
}

export async function deleteArticle(id: number) {
  const { error } = await supabase.from("productos").delete().eq("id", id);
  if (error) throw error;
}
