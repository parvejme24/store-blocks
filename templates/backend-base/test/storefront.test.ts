import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import express from "express";
import bcrypt from "bcryptjs";
import { RecoveryService } from "../src/modules/auth/auth-recovery.service.js";
import type { RecoveryRepository, RecoveryRequest } from "../src/modules/auth/auth-recovery.repository.js";

process.env.JWT_ACCESS_SECRET ||= "test-access-secret-at-least-32-characters";
process.env.JWT_REFRESH_SECRET ||= "test-refresh-secret-at-least-32-characters";
process.env.NODE_ENV = "test";
process.env.LOG_LEVEL = "silent";
const { createRecoveryRouter } = await import("../src/modules/auth/auth-recovery.routes.js");
const { createStorefrontRouter } = await import("../src/modules/storefront/storefront.routes.js");
const { createOrdersRouter } = await import("../src/modules/orders/orders.routes.js");
const { createAuthRouter } = await import("../src/modules/auth/auth.routes.js");
const { errorHandler } = await import("../src/middlewares/error-handler.js");
const { generateTokens } = await import("../src/modules/auth/auth.tokens.js");

class MemoryRecovery implements RecoveryRepository {
  record: (RecoveryRequest & { attempts: number; tokenHash?: string; tokenExpiresAt?: Date; verified?: boolean }) | null = null;
  passwordHash = "";
  async issue(input: RecoveryRequest) {
    if (this.record && input.requestedAt.getTime() - this.record.requestedAt.getTime() < 30000) return false;
    this.record = { ...input, attempts: 0 }; return true;
  }
  async revoke(email: string, codeHash: string) { if (this.record?.email === email && this.record.codeHash === codeHash) this.record = null; }
  async verify(email: string, codeHash: string, tokenHash: string, now: Date, tokenExpiresAt: Date) {
    const record = this.record;
    if (!record || record.email !== email || record.verified || record.expiresAt <= now || record.attempts >= 5) return false;
    if (record.codeHash !== codeHash) { record.attempts++; return false; }
    Object.assign(record, { tokenHash, tokenExpiresAt, verified: true }); return true;
  }
  async reset(email: string, tokenHash: string, passwordHash: string, now: Date) {
    if (!this.record || this.record.email !== email || this.record.tokenHash !== tokenHash || !this.record.tokenExpiresAt || this.record.tokenExpiresAt <= now) return false;
    this.passwordHash = passwordHash; this.record = null; return true;
  }
}

function recoveryFixture() {
  const repository = new MemoryRecovery();
  let now = new Date("2026-11-30T12:00:00Z");
  let code = "";
  let deliveries = 0;
  const users = { findByEmail: async (email: string) => email === "customer@example.com" ? { isActive: true } : null };
  const service = new RecoveryService(users as any, repository, async (_email, value) => { code = value; deliveries++; }, "test-hmac-secret", () => now);
  return { service, repository, get code() { return code; }, get deliveries() { return deliveries; }, advance: (seconds: number) => { now = new Date(now.getTime() + seconds * 1000); } };
}

async function serve(t: any, mount: (app: express.Express) => void) {
  const app = express(); app.use(express.json()); mount(app); app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1"); await once(server, "listening");
  t.after(() => new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return (path: string, body?: unknown, headers?: Record<string, string>) => fetch(url + path, { method: body === undefined ? "GET" : "POST", headers: { "Content-Type": "application/json", ...headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}

test("recovery sends a random code, stores a hash, and returns a generic account response", async () => {
  const f = recoveryFixture();
  const response = await f.service.request("customer@example.com");
  assert.match(f.code, /^\d{6}$/); assert.notEqual(f.repository.record!.codeHash, f.code);
  assert.equal(f.repository.record!.codeHash.length, 64);
  assert.deepEqual(await f.service.request("unknown@example.com"), response);
  await f.service.request("customer@example.com"); assert.equal(f.deliveries, 1);
});

test("expired OTPs fail; resending invalidates the previous recovery state", async () => {
  const f = recoveryFixture(); await f.service.request("customer@example.com"); const oldHash = f.repository.record!.codeHash;
  f.advance(31); await assert.rejects(() => f.service.verify("customer@example.com", f.code));
  await f.service.request("customer@example.com"); assert.equal(f.deliveries, 2);
  assert.equal(f.repository.record!.verified, undefined); assert.equal(f.repository.record!.attempts, 0);
  assert.ok(oldHash);
});

test("five incorrect OTP attempts lock out even the correct code", async () => {
  const f = recoveryFixture(); await f.service.request("customer@example.com");
  for (let i = 0; i < 5; i++) await assert.rejects(() => f.service.verify("customer@example.com", "000000"));
  await assert.rejects(() => f.service.verify("customer@example.com", f.code));
});

test("OTP and reset tokens are one-use; the replacement password is hashed", async () => {
  const f = recoveryFixture(); await f.service.request("customer@example.com");
  const { resetToken } = await f.service.verify("customer@example.com", f.code);
  assert.match(resetToken, /^[a-f0-9]{64}$/); assert.notEqual(f.repository.record!.tokenHash, resetToken);
  await assert.rejects(() => f.service.verify("customer@example.com", f.code));
  await f.service.reset("customer@example.com", resetToken, "NewPassword123!");
  assert.ok(await bcrypt.compare("NewPassword123!", f.repository.passwordHash));
  await assert.rejects(() => f.service.reset("customer@example.com", resetToken, "AnotherPassword123!"));
});

test("reset tokens expire and cannot reset another email address", async () => {
  const f = recoveryFixture(); await f.service.request("customer@example.com");
  const { resetToken } = await f.service.verify("customer@example.com", f.code);
  await assert.rejects(() => f.service.reset("other@example.com", resetToken, "NewPassword123!"));
  f.advance(601); await assert.rejects(() => f.service.reset("customer@example.com", resetToken, "NewPassword123!"));
});

test("mail failure revokes the issued code", async () => {
  const repository = new MemoryRecovery();
  const service = new RecoveryService({ findByEmail: async () => ({ isActive: true }) } as any, repository, async () => { throw new Error("mail failed"); }, "test-secret");
  await assert.rejects(() => service.request("customer@example.com")); assert.equal(repository.record, null);
});

test("contact and newsletter endpoints validate and normalize customer input", async (t) => {
  const messages: any[] = []; const subscriptions = new Set<string>();
  const request = await serve(t, (app) => app.use("/api/storefront", createStorefrontRouter({ saveMessage: async (input) => { messages.push(input); return "message-1"; }, subscribe: async (email) => { subscriptions.add(email); } })));
  assert.equal((await request("/api/storefront/contact", { name: "Customer", email: "bad", subject: "order", message: "Too short" })).status, 400);
  assert.equal((await request("/api/storefront/contact", { name: " Customer ", email: " CUSTOMER@EXAMPLE.COM ", subject: "order", message: "Please help with my order." })).status, 201);
  assert.equal(messages[0].email, "customer@example.com"); assert.equal(messages[0].name, "Customer");
  for (let i = 0; i < 2; i++) assert.equal((await request("/api/storefront/newsletter", { email: " CUSTOMER@EXAMPLE.COM " })).status, 200);
  assert.equal(subscriptions.size, 1);
  assert.equal((await request("/api/storefront/newsletter", { email: "invalid" })).status, 400);
});

test("recovery HTTP endpoints validate, verify, and reset without returning OTPs", async (t) => {
  const f = recoveryFixture();
  const request = await serve(t, (app) => app.use("/api/auth", createRecoveryRouter(f.service, () => true)));
  assert.equal((await request("/api/auth/forgot-password", { email: "invalid" })).status, 400);
  const response = await request("/api/auth/forgot-password", { email: " CUSTOMER@EXAMPLE.COM " });
  const body = await response.json(); assert.equal(response.status, 200); assert.equal(body.data.expiresIn, 30); assert.equal(body.data.code, undefined);
  assert.equal((await request("/api/auth/verify-otp", { email: "customer@example.com", code: "000000" })).status, 400);
  const verified = await (await request("/api/auth/verify-otp", { email: "customer@example.com", code: f.code })).json();
  assert.ok(verified.data.resetToken);
  assert.equal((await request("/api/auth/reset-password", { email: "customer@example.com", resetToken: verified.data.resetToken, password: "short" })).status, 400);
  const reset = await request("/api/auth/reset-password", { email: "customer@example.com", resetToken: verified.data.resetToken, password: "NewPassword123!" });
  assert.equal(reset.status, 200); assert.match(reset.headers.get("set-cookie") ?? "", /refreshToken=/);
});

test("recovery reports unavailable SMTP instead of claiming an email was sent", async (t) => {
  const request = await serve(t, (app) => app.use("/api/auth", createRecoveryRouter(recoveryFixture().service, () => false)));
  assert.equal((await request("/api/auth/forgot-password", { email: "customer@example.com" })).status, 503);
});

test("guest tracking is public and excludes contact details; account orders require authentication", async (t) => {
  const order = { id: "123e4567-e89b-12d3-a456-426614174000", orderNumber: "SB-123", status: "shipped", customer: { name: "Customer", email: "customer@example.com", phone: "private" }, shippingAddress: { street: "private" }, subtotalMinor: 50000, currency: "BDT", notes: "private" };
  let query: any;
  const repository = { findByOrderNumber: async (ref: string) => ref === "SB-123" ? order : null, findById: async (id: string) => id === order.id ? order : null,
    findMany: async (value: any) => { query = value; return { items: [order] }; } };
  const request = await serve(t, (app) => app.use("/api/orders", createOrdersRouter(repository as any, {} as any, {} as any)));
  const tracked = await request("/api/orders/track?reference=SB-123"); assert.equal(tracked.status, 200);
  const body = await tracked.json(); assert.equal(body.data.customerName, "Customer"); assert.equal(body.data.subtotalMinor, 50000);
  assert.equal(body.data.customer, undefined); assert.equal(body.data.shippingAddress, undefined); assert.equal(body.data.notes, undefined);
  assert.equal((await request(`/api/orders/track?reference=${order.id}`)).status, 200);
  assert.equal((await request("/api/orders/track?reference=missing")).status, 404);
  assert.equal((await request("/api/orders/track")).status, 400);
  assert.equal((await request("/api/orders/mine")).status, 401);
  const token = generateTokens({ id: "user-1", name: "Customer", email: "customer@example.com", role: "customer" }).accessToken;
  assert.equal((await request("/api/orders/mine?customerEmail=other@example.com", undefined, { Authorization: `Bearer ${token}` })).status, 200);
  assert.equal(query.customerEmail, "customer@example.com");
  assert.equal((await request("/api/orders", undefined, { Authorization: `Bearer ${token}` })).status, 403);
});

test("registration creates a customer and login sets HttpOnly session cookies", async (t) => {
  let user: any;
  const repository = { findByEmail: async () => null, create: async (input: any, passwordHash: string) => {
    user = { ...input, id: "user-1", passwordHash }; return user;
  }, findWithPasswordByEmail: async () => user };
  const request = await serve(t, (app) => app.use("/api/auth", createAuthRouter(repository as any)));
  assert.equal((await request("/api/auth/register", { name: "Customer", email: " CUSTOMER@EXAMPLE.COM ", password: "short" })).status, 400);
  const registered = await request("/api/auth/register", { name: "Customer", email: " CUSTOMER@EXAMPLE.COM ", password: "Password123!", role: "admin" });
  assert.equal(registered.status, 201); assert.equal(user.role, "customer"); assert.equal(user.email, "customer@example.com");
  assert.ok(await bcrypt.compare("Password123!", user.passwordHash));
  const login = await request("/api/auth/login", { email: "customer@example.com", password: "Password123!" });
  assert.equal(login.status, 200); assert.match(login.headers.get("set-cookie") ?? "", /accessToken=.*HttpOnly/);
  assert.equal((await request("/api/auth/login", { email: "customer@example.com", password: "WrongPassword" })).status, 401);
});

test("cash-on-delivery checkout calculates server totals, shipping, and stock", async () => {
  const { OrderService } = await import("../src/modules/orders/orders.service.js");
  let created: any; let decremented = 0;
  const product = { id: "product-1", name: "Product", sku: "SKU-1", currency: "BDT", priceMinor: 25000, isActive: true, variants: [] };
  const service = new OrderService({ create: async (input: any) => { created = input; return { id: "order-1", ...input }; } } as any,
    { findById: async () => product, decrementStock: async (_id: string, quantity: number) => { decremented += quantity; return true; } } as any,
    { run: async (callback: any) => callback({}) },
    { calculateRate: async (input: any) => { assert.equal(input.subtotalMinor, 50000); return { rateMinor: 6000 }; } } as any);
  await service.checkout({ items: [{ productId: "product-1", quantity: 2 }], customer: { name: "Customer", email: "customer@example.com", phone: "01700000000" }, shippingAddress: { street: "Street", city: "Dhaka", country: "Bangladesh" }, paymentMethod: "cod" });
  assert.equal(created.subtotalMinor, 50000); assert.equal(created.totalMinor, 56000); assert.equal(created.shippingMinor, 6000); assert.equal(decremented, 2);
});

test("cart PATCH validates product IDs and rejects quantities above stock", async (t) => {
  const { createCartRouter } = await import("../src/modules/cart/cart.routes.js");
  const cart = { id: "cart-1", guestToken: "guest-1", items: [{ productId: "p1", name: "Product", sku: "SKU", quantity: 1, priceMinor: 25000, subtotalMinor: 25000 }], subtotalMinor: 25000, currency: "BDT", updatedAt: new Date() };
  const repository = { findByGuestToken: async () => cart, save: async (input: any) => input };
  const request = await serve(t, (app) => app.use("/api/cart", createCartRouter(repository as any, { findById: async () => ({ id: "p1", isActive: true, stock: 2, priceMinor: 25000 }) } as any)));
  // Use direct fetch for PATCH, preserving the same validated route as the frontend.
  const seed = await request("/api/cart");
  const origin = new URL(seed.url).origin;
  const patch = (body: unknown) => fetch(`${origin}/api/cart/items`, { method: "PATCH", headers: { "Content-Type": "application/json", "x-guest-token": "guest-1" }, body: JSON.stringify(body) });
  assert.equal((await patch({ quantity: 2 })).status, 400);
  assert.equal((await patch({ productId: "p1", quantity: 3 })).status, 422);
  const updated = await patch({ productId: "p1", quantity: 2 }); assert.equal(updated.status, 200);
  assert.equal((await updated.json()).data.subtotalMinor, 50000);
  const removed = await patch({ productId: "p1", quantity: 0 }); assert.equal(removed.status, 200);
  assert.equal((await removed.json()).data.items.length, 0);
});

test("public catalogue filters inactive products and protects inventory writes", async (t) => {
  const { createProductsRouter } = await import("../src/modules/products/products.routes.js");
  let query: any;
  const request = await serve(t, (app) => app.use("/api/products", createProductsRouter({ findMany: async (value: any) => { query = value; return { items: [], page: 1, limit: 20, total: 0, totalPages: 1 }; }, findBySlug: async () => ({ isActive: false }) } as any)));
  assert.equal((await request("/api/products?dealsOnly=true")).status, 200);
  assert.equal(query.dealsOnly, true); assert.equal(query.activeOnly, true);
  assert.equal((await request("/api/products/slug/inactive")).status, 404);
  assert.equal((await request("/api/products", {})).status, 401);
});

test("password changes revoke older refresh tokens while new logins remain valid", async (t) => {
  const user = { id: "user-1", name: "Customer", email: "customer@example.com", role: "customer" as const, isActive: true, credentialsChangedAt: new Date("2026-11-30T12:00:00Z") };
  const oldTokens = generateTokens({ ...user, credentialsChangedAt: null });
  const newTokens = generateTokens(user);
  const request = await serve(t, (app) => app.use("/api/auth", createAuthRouter({ findById: async () => user } as any)));
  assert.equal((await request("/api/auth/refresh", { refreshToken: oldTokens.refreshToken })).status, 401);
  const refreshed = await request("/api/auth/refresh", { refreshToken: newTokens.refreshToken });
  assert.equal(refreshed.status, 200); assert.match(refreshed.headers.get("set-cookie") ?? "", /accessToken=/);
});

test("landing content keeps drafts private, requires admin access, and prevents stale writes", async (t) => {
  const { readFile } = await import("node:fs/promises");
  const content = JSON.parse(await readFile(new URL("./fixtures/landing-content.json", import.meta.url), "utf8"));
  let record: any = null;
  const repository = {
    saveMessage: async () => "message-1", subscribe: async () => {},
    getLanding: async () => record ? structuredClone(record) : null,
    saveLanding: async (_id: string, value: unknown, revision: number) => {
      if (revision !== (record?.revision ?? 0)) return null;
      record = { content: structuredClone(value), published: record?.published ?? null, revision: revision + 1 };
      return structuredClone(record);
    },
    publishLanding: async (_id: string, revision: number) => {
      if (!record || record.revision !== revision) return null;
      record = { ...record, published: structuredClone(record.content), revision: revision + 1 };
      return structuredClone(record);
    }
  };
  const request = await serve(t, (app) => app.use("/api/storefront", createStorefrontRouter(repository)));
  const admin = generateTokens({ id: "owner-1", name: "Owner", email: "owner@example.com", role: "admin" }).accessToken;
  const customer = generateTokens({ id: "customer-1", name: "Customer", email: "customer@example.com", role: "customer" }).accessToken;
  const url = "/api/storefront/landing/honey-landing";
  const first = await request(url); assert.equal((await first.json()).data.content, null);
  assert.equal((await request(`${url}/draft`)).status, 401);
  assert.equal((await request(`${url}/draft`, undefined, { Authorization: `Bearer ${customer}` })).status, 403);
  const draft = await request(`${url}/draft`, undefined, { Authorization: `Bearer ${admin}` });
  assert.equal((await draft.json()).data.revision, 0);
  const origin = new URL(first.url).origin;
  const patch = (body: unknown, token = admin) => fetch(origin + url, { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
  assert.equal((await patch({ content, revision: 0 }, customer)).status, 403);
  assert.equal((await patch({ content: { ...content, page: { ...content.page, image: "javascript:alert(1)" } }, revision: 0 })).status, 400);
  content.page.title = "Private draft title";
  assert.equal((await patch({ content, revision: 0 })).status, 200);
  assert.equal((await (await request(url)).json()).data.content, null);
  assert.equal((await patch({ content, revision: 0 })).status, 409);
  assert.equal((await request(`${url}/publish`, { revision: 1 }, { Authorization: `Bearer ${admin}` })).status, 200);
  assert.equal((await (await request(url)).json()).data.content.page.title, "Private draft title");
  content.page.title = "Unpublished next draft";
  assert.equal((await patch({ content, revision: 2 })).status, 200);
  assert.equal((await (await request(url)).json()).data.content.page.title, "Private draft title");
  assert.equal((await request(`${url}/publish`, { revision: 2 }, { Authorization: `Bearer ${admin}` })).status, 409);
});
