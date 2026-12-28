import { z } from "zod";

import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "./config";

const email = z
  .string({ error: "Enter your email address." })
  .trim()
  .toLowerCase()
  .min(1, "Enter your email address.")
  .max(254, "That email address is too long.")
  .pipe(z.email("Enter an email address like you@yourcompany.com."));

export const signInSchema = z.object({
  email,
  // Sign-in only checks presence: length rules belong to sign-up, and a hint would help guessers.
  password: z.string({ error: "Enter your password." }).min(1, "Enter your password.").max(PASSWORD_MAX_LENGTH, "Enter your password."),
});

export const signUpSchema = z
  .object({
    name: z
      .string({ error: "Enter your name." })
      .trim()
      .min(2, "Enter your name, at least 2 characters.")
      .max(60, "Keep your name under 60 characters."),
    email,
    password: z
      .string({ error: "Choose a password." })
      .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
      .max(PASSWORD_MAX_LENGTH, `Use at most ${PASSWORD_MAX_LENGTH} characters.`),
  })
  .refine((input) => {
    const localPart = input.email.split("@")[0] ?? "";
    // Only meaningful names: a two-letter address part would reject almost every password.
    return localPart.length < 4 || !input.password.toLowerCase().includes(localPart);
  }, {
    path: ["password"],
    message: "Pick a password that does not contain your email name.",
  });
