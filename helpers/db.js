const mongoose = require("mongoose");
const dotenv = require("dotenv");

dotenv.config({ path: ".env.development" });

const connectDB = async () => {
    if (!process.env.MONGO_URI) {
        throw new Error("MONGO_URI must be configured");
    }
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log(`MongoDB Connected`);
    } catch (error) {
        throw new Error("Database connection error");
    }
};

module.exports = connectDB;
