"use client";
import React, { useEffect, useLayoutEffect, useState, useMemo, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogClose,
  DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getClientes } from "@/services/clientes";
import { getUsuarios } from "@/services/usuarios";
import { getTiposComprobantes } from "@/services/tiposComprobantes";
import { getCuentasTesoreria } from "@/services/cuentasTesoreria";
import { getArticles } from "@/services/articles";
import { createOrdenVenta } from "@/services/ordenesVenta";
import { createOrdenVentaDetalle } from "@/services/ordenesVentaDetalle";
import { createOrdenVentaMediosPago } from "@/services/ordenesVentaMediosPago";
import { getLoteCajaAbiertaPorUsuario } from "@/services/lotesOperaciones";
import { Cliente } from "@/types/cliente";
import { Usuario } from "@/types/usuario";
import { TipoComprobante } from "@/types/tipoComprobante";
import { CuentaTesoreria } from "@/types/cuentaTesoreria";
import { Article } from "@/types/article";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { formatCurrency, DEFAULT_CURRENCY, DEFAULT_LOCALE } from "@/lib/utils";
import { createMovimientoStock } from "@/services/movimientosStock";
import { createCuentaCorriente } from "@/services/cuentasCorrientes";
import { registrarMovimientoCaja } from "@/services/detalleLotesOperaciones";
import { useUser } from "@clerk/nextjs";
import { formatSupabaseOrUnknownError } from "@/lib/formatSupabaseError";

interface VentaFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onVentaGuardada?: () => void; // Callback para refrescar la tabla de ventas
  // Opcional: venta a editar
}

// Cambiar la definición de detalle para tipar correctamente
interface DetalleLinea {
  articulo: Article | null;
  cantidad: number;
  precio: number;
  subtotal: number;
  input: string;
}

// Función para formatear número con separadores de miles
const formatNumberWithCommas = (value: string): string => {
  // Remover todo excepto números y punto decimal
  const cleanValue = value.replace(/[^\d.]/g, '');
  
  // Si está vacío, retornar vacío
  if (!cleanValue) return '';
  
  // Separar parte entera y decimal
  const parts = cleanValue.split('.');
  const integerPart = parts[0];
  const decimalPart = parts[1] || '';
  
  // Formatear parte entera con comas
  const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  
  // Combinar con decimal si existe
  return decimalPart ? `${formattedInteger}.${decimalPart}` : formattedInteger;
};

// Función para desformatear número (remover comas)
const unformatNumber = (value: string): string => {
  return value.replace(/,/g, '');
};

export function VentaFormDialog({ open, onOpenChange, onVentaGuardada }: VentaFormDialogProps) {
  const { user } = useUser();
  // Datos para selects
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [tiposComprobantes, setTiposComprobantes] = useState<TipoComprobante[]>([]);
  const [cuentasTesoreria, setCuentasTesoreria] = useState<CuentaTesoreria[]>([]);
  const [articulos, setArticulos] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [usuarioActual, setUsuarioActual] = useState<Usuario | null>(null);

  useEffect(() => {
    if (open) {
      setLoading(true);
      Promise.all([
        getClientes(),
        getUsuarios(),
        getTiposComprobantes(),
        getCuentasTesoreria(),
        getArticles(),
      ]).then(([c, u, tc, ct, a]) => {
        setClientes(c);
        setUsuarios(u);
        setTiposComprobantes(tc);
        setCuentasTesoreria(ct);
        setArticulos(a);
        // Buscar usuario actual por email
        if (user?.emailAddresses?.[0]?.emailAddress) {
          const actual = u.find(us => us.email === user.emailAddresses[0].emailAddress);
          setUsuarioActual(actual || null);
          // Si es cobrador, setearlo automáticamente
          if (actual && actual.rol !== "supervisor") {
            setUsuarioSeleccionado(actual.id);
          }
        }
        setLoading(false);
      });
    }
  }, [open, user]);

  // Estado de tabs y formulario (simplificado, estructura)
  const [tab, setTab] = useState("cabecera");

  // Estado para el detalle de la venta
  const [detalle, setDetalle] = useState<DetalleLinea[]>([
    { articulo: null, cantidad: 1, precio: 0, subtotal: 0, input: "" },
  ]);
  const [showSugerencias, setShowSugerencias] = useState<number | null>(null); // idx de línea con sugerencias abiertas
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [suggestionLayout, setSuggestionLayout] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);

  const updateSuggestionLayout = useCallback(() => {
    if (showSugerencias === null || !open) {
      setSuggestionLayout(null);
      return;
    }
    const el = inputRefs.current[showSugerencias];
    if (!el) {
      setSuggestionLayout(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const width = Math.max(320, r.width);
    const maxListH = 420;
    const minListH = 220;
    const spaceBelow = window.innerHeight - r.bottom - 12;
    const spaceAbove = r.top - 12;
    let top = r.bottom + 6;
    let maxHeight = Math.min(maxListH, Math.max(minListH, spaceBelow));
    if (spaceBelow < minListH && spaceAbove > spaceBelow) {
      maxHeight = Math.min(maxListH, Math.max(minListH, spaceAbove));
      top = Math.max(8, r.top - 6 - maxHeight);
    }
    setSuggestionLayout({ top, left: r.left, width, maxHeight });
  }, [showSugerencias, open]);

  useLayoutEffect(() => {
    updateSuggestionLayout();
  }, [updateSuggestionLayout, detalle, tab]);

  useEffect(() => {
    if (showSugerencias === null || !open) return;
    const onMove = () => updateSuggestionLayout();
    window.addEventListener("resize", onMove);
    document.addEventListener("scroll", onMove, true);
    return () => {
      window.removeEventListener("resize", onMove);
      document.removeEventListener("scroll", onMove, true);
    };
  }, [showSugerencias, open, updateSuggestionLayout]);

  useEffect(() => {
    if (tab !== "detalle") setShowSugerencias(null);
  }, [tab]);

  // Limpiar el detalle cuando se cierra el popup
  useEffect(() => {
    if (!open) {
      setDetalle([{ articulo: null, cantidad: 1, precio: 0, subtotal: 0, input: "" }]);
      setShowSugerencias(null);
      // Resetear a valores por defecto
      setClienteSeleccionado(1); // Consumidor final
      setUsuarioSeleccionado(1); // Jony
      setTipoComprobanteSeleccionado(1); // Factura
    }
  }, [open]);

  // Productos del catálogo (activos o sin flag inactivo)
  const articulosActivos = useMemo(() => articulos.filter(a => a.activo), [articulos]);

  // Filtrar solo cuentas de tesorería activas
  const cuentasTesoreriaValidas = cuentasTesoreria.filter(c => c.descripcion && c.descripcion.trim() !== "");

  // Filtrar solo tipos de comprobante activos y con reingresa_stock = false
  const tiposComprobantesValidos = tiposComprobantes.filter(tc => tc.activo && tc.descripcion && tc.descripcion.trim() !== "" && tc.reingresa_stock === false);

  // Calcular total
  const total = detalle.reduce((acc, d) => acc + (d.cantidad && d.precio ? d.cantidad * d.precio : 0), 0);

  // Función para manejar cambios en el detalle
  function handleDetalleChange(idx: number, field: string, value: string | number) {
    if (field === "articulo") setShowSugerencias(null);
    if (field === "input") setShowSugerencias(idx);
    setDetalle((detalle) => {
      const nuevo = [...detalle];
      if (field === "articulo") {
        const idNum = Number(value);
        const art =
          articulosActivos.find((a) => Number(a.id) === idNum) ||
          articulos.find((a) => Number(a.id) === idNum) ||
          null;
        nuevo[idx].articulo = art;
        if (art) {
          const pu = Number(art.precio_unitario);
          nuevo[idx].precio = Number.isFinite(pu) && pu >= 0 ? pu : 0;
          nuevo[idx].input = art.descripcion;
        } else {
          nuevo[idx].precio = 0;
          nuevo[idx].input = "";
        }
        // Solo poner cantidad en 1 si está vacía o no es válida
        if (!nuevo[idx].cantidad || isNaN(nuevo[idx].cantidad) || nuevo[idx].cantidad <= 0) {
          nuevo[idx].cantidad = 1;
        }
      } else if (field === "cantidad") {
        nuevo[idx].cantidad = Math.max(1, Number(value));
      } else if (field === "precio") {
        const raw = String(value).trim();
        if (raw === "") {
          nuevo[idx].precio = 0;
        } else {
          const n = parseFloat(raw.replace(",", "."));
          nuevo[idx].precio = Number.isFinite(n) ? Math.max(0, n) : 0;
        }
      } else if (field === "input") {
        nuevo[idx].input = String(value);
      }
      nuevo[idx].subtotal = nuevo[idx].cantidad * nuevo[idx].precio;
      return nuevo;
    });
  }

  // Autocompletado: productos del catálogo (descripción y código)
  function getSugerencias(input: string) {
    if (!input || input.trim() === '') return [];
    const searchTerm = input.toLowerCase().trim();

    const resultados = articulosActivos.filter(a => {
      const descripcion = a.descripcion.toLowerCase();
      const codigo = (a.codigo || "").toLowerCase();
      return (
        descripcion.includes(searchTerm) ||
        codigo.includes(searchTerm) ||
        descripcion.startsWith(searchTerm) ||
        descripcion.endsWith(searchTerm) ||
        searchTerm.split(" ").some((word) => descripcion.includes(word)) ||
        descripcion.split(" ").some((word) => word.includes(searchTerm)) ||
        descripcion.split(" ").includes(searchTerm)
      );
    });
    
    // Ordenar resultados: coincidencias exactas primero, luego parciales
    const resultadosOrdenados = resultados.sort((a, b) => {
      const descA = a.descripcion.toLowerCase();
      const descB = b.descripcion.toLowerCase();
      const codA = (a.codigo || "").toLowerCase();
      const codB = (b.codigo || "").toLowerCase();
      if (codA === searchTerm && codB !== searchTerm) return -1;
      if (codB === searchTerm && codA !== searchTerm) return 1;
      if (descA === searchTerm && descB !== searchTerm) return -1;
      if (descB === searchTerm && descA !== searchTerm) return 1;
      if (descA.startsWith(searchTerm) && !descB.startsWith(searchTerm)) return -1;
      if (descB.startsWith(searchTerm) && !descA.startsWith(searchTerm)) return 1;
      return descA.localeCompare(descB);
    });
    
    // Retornar hasta 12 resultados en lugar de 8
    return resultadosOrdenados.slice(0, 14);
  }

  // Agregar línea
  function agregarLinea() {
    setDetalle(detalle => [...detalle, { articulo: null, cantidad: 1, precio: 0, subtotal: 0, input: "" }]);
    setTimeout(() => {
      const idx = detalle.length;
      if (inputRefs.current[idx]) inputRefs.current[idx]?.focus();
    }, 0);
  }
  // Quitar línea
  function quitarLinea(idx: number) {
    setDetalle(detalle => detalle.length > 1 ? detalle.filter((_, i) => i !== idx) : detalle);
  }

  // Estado para el detalle de medios de pago
  const [mediosPago, setMediosPago] = useState<{ cuenta: CuentaTesoreria | null; monto: number; montoFormateado: string }[]>([
    { cuenta: null, monto: 0, montoFormateado: "" },
  ]);

  // Calcular suma de medios de pago
  const sumaMediosPago = mediosPago.reduce((acc, m) => acc + (m.monto || 0), 0);
  const diferenciaMediosPago = sumaMediosPago - total;
  const mediosPagoIncompletos = diferenciaMediosPago !== 0;

  // Validar cuentas duplicadas
  const cuentasSeleccionadas = mediosPago
    .filter(m => m.cuenta)
    .map(m => m.cuenta!.id);
  const cuentasDuplicadas = cuentasSeleccionadas.length !== new Set(cuentasSeleccionadas).size;
  const hayCuentasDuplicadas = cuentasDuplicadas;

  // Estado para saber si el usuario modificó manualmente el monto del primer medio de pago
  const [primerMontoEditado, setPrimerMontoEditado] = useState(false);

  // Cuando cambia el total y hay al menos un medio de pago, autorellenar el primer monto si no fue editado manualmente
  useEffect(() => {
    if (!primerMontoEditado && mediosPago.length > 0) {
      setMediosPago((prev) => [{ ...prev[0], monto: total, montoFormateado: formatNumberWithCommas(total.toString()) }, ...prev.slice(1)]);
    }
  }, [total, mediosPago.length, primerMontoEditado]);

  // Limpiar el detalle de medios de pago cuando se cierra el popup
  useEffect(() => {
    if (!open) {
      setMediosPago([{ cuenta: null, monto: 0, montoFormateado: "" }]);
      setPrimerMontoEditado(false);
    }
  }, [open]);

  // Handler para cambio de monto
  function handleMontoChange(idx: number, value: string) {
    const formattedValue = formatNumberWithCommas(value);
    const unformattedValue = unformatNumber(value);
    const numericValue = parseFloat(unformattedValue) || 0;
    
    setMediosPago((prev) => {
      const nuevo = [...prev];
      nuevo[idx].monto = numericValue;
      nuevo[idx].montoFormateado = formattedValue;
      return nuevo;
    });
    if (idx === 0) setPrimerMontoEditado(true);
  }

  // Handler para agregar/quitar medios de pago
  function agregarMedioPago() {
    setMediosPago((prev) => [...prev, { cuenta: null, monto: 0, montoFormateado: "" }]);
  }
  function quitarMedioPago(idx: number) {
    setMediosPago((prev) => prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev);
    if (idx === 0) setPrimerMontoEditado(false);
  }

  // Estados para selects principales
  const [clienteSeleccionado, setClienteSeleccionado] = useState<number | null>(1); // Consumidor final
  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState<number | null>(1); // Jony
  const [tipoComprobanteSeleccionado, setTipoComprobanteSeleccionado] = useState<number | null>(1); // Factura
  const [loteAbierto, setLoteAbierto] = useState<number | null>(null); // Debe obtenerse del contexto o consulta

  // En el form principal (cabecera), los selects deben actualizar estos estados
  // Ejemplo:
  // <select value={clienteSeleccionado ?? ""} onChange={e => setClienteSeleccionado(Number(e.target.value) || null)}>
  // ...
  // <select value={usuarioSeleccionado ?? ""} onChange={e => setUsuarioSeleccionado(Number(e.target.value) || null)}>
  // ...
  // <select value={tipoComprobanteSeleccionado ?? ""} onChange={e => setTipoComprobanteSeleccionado(Number(e.target.value) || null)}>
  // ...
  // El lote abierto puede obtenerse de un hook/useEffect al abrir el modal

  useEffect(() => {
    async function fetchLoteAbierto() {
      if (usuarioSeleccionado) {
        const lote = await getLoteCajaAbiertaPorUsuario(usuarioSeleccionado);
        setLoteAbierto(lote ? lote.id_lote : 0);
      } else {
        setLoteAbierto(0);
      }
    }
    if (open) {
      fetchLoteAbierto();
    }
  }, [open, usuarioSeleccionado]);

  // Estado para error
  const [error, setError] = useState<string | null>(null);
  const [showLoteError, setShowLoteError] = useState(false);
  const [showMediosPagoError, setShowMediosPagoError] = useState(false);
  const [showTrialEnded, setShowTrialEnded] = useState(false);
  const [showClienteConsumidorFinalError, setShowClienteConsumidorFinalError] = useState(false);
  const [showMaxCuentaCorrienteError, setShowMaxCuentaCorrienteError] = useState(false);
  const [toast, setToast] = useState<{ show: boolean, message: string }>({ show: false, message: "" });
  function showToast(message: string) {
    setToast({ show: true, message });
    setTimeout(() => setToast({ show: false, message: "" }), 2500);
  }

  // En handleGuardarVenta:
  async function handleGuardarVenta() {
    setLoading(true);
    setError(null);
    try {
      // Validar prueba gratis
      const usuarios = await getUsuarios();
      const usuario = usuarios.find(u => u.id === usuarioSeleccionado);
      if (usuario && usuario.prueba_gratis) {
        const creado = new Date(usuario.creado_el);
        const hoy = new Date();
        const diffMs = hoy.getTime() - creado.getTime();
        const diffDias = 15 - Math.floor(diffMs / (1000 * 60 * 60 * 24));
        if (diffDias <= 0) {
          setShowTrialEnded(true);
          setLoading(false);
          return;
        }
      }
      // Validar selects y lote
      if (!clienteSeleccionado || !usuarioSeleccionado || !tipoComprobanteSeleccionado || !loteAbierto || loteAbierto === 0) {
        setShowLoteError(true);
        setLoading(false);
        return;
      }
      // Validar que haya al menos un medio de pago
      if (!mediosPago || mediosPago.length === 0 || mediosPago.every(m => !m.cuenta || m.monto <= 0)) {
        setShowMediosPagoError(true);
        setLoading(false);
        return;
      }

      // Validar que si el medio de pago es CUENTA CORRIENTE, el cliente no sea el de id 1 (Consumidor Final)
      const medioPagoCuentaCorriente = mediosPago.find(m => m.cuenta && m.cuenta.descripcion.toUpperCase() === "CUENTA CORRIENTE");
      if (medioPagoCuentaCorriente) {
        if (clienteSeleccionado === 1) {
          setShowClienteConsumidorFinalError(true);
          setLoading(false);
          return;
        }
        // Validar máximo cuenta corriente
        const cliente = clientes.find(c => c.id === clienteSeleccionado);
        if (cliente && typeof cliente.maximo_cuenta_corriente === 'number' && cliente.maximo_cuenta_corriente > 0 && total > cliente.maximo_cuenta_corriente) {
          setShowMaxCuentaCorrienteError(true);
          setLoading(false);
          return;
        }
      }
      // Calcular total y subtotal de la venta
      const totalVenta = detalle.reduce((acc, d) => acc + (d.cantidad && d.precio ? d.cantidad * d.precio : 0), 0);
      // 1. Crear la orden de venta principal (fecha ISO para timestamptz en PostgREST)
      const ordenVenta = await createOrdenVenta({
        fk_id_entidades: clienteSeleccionado,
        fk_id_usuario: Number(usuarioSeleccionado),
        fk_id_lote: Number(loteAbierto),
        fk_id_tipo_comprobante: Number(tipoComprobanteSeleccionado),
        fecha: new Date().toISOString(),
        total: Number(totalVenta),
        subtotal: Number(totalVenta),
      });
      // 2. Crear los detalles de artículos
      for (const d of detalle) {
        if (d.articulo && d.cantidad > 0) {
          const lineSub = d.cantidad * d.precio;
          await createOrdenVentaDetalle({
            fk_id_orden: ordenVenta.id,
            fk_id_articulo: d.articulo.id,
            cantidad: d.cantidad,
            precio_unitario: d.precio,
            subtotal: lineSub,
          });
          // Registrar movimiento de stock (FACTURA)
          await createMovimientoStock({
            fk_id_orden: ordenVenta.id,
            fk_id_articulos: d.articulo.id,
            origen: "FACTURA",
            tipo: "salida",
            cantidad: -Math.abs(d.cantidad),
          });
        }
      }
      // 3. Crear los medios de pago
      for (const m of mediosPago) {
        if (m.cuenta && m.monto > 0) {
          await createOrdenVentaMediosPago({
            fk_id_orden: ordenVenta.id,
            fk_id_cuenta_tesoreria: m.cuenta.id,
            monto_pagado: m.monto,
          });
          // Registrar ingreso en caja solo si NO es cuenta corriente (robusto)
          if (!m.cuenta.descripcion.toUpperCase().replace(/\s/g, '').includes("CUENTACORRIENTE")) {
            await registrarMovimientoCaja({
              fk_id_lote: loteAbierto!,
              fk_id_cuenta_tesoreria: m.cuenta.id,
              tipo: "ingreso",
              monto: m.monto,
            });
          }
        }
      }
      // Lógica CUENTA CORRIENTE
      const cuentaCorrienteTesoreria = mediosPago.find(m => m.cuenta && m.cuenta.descripcion.toUpperCase() === "CUENTA CORRIENTE");
      if (cuentaCorrienteTesoreria) {
        await createCuentaCorriente({
          fk_id_orden: ordenVenta.id,
          fk_id_cliente: clienteSeleccionado,
          total: totalVenta,
          saldo: totalVenta,
          estado: "pendiente",
        });
      }
      // 4. Crear los impuestos
      // Elimina el estado y handlers de impuestos si no se usan en otro lado
      // for (const imp of impuestos) {
      //   await createOrdenVentaImpuestos({
      //     id_orden: ordenVenta.id,
      //     porcentaje_iva: imp.porcentaje_iva,
      //     base_gravada: imp.base_gravada,
      //     monto_iva: imp.monto_iva,
      //   });
      // }
      // 5. Refrescar la tabla de ventas (si hay callback o prop para hacerlo)
      if (onVentaGuardada) onVentaGuardada();
      // 6. Cerrar el popup y mostrar feedback
      onOpenChange(false);
      showToast("Venta registrada con éxito");
      // Opcional: mostrar toast de éxito
    } catch (e: unknown) {
      const msg = formatSupabaseOrUnknownError(e);
      console.error("Error al guardar la venta:", msg, e);
      setError(msg || "Error al guardar la venta");
    }
    setLoading(false);
  }

  // Elimina el estado y handlers de impuestos si no se usan en otro lado
  // const [impuestos, setImpuestos] = useState([
  //   { porcentaje_iva: 21, base_gravada: 0, monto_iva: 0 },
  // ]);

  // Handler para cambio de impuesto
  // function handleImpuestoChange(idx: number, field: 'porcentaje_iva' | 'base_gravada' | 'monto_iva', value: number) {
  //   setImpuestos(impuestos => {
  //     const nuevo = [...impuestos];
  //     nuevo[idx][field] = value;
  //     return nuevo;
  //   });
  // }
  // Handler para agregar/quitar impuesto
  // function agregarImpuesto() {
  //   setImpuestos(impuestos => [...impuestos, { porcentaje_iva: 21, base_gravada: 0, monto_iva: 0 }]);
  // }
  // function quitarImpuesto(idx: number) {
  //   setImpuestos(impuestos => impuestos.length > 1 ? impuestos.filter((_, i) => i !== idx) : impuestos);
  // }

  // Usuarios para el select
  const usuariosParaSelect = usuarioActual?.rol === "supervisor"
    ? usuarios
    : usuarioActual
      ? usuarios.filter(u => u.email === usuarioActual.email)
      : [];

  const selectFieldClass =
    "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50";

  function renderSugerenciasPortal() {
    if (typeof document === "undefined") return null;
    const idx = showSugerencias;
    if (!open || idx === null || !suggestionLayout || detalle[idx] === undefined) return null;
    const line = detalle[idx];
    const sugs = getSugerencias(line.input);
    if (sugs.length === 0) return null;
    return createPortal(
      <div
        role="listbox"
        aria-label="Productos sugeridos"
        className="fixed z-[200] overflow-y-auto overscroll-contain rounded-xl border bg-popover p-1 text-popover-foreground shadow-2xl ring-1 ring-border/60"
        style={{
          top: suggestionLayout.top,
          left: suggestionLayout.left,
          width: suggestionLayout.width,
          maxHeight: suggestionLayout.maxHeight,
        }}
      >
        {sugs.map((a) => (
          <button
            key={a.id}
            type="button"
            role="option"
            className="flex w-full items-start justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
            onMouseDown={(e) => {
              e.preventDefault();
              handleDetalleChange(idx, "articulo", a.id);
            }}
          >
            <span className="min-w-0 flex-1 leading-snug">
              {a.codigo ? (
                <span className="mr-2 inline-block rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
                  {a.codigo}
                </span>
              ) : null}
              {a.descripcion}
            </span>
            <span className="shrink-0 tabular-nums text-muted-foreground">
              {formatCurrency(a.precio_unitario, DEFAULT_CURRENCY, DEFAULT_LOCALE)}
            </span>
          </button>
        ))}
      </div>,
      document.body
    );
  }

  return (
    <>
      {/* modal={false}: el listado de productos va en portal a document.body; con modal=true Radix bloquea interacción fuera del contenido del diálogo */}
      <Dialog open={open} onOpenChange={onOpenChange} modal={false}>
        <DialogContent
          className="flex h-[min(92vh,880px)] w-[min(100vw-1rem,1100px)] max-w-[min(100vw-1rem,1100px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(100vw-1rem,1100px)]"
          preventOutsideClose
        >
          <div className="shrink-0 space-y-1 border-b px-6 pt-6 pb-4 pr-14">
            <DialogHeader className="gap-1 text-left">
              <DialogTitle className="text-xl">Nueva venta</DialogTitle>
              <DialogDescription>
                Completá los pasos: cabecera, líneas de producto, medios de pago y verificación.
              </DialogDescription>
            </DialogHeader>
          </div>
          {loading ? (
            <div className="flex flex-1 items-center justify-center py-16 text-muted-foreground">Cargando datos…</div>
          ) : (
            <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col px-6 pb-2">
              <TabsList className="grid h-auto w-full shrink-0 grid-cols-2 gap-1.5 rounded-lg bg-muted/60 p-1 sm:grid-cols-4">
                <TabsTrigger value="cabecera" className="px-3 py-2 text-sm">
                  Cabecera
                </TabsTrigger>
                <TabsTrigger value="detalle" className="px-3 py-2 text-sm">
                  Detalle
                </TabsTrigger>
                <TabsTrigger value="medios" className="px-3 py-2 text-sm">
                  Medios de pago
                </TabsTrigger>
                <TabsTrigger value="verificacion" className="px-3 py-2 text-sm">
                  Verificación
                </TabsTrigger>
              </TabsList>
              <div className="mt-3 min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain rounded-xl border border-border/80 bg-muted/20 p-4 sm:p-5">
                <TabsContent value="cabecera" className="m-0 space-y-4 data-[state=inactive]:hidden">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="venta-cliente">Cliente</Label>
                      <select
                        id="venta-cliente"
                        className={selectFieldClass}
                        value={clienteSeleccionado ?? ""}
                        onChange={(e) => setClienteSeleccionado(Number(e.target.value) || null)}
                      >
                        <option value="">Seleccionar cliente</option>
                        {clientes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.razon_social}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="venta-usuario">Usuario</Label>
                      <select
                        id="venta-usuario"
                        className={selectFieldClass}
                        value={usuarioSeleccionado ?? ""}
                        onChange={(e) => setUsuarioSeleccionado(Number(e.target.value) || null)}
                        disabled={usuarioActual?.rol !== "supervisor"}
                      >
                        <option value="">Seleccionar usuario</option>
                        {usuariosParaSelect.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.nombre}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="venta-tipo">Tipo de comprobante</Label>
                      <select
                        id="venta-tipo"
                        className={selectFieldClass}
                        value={tipoComprobanteSeleccionado ?? ""}
                        onChange={(e) => setTipoComprobanteSeleccionado(Number(e.target.value) || null)}
                      >
                        <option value="">Seleccionar tipo</option>
                        {tiposComprobantesValidos.map((tc) => (
                          <option key={tc.id} value={tc.id}>
                            {tc.descripcion}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="venta-fecha">Fecha</Label>
                      <Input
                        id="venta-fecha"
                        type="date"
                        value={format(new Date(), "yyyy-MM-dd")}
                        readOnly
                        disabled
                        className="h-10 bg-muted/50"
                      />
                    </div>
                  </div>
                  {error && <div className="rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>}
                </TabsContent>
                <TabsContent value="detalle" className="m-0 space-y-4 data-[state=inactive]:hidden">
                  <p className="text-sm text-muted-foreground">
                    Buscá por nombre o código. Las sugerencias se abren en una lista grande sobre la pantalla para que se lean bien.
                  </p>
                  <div className="space-y-4">
                    {detalle.map((d, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-border/80 bg-card p-4 shadow-sm"
                      >
                        <div className="space-y-2">
                          <Label className="text-xs text-muted-foreground" htmlFor={`venta-prod-${idx}`}>
                            Producto
                          </Label>
                          <input
                            id={`venta-prod-${idx}`}
                            type="text"
                            placeholder="Buscar por nombre o código…"
                            value={d.input}
                            onChange={(e) => handleDetalleChange(idx, "input", e.target.value)}
                            autoComplete="off"
                            ref={(el) => {
                              inputRefs.current[idx] = el;
                            }}
                            className={cn(
                              "file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground dark:bg-input/30 border-input flex h-10 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none md:text-sm",
                              "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                            )}
                            onFocus={() => d.input && setShowSugerencias(idx)}
                            onBlur={() => setTimeout(() => setShowSugerencias((s) => (s === idx ? null : s)), 200)}
                          />
                        </div>
                        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-12 sm:items-end">
                          <div className="col-span-2 space-y-2 sm:col-span-3">
                            <Label className="text-xs text-muted-foreground" htmlFor={`venta-cant-${idx}`}>
                              Cantidad
                            </Label>
                            <Input
                              id={`venta-cant-${idx}`}
                              type="number"
                              min={1}
                              className={cn(
                                "h-10 text-right tabular-nums",
                                !d.cantidad || isNaN(d.cantidad) || Number(d.cantidad) <= 0
                                  ? "border-destructive bg-destructive/10"
                                  : ""
                              )}
                              value={d.cantidad === 0 ? "" : d.cantidad}
                              onChange={(e) =>
                                handleDetalleChange(idx, "cantidad", e.target.value === "" ? "" : Number(e.target.value))
                              }
                              placeholder="Cant."
                            />
                          </div>
                          <div className="col-span-2 space-y-2 sm:col-span-3">
                            <Label className="text-xs text-muted-foreground" htmlFor={`venta-precio-${idx}`}>
                              Precio unit.
                            </Label>
                            <Input
                              id={`venta-precio-${idx}`}
                              type="number"
                              min={0}
                              step="any"
                              className="h-10 text-right tabular-nums"
                              value={Number.isFinite(d.precio) ? d.precio : 0}
                              onChange={(e) => handleDetalleChange(idx, "precio", e.target.value)}
                              disabled={!d.articulo}
                            />
                          </div>
                          <div className="col-span-2 flex flex-col justify-end sm:col-span-4">
                            <span className="text-xs text-muted-foreground">Subtotal</span>
                            <span className="text-lg font-semibold tabular-nums">
                              {formatCurrency(d.subtotal, DEFAULT_CURRENCY, DEFAULT_LOCALE)}
                            </span>
                          </div>
                          <div className="col-span-2 flex items-end justify-end sm:col-span-2">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => quitarLinea(idx)}
                              disabled={detalle.length === 1}
                            >
                              Quitar línea
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <Button type="button" variant="secondary" onClick={agregarLinea}>
                      + Agregar línea
                    </Button>
                    <div className="text-lg font-bold tabular-nums">
                      Total: {formatCurrency(total, DEFAULT_CURRENCY, DEFAULT_LOCALE)}
                    </div>
                  </div>
                </TabsContent>
                <TabsContent value="medios" className="m-0 space-y-4 data-[state=inactive]:hidden">
                  <p className="text-sm text-muted-foreground">
                    Asigná cuentas de tesorería y montos. La suma debe coincidir con el total de la venta.
                  </p>
                  <div className="space-y-3">
                    {mediosPago.map((m, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-1 gap-3 rounded-xl border border-border/80 bg-card p-4 shadow-sm sm:grid-cols-[1fr_minmax(8rem,12rem)_auto] sm:items-end"
                      >
                        <div className="space-y-2">
                          <Label className="text-xs text-muted-foreground">Cuenta de tesorería</Label>
                          <select
                            className={selectFieldClass}
                            value={m.cuenta?.id || ""}
                            onChange={(e) => {
                              const cuenta =
                                cuentasTesoreriaValidas.find((c) => c.id === Number(e.target.value)) || null;
                              setMediosPago((prev) =>
                                prev.map((mp, i) => (i === idx ? { ...mp, cuenta } : mp))
                              );
                            }}
                          >
                            <option value="">Seleccionar cuenta</option>
                            {cuentasTesoreriaValidas.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.descripcion}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs text-muted-foreground">Monto</Label>
                          <Input
                            type="text"
                            inputMode="decimal"
                            className="h-10 text-right tabular-nums"
                            value={m.montoFormateado}
                            onChange={(e) => handleMontoChange(idx, e.target.value)}
                            placeholder="0"
                          />
                        </div>
                        <div className="flex justify-end pb-0.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            onClick={() => quitarMedioPago(idx)}
                            disabled={mediosPago.length === 1}
                          >
                            Quitar
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <Button type="button" size="sm" variant="outline" onClick={agregarMedioPago}>
                    Agregar medio de pago
                  </Button>
                  {mediosPagoIncompletos && (
                    <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                      La suma de los medios debe ser igual al total ({formatCurrency(total, DEFAULT_CURRENCY, DEFAULT_LOCALE)}
                      ). Diferencia: {diferenciaMediosPago > 0 ? "+" : ""}
                      {formatCurrency(diferenciaMediosPago, DEFAULT_CURRENCY, DEFAULT_LOCALE)}
                    </div>
                  )}
                  {hayCuentasDuplicadas && (
                    <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                      Hay cuentas de tesorería duplicadas. Corregí los medios de pago.
                    </div>
                  )}
                </TabsContent>
              {/* <TabsContent value="impuestos">
                <div className="mb-2">Detalle de impuestos:</div>
                <table className="min-w-full text-sm border mb-2">
                  <thead>
                    <tr className="bg-gray-100">
                      <th className="px-2 py-1">% IVA</th>
                      <th className="px-2 py-1">Base gravada</th>
                      <th className="px-2 py-1">Monto IVA</th>
                      <th className="px-2 py-1"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {impuestos.map((imp, idx) => (
                      <tr key={idx}>
                        <td className="px-2 py-1">
                          <select className="w-24 border rounded px-2 py-1" value={imp.porcentaje_iva} onChange={e => handleImpuestoChange(idx, 'porcentaje_iva', Number(e.target.value))}>
                            <option value={0}>0%</option>
                            <option value={10.5}>10.5%</option>
                            <option value={21}>21%</option>
                            <option value={27}>27%</option>
                          </select>
                        </td>
                        <td className="px-2 py-1">
                          <input type="number" className="w-24 border rounded px-2 py-1" value={imp.base_gravada} onChange={e => handleImpuestoChange(idx, 'base_gravada', Number(e.target.value))} />
                        </td>
                        <td className="px-2 py-1">
                          <input type="number" className="w-24 border rounded px-2 py-1" value={imp.monto_iva} onChange={e => handleImpuestoChange(idx, 'monto_iva', Number(e.target.value))} />
                        </td>
                        <td className="px-2 py-1">
                          <button className="text-red-600 hover:underline" onClick={() => quitarImpuesto(idx)}>Quitar</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <button className="text-blue-600 hover:underline" onClick={agregarImpuesto}>+ Agregar línea</button>
              </TabsContent> */}
              <TabsContent value="verificacion" className="m-0 space-y-4 data-[state=inactive]:hidden">
                <p className="text-base font-semibold">Verificación final</p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Cliente</Label>
                    <div className="rounded-md border border-border/80 bg-muted/40 px-3 py-2 text-sm">
                      {clientes.find((c) => c.id === clienteSeleccionado)?.razon_social || "—"}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Usuario</Label>
                    <div className="rounded-md border border-border/80 bg-muted/40 px-3 py-2 text-sm">
                      {usuariosParaSelect.find((u) => u.id === usuarioSeleccionado)?.nombre || "—"}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Tipo de comprobante</Label>
                    <div className="rounded-md border border-border/80 bg-muted/40 px-3 py-2 text-sm">
                      {tiposComprobantesValidos.find((tc) => tc.id === tipoComprobanteSeleccionado)?.descripcion || "—"}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Fecha</Label>
                    <div className="rounded-md border border-border/80 bg-muted/40 px-3 py-2 text-sm">
                      {format(new Date(), "yyyy-MM-dd")}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Subtotal</Label>
                    <Input className="h-10 bg-muted/40" type="number" value={total} readOnly />
                  </div>
                  <div className="space-y-2">
                    <Label>Total</Label>
                    <Input className="h-10 bg-muted/40" type="number" value={total} readOnly />
                  </div>
                </div>
                <p className="text-sm font-medium text-muted-foreground">Resumen de artículos y medios de pago</p>
                <div className="space-y-2">
                  <Label className="text-foreground">
                    Artículos ({detalle.filter((d) => d.articulo && d.cantidad > 0).length})
                  </Label>
                  <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-border/80 bg-card p-3 text-sm">
                    {detalle
                      .filter((d) => d.articulo && d.cantidad > 0)
                      .map((d, idx) => (
                        <div key={idx} className="flex flex-col gap-0.5 border-b border-border/60 py-2 last:border-0 sm:flex-row sm:justify-between sm:gap-4">
                          <span className="min-w-0 flex-1 leading-snug">{d.articulo?.descripcion}</span>
                          <span className="shrink-0 tabular-nums text-muted-foreground">
                            {d.cantidad} × {formatCurrency(d.precio, DEFAULT_CURRENCY, DEFAULT_LOCALE)} ={" "}
                            {formatCurrency(d.subtotal, DEFAULT_CURRENCY, DEFAULT_LOCALE)}
                          </span>
                        </div>
                      ))}
                    {detalle.filter((d) => d.articulo && d.cantidad > 0).length === 0 && (
                      <div className="text-sm text-muted-foreground">No hay artículos agregados</div>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-foreground">
                    Medios de pago ({mediosPago.filter((m) => m.cuenta && m.monto > 0).length})
                  </Label>
                  <div className="rounded-lg border border-border/80 bg-card p-3 text-sm">
                    {mediosPago
                      .filter((m) => m.cuenta && m.monto > 0)
                      .map((m, idx) => (
                        <div key={idx} className="flex justify-between gap-4 border-b border-border/60 py-2 last:border-0">
                          <span className="min-w-0">{m.cuenta?.descripcion}</span>
                          <span className="shrink-0 tabular-nums">{formatCurrency(m.monto, DEFAULT_CURRENCY, DEFAULT_LOCALE)}</span>
                        </div>
                      ))}
                    {mediosPago.filter((m) => m.cuenta && m.monto > 0).length === 0 && (
                      <div className="text-muted-foreground">No hay medios de pago configurados</div>
                    )}
                    {mediosPago.filter((m) => m.cuenta && m.monto > 0).length > 0 && (
                      <div className="mt-3 space-y-1 border-t border-border pt-3">
                        <div className="flex justify-between font-medium">
                          <span>Total medios de pago</span>
                          <span className="tabular-nums">{formatCurrency(sumaMediosPago, DEFAULT_CURRENCY, DEFAULT_LOCALE)}</span>
                        </div>
                        <div className="flex justify-between text-muted-foreground">
                          <span>Total venta</span>
                          <span className="tabular-nums">{formatCurrency(total, DEFAULT_CURRENCY, DEFAULT_LOCALE)}</span>
                        </div>
                        <div
                          className={cn(
                            "flex justify-between",
                            diferenciaMediosPago === 0 ? "text-emerald-600" : "text-destructive"
                          )}
                        >
                          <span>Diferencia</span>
                          <span className="tabular-nums">
                            {diferenciaMediosPago > 0 ? "+" : ""}
                            {formatCurrency(diferenciaMediosPago, DEFAULT_CURRENCY, DEFAULT_LOCALE)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </TabsContent>
              </div>
            </Tabs>
          )}
          <DialogFooter className="mt-0 shrink-0 flex-col gap-3 border-t bg-muted/30 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            {detalle.some(
              (linea) =>
                !linea.cantidad || isNaN(linea.cantidad) || Number(linea.cantidad) <= 0
            ) && (
              <p className="w-full text-left text-xs text-destructive sm:order-first sm:flex-1">
                Todas las líneas deben tener una cantidad válida mayor a 0.
              </p>
            )}
            <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancelar
                </Button>
              </DialogClose>
              <Button
                type="button"
                onClick={handleGuardarVenta}
                disabled={
                  loading ||
                  !detalle.some((linea) => linea.cantidad > 0) ||
                  detalle.some(
                    (linea) =>
                      !linea.cantidad ||
                      isNaN(linea.cantidad) ||
                      Number(linea.cantidad) <= 0
                  ) ||
                  mediosPagoIncompletos ||
                  hayCuentasDuplicadas
                }
              >
                Guardar venta
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {renderSugerenciasPortal()}
      {/* Modal de error de caja/lote */}
      <Dialog open={showLoteError} onOpenChange={setShowLoteError}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Caja cerrada</DialogTitle>
            <DialogDescription>
              Debe haber una caja abierta para registrar la venta. Por favor, abra la caja antes de continuar.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end mt-4">
            <Button onClick={() => setShowLoteError(false)}>Cerrar</Button>
          </div>
        </DialogContent>
      </Dialog>
      {toast.show && (
        <div className="fixed top-6 right-6 z-50 bg-green-600 text-white px-6 py-3 rounded shadow-lg animate-fade-in">
          {toast.message}
        </div>
      )}
      {/* Modal de error de medios de pago */}
      <Dialog open={showMediosPagoError} onOpenChange={setShowMediosPagoError}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Error en medios de pago</DialogTitle>
          </DialogHeader>
          <div className="text-red-600 mb-4">Debes agregar al menos un detalle de cuenta de tesorería y monto válido.</div>
          <div className="flex justify-end">
            <Button onClick={() => setShowMediosPagoError(false)}>Aceptar</Button>
          </div>
        </DialogContent>
      </Dialog>
      {/* Modal de prueba gratis finalizada */}
      <Dialog open={showTrialEnded} onOpenChange={setShowTrialEnded}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Prueba gratis finalizada</DialogTitle>
            <DialogDescription>
              La prueba gratis ha finalizado. Debe abonar para continuar usando el sistema.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end mt-4">
            <Button onClick={() => setShowTrialEnded(false)}>Cerrar</Button>
          </div>
        </DialogContent>
      </Dialog>
      {/* Modal de error para CUENTA CORRIENTE y Consumidor Final */}
      <Dialog open={showClienteConsumidorFinalError} onOpenChange={setShowClienteConsumidorFinalError}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Error de cliente</DialogTitle>
            <DialogDescription>
              No se puede utilizar el medio de pago &quot;Cuenta Corriente&quot; si el cliente es &quot;Consumidor Final&quot;. Por favor, selecciona un cliente válido.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end mt-4">
            <Button onClick={() => setShowClienteConsumidorFinalError(false)}>Cerrar</Button>
          </div>
        </DialogContent>
      </Dialog>
      {/* Modal de error de máximo cuenta corriente */}
      <Dialog open={showMaxCuentaCorrienteError} onOpenChange={setShowMaxCuentaCorrienteError}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Límite de cuenta corriente superado</DialogTitle>
            <DialogDescription>
              El total de la venta supera el máximo permitido para cuenta corriente de este cliente. Por favor, revisa el límite o elige otro medio de pago.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end mt-4">
            <Button onClick={() => setShowMaxCuentaCorrienteError(false)}>Cerrar</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
} 