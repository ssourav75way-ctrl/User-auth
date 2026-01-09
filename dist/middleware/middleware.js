import jwt from "jsonwebtoken";
import { prisma } from "../db.js";
export const authMiddleware = async (req, res, next) => {
    const accessToken = req.headers.authorization;
    const refreshTokenHeader = req.headers["x-refresh-token"];
    if (!accessToken || Array.isArray(accessToken)) {
        return res.status(401).json({ message: "Access token missing" });
    }
    if (!accessToken) {
        return res.status(401).json({ message: "Invalid access token format" });
    }
    try {
        const decoded = jwt.verify(accessToken, process.env.JWT_SECRET);
        req.user = { id: decoded.userId };
        return next();
    }
    catch (err) {
        if (!(err instanceof jwt.TokenExpiredError)) {
            return res.status(401).json({ message: "Invalid access token" });
        }
    }
    if (!refreshTokenHeader || Array.isArray(refreshTokenHeader)) {
        return res.status(401).json({ message: "Refresh token missing" });
    }
    const refreshToken = refreshTokenHeader;
    try {
        const decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN);
        const user = await prisma.user.findUnique({
            where: { id: decoded.userId }
        });
        if (!user ||
            user.refreshToken !== refreshToken ||
            !user.refreshTokenExpiry ||
            user.refreshTokenExpiry < new Date()) {
            return res.status(401).json({ message: "Refresh token invalid" });
        }
        const newAccessToken = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: "15m" });
        res.setHeader("x-access-token", newAccessToken);
        req.user = { id: user.id };
        next();
    }
    catch (err) {
        return res.status(401).json({ message: "Invalid refresh token" });
    }
};
//# sourceMappingURL=middleware.js.map