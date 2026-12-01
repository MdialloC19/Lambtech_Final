const express = require("express");
const http = require("http");
const bodyParser = require("body-parser");
const cors = require("cors");
const helmet = require("helmet");
const socketConfig = require("./config/socket.config");
const routes = require("./routes/index.routes");
const { Server: SocketServer } = require("socket.io");
// const socketMiddleware = require("./middlewares/socket.middleware.js");
const path = require("path");

// Middleware pour servir les fichiers statiques
const dotenv = require("dotenv");
dotenv.config();

const connectDB = require("./helpers/db");
const onConnection = require("./services/socket.services");
const app = express();
app.use("/images", express.static(path.join(__dirname, "images")));
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(helmet());
// app.use(authenticateToken);
app.use("/api/v1", routes);
// welcome message
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to the Node.js, Express and Socket.io API",
    });
});

app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.type === "entity.parse.failed" ? 400 : 500;
    return res.status(status).json({
        error: status === 400 ? "Invalid JSON body" : "Internal server error",
    });
});

const startServer = async () => {
    await connectDB();
    const server = http.createServer(app);
    const io = new SocketServer(server, socketConfig);
    io.on("connection", onConnection(io));
    const port = process.env.PORT || 4200;
    server.listen(port, () => console.log(`Server is running on port ${port}`));
    return server;
};

if (require.main === module) {
    startServer().catch(() => {
        console.error("Server startup failed. Check the database configuration.");
        process.exitCode = 1;
    });
}

module.exports = app;
module.exports.startServer = startServer;
