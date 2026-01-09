import { z } from "zod";
export const UserSignupSchema = z.object({
    email: z.string(),
    password: z.string(),
});
export const UserSigninSchema = z.object({
    email: z.string(),
    password: z.string(),
});
export const ChangePasswordSchema = z.object({
    oldPassword: z.string().min(6, "Old password is required"),
    newPassword: z.string().min(6, "New password must be at least 6 characters"),
});
//# sourceMappingURL=types.js.map