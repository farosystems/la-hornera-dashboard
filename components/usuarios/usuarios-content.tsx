"use client";

import * as React from "react";
import { useState, useEffect, useCallback } from "react";
import { useUser } from "@clerk/nextjs";
import { getUsuarios, createUsuario, updateUsuario, deleteUsuario } from "@/services/usuarios";
import { getCajas } from "@/services/cajas";
import { Usuario, CreateUsuarioData } from "@/types/usuario";
import { Caja } from "@/types/caja";
import { UserCog, Plus, Edit, Trash2, Eye, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from "@/components/ui/dialog";

const ROLES = [
  { label: "Vendedor", value: "vendedor" },
  { label: "Cobrador", value: "cobrador" },
  { label: "Supervisor", value: "supervisor" },
] as const;

const allowedRoles = ["vendedor", "cobrador", "supervisor"] as const;

function findUsuarioPosPorClerk(
  usuarios: Usuario[],
  clerkUser: {
    primaryEmailAddress?: { emailAddress?: string | null } | null;
    emailAddresses?: { emailAddress: string }[];
  } | null | undefined
): Usuario | undefined {
  if (!clerkUser) return undefined;
  const emails = new Set<string>();
  const add = (e?: string | null) => {
    if (e && typeof e === "string") {
      const n = e.trim().toLowerCase();
      if (n) emails.add(n);
    }
  };
  add(clerkUser.primaryEmailAddress?.emailAddress);
  clerkUser.emailAddresses?.forEach((a) => add(a.emailAddress));
  if (emails.size === 0) return undefined;
  return usuarios.find((u) => u.email && emails.has(u.email.trim().toLowerCase()));
}

const dialogShellClass =
  "flex max-h-[min(92vh,900px)] w-[min(100vw-1rem,960px)] max-w-[min(100vw-1rem,960px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(100vw-1rem,960px)]";

const fieldClass =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-60";

export function UsuariosContent() {
  const { user } = useUser();
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [cajas, setCajas] = useState<Caja[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isReadOnlyDialogOpen, setIsReadOnlyDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Usuario | null>(null);
  const [form, setForm] = useState<CreateUsuarioData & { username?: string }>({
    nombre: "",
    email: "",
    telefono: "",
    password_hash: "",
    username: "",
    rol: "vendedor",
    prueba_gratis: false,
    fk_id_caja: 1,
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [usuarioActual, setUsuarioActual] = useState<Usuario | null>(null);

  const fetchAllAndCurrent = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const all = await getUsuarios();
      setUsuarios(all);
      if (user) {
        setUsuarioActual(findUsuarioPosPorClerk(all, user) ?? null);
      } else {
        setUsuarioActual(null);
      }
    } catch (e) {
      console.error("Error al cargar usuarios:", e);
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchAllAndCurrent();
    getCajas().then(setCajas);
  }, [fetchAllAndCurrent]);

  const openNew = () => {
    setEditing(null);
    setForm({
      nombre: "",
      email: "",
      telefono: "",
      password_hash: "",
      username: "",
      rol: "vendedor",
      prueba_gratis: false,
      fk_id_caja: cajas[0]?.id ?? 1,
    });
    setFormError(null);
    setIsDialogOpen(true);
  };

  const openEdit = (usuario: Usuario) => {
    setEditing(usuario);
    setForm({ ...usuario, username: "" });
    setFormError(null);
    if (usuarioActual?.rol === "supervisor") {
      setIsDialogOpen(true);
    } else {
      setIsReadOnlyDialogOpen(true);
    }
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!form.nombre) return setFormError("El nombre es obligatorio");
    if (!form.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      return setFormError("Email inválido");
    if (!form.telefono) return setFormError("El teléfono es obligatorio");
    if (!editing && (!form.password_hash || form.password_hash.length < 8)) {
      return setFormError("La contraseña debe tener al menos 8 caracteres");
    }
    if (editing && form.password_hash && form.password_hash.length < 8) {
      return setFormError("Si actualizás la contraseña, debe tener al menos 8 caracteres");
    }

    setLoading(true);
    try {
      if (editing) {
        if (form.username || form.password_hash) {
          const clerkUpdateResponse = await fetch("/api/usuarios/update-clerk-user", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: editing.email,
              username: form.username || undefined,
              password: form.password_hash || undefined,
            }),
          });
          const clerkUpdateData = await clerkUpdateResponse.json();
          if (!clerkUpdateResponse.ok) {
            throw new Error(clerkUpdateData.error || "Error al actualizar usuario en Clerk");
          }
        }

        const updateData: Partial<CreateUsuarioData> = {};
        if (typeof form.nombre === "string") updateData.nombre = form.nombre;
        if (typeof form.email === "string") updateData.email = form.email;
        if (typeof form.telefono === "string") updateData.telefono = form.telefono;
        if (typeof form.password_hash === "string" && form.password_hash)
          updateData.password_hash = form.password_hash;
        if (typeof form.rol === "string") updateData.rol = form.rol;
        if (typeof form.fk_id_caja === "number") updateData.fk_id_caja = form.fk_id_caja;
        if (typeof form.prueba_gratis === "boolean") updateData.prueba_gratis = form.prueba_gratis;
        await updateUsuario(editing.id, updateData);
      } else {
        const clerkResponse = await fetch("/api/usuarios/create-clerk-user", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: form.email,
            password: form.password_hash,
            username: form.username || form.email.split("@")[0],
            firstName: form.nombre.split(" ")[0] || form.nombre,
            lastName: form.nombre.split(" ").slice(1).join(" ") || "",
          }),
        });
        const clerkData = await clerkResponse.json();
        if (!clerkResponse.ok) {
          throw new Error(clerkData.error || "Error al crear usuario en Clerk");
        }

        const createData: CreateUsuarioData = {
          nombre: String(form.nombre),
          email: String(form.email),
          telefono: String(form.telefono),
          password_hash: String(form.password_hash),
          rol: allowedRoles.includes(form.rol as (typeof allowedRoles)[number])
            ? form.rol
            : "vendedor",
          prueba_gratis: form.prueba_gratis ?? false,
          fk_id_caja: form.fk_id_caja,
        };
        await createUsuario(createData);
      }
      setIsDialogOpen(false);
      await fetchAllAndCurrent();
    } catch (err) {
      console.error("Error al guardar usuario:", err);
      setFormError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm("¿Eliminar este usuario de la base? (No elimina la cuenta en Clerk)")) return;
    setLoading(true);
    try {
      await deleteUsuario(id);
      await fetchAllAndCurrent();
    } catch (err) {
      console.error("Error al eliminar usuario:", err);
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const puedeEditar = usuarioActual?.rol === "supervisor";
  /** Sin fila en `usuarios` que coincida con Clerk → antes quedaba [] y la tabla parecía vacía. */
  const sesionSinVinculoPos = Boolean(user) && !usuarioActual;
  const usuariosAMostrar =
    usuarioActual?.rol === "supervisor"
      ? usuarios
      : usuarioActual
        ? usuarios.filter(
            (u) =>
              u.email.trim().toLowerCase() === usuarioActual.email.trim().toLowerCase()
          )
        : usuarios;

  return (
    <div className="flex w-full flex-col gap-6 px-4 md:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <UserCog className="h-8 w-8 shrink-0 text-primary" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Usuarios (POS)</h1>
            <p className="text-muted-foreground text-sm md:text-base">
              Alta y edición de usuarios de facturación y caja. El supervisor puede crear cuentas en Clerk y en Supabase.
            </p>
          </div>
        </div>
        {puedeEditar && (
          <Button type="button" onClick={openNew} disabled={loading}>
            <Plus className="mr-2 h-4 w-4" />
            Nuevo usuario
          </Button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-2 text-sm text-destructive">
          {error}
        </div>
      )}

      {sesionSinVinculoPos && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
          <p className="font-medium">Tu cuenta de Clerk no está vinculada a la tabla usuarios</p>
          <p className="mt-1 text-amber-900/90 dark:text-amber-200/90">
            No hay ninguna fila en <code className="rounded bg-amber-100/80 px-1 dark:bg-amber-900/80">usuarios</code> con el mismo email que tu sesión (
            <strong>{user?.primaryEmailAddress?.emailAddress ?? user?.emailAddresses?.[0]?.emailAddress}</strong>
            ). Se muestran todos los usuarios cargados en la base; para habilitar botones según rol (supervisor/cobrador),
            agregá o corregí tu registro en Supabase con ese email.
          </p>
        </div>
      )}

      <div className="rounded-lg border bg-card">
        <div className="overflow-x-auto p-4">
          {loading && usuarios.length === 0 ? (
            <div className="flex items-center gap-2 py-8 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              Cargando usuarios…
            </div>
          ) : (
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50 text-left">
                  <th className="px-3 py-2 font-medium">ID</th>
                  <th className="px-3 py-2 font-medium">Nombre</th>
                  <th className="px-3 py-2 font-medium">Email</th>
                  <th className="px-3 py-2 font-medium">Teléfono</th>
                  <th className="px-3 py-2 font-medium">Rol</th>
                  <th className="px-3 py-2 font-medium">Caja</th>
                  <th className="px-3 py-2 font-medium">Alta</th>
                  <th className="px-3 py-2 text-center font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {usuariosAMostrar.map((u) => (
                  <tr key={u.id} className="border-b border-border/60 hover:bg-muted/30">
                    <td className="px-3 py-2 align-middle tabular-nums">{u.id}</td>
                    <td className="px-3 py-2 align-middle">{u.nombre}</td>
                    <td className="px-3 py-2 align-middle">{u.email}</td>
                    <td className="px-3 py-2 align-middle">{u.telefono}</td>
                    <td className="px-3 py-2 align-middle capitalize">{u.rol}</td>
                    <td className="px-3 py-2 align-middle">
                      {cajas.find((c) => c.id === u.fk_id_caja)?.descripcion ?? u.fk_id_caja}
                    </td>
                    <td className="px-3 py-2 align-middle text-muted-foreground">
                      {new Date(u.creado_el).toLocaleString()}
                    </td>
                    <td className="px-3 py-2 text-center align-middle">
                      {puedeEditar ? (
                        <div className="flex justify-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => openEdit(u)}
                            disabled={loading}
                            title="Editar"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive"
                            onClick={() => handleDelete(u.id)}
                            disabled={loading}
                            title="Eliminar"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => openEdit(u)}
                          disabled={loading}
                          title="Ver"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {!loading && usuariosAMostrar.length === 0 && (
            <p className="py-8 text-center text-muted-foreground">
              {usuarios.length === 0
                ? "No hay filas en usuarios o no se pudieron leer (revisá en Supabase Table Editor y políticas RLS)."
                : "No hay usuarios para mostrar con el filtro actual."}
            </p>
          )}
        </div>
      </div>

      {/* Modal alta/edición — ancho generoso */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className={dialogShellClass} preventOutsideClose>
          <div className="shrink-0 border-b px-6 pt-6 pb-4 pr-14">
            <DialogHeader className="text-left">
              <DialogTitle className="text-xl">
                {editing ? "Editar usuario" : "Nuevo usuario"}
              </DialogTitle>
              <DialogDescription>
                {editing
                  ? "Los cambios se sincronizan con Supabase y, si indicás usuario/clave Clerk, también con Clerk."
                  : "Se crea primero la cuenta en Clerk y luego el registro en la base POS."}
              </DialogDescription>
            </DialogHeader>
          </div>
          <form id="form-usuario-pos" onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="u-nombre">Nombre completo</Label>
                  <Input
                    id="u-nombre"
                    value={form.nombre}
                    onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                    required
                    className="h-10"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="u-email">Email</Label>
                  <Input
                    id="u-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    required
                    className="h-10"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="u-tel">Teléfono</Label>
                  <Input
                    id="u-tel"
                    value={form.telefono}
                    onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))}
                    required
                    className="h-10"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="u-user">Usuario Clerk (opcional)</Label>
                  <Input
                    id="u-user"
                    value={form.username ?? ""}
                    onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                    placeholder={editing ? "Vacío = no cambiar" : "Por defecto: parte local del email"}
                    className="h-10"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="u-pass">Contraseña Clerk</Label>
                  <Input
                    id="u-pass"
                    type="password"
                    value={form.password_hash}
                    onChange={(e) => setForm((f) => ({ ...f, password_hash: e.target.value }))}
                    required={!editing}
                    minLength={editing ? undefined : 8}
                    placeholder={editing ? "Vacío = no cambiar" : "Mínimo 8 caracteres"}
                    className="h-10"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="u-rol">Rol</Label>
                  <select
                    id="u-rol"
                    className={fieldClass}
                    value={form.rol}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        rol: e.target.value as (typeof allowedRoles)[number],
                      }))
                    }
                    required
                  >
                    {ROLES.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="u-caja">Caja predeterminada</Label>
                  <select
                    id="u-caja"
                    className={fieldClass}
                    value={form.fk_id_caja}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, fk_id_caja: Number(e.target.value) }))
                    }
                    required
                  >
                    {cajas.map((caja) => (
                      <option key={caja.id} value={caja.id}>
                        {caja.descripcion}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-2 md:col-span-2">
                  <input
                    id="u-trial"
                    type="checkbox"
                    className="size-4 rounded border"
                    checked={form.prueba_gratis}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, prueba_gratis: e.target.checked }))
                    }
                  />
                  <Label htmlFor="u-trial" className="font-normal">
                    Cuenta en período de prueba (15 días desde alta en POS)
                  </Label>
                </div>
              </div>
              {formError && (
                <p className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {formError}
                </p>
              )}
            </div>
            <DialogFooter className="shrink-0 border-t bg-muted/30 px-6 py-4">
              <DialogClose asChild>
                <Button type="button" variant="outline" disabled={loading}>
                  Cancelar
                </Button>
              </DialogClose>
              <Button type="submit" form="form-usuario-pos" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Guardando…
                  </>
                ) : editing ? (
                  "Guardar cambios"
                ) : (
                  "Crear usuario"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Solo lectura no supervisor */}
      <Dialog open={isReadOnlyDialogOpen} onOpenChange={setIsReadOnlyDialogOpen}>
        <DialogContent className={dialogShellClass} preventOutsideClose>
          <div className="shrink-0 border-b px-6 pt-6 pb-4 pr-14">
            <DialogHeader className="text-left">
              <DialogTitle className="text-xl">Tu usuario (POS)</DialogTitle>
              <DialogDescription>Datos de solo lectura.</DialogDescription>
            </DialogHeader>
          </div>
          <div className="overflow-y-auto px-6 py-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Nombre</Label>
                <Input value={form.nombre} readOnly className="bg-muted/50" />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input value={form.email} readOnly className="bg-muted/50" />
              </div>
              <div className="space-y-2">
                <Label>Teléfono</Label>
                <Input value={form.telefono} readOnly className="bg-muted/50" />
              </div>
              <div className="space-y-2">
                <Label>Rol</Label>
                <Input value={form.rol} readOnly className="bg-muted/50" />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Caja</Label>
                <Input
                  value={
                    cajas.find((c) => c.id === form.fk_id_caja)?.descripcion ?? String(form.fk_id_caja)
                  }
                  readOnly
                  className="bg-muted/50"
                />
              </div>
            </div>
          </div>
          <DialogFooter className="border-t bg-muted/30 px-6 py-4">
            <DialogClose asChild>
              <Button type="button">Cerrar</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
