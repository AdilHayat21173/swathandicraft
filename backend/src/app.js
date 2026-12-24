import cors from "cors";
import express from "express";
import { RequestError } from "./errors.js";
import { storefrontRoutes } from "./routes.js";
import { createStorefront } from "./storefront.js";

export function createApp(supabase, origins) {
  const app = express();
  app.disable("x-powered-by");
  app.use(cors({ origin: origins }));
  app.use((request, response, next) => {
    response.set("Cache-Control", "no-store");
    next();
  });

  app.get("/health", (request, response) => response.json({ ok: true }));
  app.use("/api/storefront", storefrontRoutes(supabase, createStorefront(supabase)));
  app.use((request, response) => response.status(404).json({ error: "Page not found." }));

  app.use((error, request, response, next) => {
    if (response.headersSent) return next(error);
    if (error instanceof RequestError) return response.status(error.status).json({ error: error.message });
    if (error.type === "entity.too.large") return response.status(413).json({ error: "This draft is too large." });
    if (error.type === "entity.parse.failed") return response.status(400).json({ error: "Send a valid JSON object." });
    console.error(error.message);
    response.status(500).json({ error: "Storefront service is temporarily unavailable." });
  });
  return app;
}
