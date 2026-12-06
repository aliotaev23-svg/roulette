import { clerkClient, getAuth } from "@clerk/express";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { Router, type IRouter, type RequestHandler } from "express";
import {
  ApproveManualTopUpResponse,
  ApproveManualTopUpParams,
  CreateManualTopUpBody,
  CreateManualTopUpResponse,
  GetAdminManualTopUpReceiptParams,
  GetManualTopUpConfigResponse,
  ListAdminManualTopUpsResponse,
  ListManualTopUpsResponse,
  RejectManualTopUpParams,
  RejectManualTopUpResponse,
  RequestManualTopUpReceiptUploadUrlBody,
  RequestManualTopUpReceiptUploadUrlParams,
  RequestManualTopUpReceiptUploadUrlResponse,
  SubmitManualTopUpPaymentBody,
  SubmitManualTopUpPaymentParams,
  SubmitManualTopUpPaymentResponse,
  UpdateManualPaymentInstructionsBody,
  UpdateManualPaymentInstructionsResponse,
} from "@workspace/api-zod";
import {
  db,
  walletAccountsTable,
  walletManualTopUpsTable,
  walletPaymentSettingsTable,
} from "@workspace/db";
import { ObjectNotFoundError, ObjectStorageService } from "../lib/objectStorage";

const router: IRouter = Router();
const recipientPhone = "+992 98 731 51 33";
const maxReceiptBytes = 5 * 1024 * 1024;
const allowedReceiptTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
const objectStorageService = new ObjectStorageService();

const makePaymentCode = () =>
  `CROKODIL-${randomUUID().slice(0, 8).toUpperCase()}`;

const requireAuth: RequestHandler = (req, res, next) => {
  if (!getAuth(req).userId) {
    res.status(401).json({ error: "Войдите в аккаунт" });
    return;
  }
  next();
};

async function getAccountEmail(userId: string): Promise<string | null> {
  const user = await clerkClient.users.getUser(userId);
  const primary = user.emailAddresses.find(
    (email) => email.id === user.primaryEmailAddressId,
  );
  return (primary ?? user.emailAddresses[0])?.emailAddress ?? null;
}

async function isConfiguredAdmin(userId: string): Promise<boolean> {
  const configuredEmail = process.env.WALLET_ADMIN_EMAIL?.trim().toLowerCase();
  if (!configuredEmail) return false;

  const email = await getAccountEmail(userId);
  return email?.trim().toLowerCase() === configuredEmail;
}

const requireAdmin: RequestHandler = async (req, res, next) => {
  const userId = getAuth(req).userId;
  if (!userId) {
    res.status(401).json({ error: "Войдите в аккаунт" });
    return;
  }

  if (!process.env.WALLET_ADMIN_EMAIL?.trim()) {
    res.status(503).json({ error: "Администратор ещё не настроен" });
    return;
  }

  try {
    if (!(await isConfiguredAdmin(userId))) {
      res.status(403).json({ error: "Нет прав администратора" });
      return;
    }
    next();
  } catch (error) {
    req.log.error({ err: error }, "Failed to verify wallet administrator");
    res.status(503).json({ error: "Не удалось проверить права администратора" });
  }
};

router.get(
  "/wallet/manual-top-up-config",
  requireAuth,
  async (req, res): Promise<void> => {
    const userId = getAuth(req).userId;
    if (!userId) {
      res.status(401).json({ error: "Войдите в аккаунт" });
      return;
    }

    try {
      await db
        .insert(walletPaymentSettingsTable)
        .values({ id: 1 })
        .onConflictDoNothing();
      const [settings] = await db
        .select()
        .from(walletPaymentSettingsTable)
        .where(eq(walletPaymentSettingsTable.id, 1))
        .limit(1);
      if (!settings) {
        res.status(500).json({ error: "Не удалось загрузить настройки оплаты" });
        return;
      }

      const response = GetManualTopUpConfigResponse.parse({
        paymentInstructions: settings.paymentInstructions,
        isAdmin: await isConfiguredAdmin(userId),
        recipientPhone,
      });
      res.json(response);
    } catch (error) {
      req.log.error({ err: error }, "Failed to load manual top-up config");
      res.status(503).json({ error: "Не удалось загрузить настройки оплаты" });
    }
  },
);

router.get(
  "/wallet/manual-top-ups",
  requireAuth,
  async (req, res): Promise<void> => {
    const userId = getAuth(req).userId;
    if (!userId) {
      res.status(401).json({ error: "Войдите в аккаунт" });
      return;
    }

    const requests = await db
      .select()
      .from(walletManualTopUpsTable)
      .where(eq(walletManualTopUpsTable.userId, userId))
      .orderBy(desc(walletManualTopUpsTable.createdAt))
      .limit(30);
    res.json(
      ListManualTopUpsResponse.parse(
        requests.map((request) => ({
          ...request,
          receiptObjectPath: request.receiptObjectPath ?? null,
          receiptFileName: request.receiptFileName ?? null,
        })),
      ),
    );
  },
);

router.post(
  "/wallet/manual-top-ups",
  requireAuth,
  async (req, res): Promise<void> => {
    const parsed = CreateManualTopUpBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    if (
      !Number.isSafeInteger(parsed.data.amountMinor) ||
      parsed.data.amountMinor < 100 ||
      parsed.data.amountMinor > 10_000_000
    ) {
      res.status(400).json({ error: "Укажите сумму от 1 до 100000 сомони" });
      return;
    }

    const userId = getAuth(req).userId;
    if (!userId) {
      res.status(401).json({ error: "Войдите в аккаунт" });
      return;
    }

    try {
      const email = await getAccountEmail(userId);
      if (!email) {
        res.status(400).json({ error: "Добавьте email в свой аккаунт" });
        return;
      }

      let request:
        | (typeof walletManualTopUpsTable.$inferSelect)
        | undefined;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const [created] = await db
          .insert(walletManualTopUpsTable)
          .values({
            userId,
            userEmail: email,
            amountMinor: parsed.data.amountMinor,
            paymentCode: makePaymentCode(),
            status: "awaiting_payment",
          })
          .onConflictDoNothing({
            target: walletManualTopUpsTable.paymentCode,
          })
          .returning();
        if (created) {
          request = created;
          break;
        }
      }

      if (!request) {
        res.status(500).json({ error: "Не удалось создать запрос на пополнение" });
        return;
      }

      res.status(201).json(CreateManualTopUpResponse.parse(request));
    } catch (error) {
      req.log.error({ err: error }, "Failed to create manual top-up request");
      res.status(503).json({ error: "Не удалось создать запрос на пополнение" });
    }
  },
);

router.post(
  "/wallet/manual-top-ups/:id/receipt-upload-url",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = RequestManualTopUpReceiptUploadUrlParams.safeParse(req.params);
    const parsed = RequestManualTopUpReceiptUploadUrlBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    if (
      parsed.data.size > maxReceiptBytes ||
      !allowedReceiptTypes.has(parsed.data.contentType)
    ) {
      res.status(400).json({
        error: "Загрузите чек JPG, PNG, WebP или PDF размером до 5 МБ",
      });
      return;
    }

    const userId = getAuth(req).userId;
    if (!userId) {
      res.status(401).json({ error: "Войдите в аккаунт" });
      return;
    }

    const [existing] = await db
      .select({ id: walletManualTopUpsTable.id })
      .from(walletManualTopUpsTable)
      .where(
        and(
          eq(walletManualTopUpsTable.id, params.data.id),
          eq(walletManualTopUpsTable.userId, userId),
          eq(walletManualTopUpsTable.status, "awaiting_payment"),
        ),
      )
      .limit(1);
    if (!existing) {
      const [ownedRequest] = await db
        .select({ id: walletManualTopUpsTable.id })
        .from(walletManualTopUpsTable)
        .where(
          and(
            eq(walletManualTopUpsTable.id, params.data.id),
            eq(walletManualTopUpsTable.userId, userId),
          ),
        )
        .limit(1);
      res
        .status(ownedRequest ? 409 : 404)
        .json({
          error: ownedRequest
            ? "Этот запрос уже нельзя изменить"
            : "Запрос на пополнение не найден",
        });
      return;
    }

    const fileName = parsed.data.name
      .trim()
      .replace(/[\u0000-\u001f\u007f]/g, "")
      .slice(0, 200);
    if (!fileName) {
      res.status(400).json({ error: "Укажите имя файла чека" });
      return;
    }

    try {
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      const receiptObjectPath =
        objectStorageService.normalizeObjectEntityPath(uploadURL);
      if (!receiptObjectPath.startsWith("/objects/")) {
        throw new Error("Storage returned an invalid object path");
      }

      const [updated] = await db
        .update(walletManualTopUpsTable)
        .set({
          receiptObjectPath,
          receiptFileName: fileName,
          receiptContentType: parsed.data.contentType,
          receiptSizeBytes: parsed.data.size,
        })
        .where(
          and(
            eq(walletManualTopUpsTable.id, params.data.id),
            eq(walletManualTopUpsTable.userId, userId),
            eq(walletManualTopUpsTable.status, "awaiting_payment"),
          ),
        )
        .returning();
      if (!updated) {
        res.status(409).json({ error: "Этот запрос уже нельзя изменить" });
        return;
      }

      res.json(
        RequestManualTopUpReceiptUploadUrlResponse.parse({
          uploadURL,
          receiptObjectPath,
        }),
      );
    } catch (error) {
      req.log.error({ err: error }, "Failed to prepare top-up receipt upload");
      res.status(503).json({ error: "Не удалось подготовить загрузку чека" });
    }
  },
);

router.post(
  "/wallet/manual-top-ups/:id/submit-payment",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = SubmitManualTopUpPaymentParams.safeParse(req.params);
    const parsed = SubmitManualTopUpPaymentBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    const userId = getAuth(req).userId;
    if (!userId) {
      res.status(401).json({ error: "Войдите в аккаунт" });
      return;
    }

    const [existing] = await db
      .select()
      .from(walletManualTopUpsTable)
      .where(
        and(
          eq(walletManualTopUpsTable.id, params.data.id),
          eq(walletManualTopUpsTable.userId, userId),
        ),
      )
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: "Запрос не найден" });
      return;
    }
    if (existing.status !== "awaiting_payment") {
      res.status(409).json({ error: "Этот запрос уже отправлен на проверку" });
      return;
    }
    if (
      !existing.receiptObjectPath ||
      parsed.data.receiptObjectPath !== existing.receiptObjectPath ||
      !existing.receiptContentType ||
      !existing.receiptSizeBytes
    ) {
      res.status(400).json({ error: "Сначала приложите чек перевода" });
      return;
    }

    let finalizedReceiptPath: string;
    try {
      const receiptFile = await objectStorageService.getObjectEntityFile(
        existing.receiptObjectPath,
      );
      const [metadata] = await receiptFile.getMetadata();
      if (
        Number(metadata.size) !== existing.receiptSizeBytes ||
        metadata.contentType !== existing.receiptContentType ||
        !allowedReceiptTypes.has(existing.receiptContentType)
      ) {
        res.status(400).json({
          error: "Файл чека не загрузился полностью. Загрузите его повторно.",
        });
        return;
      }
      finalizedReceiptPath =
        await objectStorageService.finalizePrivateObjectUpload(
          existing.receiptObjectPath,
        );
    } catch (error) {
      if (error instanceof ObjectNotFoundError) {
        res.status(400).json({
          error: "Файл чека не найден. Загрузите его повторно.",
        });
        return;
      }
      req.log.error({ err: error }, "Failed to verify uploaded top-up receipt");
      res.status(503).json({ error: "Не удалось проверить загруженный чек" });
      return;
    }

    const [request] = await db
      .update(walletManualTopUpsTable)
      .set({
        receiptObjectPath: finalizedReceiptPath,
        status: "pending",
      })
      .where(
        and(
          eq(walletManualTopUpsTable.id, params.data.id),
          eq(walletManualTopUpsTable.userId, userId),
          eq(walletManualTopUpsTable.status, "awaiting_payment"),
          eq(walletManualTopUpsTable.receiptObjectPath, existing.receiptObjectPath),
        ),
      )
      .returning();

    if (!request) {
      res.status(409).json({ error: "Этот запрос уже отправлен на проверку" });
      return;
    }

    res.json(
      SubmitManualTopUpPaymentResponse.parse({
        ...request,
        receiptObjectPath: request.receiptObjectPath ?? null,
        receiptFileName: request.receiptFileName ?? null,
      }),
    );
  },
);

router.get(
  "/wallet/admin/manual-top-ups",
  requireAuth,
  requireAdmin,
  async (_req, res): Promise<void> => {
    const requests = await db
      .select()
      .from(walletManualTopUpsTable)
      .where(eq(walletManualTopUpsTable.status, "pending"))
      .orderBy(asc(walletManualTopUpsTable.createdAt))
      .limit(100);
    res.json(
      ListAdminManualTopUpsResponse.parse(
        requests.map((request) => ({
          ...request,
          paymentReference: request.paymentReference ?? null,
          receiptFileName: request.receiptFileName ?? null,
          hasReceipt: Boolean(request.receiptObjectPath),
        })),
      ),
    );
  },
);

router.get(
  "/wallet/admin/manual-top-ups/:id/receipt",
  requireAuth,
  requireAdmin,
  async (req, res): Promise<void> => {
    const params = GetAdminManualTopUpReceiptParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const [request] = await db
      .select()
      .from(walletManualTopUpsTable)
      .where(eq(walletManualTopUpsTable.id, params.data.id))
      .limit(1);
    if (
      !request?.receiptObjectPath ||
      !request.receiptContentType ||
      !allowedReceiptTypes.has(request.receiptContentType)
    ) {
      res.status(404).json({ error: "Чек не найден" });
      return;
    }

    try {
      const receiptFile = await objectStorageService.getObjectEntityFile(
        request.receiptObjectPath,
      );
      const response = await objectStorageService.downloadObject(receiptFile);
      res.status(response.status);
      response.headers.forEach((value, key) => res.setHeader(key, value));
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Content-Type-Options", "nosniff");

      if (request.receiptFileName) {
        const safeFileName = request.receiptFileName.replace(/["\\]/g, "_");
        res.setHeader(
          "Content-Disposition",
          `inline; filename="${safeFileName}"; filename*=UTF-8''${encodeURIComponent(request.receiptFileName)}`,
        );
      }

      if (response.body) {
        Readable.fromWeb(
          response.body as ReadableStream<Uint8Array>,
        ).pipe(res);
      } else {
        res.end();
      }
    } catch (error) {
      if (error instanceof ObjectNotFoundError) {
        res.status(404).json({ error: "Чек не найден" });
        return;
      }
      req.log.error({ err: error }, "Failed to serve top-up receipt");
      res.status(503).json({ error: "Не удалось открыть чек" });
    }
  },
);

router.post(
  "/wallet/admin/manual-top-ups/:id/approve",
  requireAuth,
  requireAdmin,
  async (req, res): Promise<void> => {
    const params = ApproveManualTopUpParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const reviewerId = getAuth(req).userId;
    if (!reviewerId) {
      res.status(401).json({ error: "Войдите в аккаунт" });
      return;
    }

    const result = await db.transaction(async (tx) => {
      const [request] = await tx
        .select()
        .from(walletManualTopUpsTable)
        .where(eq(walletManualTopUpsTable.id, params.data.id))
        .for("update")
        .limit(1);
      if (!request) return { kind: "not-found" as const };
      if (request.status !== "pending") return { kind: "reviewed" as const };

      await tx
        .insert(walletAccountsTable)
        .values({ userId: request.userId })
        .onConflictDoNothing();

      const amountTjs = (request.amountMinor / 100).toFixed(2);
      const [wallet] = await tx
        .update(walletAccountsTable)
        .set({
          balanceTjs: sql`${walletAccountsTable.balanceTjs} + ${amountTjs}::numeric`,
          updatedAt: new Date(),
        })
        .where(eq(walletAccountsTable.userId, request.userId))
        .returning();

      if (!wallet) throw new Error("Wallet row was not created");

      const [updatedRequest] = await tx
        .update(walletManualTopUpsTable)
        .set({
          status: "approved",
          reviewedAt: new Date(),
          reviewedBy: reviewerId,
        })
        .where(
          and(
            eq(walletManualTopUpsTable.id, request.id),
            eq(walletManualTopUpsTable.status, "pending"),
          ),
        )
        .returning();

      if (!updatedRequest) throw new Error("Top-up request changed during approval");
      return { kind: "approved" as const, request: updatedRequest, wallet };
    });

    if (result.kind === "not-found") {
      res.status(404).json({ error: "Запрос не найден" });
      return;
    }
    if (result.kind === "reviewed") {
      res.status(409).json({ error: "Запрос уже обработан" });
      return;
    }

    res.json(
      ApproveManualTopUpResponse.parse({
        topUp: {
          ...result.request,
          paymentReference: result.request.paymentReference ?? null,
          receiptFileName: result.request.receiptFileName ?? null,
          hasReceipt: Boolean(result.request.receiptObjectPath),
        },
        balanceTjs: result.wallet.balanceTjs,
      }),
    );
  },
);

router.post(
  "/wallet/admin/manual-top-ups/:id/reject",
  requireAuth,
  requireAdmin,
  async (req, res): Promise<void> => {
    const params = RejectManualTopUpParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const reviewerId = getAuth(req).userId;
    if (!reviewerId) {
      res.status(401).json({ error: "Войдите в аккаунт" });
      return;
    }

    const [request] = await db
      .update(walletManualTopUpsTable)
      .set({
        status: "rejected",
        reviewedAt: new Date(),
        reviewedBy: reviewerId,
      })
      .where(
        and(
          eq(walletManualTopUpsTable.id, params.data.id),
          eq(walletManualTopUpsTable.status, "pending"),
        ),
      )
      .returning();

    if (!request) {
      const [existing] = await db
        .select({ id: walletManualTopUpsTable.id })
        .from(walletManualTopUpsTable)
        .where(eq(walletManualTopUpsTable.id, params.data.id))
        .limit(1);
      res
        .status(existing ? 409 : 404)
        .json({ error: existing ? "Запрос уже обработан" : "Запрос не найден" });
      return;
    }

    res.json(
      RejectManualTopUpResponse.parse({
        ...request,
        paymentReference: request.paymentReference ?? null,
        receiptFileName: request.receiptFileName ?? null,
        hasReceipt: Boolean(request.receiptObjectPath),
      }),
    );
  },
);

router.put(
  "/wallet/admin/payment-instructions",
  requireAuth,
  requireAdmin,
  async (req, res): Promise<void> => {
    const parsed = UpdateManualPaymentInstructionsBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const updatedBy = getAuth(req).userId;
    if (!updatedBy) {
      res.status(401).json({ error: "Войдите в аккаунт" });
      return;
    }

    await db
      .insert(walletPaymentSettingsTable)
      .values({
        id: 1,
        paymentInstructions: parsed.data.paymentInstructions.trim(),
        updatedBy,
      })
      .onConflictDoUpdate({
        target: walletPaymentSettingsTable.id,
        set: {
          paymentInstructions: parsed.data.paymentInstructions.trim(),
          updatedBy,
          updatedAt: new Date(),
        },
      });

    const response = UpdateManualPaymentInstructionsResponse.parse({
      paymentInstructions: parsed.data.paymentInstructions.trim(),
      isAdmin: true,
    });
    res.json(response);
  },
);

export default router;
