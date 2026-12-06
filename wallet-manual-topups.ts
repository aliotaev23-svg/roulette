import { createInsertSchema } from "drizzle-zod";
import { sql } from "drizzle-orm";
import {
  index,
  integer,
  pgEnum,
  pgTable,
  serial,
  uniqueIndex,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { z } from "zod/v4";

export const walletTopUpStatusEnum = pgEnum("wallet_top_up_status", [
  "awaiting_payment",
  "pending",
  "approved",
  "rejected",
]);

export const walletManualTopUpsTable = pgTable(
  "wallet_manual_top_ups",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull(),
    userEmail: text("user_email").notNull(),
    amountMinor: integer("amount_minor").notNull(),
    paymentCode: text("payment_code")
      .notNull()
      .default(
        sql`'CROKODIL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))`,
      ),
    paymentReference: text("payment_reference"),
    receiptObjectPath: text("receipt_object_path"),
    receiptFileName: text("receipt_file_name"),
    receiptContentType: text("receipt_content_type"),
    receiptSizeBytes: integer("receipt_size_bytes"),
    status: walletTopUpStatusEnum("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedBy: text("reviewed_by"),
  },
  (table) => [
    uniqueIndex("wallet_manual_top_ups_payment_code_unique").on(
      table.paymentCode,
    ),
    index("wallet_manual_top_ups_user_created_idx").on(
      table.userId,
      table.createdAt,
    ),
    index("wallet_manual_top_ups_status_created_idx").on(
      table.status,
      table.createdAt,
    ),
  ],
);

export const walletPaymentSettingsTable = pgTable("wallet_payment_settings", {
  id: serial("id").primaryKey(),
  paymentInstructions: text("payment_instructions").notNull().default(""),
  updatedBy: text("updated_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const insertWalletManualTopUpSchema = createInsertSchema(
  walletManualTopUpsTable,
).omit({ id: true, createdAt: true, reviewedAt: true, reviewedBy: true });

export type InsertWalletManualTopUp = z.infer<
  typeof insertWalletManualTopUpSchema
>;
export type WalletManualTopUp =
  typeof walletManualTopUpsTable.$inferSelect;
export type WalletPaymentSettings =
  typeof walletPaymentSettingsTable.$inferSelect;
