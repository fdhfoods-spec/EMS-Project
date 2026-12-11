import { z } from "zod";

export const selfProfileUpdateSchema = z
  .object({
    first_name: z
      .string()
      .trim()
      .min(1, "First name is required.")
      .max(80, "First name must be 80 characters or fewer.")
      .optional(),
    last_name: z
      .string()
      .trim()
      .min(1, "Last name is required.")
      .max(80, "Last name must be 80 characters or fewer.")
      .optional(),
    phone: z
      .string()
      .trim()
      .max(40, "Phone number must be 40 characters or fewer.")
      .optional(),
    location: z
      .string()
      .trim()
      .max(120, "Location must be 120 characters or fewer.")
      .optional(),
    bio: z
      .string()
      .trim()
      .max(1000, "Bio must be 1000 characters or fewer.")
      .optional(),
    avatar_url: z
      .string()
      .trim()
      .max(500, "Avatar URL is too long.")
      .refine(
        (value) => value === "" || /^https?:\/\//i.test(value),
        "Avatar URL must start with http:// or https://.",
      )
      .optional(),
  })
  .strict();

export type SelfProfileUpdateInput = z.infer<typeof selfProfileUpdateSchema>;

export interface SelfProfileRecord {
  id: string;
  employeeId: string | null;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  designation: string;
  department: string;
  location: string;
  bio: string;
  employmentStatus: string;
  accountStatus: string;
  avatarUrl: string;
  workMode: string;
  role: string;
}
