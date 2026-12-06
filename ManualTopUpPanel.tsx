import { useEffect, useState, type FormEvent } from "react";
import {
  getGetManualTopUpConfigQueryKey,
  getGetWalletBalanceQueryKey,
  getListAdminManualTopUpsQueryKey,
  getListManualTopUpsQueryKey,
  useApproveManualTopUp,
  useCreateManualTopUp,
  useGetManualTopUpConfig,
  useListAdminManualTopUps,
  useListManualTopUps,
  useRejectManualTopUp,
  useRequestManualTopUpReceiptUploadUrl,
  useSubmitManualTopUpPayment,
  useUpdateManualPaymentInstructions,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type ManualTopUpPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const amountToMinor = (value: string): number | null => {
  const normalized = value.trim().replace(",", ".");
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, fraction = ""] = normalized.split(".");
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(amount) ? amount : null;
};

const formatTjs = (amountMinor: number) =>
  new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);

const maxReceiptBytes = 5 * 1024 * 1024;
const supportedReceiptTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;
type SupportedReceiptType = (typeof supportedReceiptTypes)[number];

const isSupportedReceiptType = (
  contentType: string,
): contentType is SupportedReceiptType =>
  supportedReceiptTypes.includes(contentType as SupportedReceiptType);

const statusLabel: Record<string, string> = {
  awaiting_payment: "Ожидает перевода",
  pending: "Ожидает проверки",
  approved: "Зачислено",
  rejected: "Отклонено",
};

const formatDate = (value: Date | string) =>
  new Date(String(value)).toLocaleString("ru-RU", {
    dateStyle: "short",
    timeStyle: "short",
  });

export function ManualTopUpPanel({
  open,
  onOpenChange,
}: ManualTopUpPanelProps) {
  const queryClient = useQueryClient();
  const configQuery = useGetManualTopUpConfig({
    query: {
      queryKey: getGetManualTopUpConfigQueryKey(),
      refetchOnMount: "always",
    },
  });
  const requestsQuery = useListManualTopUps({
    query: {
      queryKey: getListManualTopUpsQueryKey(),
      refetchInterval: 15_000,
    },
  });
  const isAdmin = configQuery.data?.isAdmin === true;
  const adminRequestsQuery = useListAdminManualTopUps({
    query: {
      queryKey: getListAdminManualTopUpsQueryKey(),
      enabled: isAdmin,
      refetchInterval: isAdmin ? 10_000 : false,
    },
  });
  const [amount, setAmount] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [isUploadingReceipt, setIsUploadingReceipt] = useState(false);
  const [instructionsDraft, setInstructionsDraft] = useState("");
  const [activeRequestId, setActiveRequestId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (configQuery.data) {
      setInstructionsDraft(configQuery.data.paymentInstructions);
    }
  }, [configQuery.data?.paymentInstructions]);

  const refreshTopUps = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: getListManualTopUpsQueryKey() }),
      queryClient.invalidateQueries({
        queryKey: getListAdminManualTopUpsQueryKey(),
      }),
      queryClient.invalidateQueries({ queryKey: getGetWalletBalanceQueryKey() }),
    ]);
  };

  const createRequest = useCreateManualTopUp({
    mutation: {
      onSuccess: async (request) => {
        setAmount("");
        setReceiptFile(null);
        setActiveRequestId(request.id);
        setNotice("Код пополнения создан. Переведите указанную сумму.");
        await queryClient.invalidateQueries({
          queryKey: getListManualTopUpsQueryKey(),
        });
        await queryClient.invalidateQueries({
          queryKey: getListAdminManualTopUpsQueryKey(),
        });
      },
    },
  });

  const submitPayment = useSubmitManualTopUpPayment({
    mutation: {
      onSuccess: async () => {
        setActiveRequestId(null);
        setReceiptFile(null);
        setNotice(
          "Перевод отправлен на проверку. Баланс изменится после подтверждения.",
        );
        await queryClient.invalidateQueries({
          queryKey: getListManualTopUpsQueryKey(),
        });
        await queryClient.invalidateQueries({
          queryKey: getListAdminManualTopUpsQueryKey(),
        });
      },
    },
  });

  const requestReceiptUpload = useRequestManualTopUpReceiptUploadUrl();

  const saveInstructions = useUpdateManualPaymentInstructions({
    mutation: {
      onSuccess: async () => {
        setNotice("Инструкции по оплате сохранены.");
        await queryClient.invalidateQueries({
          queryKey: getGetManualTopUpConfigQueryKey(),
        });
      },
    },
  });

  const approveRequest = useApproveManualTopUp({
    mutation: {
      onSuccess: async () => {
        setNotice("Перевод подтверждён, баланс зачислен.");
        await refreshTopUps();
      },
    },
  });
  const rejectRequest = useRejectManualTopUp({
    mutation: {
      onSuccess: async () => {
        setNotice("Запрос отклонён.");
        await refreshTopUps();
      },
    },
  });

  const submitTopUp = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice("");
    const amountMinor = amountToMinor(amount);
    if (!amountMinor || amountMinor < 100 || amountMinor > 10_000_000) {
      setNotice("Укажите сумму от 1 до 100000 сомони, максимум два знака после запятой.");
      return;
    }
    createRequest.mutate({
      data: {
        amountMinor,
      },
    });
  };

  const activeRequest =
    requestsQuery.data?.find((request) => request.id === activeRequestId) ??
    requestsQuery.data?.find(
      (request) => request.status === "awaiting_payment",
    ) ??
    (activeRequestId && createRequest.data?.id === activeRequestId
      ? createRequest.data
      : null);

  const submitReceipt = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice("");
    if (!activeRequest) {
      setNotice("Сначала создайте запрос на пополнение.");
      return;
    }

    if (
      receiptFile &&
      (receiptFile.size < 1 ||
        receiptFile.size > maxReceiptBytes ||
        !isSupportedReceiptType(receiptFile.type))
    ) {
      setNotice("Выберите чек JPG, PNG, WebP или PDF размером до 5 МБ.");
      return;
    }

    setIsUploadingReceipt(true);
    try {
      let receiptObjectPath = activeRequest.receiptObjectPath;
      if (receiptFile) {
        const upload = await requestReceiptUpload.mutateAsync({
          id: activeRequest.id,
          data: {
            name: receiptFile.name,
            size: receiptFile.size,
            contentType: receiptFile.type as SupportedReceiptType,
          },
        });
        const uploadResponse = await fetch(upload.uploadURL, {
          method: "PUT",
          headers: { "Content-Type": receiptFile.type },
          body: receiptFile,
        });
        if (!uploadResponse.ok) {
          throw new Error("Receipt upload failed");
        }
        receiptObjectPath = upload.receiptObjectPath;
      }

      if (!receiptObjectPath) {
        setNotice("Сначала приложите чек перевода.");
        return;
      }

      await submitPayment.mutateAsync({
        id: activeRequest.id,
        data: { receiptObjectPath },
      });
    } catch {
      setNotice("Не удалось отправить чек. Проверьте файл и попробуйте ещё раз.");
    } finally {
      setIsUploadingReceipt(false);
    }
  };

  const copyValue = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(`${label} скопирован.`);
    } catch {
      setNotice("Не удалось скопировать. Скопируйте значение вручную.");
    }
  };

  const savePaymentInstructions = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice("");
    saveInstructions.mutate({
      data: { paymentInstructions: instructionsDraft.trim() },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        id="wallet-manual-top-up"
        aria-describedby="wallet-manual-top-up-description"
        className="h-[100dvh] max-h-[100dvh] w-screen max-w-none overflow-y-auto rounded-none border-[#263642] bg-[#0b121b] p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] text-white shadow-none sm:p-6"
      >
        <div className="space-y-4 pr-1">
          <DialogHeader className="space-y-1 pr-8 text-left">
            <DialogTitle className="font-['Manrope'] text-[19px] font-extrabold text-white">
              Пополнение баланса
            </DialogTitle>
            <DialogDescription
              id="wallet-manual-top-up-description"
              className="text-[12px] leading-relaxed text-[#9aa7b6]"
            >
              Переводите сомони через DC NEXT. Зачисление — после проверки
              администратором.
            </DialogDescription>
          </DialogHeader>

      {configQuery.isLoading ? (
        <p className="text-[12px] text-[#8798a2]">Загружаем реквизиты…</p>
      ) : configQuery.isError ? (
        <p role="alert" className="text-[12px] text-[#fca5a5]">
          Не удалось загрузить реквизиты. Обновите страницу и попробуйте снова.
        </p>
      ) : (
        <section className="rounded-[12px] border border-[#2d4248] bg-[#111d22] p-3">
          <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#74cbd0]">
            Получатель DC NEXT
          </p>
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="font-mono text-[15px] font-bold tabular-nums text-[#e1e8eb]">
              {configQuery.data?.recipientPhone}
            </p>
            <button
              type="button"
              data-testid="button-copy-wallet-recipient"
              onClick={() =>
                void copyValue(
                  configQuery.data?.recipientPhone.replace(/[^\d+]/g, "") ?? "",
                  "Номер",
                )
              }
              className="inline-flex shrink-0 items-center gap-1.5 rounded-[9px] border border-[#344d54] px-2.5 py-2 text-[10px] font-bold text-[#8ed9dc] transition hover:bg-[#17282c]"
            >
              <Copy className="h-3.5 w-3.5" />
              Копировать
            </button>
          </div>
          {configQuery.data?.paymentInstructions.trim() && (
            <p className="mt-3 whitespace-pre-wrap break-words border-t border-[#263b40] pt-3 text-[11px] leading-relaxed text-[#c2d0d3]">
              {configQuery.data.paymentInstructions}
            </p>
          )}
        </section>
      )}

      {activeRequest ? (
        <section className="space-y-3 rounded-[14px] border border-[#334553] bg-[#111923] p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.13em] text-[#91a1ae]">
                Уникальный код пополнения
              </p>
              <p
                data-testid={`text-wallet-payment-code-${activeRequest.id}`}
                className="mt-1 font-mono text-[20px] font-extrabold tracking-[.08em] text-[#8ed9dc]"
              >
                {activeRequest.paymentCode}
              </p>
            </div>
            <button
              type="button"
              data-testid="button-copy-wallet-payment-code"
              onClick={() => void copyValue(activeRequest.paymentCode, "Код")}
              className="inline-flex items-center gap-1.5 rounded-[9px] border border-[#344d54] px-2.5 py-2 text-[10px] font-bold text-[#8ed9dc] transition hover:bg-[#17282c]"
            >
              <Copy className="h-3.5 w-3.5" />
              Копировать
            </button>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-[#263442] pt-3">
            <div>
              <p className="text-[10px] text-[#8a9aa3]">Сумма перевода</p>
              <p className="mt-0.5 text-[16px] font-bold tabular-nums text-white">
                {formatTjs(activeRequest.amountMinor)} сомони
              </p>
            </div>
            <button
              type="button"
              data-testid="button-copy-wallet-payment-amount"
              onClick={() =>
                void copyValue(
                  (activeRequest.amountMinor / 100).toFixed(2),
                  "Сумма",
                )
              }
              className="inline-flex items-center gap-1.5 rounded-[9px] border border-[#344151] px-2.5 py-2 text-[10px] font-bold text-[#c5d0d8] transition hover:bg-[#1b2530]"
            >
              <Copy className="h-3.5 w-3.5" />
              Копировать
            </button>
          </div>
          <p className="text-[11px] leading-relaxed text-[#9aa7b6]">
            В DC NEXT переведите указанную сумму и, если есть поле комментария,
            укажите уникальный код. Затем приложите чек: он появится в очереди
            проверки администратора.
          </p>
          <form
            onSubmit={submitReceipt}
            className="space-y-2.5 border-t border-[#263442] pt-3"
          >
            <label className="block text-[11px] font-semibold text-[#c8d1d9]">
              Отправить чек перевода
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(event) => {
                  setReceiptFile(event.target.files?.[0] ?? null);
                  setNotice("");
                }}
                className="mt-1.5 w-full rounded-[10px] border border-[#344151] bg-[#080e15] px-3 py-2 text-[12px] font-medium text-white outline-none transition file:mr-3 file:rounded-md file:border-0 file:bg-[#1a3035] file:px-2.5 file:py-1.5 file:text-[11px] file:font-bold file:text-[#8ed9dc] focus:border-[#00c2d1]"
                aria-label="Выберите чек перевода"
                data-testid="input-wallet-transfer-receipt"
              />
            </label>
            <p className="text-[10px] text-[#7d8998]">
              JPG, PNG, WebP или PDF, до 5 МБ
              {receiptFile
                ? ` · Выбран: ${receiptFile.name}`
                : activeRequest.receiptFileName
                  ? ` · Уже загружен: ${activeRequest.receiptFileName}`
                  : ""}
            </p>
            <button
              type="submit"
              disabled={
                (!receiptFile && !activeRequest.receiptObjectPath) ||
                submitPayment.isPending ||
                requestReceiptUpload.isPending ||
                isUploadingReceipt
              }
              data-testid="button-submit-wallet-transfer"
              className="h-10 w-full rounded-[10px] bg-[#00c2d1] px-4 text-[12px] font-bold text-[#071014] transition hover:bg-[#38d2dc] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isUploadingReceipt
                ? "Загружаем чек…"
                : submitPayment.isPending
                  ? "Отправляем на проверку…"
                  : "Отправить чек админу"}
            </button>
          </form>
        </section>
      ) : (
        <form onSubmit={submitTopUp} className="space-y-3">
          <label className="block text-[12px] font-semibold text-[#c8d1d9]">
            Сумма в сомони
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="Например, 50.00"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className="mt-1.5 h-11 w-full rounded-[10px] border border-[#344151] bg-[#080e15] px-3 text-[14px] font-medium text-white outline-none transition focus:border-[#00c2d1]"
              aria-label="Сумма пополнения в сомони"
              data-testid="input-wallet-top-up-amount"
            />
          </label>
          <button
            type="submit"
            disabled={
              configQuery.isLoading ||
              configQuery.isError ||
              createRequest.isPending
            }
            data-testid="button-create-wallet-payment-code"
            className="h-11 w-full rounded-[11px] bg-[#00c2d1] px-4 text-[13px] font-bold text-[#071014] transition hover:bg-[#38d2dc] disabled:cursor-not-allowed disabled:bg-[#303b49] disabled:text-[#9ca8b2]"
          >
            {createRequest.isPending ? "Создаём код…" : "Продолжить к переводу"}
          </button>
        </form>
      )}

      {(notice ||
        createRequest.isError ||
        submitPayment.isError ||
        requestReceiptUpload.isError ||
        saveInstructions.isError ||
        approveRequest.isError ||
        rejectRequest.isError) && (
        <p
          role="status"
          data-testid="status-wallet-top-up-message"
          className={`text-[12px] leading-relaxed ${
            createRequest.isError ||
            submitPayment.isError ||
            requestReceiptUpload.isError ||
            saveInstructions.isError ||
            approveRequest.isError ||
            rejectRequest.isError
              ? "text-[#fca5a5]"
              : "text-[#8ed9bd]"
          }`}
        >
          {notice ||
            "Не удалось выполнить действие. Проверьте соединение и попробуйте ещё раз."}
        </p>
      )}

      <section>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-[12px] font-bold uppercase tracking-[.12em] text-[#9aa7b6]">
            Мои запросы
          </h3>
          <button
            type="button"
            onClick={() => void requestsQuery.refetch()}
            className="text-[11px] font-semibold text-[#72cbd0] hover:text-white"
          >
            Обновить
          </button>
        </div>
        {requestsQuery.isLoading ? (
          <p className="mt-2 text-[12px] text-[#8798a2]">Загружаем запросы…</p>
        ) : requestsQuery.data?.length ? (
          <ul className="mt-2 space-y-2">
            {requestsQuery.data.map((request) => (
              <li
                key={request.id}
                data-testid={`row-wallet-top-up-${request.id}`}
                className="flex items-center justify-between gap-3 rounded-[10px] border border-[#283442] bg-[#101720] px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-bold tabular-nums text-white">
                    {formatTjs(request.amountMinor)} сомони
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[9px] text-[#7d8998]">
                    {request.paymentCode}
                    {request.receiptFileName
                      ? ` · чек: ${request.receiptFileName}`
                      : request.paymentReference
                      ? ` · ${request.paymentReference}`
                      : ""}
                  </p>
                  <p className="mt-0.5 text-[9px] text-[#7d8998]">
                    {formatDate(request.createdAt)}
                  </p>
                </div>
                {request.status === "awaiting_payment" ? (
                  <button
                    type="button"
                    data-testid={`button-resume-wallet-top-up-${request.id}`}
                    onClick={() => {
                      setActiveRequestId(request.id);
                      setNotice("");
                    }}
                    className="shrink-0 rounded-[8px] border border-[#386168] px-2 py-1.5 text-[9px] font-bold text-[#8ed9dc] hover:bg-[#13262a]"
                  >
                    Продолжить
                  </button>
                ) : (
                  <span className="shrink-0 text-right text-[10px] font-semibold text-[#b5c2cb]">
                    {statusLabel[request.status] ?? request.status}
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[12px] text-[#7d8998]">
            Запросов на пополнение пока нет.
          </p>
        )}
      </section>

      {isAdmin && (
        <section className="space-y-4 border-t border-[#283442] pt-4">
          <div>
            <p className="font-['Manrope'] text-[15px] font-bold text-white">
              Управление пополнениями
            </p>
            <p className="mt-1 text-[11px] text-[#8798a2]">
              Сверяйте перевод в банковском приложении до подтверждения.
            </p>
          </div>

          <form onSubmit={savePaymentInstructions} className="space-y-2">
            <label className="block text-[12px] font-semibold text-[#c8d1d9]">
              Дополнительная инструкция (необязательно)
              <textarea
                maxLength={2000}
                rows={3}
                value={instructionsDraft}
                onChange={(event) => setInstructionsDraft(event.target.value)}
                placeholder="Дополнительные сведения о переводе"
                className="mt-1.5 w-full resize-y rounded-[10px] border border-[#344151] bg-[#080e15] px-3 py-2.5 text-[13px] leading-relaxed text-white outline-none transition focus:border-[#00c2d1]"
                data-testid="input-wallet-payment-instructions"
              />
            </label>
            <button
              type="submit"
              disabled={saveInstructions.isPending}
              data-testid="button-save-wallet-payment-instructions"
              className="rounded-[9px] border border-[#386168] px-3 py-2 text-[11px] font-bold text-[#85d9dc] transition hover:bg-[#13262a] disabled:opacity-50"
            >
              {saveInstructions.isPending ? "Сохраняем…" : "Сохранить инструкцию"}
            </button>
          </form>

          <div>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-[12px] font-bold uppercase tracking-[.12em] text-[#9aa7b6]">
                Ожидают проверки
              </h3>
              <button
                type="button"
                onClick={() => void adminRequestsQuery.refetch()}
                className="text-[11px] font-semibold text-[#72cbd0] hover:text-white"
              >
                Обновить
              </button>
            </div>
            {adminRequestsQuery.isLoading ? (
              <p className="mt-2 text-[12px] text-[#8798a2]">
                Загружаем очередь…
              </p>
            ) : adminRequestsQuery.isError ? (
              <p role="alert" className="mt-2 text-[12px] text-[#fca5a5]">
                Не удалось загрузить очередь платежей.
              </p>
            ) : adminRequestsQuery.data?.length ? (
              <ul className="mt-2 space-y-2">
                {adminRequestsQuery.data.map((request) => (
                  <li
                    key={request.id}
                    data-testid={`row-admin-wallet-top-up-${request.id}`}
                    className="rounded-[11px] border border-[#344151] bg-[#101720] p-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-semibold text-white">
                          {request.userEmail}
                        </p>
                        <p className="mt-1 text-[13px] font-bold tabular-nums text-[#8ed9bd]">
                          {formatTjs(request.amountMinor)} сомони
                        </p>
                        <p className="mt-1 break-all font-mono text-[10px] text-[#8ed9dc]">
                          Код: {request.paymentCode}
                        </p>
                        {request.hasReceipt ? (
                          <a
                            href={`/api/wallet/admin/manual-top-ups/${request.id}/receipt`}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-testid={`link-admin-wallet-top-up-receipt-${request.id}`}
                            className="mt-1 inline-flex text-[11px] font-semibold text-[#8ed9dc] underline underline-offset-2 hover:text-white"
                          >
                            Открыть чек
                            {request.receiptFileName
                              ? `: ${request.receiptFileName}`
                              : ""}
                          </a>
                        ) : (
                          <p className="mt-1 text-[11px] text-[#fca5a5]">
                            Чек не приложен
                          </p>
                        )}
                        {request.paymentReference && (
                          <p className="mt-1 break-all text-[11px] text-[#a7b2bd]">
                            Операция: {request.paymentReference}
                          </p>
                        )}
                        <p className="mt-1 text-[10px] text-[#7d8998]">
                          {formatDate(request.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        disabled={
                          approveRequest.isPending || rejectRequest.isPending
                        }
                        onClick={() =>
                          approveRequest.mutate({ id: request.id })
                        }
                        className="flex-1 rounded-[9px] bg-[#1b7f64] px-3 py-2 text-[11px] font-bold text-white transition hover:bg-[#229576] disabled:opacity-50"
                      >
                        Подтвердить
                      </button>
                      <button
                        type="button"
                        disabled={
                          approveRequest.isPending || rejectRequest.isPending
                        }
                        onClick={() => rejectRequest.mutate({ id: request.id })}
                        className="rounded-[9px] border border-[#694148] px-3 py-2 text-[11px] font-bold text-[#f0a1a9] transition hover:bg-[#2a171c] disabled:opacity-50"
                      >
                        Отклонить
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[12px] text-[#7d8998]">
                Новых запросов нет.
              </p>
            )}
          </div>
        </section>
      )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
