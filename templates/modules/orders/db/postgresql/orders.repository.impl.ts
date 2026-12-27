import { db } from "../../db/connection.js";
import { eq, and, sql, desc, inArray } from "drizzle-orm";
import { NodePgDatabase } from "drizzle-orm/node-postgres";
import { Paginated, TxContext } from "../../shared/index.js";
import {
  Order,
  OrderItem,
  OrderStatus,
  PaymentStatus,
  OrderQuery
} from "./orders.validation.js";
import { OrderRepository, CreateOrderData } from "./orders.repository.js";
import { orders, orderItems, OrderRow, OrderItemRow } from "./orders.schema.js";

function itemRowToDomain(row: OrderItemRow): OrderItem {
  return {
    productId: row.productId,
    variantId: row.variantId ?? undefined,
    name: row.name,
    sku: row.sku,
    priceMinor: row.priceMinor,
    quantity: row.quantity,
    subtotalMinor: row.subtotalMinor
  };
}

function rowToOrder(row: OrderRow, items: OrderItem[]): Order {
  return {
    id: row.id,
    orderNumber: row.orderNumber,
    status: row.status as OrderStatus,
    paymentStatus: row.paymentStatus as PaymentStatus,
    paymentMethod: row.paymentMethod,
    transactionId: row.transactionId || undefined,
    customer: row.customer,
    shippingAddress: row.shippingAddress,
    items,
    subtotalMinor: row.subtotalMinor,
    shippingMinor: row.shippingMinor,
    discountMinor: row.discountMinor,
    totalMinor: row.totalMinor,
    currency: row.currency,
    notes: row.notes || undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

export class PostgresOrderRepository implements OrderRepository {
  constructor(private readonly getDb: () => NodePgDatabase) {}

  private resolveClient(tx?: TxContext): NodePgDatabase {
    return (tx as NodePgDatabase) || this.getDb();
  }

  private async loadItemsForOrders(client: NodePgDatabase, orderIds: string[]): Promise<Map<string, OrderItem[]>> {
    const map = new Map<string, OrderItem[]>();
    if (orderIds.length === 0) return map;
    const rows = await client
      .select()
      .from(orderItems)
      .where(inArray(orderItems.orderId, orderIds));

    for (const row of rows) {
      const list = map.get(row.orderId) ?? [];
      list.push(itemRowToDomain(row));
      map.set(row.orderId, list);
    }
    return map;
  }

  async findMany(query: OrderQuery): Promise<Paginated<Order>> {
    const client = this.resolveClient();
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const offset = (page - 1) * limit;

    const conditions = [];
    if (query.customerEmail) conditions.push(sql`${orders.customer}->>'email' = ${query.customerEmail}`);
    if (query.status) {
      conditions.push(eq(orders.status, query.status));
    }
    if (query.paymentStatus) {
      conditions.push(eq(orders.paymentStatus, query.paymentStatus));
    }
    if (query.q) {
      conditions.push(
        sql`(${orders.orderNumber} ILIKE ${`%${query.q}%`} OR ${orders.customer}->>'email' ILIKE ${`%${query.q}%`} OR ${orders.customer}->>'name' ILIKE ${`%${query.q}%`})`
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [rows, totalResult] = await Promise.all([
      client.select().from(orders).where(whereClause).orderBy(desc(orders.createdAt)).limit(limit).offset(offset),
      client.select({ count: sql<number>`count(*)` }).from(orders).where(whereClause)
    ]);

    const itemsByOrder = await this.loadItemsForOrders(client, rows.map((r) => r.id));
    const total = Number(totalResult[0]?.count || 0);
    const totalPages = Math.ceil(total / limit) || 1;

    return {
      items: rows.map((row) => rowToOrder(row, itemsByOrder.get(row.id) ?? [])),
      page,
      limit,
      total,
      totalPages
    };
  }

  async findById(id: string, tx?: TxContext): Promise<Order | null> {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
    const client = this.resolveClient(tx);
    const rows = await client.select().from(orders).where(eq(orders.id, id)).limit(1);
    const row = rows[0];
    if (!row) return null;
    const itemsByOrder = await this.loadItemsForOrders(client, [row.id]);
    return rowToOrder(row, itemsByOrder.get(row.id) ?? []);
  }

  async findByOrderNumber(orderNumber: string, tx?: TxContext): Promise<Order | null> {
    const client = this.resolveClient(tx);
    const rows = await client.select().from(orders).where(eq(orders.orderNumber, orderNumber)).limit(1);
    const row = rows[0];
    if (!row) return null;
    const itemsByOrder = await this.loadItemsForOrders(client, [row.id]);
    return rowToOrder(row, itemsByOrder.get(row.id) ?? []);
  }

  async create(data: CreateOrderData, tx?: TxContext): Promise<Order> {
    const client = this.resolveClient(tx);
    const rows = await client
      .insert(orders)
      .values({
        orderNumber: data.orderNumber,
        status: data.status,
        paymentStatus: data.paymentStatus,
        paymentMethod: data.paymentMethod,
        customer: data.customer,
        shippingAddress: data.shippingAddress,
        subtotalMinor: data.subtotalMinor,
        shippingMinor: data.shippingMinor,
        discountMinor: data.discountMinor,
        totalMinor: data.totalMinor,
        currency: data.currency,
        notes: data.notes
      })
      .returning();

    const orderRow = rows[0]!;
    if (data.items.length > 0) {
      await client.insert(orderItems).values(
        data.items.map((item) => ({
          orderId: orderRow.id,
          productId: item.productId,
          variantId: item.variantId ?? null,
          name: item.name,
          sku: item.sku,
          priceMinor: item.priceMinor,
          quantity: item.quantity,
          subtotalMinor: item.subtotalMinor
        }))
      );
    }

    return rowToOrder(orderRow, data.items);
  }

  async updateStatus(id: string, status: OrderStatus, tx?: TxContext): Promise<Order | null> {
    const client = this.resolveClient(tx);
    const rows = await client
      .update(orders)
      .set({ status, updatedAt: new Date() })
      .where(eq(orders.id, id))
      .returning();

    const row = rows[0];
    if (!row) return null;
    const itemsByOrder = await this.loadItemsForOrders(client, [row.id]);
    return rowToOrder(row, itemsByOrder.get(row.id) ?? []);
  }

  async updatePaymentStatus(
    id: string,
    paymentStatus: PaymentStatus,
    transactionId?: string,
    tx?: TxContext
  ): Promise<Order | null> {
    const client = this.resolveClient(tx);
    const updateValues: Record<string, any> = {
      paymentStatus,
      updatedAt: new Date()
    };
    if (transactionId) {
      updateValues.transactionId = transactionId;
    }

    const rows = await client
      .update(orders)
      .set(updateValues)
      .where(eq(orders.id, id))
      .returning();

    const row = rows[0];
    if (!row) return null;
    const itemsByOrder = await this.loadItemsForOrders(client, [row.id]);
    return rowToOrder(row, itemsByOrder.get(row.id) ?? []);
  }
}

export const orderRepository = new PostgresOrderRepository(() => db);
