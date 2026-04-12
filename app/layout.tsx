import type { Metadata } from 'next'
import { GeistSans } from 'geist/font/sans'
import { GeistMono } from 'geist/font/mono'
import './globals.css'
import { ClerkProvider } from '@clerk/nextjs'

export const metadata: Metadata = {
  title: 'La Hornera Admin',
  description: 'Panel de administración para el catálogo de La Hornera',
  generator: 'v0.dev',
  icons: {
    icon: '/logo.png',
    shortcut: '/logo.png',
    apple: '/logo.png',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es">
      <head>
        <style>{`
html {
  font-family: ${GeistSans.style.fontFamily};
  --font-sans: ${GeistSans.variable};
  --font-mono: ${GeistMono.variable};
}
        `}</style>
      </head>
      <body>
<<<<<<< HEAD
        <ClerkProvider
          signInUrl="/sign-in"
          signUpUrl="/sign-up"
        >
=======
        <ClerkProvider>
>>>>>>> d85d6698c78529d3fde2962968c0fe83475ca194
          {children}
        </ClerkProvider>
      </body>
    </html>
  )
}
