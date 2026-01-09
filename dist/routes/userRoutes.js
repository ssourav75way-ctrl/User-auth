import express from "express";
import { prisma } from "../db.js";
import { UserSigninSchema, UserSignupSchema } from "../types.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { authMiddleware } from "../middleware/middleware.js";
import { ChangePasswordSchema } from "../types.js";
import { sendEmail } from "../email/email.js";
export const Userhandler = express();
function generateAccessToken(userId) {
    return jwt.sign({ userId }, process.env.JWT_SECRET);
}
function generateRefreshToken(userId) {
    return jwt.sign({ userId }, process.env.REFRESH_TOKEN);
}
Userhandler.post("/signup", async (req, res) => {
    const body = req.body;
    const safeBody = UserSignupSchema.safeParse(body);
    if (!safeBody.success) {
        return res.status(400).json("Inputs are invalid");
    }
    const userData = safeBody.data;
    try {
        const existingUser = await prisma.user.findFirst({
            where: {
                email: userData.email,
            },
        });
        if (existingUser) {
            return res.status(400).json("User Already exists");
        }
        const hashedPass = await bcrypt.hash(userData.password, 10);
        const newUser = await prisma.user.create({
            data: {
                email: userData.email,
                password: hashedPass,
            },
        });
        const accessToken = generateAccessToken(newUser.id);
        const refreshToken = generateRefreshToken(newUser.id);
        await prisma.user.update({
            where: {
                id: newUser.id,
            },
            data: {
                refreshToken,
                refreshTokenExpiry: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            },
        });
        return res
            .status(201)
            .json({
            id: newUser.id,
            accessToken: accessToken,
            refreshToken: refreshToken,
        });
    }
    catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Server error" });
    }
});
Userhandler.post("/signin", async (req, res) => {
    const body = req.body;
    const validData = UserSigninSchema.safeParse(body);
    if (!validData.success) {
        return res.status(500).json("input are invalid");
    }
    const userData = validData.data;
    const isMatch = await bcrypt.compare(userData.password, userData.password);
    try {
        const existinguser = await prisma.user.findUnique({
            where: {
                email: userData.email,
            },
        });
        if (!existinguser) {
            return res.status(400).json({ message: "Invalid email or password" });
        }
        const isMatch = await bcrypt.compare(userData.password, existinguser.password);
        if (!isMatch) {
            return res.status(400).json({ message: "Invalid email or password" });
        }
        const accessToken = generateAccessToken(existinguser.id);
        const refreshToken = generateRefreshToken(existinguser.id);
        await prisma.user.update({
            where: {
                email: existinguser.email,
            },
            data: {
                refreshToken: refreshToken,
                refreshTokenExpiry: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            },
        });
        return res.status(201).json({ accessToken, refreshToken });
    }
    catch (error) {
        console.log(error);
        return res.status(500).json({ message: "Server error" });
    }
});
Userhandler.get("/:id", authMiddleware, async (req, res) => {
    const id = req.params.id;
    try {
        const user = await prisma.user.findFirst({
            where: {
                id: id,
            }
        });
        return res.status(201).json(user);
    }
    catch (e) {
        console.log(e);
    }
});
Userhandler.get("/", authMiddleware, async (req, res) => {
    try {
        const users = await prisma.user.findMany({
            select: {
                id: true,
                email: true,
                createdAt: true,
            },
        });
        return res.status(200).json(users);
    }
    catch (error) {
        return res.status(404).json("Error getting the  users");
    }
});
Userhandler.post("/forgetPassword", async (req, res) => {
    const body = req.body;
    const { email } = body;
    console.log(email);
    try {
        const user = await prisma.user.findFirst({
            where: {
                email: email
            }
        });
        console.log(user);
        if (!user) {
            return res.status(400).json("there is no account with this mail");
        }
        const resetToken = jwt.sign(user.id, process.env.RESET_TOKEN);
        await prisma.user.update({
            where: {
                email: email
            },
            data: {
                resetToken,
                resetTokenExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000)
            }
        });
        const resetLink = `https://localhost:5173/reset-password/${resetToken}`;
        await sendEmail(email, "Reset your password", `<p>Click <a href="${resetLink}">here</a> to reset your password.</p>`);
        res.json({ message: "Reset email sent" });
    }
    catch (e) {
        console.log(e);
        return res.json("No account with this email");
    }
});
Userhandler.post("/changePassword", authMiddleware, async (req, res) => {
    const userId = req.user?.id;
    const body = req.body;
    const parsed = ChangePasswordSchema.safeParse(body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input" });
    }
    const { oldPassword, newPassword } = parsed.data;
    try {
        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        const isOldPasswordCorrect = await bcrypt.compare(oldPassword, user.password);
        if (!isOldPasswordCorrect) {
            return res.status(400).json({ message: "Old password is incorrect" });
        }
        const hashedNewPassword = await bcrypt.hash(newPassword, 10);
        await prisma.user.update({
            where: { id: userId },
            data: { password: hashedNewPassword },
        });
        return res.status(200).json({ message: "Password changed successfully" });
    }
    catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Server error" });
    }
});
/*
{
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI0MzQ3M2NkZC00MGQ0LTQ3ZmItYmMwYi1lYzlmYmY1YmJhYjEiLCJpYXQiOjE3Njc5NjIyODV9.In6Q04MN1yUuHZxzr5T-MC7RbGDfZYaJpOTSY2K5aME",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI0MzQ3M2NkZC00MGQ0LTQ3ZmItYmMwYi1lYzlmYmY1YmJhYjEiLCJpYXQiOjE3Njc5NjIyODV9.O8-6unx1qSL9j1wgdPCpSlfc4R4QFeZiV8w7-kvoF-Q"
}*/ 
//# sourceMappingURL=userRoutes.js.map