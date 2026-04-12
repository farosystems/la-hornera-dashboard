import { supabase } from "@/lib/supabaseClient";

export async function getCuentasCorrientes() {
  const { data, error } = await supabase
    .from("cuentas_corrientes")
    .select("*")
    .order('creada_el', { ascending: false }); // Ordenar por fecha descendente
  if (error) throw error;
  console.log('Cuentas corrientes obtenidas:', data?.length || 0);
  return data;
}

export async function cancelarCuentaCorriente(id: number) {
  const { error } = await supabase
    .from("cuentas_corrientes")
    .update({ estado: "cancelado" })
    .eq("id", id);
  if (error) throw error;
}

export async function efectuarPagoCuentaCorriente(id: number) {
  const { error } = await supabase
    .from("cuentas_corrientes")
    .update({ estado: "pagada", saldo: 0 })
    .eq("id", id);
  if (error) throw error;
}

export async function createCuentaCorriente(data: { fk_id_orden: number; fk_id_cliente: number; total: number; saldo: number; estado: string; }) {
  const { error } = await supabase
    .from("cuentas_corrientes")
    .insert([data]);
  if (error) throw error;
}

// Función para procesar pago parcial FIFO
export async function procesarPagoParcialFIFO(
  clienteId: number, 
  montoPagado: number,
  loteAbierto: number,
  cuentaTesoreriaId: number
): Promise<{ cuentasPagadas: number[], cuentasParciales: number[] }> {
  try {
    // 1. Obtener TODAS las cuentas pendientes del cliente ordenadas por fecha (FIFO)
    const { data: cuentasCliente, error: fetchError } = await supabase
      .from('cuentas_corrientes')
      .select('*')
      .eq('fk_id_cliente', clienteId)
      .eq('estado', 'pendiente')
      .order('creada_el', { ascending: true });

    if (fetchError) throw fetchError;

    if (!cuentasCliente || cuentasCliente.length === 0) {
      throw new Error('No hay cuentas pendientes para este cliente');
    }

    let montoRestante = montoPagado;
    const cuentasPagadas: number[] = [];
    const cuentasParciales: number[] = [];

    // 2. Aplicar pago FIFO
    for (const cuenta of cuentasCliente) {
      if (montoRestante <= 0) break;

      const saldoCuenta = cuenta.saldo;
      const montoAplicar = Math.min(montoRestante, saldoCuenta);
      const nuevoSaldo = saldoCuenta - montoAplicar;

      // 3. Actualizar la cuenta corriente
      const { error: updateError } = await supabase
        .from('cuentas_corrientes')
        .update({ 
          saldo: nuevoSaldo,
          estado: nuevoSaldo === 0 ? 'pagada' : 'pendiente'
        })
        .eq('id', cuenta.id);

      if (updateError) throw updateError;

      // 4. Registrar el pago
      const { error: pagoError } = await supabase
        .from('pagos_cuenta_corriente')
        .insert([{
          fk_id_cuenta_corriente: cuenta.id,
          fk_id_lote: loteAbierto,
          fk_id_cuenta_tesoreria: cuentaTesoreriaId,
          monto: montoAplicar
        }]);

      if (pagoError) throw pagoError;

      // 5. Actualizar contadores
      montoRestante -= montoAplicar;

      if (nuevoSaldo === 0) {
        cuentasPagadas.push(cuenta.id);
      } else {
        cuentasParciales.push(cuenta.id);
      }
    }

    return { cuentasPagadas, cuentasParciales };

  } catch (error) {
    console.error('Error en procesarPagoParcialFIFO:', error);
    throw error;
  }
} 