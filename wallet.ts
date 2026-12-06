import { getAuth } from "@clerk/express";
import { randomInt } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { Router, type IRouter, type RequestHandler } from "express";
import { db, walletAccountsTable } from "@workspace/db";
import {
  GetWalletBalanceResponse,
  PurchaseWalletTicketsBody,
  PurchaseWalletTicketsResponse,
  RedeemWalletPromoCodeBody,
  RedeemWalletPromoCodeResponse,
  SpinWalletTicketsBody,
  SpinWalletTicketsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();
const ticketPriceMinor = 500;
const promoCode = "SHEROZJAN";

const spinOutcomes = [
  { winnerType: "miss", weight: 999_900 },
  { winnerType: "ticket", weight: 30 },
  { winnerType: "diamonds_25", weight: 20 },
  { winnerType: "diamonds_100", weight: 10 },
  { winnerType: "diamonds_300", weight: 10 },
  { winnerType: "diamonds_500", weight: 10 },
  { winnerType: "diamonds_1000", weight: 5 },
  { winnerType: "diamonds_2000", weight: 5 },
  { winnerType: "diamonds_5000", weight: 5 },
  { winnerType: "account", weight: 5 },
] as const;

function chooseSpinOutcome() {
  let roll = randomInt(1_000_000);
  for (const outcome of spinOutcomes) {
    roll -= outcome.weight;
    if (roll < 0) return outcome.winnerType;
  }
  return "miss";
}

const requireAuth: RequestHandler = (req, res, next) => {
  if (!getAuth(req).userId) {
    res.status(401).json({ error: "Войдите в аккаунт, чтобы открыть баланс" });
    return;
  }

  next();
};

router.get(
  "/wallet/balance",
  requireAuth,
  async (req, res): Promise<void> => {
    const userId = getAuth(req).userId;
    if (!userId) {
      res.status(401).json({ error: "Требуется вход в аккаунт" });
      return;
    }

    await db
      .insert(walletAccountsTable)
      .values({ userId })
      .onConflictDoNothing();

    const [wallet] = await db
      .select()
      .from(walletAccountsTable)
      .where(eq(walletAccountsTable.userId, userId))
      .limit(1);

    if (!wallet) {
      res.status(500).json({ error: "Не удалось загрузить баланс" });
      return;
    }

    const response = GetWalletBalanceResponse.parse({
      balanceTjs: wallet.balanceTjs,
      currency: "TJS",
      ticketBalance: wallet.ticketBalance,
      promoRedeemed: wallet.promoRedeemed,
    });
    res.json(response);
  },
);

router.post(
  "/wallet/tickets/purchase",
  requireAuth,
  async (req, res): Promise<void> => {
    const parsed = PurchaseWalletTicketsBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    const userId = getAuth(req).userId;
    if (!userId) {
      res.status(401).json({ error: "Требуется вход в аккаунт" });
      return;
    }

    const quantity = parsed.data.quantity;
    const chargedMinor = quantity * ticketPriceMinor;
    const chargedTjs = (chargedMinor / 100).toFixed(2);

    await db
      .insert(walletAccountsTable)
      .values({ userId })
      .onConflictDoNothing();

    const result = await db.transaction(async (tx) => {
      const [wallet] = await tx
        .select()
        .from(walletAccountsTable)
        .where(eq(walletAccountsTable.userId, userId))
        .for("update")
        .limit(1);

      if (!wallet) return { kind: "missing" as const };
      if (Number(wallet.balanceTjs) < chargedMinor / 100) {
        return { kind: "insufficient" as const };
      }

      const [updatedWallet] = await tx
        .update(walletAccountsTable)
        .set({
          balanceTjs: sql`${walletAccountsTable.balanceTjs} - ${chargedTjs}::numeric`,
          ticketBalance: sql`${walletAccountsTable.ticketBalance} + ${quantity}`,
          updatedAt: new Date(),
        })
        .where(eq(walletAccountsTable.userId, userId))
        .returning();

      return updatedWallet
        ? { kind: "purchased" as const, wallet: updatedWallet }
        : { kind: "missing" as const };
    });

    if (result.kind === "insufficient") {
      res.status(409).json({ error: "Недостаточно сомони для покупки" });
      return;
    }
    if (result.kind === "missing") {
      res.status(500).json({ error: "Не удалось обновить баланс" });
      return;
    }

    res.json(
      PurchaseWalletTicketsResponse.parse({
        balanceTjs: result.wallet.balanceTjs,
        ticketBalance: result.wallet.ticketBalance,
        quantity,
        chargedTjs,
      }),
    );
  },
);

router.post(
  "/wallet/tickets/spin",
  requireAuth,
  async (req, res): Promise<void> => {
    const parsed = SpinWalletTicketsBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    const userId = getAuth(req).userId;
    if (!userId) {
      res.status(401).json({ error: "Требуется вход в аккаунт" });
      return;
    }

    const winnerType = chooseSpinOutcome();
    await db
      .insert(walletAccountsTable)
      .values({ userId })
      .onConflictDoNothing();

    const result = await db.transaction(async (tx) => {
      const [wallet] = await tx
        .select()
        .from(walletAccountsTable)
        .where(eq(walletAccountsTable.userId, userId))
        .for("update")
        .limit(1);

      if (!wallet) return { kind: "missing" as const };
      if (wallet.ticketBalance < parsed.data.ticketCount) {
        return { kind: "insufficient" as const };
      }

      const newTicketBalance =
        wallet.ticketBalance -
        parsed.data.ticketCount +
        (winnerType === "ticket" ? 1 : 0);
      const [updatedWallet] = await tx
        .update(walletAccountsTable)
        .set({
          ticketBalance: newTicketBalance,
          updatedAt: new Date(),
        })
        .where(eq(walletAccountsTable.userId, userId))
        .returning();

      return updatedWallet
        ? { kind: "spun" as const, ticketBalance: updatedWallet.ticketBalance }
        : { kind: "missing" as const };
    });

    if (result.kind === "insufficient") {
      res.status(409).json({ error: "Недостаточно билетов" });
      return;
    }
    if (result.kind === "missing") {
      res.status(500).json({ error: "Не удалось обновить баланс билетов" });
      return;
    }

    res.json(
      SpinWalletTicketsResponse.parse({
        ticketBalance: result.ticketBalance,
        winnerType,
      }),
    );
  },
);

router.post(
  "/wallet/promo/redeem",
  requireAuth,
  async (req, res): Promise<void> => {
    const parsed = RedeemWalletPromoCodeBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    if (parsed.data.code.trim().toUpperCase() !== promoCode) {
      res.status(400).json({ error: "Промокод не найден" });
      return;
    }

    const userId = getAuth(req).userId;
    if (!userId) {
      res.status(401).json({ error: "Требуется вход в аккаунт" });
      return;
    }

    await db
      .insert(walletAccountsTable)
      .values({ userId })
      .onConflictDoNothing();

    const result = await db.transaction(async (tx) => {
      const [wallet] = await tx
        .select()
        .from(walletAccountsTable)
        .where(eq(walletAccountsTable.userId, userId))
        .for("update")
        .limit(1);

      if (!wallet) return { kind: "missing" as const };
      if (wallet.promoRedeemed) return { kind: "already-redeemed" as const };

      const [updatedWallet] = await tx
        .update(walletAccountsTable)
        .set({
          ticketBalance: sql`${walletAccountsTable.ticketBalance} + 5`,
          promoRedeemed: true,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(walletAccountsTable.userId, userId),
            eq(walletAccountsTable.promoRedeemed, false),
          ),
        )
        .returning();

      return updatedWallet
        ? {
            kind: "redeemed" as const,
            ticketBalance: updatedWallet.ticketBalance,
          }
        : { kind: "already-redeemed" as const };
    });

    if (result.kind === "already-redeemed") {
      res.status(409).json({ error: "Промокод уже использован" });
      return;
    }
    if (result.kind === "missing") {
      res.status(500).json({ error: "Не удалось обновить баланс билетов" });
      return;
    }

    res.json(
      RedeemWalletPromoCodeResponse.parse({
        ticketBalance: result.ticketBalance,
        promoRedeemed: true,
      }),
    );
  },
);

export default router;
