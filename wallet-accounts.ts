import { createInsertSchema } from "drizzle-zod";
import {
  boolean,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { z } from "zod/v4";

export const walletAccountsTable = pgTable("wallet_accounts", {
  userId: text("user_id").primaryKey(),
  balanceTjs: numeric("balance_tjs", { precision: 12, scale: 2 })
    .notNull()
    .default("0.00"),
  ticketBalance: integer("ticket_balance").notNull().default(0),
  promoRedeemed: boolean("promo_redeemed").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const insertWalletAccountSchema = createInsertSchema(walletAccountsTable)
  .omit({ createdAt: true, updatedAt: true });

export type InsertWalletAccount = z.infer<typeof insertWalletAccountSchema>;
export type WalletAccount = typeof walletAccountsTable.$inferSelect;
