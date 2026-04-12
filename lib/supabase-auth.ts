import { createClient } from '@supabase/supabase-js'
<<<<<<< HEAD
=======
import { useUser } from '@clerk/nextjs'
>>>>>>> d85d6698c78529d3fde2962968c0fe83475ca194

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

// Cliente de Supabase para operaciones autenticadas
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false
  }
})

<<<<<<< HEAD
/**
 * Token JWT de Clerk firmado para Supabase (opcional).
 * Si no existe la plantilla "supabase" en Clerk Dashboard → JWT Integration,
 * se devuelve null y la app sigue usando solo la anon key (RLS permisiva / público).
 */
export async function getSupabaseToken() {
  if (typeof window === 'undefined' || !window.Clerk?.session) {
    return null
  }
  try {
    const token = await window.Clerk.session.getToken({ template: 'supabase' })
    if (token) {
      console.log('✅ Token Clerk→Supabase (plantilla supabase) obtenido')
    }
    return token
  } catch {
    // Plantilla "supabase" no creada en Clerk: es normal si usás anon + RLS abierto
=======
// Función para obtener un token de Supabase usando Clerk
export async function getSupabaseToken() {
  try {
    // Verificar que Clerk esté disponible
    if (typeof window === 'undefined' || !window.Clerk) {
      console.error('Clerk no está disponible en el cliente')
      return null
    }

    // Obtener el token de Clerk
    const token = await window.Clerk.session?.getToken({
      template: 'supabase'
    })
    
    if (!token) {
      console.error('No se pudo obtener el token de Clerk')
      return null
    }
    
    console.log('✅ Token de Clerk obtenido correctamente')
    return token
  } catch (error) {
    console.error('Error obteniendo token:', error)
>>>>>>> d85d6698c78529d3fde2962968c0fe83475ca194
    return null
  }
}

// Función para configurar la sesión de Supabase con Clerk
export async function setupSupabaseAuth() {
  try {
    const token = await getSupabaseToken()
    
    if (token) {
      const { data, error } = await supabase.auth.setSession({
        access_token: token,
        refresh_token: token
      })
      
      if (error) {
        console.error('Error configurando sesión de Supabase:', error)
        return false
      }
      
      console.log('✅ Sesión de Supabase configurada correctamente')
      return true
    }
    
    return false
  } catch (error) {
    console.error('Error en setupSupabaseAuth:', error)
    return false
  }
} 