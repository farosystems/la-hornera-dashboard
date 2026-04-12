"use client";
import React, { useEffect, useState, useMemo, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { ChevronDown, Wallet, X, DollarSign } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { getCuentasCorrientes, cancelarCuentaCorriente, procesarPagoParcialFIFO } from "@/services/cuentasCorrientes";
import { getClientes } from "@/services/clientes";
import { getUsuarios } from "@/services/usuarios";
import { getLoteAbierto } from "@/services/lotesOperaciones";
import { getCajas } from "@/services/cajas";
import { getCuentasTesoreria } from "@/services/cuentasTesoreria";
import { Cliente } from "@/types/cliente";
import { CuentaCorriente } from "@/types/cuentaCorriente";
import { Usuario } from "@/types/usuario";
import { formatCurrency } from "@/lib/utils";
import { PagoModal } from "@/components/cuentas-corrientes/pago-modal";
import { useUser } from "@clerk/nextjs";

export function CuentasCorrientesSection() {
  const { user } = useUser();
  const [cuentas, setCuentas] = useState<CuentaCorriente[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState("");
  const [paginaActual, setPaginaActual] = useState(1);
  const [showDetalle, setShowDetalle] = useState<CuentaCorriente | null>(null);
  const [showPagoModal, setShowPagoModal] = useState<CuentaCorriente | null>(null);
  const [loteAbierto, setLoteAbierto] = useState<number | null>(null);
  const [showPagoAutomaticoDialog, setShowPagoAutomaticoDialog] = useState(false);
  const [procesandoPago, setProcesandoPago] = useState(false);
  const [cajas, setCajas] = useState<any[]>([]);
  const [cuentaTesoreriaSeleccionada, setCuentaTesoreriaSeleccionada] = useState<number | null>(null);
  const [cuentasTesoreria, setCuentasTesoreria] = useState<any[]>([]);
  const [metodoPagoSeleccionado, setMetodoPagoSeleccionado] = useState<number | null>(null);
  const CUENTAS_POR_PAGINA = 10;
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [showCancelError, setShowCancelError] = useState(false);
  const [cancelErrorMsg, setCancelErrorMsg] = useState("");
  const [showCancelConfirm, setShowCancelConfirm] = useState<{ open: boolean, cuenta: CuentaCorriente | null }>({ open: false, cuenta: null });
  const [showPagoCanceladoError, setShowPagoCanceladoError] = useState(false);
  const [usuarioActualId, setUsuarioActualId] = useState<number | null>(null);
  const [estadisticas, setEstadisticas] = useState<{ sumaSaldo: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; visible: boolean }>({ x: 0, y: 0, visible: false });
  const [montoIngresado, setMontoIngresado] = useState<string>("");
  const [cuentasPagar, setCuentasPagar] = useState<Array<{
    id: number;
    saldo: number;
    montoPagar: number;
    tipo: 'completo' | 'parcial';
  }>>([]);
  const columns = [
    { key: "id", label: "ID" },
    { key: "creada_el", label: "Fecha" },
    { key: "fk_id_orden", label: "Orden" },
    { key: "fk_id_cliente", label: "Cliente" },
    { key: "total", label: "Total" },
    { key: "saldo", label: "Saldo" },
    { key: "estado", label: "Estado" },
    { key: "acciones", label: "Acciones" },
  ];
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>({});

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [cuentas, clientes, usuarios, lote, cajasData, cuentasTesoreriaData] = await Promise.all([
        getCuentasCorrientes(),
        getClientes(),
        getUsuarios(),
        getLoteAbierto(),
        getCajas(),
        getCuentasTesoreria(),
      ]);
      console.log('=== DEBUG CUENTAS CORRIENTES ===');
      console.log('Total cuentas cargadas:', cuentas.length);
      console.log('Cuentas por estado:', {
        pendientes: cuentas.filter(c => c.estado === 'pendiente').length,
        pagadas: cuentas.filter(c => c.estado === 'pagada').length,
        canceladas: cuentas.filter(c => c.estado === 'cancelado').length
      });
      console.log('Clientes cargados:', clientes.map(c => ({ id: c.id, razon_social: c.razon_social })));
      console.log('Todas las cuentas:', cuentas.map(c => ({
        id: c.id,
        cliente_id: c.fk_id_cliente,
        estado: c.estado,
        saldo: c.saldo,
        total: c.total
      })));
      console.log('================================');
      setCuentas(cuentas);
      setClientes(clientes);
      setLoteAbierto(lote);
      setCajas(cajasData);
      setCuentasTesoreria(cuentasTesoreriaData);
      if (cajasData.length > 0) {
        setCuentaTesoreriaSeleccionada(cajasData[0].id);
      }
      if (cuentasTesoreriaData.length > 0) {
        setMetodoPagoSeleccionado(cuentasTesoreriaData[0].id);
      }
      // Buscar el usuario logueado por email
      if (user?.emailAddresses?.[0]?.emailAddress) {
        const actual = usuarios.find((u: Usuario) => u.email === user.emailAddresses[0].emailAddress);
        setUsuarioActualId(actual?.id ?? null);
      }
    } catch (e) {
      setError((e as Error).message || "Error al cargar cuentas corrientes");
    }
  }, [user?.emailAddresses]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const cuentasFiltradas = useMemo(() => {
    if (!filtro.trim()) return cuentas;
    const filtroLower = filtro.toLowerCase();

    const resultados = cuentas.filter(c => {
      // Buscar en los valores directos de la cuenta
      const valoresDirectos = Object.values(c).some(v => String(v).toLowerCase().includes(filtroLower));

      // Buscar en la descripción del cliente
      const cliente = clientes.find(cl => cl.id === c.fk_id_cliente);
      const descripcionCliente = cliente?.razon_social?.toLowerCase().includes(filtroLower) || false;

      // Buscar específicamente por ID del cliente
      const coincideIdCliente = String(c.fk_id_cliente).includes(filtroLower);

      const coincide = valoresDirectos || descripcionCliente || coincideIdCliente;

      // Debug log
      if (coincide) {
        console.log('Cuenta encontrada:', {
          id: c.id,
          cliente_id: c.fk_id_cliente,
          cliente_nombre: cliente?.razon_social,
          estado: c.estado,
          saldo: c.saldo,
          total: c.total
        });
      }

      return coincide;
    });

    console.log(`Filtro "${filtro}": ${cuentas.length} total -> ${resultados.length} filtradas`);
    return resultados;
  }, [cuentas, filtro, clientes]);

  const cuentasPagina = useMemo(() => {
    const totalPaginas = Math.ceil(cuentasFiltradas.length / CUENTAS_POR_PAGINA);
    const paginaValida = Math.min(paginaActual, totalPaginas);
    if (paginaValida !== paginaActual && totalPaginas > 0) {
      setPaginaActual(paginaValida);
    }
    return cuentasFiltradas.slice((paginaValida - 1) * CUENTAS_POR_PAGINA, paginaValida * CUENTAS_POR_PAGINA);
  }, [cuentasFiltradas, paginaActual]);

  const totalPaginas = useMemo(() => {
    return Math.ceil(cuentasFiltradas.length / CUENTAS_POR_PAGINA);
  }, [cuentasFiltradas]);

  const calcularEstadisticas = () => {
    const sumaSaldo = cuentasFiltradas.reduce((sum, cuenta) => sum + cuenta.saldo, 0);
    setEstadisticas({ sumaSaldo });
    setContextMenu({ x: 0, y: 0, visible: false });
  };

  const limpiarEstadisticas = () => {
    setEstadisticas(null);
    setMontoIngresado("");
    setCuentasPagar([]);
  };

  const calcularCuentasPagar = (monto: number) => {
    if (monto <= 0 || monto > estadisticas!.sumaSaldo) {
      setCuentasPagar([]);
      return;
    }

    const cuentasOrdenadas = [...cuentasFiltradas].sort((a, b) => new Date(a.creada_el).getTime() - new Date(b.creada_el).getTime());
    const resultado: Array<{
      id: number;
      saldo: number;
      montoPagar: number;
      tipo: 'completo' | 'parcial';
    }> = [];
    
    let montoRestante = monto;

    for (const cuenta of cuentasOrdenadas) {
      if (montoRestante <= 0) break;
      
      if (cuenta.saldo <= montoRestante) {
        // Pago completo
        resultado.push({
          id: cuenta.id,
          saldo: cuenta.saldo,
          montoPagar: cuenta.saldo,
          tipo: 'completo'
        });
        montoRestante -= cuenta.saldo;
      } else {
        // Pago parcial
        resultado.push({
          id: cuenta.id,
          saldo: cuenta.saldo,
          montoPagar: montoRestante,
          tipo: 'parcial'
        });
        montoRestante = 0;
      }
    }

    setCuentasPagar(resultado);
  };



  const formatInputValue = (value: string): string => {
    // Remover todos los caracteres no numéricos
    const numericValue = value.replace(/\D/g, '');
    
    if (numericValue === '') return '';
    
    // Convertir a número
    const monto = parseInt(numericValue);
    
    // Formatear con separadores de miles
    const parteEntera = monto.toString();
    const parteEnteraFormateada = parteEntera.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    
    return parteEnteraFormateada;
  };

  const handleMontoChange = (value: string) => {
    // Aplicar máscara de formato
    const formattedValue = formatInputValue(value);
    setMontoIngresado(formattedValue);
    
    // Convertir a número para cálculos
    const numericValue = formattedValue.replace(/\D/g, '');
    const monto = parseInt(numericValue);
    
    if (!isNaN(monto) && estadisticas) {
      calcularCuentasPagar(monto);
    } else {
      setCuentasPagar([]);
    }
  };

  const handleSaldoHeaderContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, visible: true });
  };

  const handleClickOutside = () => {
    setContextMenu({ x: 0, y: 0, visible: false });
  };

  const handleProcesarPagosAutomaticos = async () => {
    if (!loteAbierto) {
      setError("No hay un lote de operaciones abierto");
      setShowPagoAutomaticoDialog(false);
      return;
    }

    if (!cuentaTesoreriaSeleccionada) {
      setError("Debe seleccionar una caja");
      return;
    }

    if (!metodoPagoSeleccionado) {
      setError("Debe seleccionar un método de pago");
      return;
    }

    const monto = parseInt(montoIngresado.replace(/\D/g, ''));
    if (isNaN(monto) || monto <= 0) {
      setError("El monto ingresado no es válido");
      return;
    }

    if (monto > estadisticas!.sumaSaldo) {
      setError("El monto ingresado no puede ser mayor al total de saldo");
      return;
    }

    // Obtener el cliente ID de las cuentas filtradas
    const clienteId = cuentasFiltradas[0]?.fk_id_cliente;
    if (!clienteId) {
      setError("No se pudo identificar el cliente");
      return;
    }

    setProcesandoPago(true);
    try {
      const resultado = await procesarPagoParcialFIFO(
        clienteId,
        monto,
        loteAbierto,
        metodoPagoSeleccionado
      );

      // Limpiar estadísticas y cerrar diálogo
      limpiarEstadisticas();
      setShowPagoAutomaticoDialog(false);

      // Recargar datos
      await fetchAll();

      // Mostrar mensaje de éxito
      alert(`Pagos procesados exitosamente!\nCuentas pagadas completamente: ${resultado.cuentasPagadas.length}\nCuentas con pago parcial: ${resultado.cuentasParciales.length}`);
    } catch (error) {
      console.error("Error al procesar pagos automáticos:", error);
      setError((error as Error).message || "Error al procesar los pagos");
    } finally {
      setProcesandoPago(false);
    }
  };

  useEffect(() => {
    if (contextMenu.visible) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [contextMenu.visible]);

  return (
    <div className="w-full mt-6">
      <div className="flex flex-col items-start">
        <div className="flex items-center gap-3 mb-6 pl-6">
          <Wallet className="h-8 w-8 text-primary" />
          <span className="text-3xl font-bold leading-tight">Cuentas Corrientes</span>
        </div>
      </div>
      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-red-800">Error: {error}</p>
        </div>
      )}
      <div className="rounded-lg border bg-card p-4">
        <div className="flex items-center py-4">
          <input
            type="text"
            placeholder="Buscar cuenta..."
            value={filtro}
            onChange={e => setFiltro(e.target.value)}
            className="border rounded px-3 py-2 flex-1 max-w-xs mr-2"
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="ml-auto">
                Columnas <ChevronDown className="ml-2 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {columns.map(col => (
                <DropdownMenuCheckboxItem
                  key={col.key}
                  className="capitalize"
                  checked={columnVisibility[col.key] !== false}
                  onCheckedChange={val => setColumnVisibility(v => ({ ...v, [col.key]: !!val }))}
                >
                  {col.label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="bg-gray-100">
              {columns.map(col => (columnVisibility[col.key] ?? true) && (
                <TableHead key={col.key} className="font-bold">
                  {col.key === "saldo" ? (
                    <div onContextMenu={handleSaldoHeaderContextMenu}>
                      Saldo
                    </div>
                  ) : (
                    col.label
                  )}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {cuentasPagina.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length} className="text-center py-8 text-muted-foreground">
                  {cuentas.length === 0 ? "No hay cuentas corrientes registradas." : "No se encontraron cuentas con los filtros aplicados."}
                </TableCell>
              </TableRow>
            ) : (
              cuentasPagina.map((cuenta) => (
                <TableRow key={cuenta.id} className="border-b hover:bg-gray-50 transition-colors">
                  {(columnVisibility["id"] ?? true) && <TableCell>{cuenta.id}</TableCell>}
                  {(columnVisibility["creada_el"] ?? true) && <TableCell>{new Date(cuenta.creada_el).toLocaleString()}</TableCell>}
                  {(columnVisibility["fk_id_orden"] ?? true) && <TableCell>{cuenta.fk_id_orden}</TableCell>}
                  {(columnVisibility["fk_id_cliente"] ?? true) && <TableCell>{clientes.find(cl => cl.id === cuenta.fk_id_cliente)?.razon_social || cuenta.fk_id_cliente}</TableCell>}
                  {(columnVisibility["total"] ?? true) && <TableCell>{formatCurrency(cuenta.total)}</TableCell>}
                  {(columnVisibility["saldo"] ?? true) && (
                    <TableCell>
                      {formatCurrency(cuenta.saldo)}
                    </TableCell>
                  )}
                  {(columnVisibility["estado"] ?? true) && <TableCell>
                    <span className={
                      cuenta.estado === "pendiente"
                        ? "inline-block px-2 py-1 rounded bg-yellow-100 text-yellow-800 text-xs font-semibold"
                        : cuenta.estado === "pagada"
                        ? "inline-block px-2 py-1 rounded bg-green-100 text-green-800 text-xs font-semibold"
                        : "inline-block px-2 py-1 rounded bg-red-100 text-red-800 text-xs font-semibold"
                    }>
                      {cuenta.estado.charAt(0).toUpperCase() + cuenta.estado.slice(1)}
                    </span>
                  </TableCell>}
                  {(columnVisibility["acciones"] ?? true) && <TableCell className="flex gap-2 items-center">
                    <button
                      title="Efectuar pago"
                      onClick={() => {
                        if (cuenta.estado === "cancelado") {
                          setShowPagoCanceladoError(true);
                        } else {
                          setShowPagoModal(cuenta);
                        }
                      }}
                      disabled={cuenta.estado === "cancelado"}
                      className="border bg-white shadow-sm hover:bg-gray-100 text-black rounded-lg p-2 transition-colors cursor-pointer"
                      style={{ outline: 'none' }}
                    >
                      <DollarSign className="h-5 w-5" />
                    </button>
                    {cuenta.estado !== "cancelado" && (
                      <button
                        title="Cancelar cuenta"
                        onClick={() => {
                          if (cuenta.estado === "pagada") {
                            setCancelErrorMsg("No se puede cancelar una cuenta corriente que ya está pagada.");
                            setShowCancelError(true);
                          } else {
                            setShowCancelConfirm({ open: true, cuenta });
                          }
                        }}
                        className="border bg-white shadow-sm hover:bg-gray-100 text-black rounded-lg p-2 transition-colors cursor-pointer"
                        style={{ outline: 'none' }}
                      >
                        <X className="h-5 w-5" />
                      </button>
                    )}
                  </TableCell>}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        
        {/* Menú contextual para estadísticas */}
        {contextMenu.visible && (
          <div 
            className="fixed z-50 bg-white border border-gray-200 rounded-lg shadow-lg py-1"
            style={{ 
              left: contextMenu.x, 
              top: contextMenu.y,
              minWidth: '200px'
            }}
          >
            <button
              className="w-full text-left px-4 py-2 hover:bg-gray-100 text-sm"
              onClick={calcularEstadisticas}
            >
              Calcular Sumatoria de Saldo
            </button>
          </div>
        )}
        
        {/* Estadísticas */}
        {estadisticas && (
          <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-blue-800">Estadísticas de Saldo</h3>
              <Button variant="outline" size="sm" onClick={limpiarEstadisticas}>
                Cerrar
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-4 mt-2">
              <div>
                <span className="text-sm text-blue-600">Suma Total de Saldo:</span>
                <div className="text-lg font-bold text-blue-800">
                  {formatCurrency(estadisticas.sumaSaldo)}
                </div>
              </div>
              <div>
                <span className="text-sm text-blue-600">Monto a pagar:</span>
                <input
                  type="text"
                  placeholder="0.00"
                  value={montoIngresado}
                  onChange={(e) => handleMontoChange(e.target.value)}
                  className="w-full mt-1 px-3 py-2 border border-blue-300 rounded-md text-lg font-bold text-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            
            {/* Cuentas que se pueden pagar */}
            {cuentasPagar.length > 0 && (
              <div className="mt-4">
                <h4 className="font-semibold text-blue-800 mb-2">Cuentas que se pueden pagar:</h4>
                <div className="space-y-2">
                  {cuentasPagar.map((cuenta) => (
                    <div key={cuenta.id} className="flex items-center justify-between p-2 bg-white rounded border">
                      <div className="flex items-center space-x-2">
                        <span className="text-sm font-medium">ID: {cuenta.id}</span>
                        <span className="text-sm text-gray-600">Saldo: {formatCurrency(cuenta.saldo)}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className={`text-xs px-2 py-1 rounded ${
                          cuenta.tipo === 'completo'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}>
                          {cuenta.tipo === 'completo' ? 'Pago completo' : 'Pago parcial'}
                        </span>
                        <span className="text-sm font-bold text-blue-800">
                          {formatCurrency(cuenta.montoPagar)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-4">
                  <Button
                    onClick={() => setShowPagoAutomaticoDialog(true)}
                    className="w-full"
                    disabled={procesandoPago || !loteAbierto}
                  >
                    <DollarSign className="mr-2 h-4 w-4" />
                    Procesar Pagos Automáticamente
                  </Button>
                </div>
              </div>
            )}
            
            {/* Mensaje de error si el monto es mayor */}
            {montoIngresado && (() => {
              const monto = parseInt(montoIngresado.replace(/\D/g, ''));
              return !isNaN(monto) && monto > estadisticas.sumaSaldo;
            })() && (
              <div className="mt-2 p-2 bg-red-100 border border-red-300 rounded">
                <span className="text-sm text-red-800">
                  El monto ingresado no puede ser mayor al total de saldo ({formatCurrency(estadisticas.sumaSaldo)})
                </span>
              </div>
            )}
          </div>
        )}
        
        {/* Paginación */}
        <div className="flex items-center justify-end space-x-2 py-4">
          <div className="flex-1 text-sm text-muted-foreground">
            {cuentasFiltradas.length === 0 ? (
              "0 de 0 cuentas."
            ) : (
              `${(paginaActual - 1) * CUENTAS_POR_PAGINA + 1} - ${Math.min(paginaActual * CUENTAS_POR_PAGINA, cuentasFiltradas.length)} de ${cuentasFiltradas.length} cuenta(s).`
            )}
          </div>
          <div className="space-x-2">
            <button
              className="px-3 py-1 rounded border bg-white disabled:opacity-50 hover:bg-gray-50 transition-colors"
              onClick={() => setPaginaActual((p) => Math.max(1, p - 1))}
              disabled={paginaActual === 1}
            >
              Anterior
            </button>
            <button
              className="px-3 py-1 rounded border bg-white disabled:opacity-50 hover:bg-gray-50 transition-colors"
              onClick={() => setPaginaActual((p) => Math.min(totalPaginas, p + 1))}
              disabled={paginaActual === totalPaginas || totalPaginas === 0}
            >
              Siguiente
            </button>
          </div>
        </div>
        {/* Popup de detalle */}
        <Dialog open={!!showDetalle} onOpenChange={() => setShowDetalle(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Detalle de Cuenta Corriente</DialogTitle>
            </DialogHeader>
            {showDetalle && (
              <div className="text-sm">
                <table className="min-w-full border">
                  <tbody>
                    {Object.entries(showDetalle).map(([k, v]) => (
                      <tr key={k}>
                        <td className="px-2 py-1 font-bold bg-gray-100 text-left whitespace-nowrap">{k}</td>
                        <td className="px-2 py-1 text-left">{String(v)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Modal de Pago */}
        <PagoModal
          cuenta={showPagoModal}
          isOpen={!!showPagoModal}
          onClose={() => setShowPagoModal(null)}
          onPagoRealizado={() => {
            fetchAll();
            setShowPagoModal(null);
          }}
          usuarioActualId={usuarioActualId}
        />

        {/* Popup de error al cancelar cuenta pagada */}
        <Dialog open={showCancelError} onOpenChange={setShowCancelError}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Error</DialogTitle>
            </DialogHeader>
            <div className="text-red-600 mb-4">{cancelErrorMsg}</div>
            <div className="flex justify-end">
              <Button onClick={() => setShowCancelError(false)}>Aceptar</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Popup de confirmación de cancelación */}
        <Dialog open={showCancelConfirm.open} onOpenChange={open => setShowCancelConfirm(s => ({ ...s, open }))}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirmar cancelación</DialogTitle>
              <DialogDescription>
                ¿Está seguro que desea cancelar la cuenta corriente #{showCancelConfirm.cuenta?.id}?
              </DialogDescription>
            </DialogHeader>
            <div className="flex justify-end mt-4 gap-2">
              <Button variant="outline" onClick={() => setShowCancelConfirm({ open: false, cuenta: null })}>No, volver</Button>
              <Button variant="destructive" onClick={async () => {
                if (showCancelConfirm.cuenta) {
                  await cancelarCuentaCorriente(showCancelConfirm.cuenta.id);
                  setShowCancelConfirm({ open: false, cuenta: null });
                  fetchAll();
                }
              }}>Sí, cancelar</Button>
            </div>
          </DialogContent>
        </Dialog>
        {/* Popup de error al intentar pagar una cuenta cancelada */}
        <Dialog open={showPagoCanceladoError} onOpenChange={setShowPagoCanceladoError}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>No se puede efectuar pago</DialogTitle>
              <DialogDescription>
                No se puede realizar un pago sobre una cuenta corriente que está cancelada.
              </DialogDescription>
            </DialogHeader>
            <div className="flex justify-end mt-4">
              <Button onClick={() => setShowPagoCanceladoError(false)}>Cerrar</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Dialog de confirmación para pago automático */}
        <Dialog open={showPagoAutomaticoDialog} onOpenChange={setShowPagoAutomaticoDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirmar Pago Automático</DialogTitle>
              <DialogDescription>
                Se procesarán los pagos de las cuentas corrientes según el método FIFO (First In, First Out).
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium mb-2">Resumen del pago:</p>
                <ul className="text-sm space-y-1">
                  <li>Monto a pagar: <span className="font-bold">{formatCurrency(parseInt(montoIngresado.replace(/\D/g, '') || '0'))}</span></li>
                  <li>Cuentas a pagar: <span className="font-bold">{cuentasPagar.length}</span></li>
                  <li>Pagos completos: <span className="font-bold text-green-600">{cuentasPagar.filter(c => c.tipo === 'completo').length}</span></li>
                  <li>Pagos parciales: <span className="font-bold text-yellow-600">{cuentasPagar.filter(c => c.tipo === 'parcial').length}</span></li>
                </ul>
              </div>
              <div>
                <label className="block mb-1 text-sm font-medium">Caja</label>
                <select
                  className="w-full border rounded px-3 py-2"
                  value={cuentaTesoreriaSeleccionada || ''}
                  onChange={(e) => setCuentaTesoreriaSeleccionada(Number(e.target.value))}
                >
                  {cajas.map(caja => (
                    <option key={caja.id} value={caja.id}>
                      {caja.descripcion} - {caja.turno}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block mb-1 text-sm font-medium">Método de Pago</label>
                <select
                  className="w-full border rounded px-3 py-2"
                  value={metodoPagoSeleccionado || ''}
                  onChange={(e) => setMetodoPagoSeleccionado(Number(e.target.value))}
                >
                  {cuentasTesoreria.map(cuenta => (
                    <option key={cuenta.id} value={cuenta.id}>
                      {cuenta.descripcion}
                    </option>
                  ))}
                </select>
              </div>
              <div className="bg-yellow-50 border border-yellow-200 rounded p-3">
                <p className="text-sm text-yellow-800">
                  <strong>Importante:</strong> Este proceso no se puede deshacer. Se aplicarán los pagos a las cuentas más antiguas primero.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <Button variant="outline" onClick={() => setShowPagoAutomaticoDialog(false)} disabled={procesandoPago}>
                Cancelar
              </Button>
              <Button onClick={handleProcesarPagosAutomaticos} disabled={procesandoPago}>
                {procesandoPago ? "Procesando..." : "Confirmar y Procesar"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
} 