import express from "express";
import 'dotenv/config';
import mongoose from "mongoose";
import ViteExpress from "vite-express";
import { registerSnippetRoutes } from "./api/SnippetAPI.js";
import { registerSettingsRoutes } from "./api/SettingsAPI.js";
import { requireAuth } from "./middleware/auth.js";

const app = express();
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/myViteAppDB";
const PORT = Number(process.env.PORT) || 3000;

mongoose.connect(MONGODB_URI)
  .then(() => console.log("Connected to MongoDB"))
  .catch((err) => console.error("MongoDB connection error:", err));

// In production, tell vite-express where the built client lives so it doesn't
// need Vite (a dev dependency) at runtime.
if (process.env.NODE_ENV === "production") {
  ViteExpress.config({
    inlineViteConfig: { root: "client", base: "/", build: { outDir: "dist" } },
  });
}

// Register all API routes
// Lets the client check whether the signed-in account is allowed (403 if not).
app.get("/api/me", requireAuth, (req, res) => {
  res.json({ uid: req.userId, email: req.userEmail });
});
registerSettingsRoutes(app);
registerSnippetRoutes(app);

ViteExpress.listen(app, PORT, () =>
  console.log(`Server is listening on port ${PORT}...`),
);