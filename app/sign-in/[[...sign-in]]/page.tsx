import { SignIn } from "@clerk/nextjs"

export default function SignInPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <h2 className="mt-6 text-3xl font-extrabold text-gray-900">
            La Hornera Admin
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            Accede al panel de administración
          </p>
        </div>
<<<<<<< HEAD
        <SignIn
          path="/sign-in"
          routing="path"
          signUpUrl="/sign-up"
          fallbackRedirectUrl="/"
          appearance={{
            elements: {
              rootBox: "mx-auto",
              card: "shadow-lg",
            },
          }}
        />
        <div className="mt-6 max-w-md space-y-3 px-2 text-xs leading-relaxed text-gray-600">
          <p>
            Usá el <strong>correo completo</strong> y la contraseña de la cuenta en Clerk (misma que en{" "}
            <span className="whitespace-nowrap">Clerk Dashboard → Users</span>).
          </p>
          <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-950">
            <span className="font-semibold">Si aparece &quot;Identifier is invalid&quot;:</span> (1) Sin espacios antes/después
            del email. (2) En Clerk → <strong>User &amp; authentication</strong> → <strong>Identifiers</strong>,
            asegurate de que <strong>Email address</strong> esté habilitado para iniciar sesión (no solo Username).
            (3) Si el usuario se creó solo con <em>username</em>, probá en el mismo campo el usuario sin @ (ej.{" "}
            <code className="rounded bg-amber-100 px-1">info.farotech</code>) o revisá en Users → usuario → qué
            identificador muestra Clerk. (4) Probá &quot;Forgot password&quot; para resetear.
          </p>
          <p>
            Si el usuario solo existe en Supabase, no podés entrar: tiene que existir en Clerk.
          </p>
        </div>
=======
        <SignIn 
          appearance={{
            elements: {
              rootBox: "mx-auto",
              card: "shadow-lg"
            }
          }}
        />
>>>>>>> d85d6698c78529d3fde2962968c0fe83475ca194
      </div>
    </div>
  )
} 