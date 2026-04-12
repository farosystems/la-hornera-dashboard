import { NextRequest, NextResponse } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password, username, firstName, lastName } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email y contraseña son requeridos" },
        { status: 400 }
      );
    }

    const client = await clerkClient();
    const user = await client.users.createUser({
      emailAddress: [email],
      password,
      username: username || email.split("@")[0],
      firstName: firstName || "",
      lastName: lastName || "",
      skipPasswordChecks: false,
      skipPasswordRequirement: false,
    });

    return NextResponse.json({
      success: true,
      userId: user.id,
      email: user.emailAddresses[0]?.emailAddress,
      username: user.username,
    });
  } catch (error: unknown) {
    console.error("Error creando usuario en Clerk:", error);
    const err = error as { errors?: { message?: string }[] };
    if (err.errors && err.errors.length > 0) {
      const clerkError = err.errors[0];
      return NextResponse.json(
        { error: clerkError.message || "Error al crear usuario en Clerk" },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Error al crear usuario en Clerk" },
      { status: 500 }
    );
  }
}
