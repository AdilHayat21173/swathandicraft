import express, { Router } from "express";
import { dataOrThrow, RequestError } from "./errors.js";

function requireAdmin(supabase) {
  return async (request, response, next) => {
    const token = request.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) throw new RequestError(401, "Sign in to open the dashboard.");
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) throw new RequestError(401, "Your session expired. Sign in again.");
    const admin = dataOrThrow(await supabase.from("storefront_admins").select("user_id").eq("user_id", data.user.id).maybeSingle());
    if (!admin) throw new RequestError(403, "This account does not have storefront access.");
    next();
  };
}

export function requireObject(request, response, next) {
  if (!request.body || typeof request.body !== "object" || Array.isArray(request.body)) {
    throw new RequestError(400, "Send a valid JSON object.");
  }
  next();
}

export function storefrontRoutes(supabase, storefront) {
  const router = Router();
  const body = [express.json({ limit: "2mb" }), requireObject];

  router.get("/", async (request, response) => response.json(await storefront.published()));

  // Every /admin route below requires a signed-in, allowlisted user.
  router.use("/admin", requireAdmin(supabase));
  router.get("/admin", async (request, response) => response.json(await storefront.draft()));
  router.put("/admin", body, async (request, response) => response.json(await storefront.change("save", request.body)));
  router.post("/admin/publish", body, async (request, response) => response.json(await storefront.change("publish", request.body)));
  router.post("/admin/restore", body, async (request, response) => response.json(await storefront.change("restore", request.body)));
  router.post("/admin/initialize", body, async (request, response) => response.status(201).json(await storefront.change("initialize", request.body)));
  router.get("/admin/media", async (request, response) => response.json(await storefront.media()));
  router.post("/admin/media", body, async (request, response) => response.status(201).json(await storefront.registerMedia(request.body)));
  return router;
}
