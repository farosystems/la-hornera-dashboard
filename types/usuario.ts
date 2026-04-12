export interface Usuario {
  id: number;
  nombre: string;
  email: string;
  telefono: string;
  password_hash: string;
  rol: 'vendedor' | 'cobrador' | 'supervisor';
  fk_id_caja: number;
  creado_el: string; // timestamp ISO
  prueba_gratis: boolean;
}

export interface CreateUsuarioData extends Omit<Usuario, 'id' | 'creado_el'> {
  prueba_gratis: boolean;
} 