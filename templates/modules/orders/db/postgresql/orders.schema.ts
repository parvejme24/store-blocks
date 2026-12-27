import { pgTable, uuid, text, integer, varchar, timestamp, jsonb } from "drizzle-orm/pg-core";
import { OrderCustomer, OrderShippingAddress } from "./orders.validation.js";

export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderNumber: text("order_number").notNull().unique(),
  status: text("status").notNull().default("pending"),
  paymentStatus: text("payment_status").notNull().default("unpaid"),
  paymentMethod: text("payment_method").notNull(),
  transactionId: text("transaction_id"),
  customer: jsonb("customer").$type<OrderCustomer>().notNull(),
  shippingAddress: jsonb("shipping_address").$type<OrderShippingAddress>().notNull(),
  subtotalMinor: integer("subtotal_minor").notNull(),
  shippingMinor: integer("shipping_minor").notNull().default(0),
  discountMinor: integer("discount_minor").notNull().default(0),
  totalMinor: integer("total_minor").notNull(),
  currency: varchar("currency", { length: 3 }).notNull().default("BDT"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});

export const orderItems = pgTable("order_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  productId: text("product_id").notNull(),
  variantId: text("variant_id"),
  name: text("name").notNull(),
  sku: text("sku").notNull(),
  priceMinor: integer("price_minor").notNull(),
  quantity: integer("quantity").notNull(),
  subtotalMinor: integer("subtotal_minor").notNull()
});

export type OrderRow = typeof orders.$inferSelect;
export type InsertOrderRow = typeof orders.$inferInsert;
export type OrderItemRow = typeof orderItems.$inferSelect;
export type InsertOrderItemRow = typeof orderItems.$inferInsert;
