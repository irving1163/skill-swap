import { z } from "zod";

export const emailSchema = z.string().trim().email("Enter a valid email address.");
export const passwordSchema = z.string()
  .min(8, "Use at least 8 characters.")
  .regex(/[A-Za-z]/, "Include at least one letter.")
  .regex(/[0-9]/, "Include at least one number.");

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  email: emailSchema,
  password: passwordSchema,
  agree: z.literal(true, { error: "Please accept the community guidelines." }),
});

export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password.") });

export function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) { const k = String(i.path[0] ?? "form"); if (!out[k]) out[k] = i.message; }
  return out;
}
