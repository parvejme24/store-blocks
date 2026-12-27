import { z } from "zod";
import { requireAdmin } from "../auth/auth.middleware.js";
import { AppError } from "../../shared/errors.js";
import { landingContentSchema } from "./landing-content.schema.js";

/** Landing page templates whose content can be edited. Keep in sync with the frontend template registry. */
const LANDING_PAGE_IDS = [
  "honey-landing", "gur-bundle", "fashion-landing", "grocery-landing", "cosmetics-landing", "medicine-landing",
  "organic-landing", "dry-fruits-landing", "electronics-landing", "general-landing"
] as const;
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { validate } from "../../middlewares/validate.js";
import { storefrontRepository } from "./storefront.repository.impl.js";
import { contactMessageSchema, subscribeSchema } from "./storefront.validation.js";

export function createStorefrontRouter(repository = storefrontRepository): Router {
  const router = Router();
  const submissionLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 15, standardHeaders: true, legacyHeaders: false,
    message: { success: false, error: { code: "RATE_LIMITED", message: "Too many submissions. Please try again later." } } });
  router.post("/contact", submissionLimiter, validate({ body: contactMessageSchema }), async (req, res, next) => {
    try {
      const id = await repository.saveMessage(req.body);
      res.status(201).json({ success: true, data: { id, message: "Your message has been received." } });
    } catch (error) { next(error); }
  });
  router.post("/newsletter", submissionLimiter, validate({ body: subscribeSchema }), async (req, res, next) => {
    try {
      await repository.subscribe(req.body.email);
      res.json({ success: true, data: { message: "Thanks for subscribing." } });
    } catch (error) { next(error); }
  });
  const params = z.object({ id: z.enum(LANDING_PAGE_IDS) });
  const revision = z.number().int().nonnegative();
  router.get("/landing/:id", validate({ params }), async (req, res, next) => {
    try { const record = await repository.getLanding(String(req.params.id)); res.json({ success: true, data: { content: record?.published ?? null } }); }
    catch (error) { next(error); }
  });
  router.get("/landing/:id/draft", requireAdmin, validate({ params }), async (req, res, next) => {
    try { res.json({ success: true, data: await repository.getLanding(String(req.params.id)) ?? { content: null, published: null, revision: 0 } }); }
    catch (error) { next(error); }
  });
  const saveLandingHandler = async (req: any, res: any, next: any) => {
    try {
      const record = await repository.saveLanding(String(req.params.id), req.body.content, req.body.revision);
      if (!record) throw new AppError("CONTENT_CONFLICT", "This page was changed in another session. Reload before saving.", 409);
      res.json({ success: true, data: record });
    } catch (error) { next(error); }
  };
  router.patch("/landing/:id", requireAdmin, validate({ params, body: z.object({ content: landingContentSchema, revision }) }), saveLandingHandler);
  router.put("/landing/:id", requireAdmin, validate({ params, body: z.object({ content: landingContentSchema, revision }) }), saveLandingHandler);
  router.post("/landing/:id/publish", requireAdmin, validate({ params, body: z.object({ revision }) }), async (req, res, next) => {
    try {
      const record = await repository.publishLanding(String(req.params.id), req.body.revision);
      if (!record) throw new AppError("CONTENT_CONFLICT", "Save the latest draft before publishing.", 409);
      res.json({ success: true, data: record });
    } catch (error) { next(error); }
  });
  return router;
}
export const storefrontRouter = createStorefrontRouter();
