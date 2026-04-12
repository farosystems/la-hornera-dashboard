"use client"

<<<<<<< HEAD
import { Package, CreditCard, Link2, BarChart3, Tag, Award, Settings, MapPin, Layers, PackageOpen, Percent, Users, UserCog, ShoppingCart, Wallet, Banknote, Landmark } from "lucide-react"
=======
import { Package, CreditCard, Link2, BarChart3, Tag, Award, Settings, MapPin, Layers, PackageOpen, Percent } from "lucide-react"
>>>>>>> d85d6698c78529d3fde2962968c0fe83475ca194
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"

<<<<<<< HEAD
const catalogMenuItems = [
  { title: "Dashboard", icon: BarChart3, url: "#dashboard" },
  { title: "Productos", icon: Package, url: "#productos" },
  { title: "Combos", icon: PackageOpen, url: "#combos" },
  { title: "Líneas", icon: Layers, url: "#lineas" },
  { title: "Categorías", icon: Tag, url: "#categorias" },
  { title: "Marcas", icon: Award, url: "#marcas" },
  { title: "Zonas", icon: MapPin, url: "#zonas" },
  { title: "Planes de Financiación", icon: CreditCard, url: "#planes" },
  { title: "Productos por Planes", icon: Link2, url: "#productos-planes" },
  { title: "Planes Especiales", icon: Link2, url: "#productos-plan" },
  { title: "Promociones", icon: Percent, url: "#promos" },
  { title: "Configuración", icon: Settings, url: "#configuracion" },
]

const posMenuItems = [
  { title: "Clientes", icon: Users, url: "#pos-clientes" },
  { title: "Usuarios", icon: UserCog, url: "#pos-usuarios" },
  { title: "Ventas", icon: ShoppingCart, url: "#pos-ventas" },
  { title: "Cuentas corrientes", icon: Wallet, url: "#pos-cuentas-corrientes" },
  { title: "Pagos", icon: Banknote, url: "#pos-pagos" },
  { title: "Caja", icon: Landmark, url: "#pos-caja" },
]

/** Estilo de títulos de sección (carpetas) en el sidebar: más legibles que el label por defecto. */
const sidebarSectionLabelClass =
  "text-sidebar-foreground h-auto min-h-11 flex items-center rounded-lg border border-sidebar-border/70 bg-sidebar-accent/55 px-3 py-2.5 text-sm font-semibold tracking-wide shadow-sm ring-1 ring-sidebar-border/30 dark:bg-sidebar-accent/35"

=======
const menuItems = [
  {
    title: "Dashboard",
    icon: BarChart3,
    url: "#dashboard",
  },
  {
    title: "Productos",
    icon: Package,
    url: "#productos",
  },
  {
    title: "Combos",
    icon: PackageOpen,
    url: "#combos",
  },
  {
    title: "Líneas",
    icon: Layers,
    url: "#lineas",
  },
  {
    title: "Categorías",
    icon: Tag,
    url: "#categorias",
  },
  {
    title: "Marcas",
    icon: Award,
    url: "#marcas",
  },
  {
    title: "Zonas",
    icon: MapPin,
    url: "#zonas",
  },
  {
    title: "Planes de Financiación",
    icon: CreditCard,
    url: "#planes",
  },
  {
    title: "Productos por Planes",
    icon: Link2,
    url: "#productos-planes",
  },
  {
    title: "Planes Especiales",
    icon: Link2,
    url: "#productos-plan",
  },
  {
    title: "Promociones",
    icon: Percent,
    url: "#promos",
  },
  {
    title: "Configuración",
    icon: Settings,
    url: "#configuracion",
  },
]

>>>>>>> d85d6698c78529d3fde2962968c0fe83475ca194
export function AppSidebar() {
  return (
    <Sidebar>
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex items-center gap-2 px-4 py-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <CreditCard className="h-4 w-4" />
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-semibold">La Hornera</span>
            <span className="text-xs text-muted-foreground">Panel Admin</span>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
<<<<<<< HEAD
          <SidebarGroupLabel className={sidebarSectionLabelClass}>Administración</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {catalogMenuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <a href={item.url} className="flex items-center gap-2">
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel className={sidebarSectionLabelClass}>Facturación</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {posMenuItems.map((item) => (
=======
          <SidebarGroupLabel>Administración</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
>>>>>>> d85d6698c78529d3fde2962968c0fe83475ca194
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <a href={item.url} className="flex items-center gap-2">
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  )
}
