// app/signup/action.ts
"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/session";

type SignupState =
  | { error?: string; values?: { orgName: string; email: string } }
  | undefined;

export async function signup(
  _prev: SignupState,
  formData: FormData
): Promise<SignupState> {
  // Set ALLOW_SIGNUP=false in Vercel to close sign ups without changing code
  if (process.env.ALLOW_SIGNUP === "false") {
    return { error: "Sign ups are closed right now." };
  }

  // Hidden field that real people never fill in. Bots usually do.
  if (String(formData.get("website") ?? "") !== "") {
    return { error: "Something went wrong. Please try again." };
  }

  const orgName = String(formData.get("orgName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const values = { orgName, email };

  if (orgName.length < 2 || orgName.length > 100) {
    return { error: "Enter your business name (2 to 100 characters).", values };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { error: "Enter a valid email address.", values };
  }
  if (password.length < 8) {
    return { error: "The password must be at least 8 characters.", values };
  }
  if (password.length > 72) {
    // bcrypt only reads the first 72 bytes, so longer ones would be silently cut
    return { error: "The password must be 72 characters or fewer.", values };
  }
  if (password !== confirm) {
    return { error: "The passwords do not match.", values };
  }

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) {
    return { error: "An account with this email already exists. Try logging in.", values };
  }

  const passwordHash = await bcrypt.hash(password, 12);

  let userId: string;
  let organizationId: string;
  try {
    // One nested create: the organization and its first user exist together or not at all
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        organization: { create: { name: orgName } },
      },
    });
    userId = user.id;
    organizationId = user.organizationId;
  } catch (e) {
    // Two people signing up with the same email at the same moment
    if ((e as { code?: string }).code === "P2002") {
      return { error: "An account with this email already exists. Try logging in.", values };
    }
    console.error("Signup failed", e);
    return { error: "Something went wrong creating your account. Please try again.", values };
  }

  await createSession(userId, organizationId);
  redirect("/"); // redirect throws, so it must stay outside the try block
}