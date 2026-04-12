import { NextRequest, NextResponse } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, username, password } = body;

    if (!email) {
      return NextResponse.json(
        { error: "Email es requerido para actualizar el usuario" },
        { status: 400 }
      );
    }

    const client = await clerkClient();
    const users = await client.users.getUserList({
      emailAddress: [email],
    });

    if (!users.data || users.data.length === 0) {
      return NextResponse.json(
        { error: "Usuario no encontrado en Clerk" },
        { status: 404 }
      );
    }

    const clerkUserId = users.data[0].id;
    const updateData: { username?: string; password?: string } = {};
    if (username) updateData.username = username;
    if (password) updateData.password = password;

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({
        success: true,
        message: "No hay cambios para actualizar",
        userId: clerkUserId,
      });
    }

    const updatedUser = await client.users.updateUser(clerkUserId, updateData);

    return NextResponse.json({
      success: true,
      userId: updatedUser.id,
      email: updatedUser.emailAddresses[0]?.emailAddress,
      username: updatedUser.username,
    });
  } catch (error: unknown) {
    console.error("Error actualizando usuario en Clerk:", error);
    const err = error as { errors?: { message?: string }[] };
    if (err.errors && err.errors.length > 0) {
      return NextResponse.json(
        { error: err.errors[0].message || "Error al actualizar usuario en Clerk" },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Error al actualizar usuario en Clerk" },
      { status: 500 }
    );
  }
}
