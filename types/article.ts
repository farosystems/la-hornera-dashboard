export interface Article {
  id: number;
  descripcion: string;
  /** Código de producto del catálogo (tabla `productos`). */
  codigo?: string;
  precio_unitario: number;
  fk_id_agrupador: number;
  activo: boolean;
  stock: number;
  agrupador_nombre?: string;
}

export interface CreateArticleData {
  descripcion: string;
  precio_unitario: number;
  fk_id_agrupador: number;
  activo: boolean;
  stock: number; // Nuevo campo para stock
}

export interface UpdateArticleData {
  descripcion?: string;
  precio_unitario?: number;
  fk_id_agrupador?: number;
  activo?: boolean;
  stock?: number; // Nuevo campo para stock
} 