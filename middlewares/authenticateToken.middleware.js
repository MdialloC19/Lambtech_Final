const jwt = require("jsonwebtoken");
const User = require("../models/user.model");
const { isValidObjectId } = require("mongoose");

const authenticateToken = async (req, res, next) => {
    const authorization = req.headers.authorization;
    if (!authorization) return next();

    const match = /^Bearer ([^\s]+)$/i.exec(authorization);
    if (!match) return res.status(401).json({ error: "Invalid bearer token" });
    if (!process.env.JWT_SECRET) {
        return res.status(503).json({ error: "Authentication is not configured" });
    }

    let userId;
    try {
        const payload = jwt.verify(match[1], process.env.JWT_SECRET, {
            algorithms: ["HS256"],
        });
        // Login issues user.id; keep accepting the previous userId payload.
        userId = payload.user?.id || payload.userId;
        if (typeof payload.exp !== "number" || !isValidObjectId(userId)) {
            return res.status(401).json({ error: "Invalid bearer token" });
        }
    } catch {
        return res.status(401).json({ error: "Invalid or expired bearer token" });
    }

    try {
        const user = await User.findById(userId);
        if (!user || user.isDeleted) {
            return res.status(401).json({ error: "Invalid bearer token" });
        }
        res.locals.loggedInUser = user;
        return next();
    } catch (error) {
        return next(error);
    }
};

module.exports = authenticateToken;
