const express = require("express");
// import middleware from "../middlewares/auth.middleware.js";
const optimisation = require("../controllers/optimisation");
const authenticateToken = require("../middlewares/authenticateToken.middleware");
const allowIfLoggedin = require("../middlewares/allowedIfLoggedin.middleware");
const router = express.Router();

router.post("/post", authenticateToken, allowIfLoggedin, optimisation);

module.exports = router;
