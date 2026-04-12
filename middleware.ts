import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'
<<<<<<< HEAD
import { NextResponse } from 'next/server'
=======
>>>>>>> d85d6698c78529d3fde2962968c0fe83475ca194

const isProtectedRoute = createRouteMatcher([
  '/dashboard(.*)',
])

export default clerkMiddleware(async (auth, req) => {
<<<<<<< HEAD
  // El panel vive en `/` (app/page.tsx), no existe ruta /dashboard — evita 404 tras login en Clerk
  const path = req.nextUrl.pathname
  if (path === '/dashboard' || path.startsWith('/dashboard/')) {
    return NextResponse.redirect(new URL('/', req.url))
  }

  if (isProtectedRoute(req)) {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.redirect(new URL('/sign-in', req.url))
=======
  if (isProtectedRoute(req)) {
    const { userId } = await auth()
    if (!userId) {
      return Response.redirect(new URL('/sign-in', req.url))
>>>>>>> d85d6698c78529d3fde2962968c0fe83475ca194
    }
  }
})

export const config = {
  matcher: [
    "/((?!.+\\.[\\w]+$|_next).*)",
    "/",
    "/(api|trpc)(.*)",
  ],
} 