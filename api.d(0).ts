import type { QueryKey, UseMutationOptions, UseMutationResult, UseQueryOptions, UseQueryResult } from '@tanstack/react-query';
import type { AdminManualTopUp, AdminManualTopUpList, ApprovedManualTopUpResult, ErrorResponse, HealthStatus, ManualPaymentInstructionsInput, ManualTopUp, ManualTopUpConfig, ManualTopUpInput, ManualTopUpList, ManualTopUpPaymentInput, ManualTopUpReceiptUploadInput, ManualTopUpReceiptUploadResult, RouletteSpinInput, RouletteSpinResult, TicketPurchaseInput, TicketPurchaseResult, WalletBalance, WalletPromoRedemptionInput, WalletPromoRedemptionResult } from './api.schemas';
import { customFetch } from '../custom-fetch';
import type { ErrorType, BodyType } from '../custom-fetch';
type AwaitedInput<T> = PromiseLike<T> | T;
type Awaited<O> = O extends AwaitedInput<infer T> ? T : never;
type SecondParameter<T extends (...args: never) => unknown> = Parameters<T>[1];
export declare const getHealthCheckUrl: () => string;
/**
 * Returns server health status
 * @summary Health check
 */
export declare const healthCheck: (options?: RequestInit) => Promise<HealthStatus>;
export declare const getHealthCheckQueryKey: () => readonly ["/api/healthz"];
export declare const getHealthCheckQueryOptions: <TData = Awaited<ReturnType<typeof healthCheck>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData> & {
    queryKey: QueryKey;
};
export type HealthCheckQueryResult = NonNullable<Awaited<ReturnType<typeof healthCheck>>>;
export type HealthCheckQueryError = ErrorType<unknown>;
/**
 * @summary Health check
 */
export declare function useHealthCheck<TData = Awaited<ReturnType<typeof healthCheck>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getGetWalletBalanceUrl: () => string;
/**
 * Returns the authenticated user's balance in Tajikistani somoni.
 * @summary Get the signed-in user's wallet balance
 */
export declare const getWalletBalance: (options?: RequestInit) => Promise<WalletBalance>;
export declare const getGetWalletBalanceQueryKey: () => readonly ["/api/wallet/balance"];
export declare const getGetWalletBalanceQueryOptions: <TData = Awaited<ReturnType<typeof getWalletBalance>>, TError = ErrorType<ErrorResponse>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getWalletBalance>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getWalletBalance>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetWalletBalanceQueryResult = NonNullable<Awaited<ReturnType<typeof getWalletBalance>>>;
export type GetWalletBalanceQueryError = ErrorType<ErrorResponse>;
/**
 * @summary Get the signed-in user's wallet balance
 */
export declare function useGetWalletBalance<TData = Awaited<ReturnType<typeof getWalletBalance>>, TError = ErrorType<ErrorResponse>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getWalletBalance>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getPurchaseWalletTicketsUrl: () => string;
/**
 * One ticket costs 5 TJS. Money is debited and tickets are credited atomically.
 * @summary Buy roulette tickets using the user's TJS balance
 */
export declare const purchaseWalletTickets: (ticketPurchaseInput: TicketPurchaseInput, options?: RequestInit) => Promise<TicketPurchaseResult>;
export declare const getPurchaseWalletTicketsMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof purchaseWalletTickets>>, TError, {
        data: BodyType<TicketPurchaseInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof purchaseWalletTickets>>, TError, {
    data: BodyType<TicketPurchaseInput>;
}, TContext>;
export type PurchaseWalletTicketsMutationResult = NonNullable<Awaited<ReturnType<typeof purchaseWalletTickets>>>;
export type PurchaseWalletTicketsMutationBody = BodyType<TicketPurchaseInput>;
export type PurchaseWalletTicketsMutationError = ErrorType<ErrorResponse>;
/**
* @summary Buy roulette tickets using the user's TJS balance
*/
export declare const usePurchaseWalletTickets: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof purchaseWalletTickets>>, TError, {
        data: BodyType<TicketPurchaseInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof purchaseWalletTickets>>, TError, {
    data: BodyType<TicketPurchaseInput>;
}, TContext>;
export declare const getSpinWalletTicketsUrl: () => string;
/**
 * @summary Spend roulette tickets and get the server-selected outcome
 */
export declare const spinWalletTickets: (rouletteSpinInput: RouletteSpinInput, options?: RequestInit) => Promise<RouletteSpinResult>;
export declare const getSpinWalletTicketsMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof spinWalletTickets>>, TError, {
        data: BodyType<RouletteSpinInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof spinWalletTickets>>, TError, {
    data: BodyType<RouletteSpinInput>;
}, TContext>;
export type SpinWalletTicketsMutationResult = NonNullable<Awaited<ReturnType<typeof spinWalletTickets>>>;
export type SpinWalletTicketsMutationBody = BodyType<RouletteSpinInput>;
export type SpinWalletTicketsMutationError = ErrorType<ErrorResponse>;
/**
* @summary Spend roulette tickets and get the server-selected outcome
*/
export declare const useSpinWalletTickets: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof spinWalletTickets>>, TError, {
        data: BodyType<RouletteSpinInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof spinWalletTickets>>, TError, {
    data: BodyType<RouletteSpinInput>;
}, TContext>;
export declare const getRedeemWalletPromoCodeUrl: () => string;
/**
 * @summary Redeem the account's one-time ticket promo code
 */
export declare const redeemWalletPromoCode: (walletPromoRedemptionInput: WalletPromoRedemptionInput, options?: RequestInit) => Promise<WalletPromoRedemptionResult>;
export declare const getRedeemWalletPromoCodeMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof redeemWalletPromoCode>>, TError, {
        data: BodyType<WalletPromoRedemptionInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof redeemWalletPromoCode>>, TError, {
    data: BodyType<WalletPromoRedemptionInput>;
}, TContext>;
export type RedeemWalletPromoCodeMutationResult = NonNullable<Awaited<ReturnType<typeof redeemWalletPromoCode>>>;
export type RedeemWalletPromoCodeMutationBody = BodyType<WalletPromoRedemptionInput>;
export type RedeemWalletPromoCodeMutationError = ErrorType<ErrorResponse>;
/**
* @summary Redeem the account's one-time ticket promo code
*/
export declare const useRedeemWalletPromoCode: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof redeemWalletPromoCode>>, TError, {
        data: BodyType<WalletPromoRedemptionInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof redeemWalletPromoCode>>, TError, {
    data: BodyType<WalletPromoRedemptionInput>;
}, TContext>;
export declare const getGetManualTopUpConfigUrl: () => string;
/**
 * @summary Get payment instructions and administrator access
 */
export declare const getManualTopUpConfig: (options?: RequestInit) => Promise<ManualTopUpConfig>;
export declare const getGetManualTopUpConfigQueryKey: () => readonly ["/api/wallet/manual-top-up-config"];
export declare const getGetManualTopUpConfigQueryOptions: <TData = Awaited<ReturnType<typeof getManualTopUpConfig>>, TError = ErrorType<ErrorResponse>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getManualTopUpConfig>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getManualTopUpConfig>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetManualTopUpConfigQueryResult = NonNullable<Awaited<ReturnType<typeof getManualTopUpConfig>>>;
export type GetManualTopUpConfigQueryError = ErrorType<ErrorResponse>;
/**
 * @summary Get payment instructions and administrator access
 */
export declare function useGetManualTopUpConfig<TData = Awaited<ReturnType<typeof getManualTopUpConfig>>, TError = ErrorType<ErrorResponse>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getManualTopUpConfig>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getListManualTopUpsUrl: () => string;
/**
 * @summary List the signed-in user's manual top-up requests
 */
export declare const listManualTopUps: (options?: RequestInit) => Promise<ManualTopUpList>;
export declare const getListManualTopUpsQueryKey: () => readonly ["/api/wallet/manual-top-ups"];
export declare const getListManualTopUpsQueryOptions: <TData = Awaited<ReturnType<typeof listManualTopUps>>, TError = ErrorType<ErrorResponse>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listManualTopUps>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof listManualTopUps>>, TError, TData> & {
    queryKey: QueryKey;
};
export type ListManualTopUpsQueryResult = NonNullable<Awaited<ReturnType<typeof listManualTopUps>>>;
export type ListManualTopUpsQueryError = ErrorType<ErrorResponse>;
/**
 * @summary List the signed-in user's manual top-up requests
 */
export declare function useListManualTopUps<TData = Awaited<ReturnType<typeof listManualTopUps>>, TError = ErrorType<ErrorResponse>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listManualTopUps>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getCreateManualTopUpUrl: () => string;
/**
 * The request does not credit the wallet until an administrator approves it.
 * @summary Create a manual wallet top-up request and reserve a unique payment code
 */
export declare const createManualTopUp: (manualTopUpInput: ManualTopUpInput, options?: RequestInit) => Promise<ManualTopUp>;
export declare const getCreateManualTopUpMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof createManualTopUp>>, TError, {
        data: BodyType<ManualTopUpInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof createManualTopUp>>, TError, {
    data: BodyType<ManualTopUpInput>;
}, TContext>;
export type CreateManualTopUpMutationResult = NonNullable<Awaited<ReturnType<typeof createManualTopUp>>>;
export type CreateManualTopUpMutationBody = BodyType<ManualTopUpInput>;
export type CreateManualTopUpMutationError = ErrorType<ErrorResponse>;
/**
* @summary Create a manual wallet top-up request and reserve a unique payment code
*/
export declare const useCreateManualTopUp: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof createManualTopUp>>, TError, {
        data: BodyType<ManualTopUpInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof createManualTopUp>>, TError, {
    data: BodyType<ManualTopUpInput>;
}, TContext>;
export declare const getListAdminManualTopUpsUrl: () => string;
/**
 * @summary List pending manual top-up requests for the administrator
 */
export declare const listAdminManualTopUps: (options?: RequestInit) => Promise<AdminManualTopUpList>;
export declare const getListAdminManualTopUpsQueryKey: () => readonly ["/api/wallet/admin/manual-top-ups"];
export declare const getListAdminManualTopUpsQueryOptions: <TData = Awaited<ReturnType<typeof listAdminManualTopUps>>, TError = ErrorType<ErrorResponse>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listAdminManualTopUps>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof listAdminManualTopUps>>, TError, TData> & {
    queryKey: QueryKey;
};
export type ListAdminManualTopUpsQueryResult = NonNullable<Awaited<ReturnType<typeof listAdminManualTopUps>>>;
export type ListAdminManualTopUpsQueryError = ErrorType<ErrorResponse>;
/**
 * @summary List pending manual top-up requests for the administrator
 */
export declare function useListAdminManualTopUps<TData = Awaited<ReturnType<typeof listAdminManualTopUps>>, TError = ErrorType<ErrorResponse>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listAdminManualTopUps>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getSubmitManualTopUpPaymentUrl: (id: string) => string;
/**
 * @summary Submit the transfer receipt for a reserved top-up
 */
export declare const submitManualTopUpPayment: (id: string, manualTopUpPaymentInput: ManualTopUpPaymentInput, options?: RequestInit) => Promise<ManualTopUp>;
export declare const getSubmitManualTopUpPaymentMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof submitManualTopUpPayment>>, TError, {
        id: string;
        data: BodyType<ManualTopUpPaymentInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof submitManualTopUpPayment>>, TError, {
    id: string;
    data: BodyType<ManualTopUpPaymentInput>;
}, TContext>;
export type SubmitManualTopUpPaymentMutationResult = NonNullable<Awaited<ReturnType<typeof submitManualTopUpPayment>>>;
export type SubmitManualTopUpPaymentMutationBody = BodyType<ManualTopUpPaymentInput>;
export type SubmitManualTopUpPaymentMutationError = ErrorType<ErrorResponse>;
/**
* @summary Submit the transfer receipt for a reserved top-up
*/
export declare const useSubmitManualTopUpPayment: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof submitManualTopUpPayment>>, TError, {
        id: string;
        data: BodyType<ManualTopUpPaymentInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof submitManualTopUpPayment>>, TError, {
    id: string;
    data: BodyType<ManualTopUpPaymentInput>;
}, TContext>;
export declare const getRequestManualTopUpReceiptUploadUrlUrl: (id: string) => string;
/**
 * @summary Request a private upload URL for a transfer receipt
 */
export declare const requestManualTopUpReceiptUploadUrl: (id: string, manualTopUpReceiptUploadInput: ManualTopUpReceiptUploadInput, options?: RequestInit) => Promise<ManualTopUpReceiptUploadResult>;
export declare const getRequestManualTopUpReceiptUploadUrlMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof requestManualTopUpReceiptUploadUrl>>, TError, {
        id: string;
        data: BodyType<ManualTopUpReceiptUploadInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof requestManualTopUpReceiptUploadUrl>>, TError, {
    id: string;
    data: BodyType<ManualTopUpReceiptUploadInput>;
}, TContext>;
export type RequestManualTopUpReceiptUploadUrlMutationResult = NonNullable<Awaited<ReturnType<typeof requestManualTopUpReceiptUploadUrl>>>;
export type RequestManualTopUpReceiptUploadUrlMutationBody = BodyType<ManualTopUpReceiptUploadInput>;
export type RequestManualTopUpReceiptUploadUrlMutationError = ErrorType<ErrorResponse>;
/**
* @summary Request a private upload URL for a transfer receipt
*/
export declare const useRequestManualTopUpReceiptUploadUrl: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof requestManualTopUpReceiptUploadUrl>>, TError, {
        id: string;
        data: BodyType<ManualTopUpReceiptUploadInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof requestManualTopUpReceiptUploadUrl>>, TError, {
    id: string;
    data: BodyType<ManualTopUpReceiptUploadInput>;
}, TContext>;
export declare const getGetAdminManualTopUpReceiptUrl: (id: string) => string;
/**
 * @summary View a receipt for administrator review
 */
export declare const getAdminManualTopUpReceipt: (id: string, options?: RequestInit) => Promise<Blob>;
export declare const getGetAdminManualTopUpReceiptQueryKey: (id: string) => readonly [`/api/wallet/admin/manual-top-ups/${string}/receipt`];
export declare const getGetAdminManualTopUpReceiptQueryOptions: <TData = Awaited<ReturnType<typeof getAdminManualTopUpReceipt>>, TError = ErrorType<ErrorResponse>>(id: string, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getAdminManualTopUpReceipt>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getAdminManualTopUpReceipt>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetAdminManualTopUpReceiptQueryResult = NonNullable<Awaited<ReturnType<typeof getAdminManualTopUpReceipt>>>;
export type GetAdminManualTopUpReceiptQueryError = ErrorType<ErrorResponse>;
/**
 * @summary View a receipt for administrator review
 */
export declare function useGetAdminManualTopUpReceipt<TData = Awaited<ReturnType<typeof getAdminManualTopUpReceipt>>, TError = ErrorType<ErrorResponse>>(id: string, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getAdminManualTopUpReceipt>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getApproveManualTopUpUrl: (id: string) => string;
/**
 * @summary Approve a manually verified top-up and credit the wallet
 */
export declare const approveManualTopUp: (id: string, options?: RequestInit) => Promise<ApprovedManualTopUpResult>;
export declare const getApproveManualTopUpMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof approveManualTopUp>>, TError, {
        id: string;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof approveManualTopUp>>, TError, {
    id: string;
}, TContext>;
export type ApproveManualTopUpMutationResult = NonNullable<Awaited<ReturnType<typeof approveManualTopUp>>>;
export type ApproveManualTopUpMutationError = ErrorType<ErrorResponse>;
/**
* @summary Approve a manually verified top-up and credit the wallet
*/
export declare const useApproveManualTopUp: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof approveManualTopUp>>, TError, {
        id: string;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof approveManualTopUp>>, TError, {
    id: string;
}, TContext>;
export declare const getRejectManualTopUpUrl: (id: string) => string;
/**
 * @summary Reject a manual top-up request
 */
export declare const rejectManualTopUp: (id: string, options?: RequestInit) => Promise<AdminManualTopUp>;
export declare const getRejectManualTopUpMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof rejectManualTopUp>>, TError, {
        id: string;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof rejectManualTopUp>>, TError, {
    id: string;
}, TContext>;
export type RejectManualTopUpMutationResult = NonNullable<Awaited<ReturnType<typeof rejectManualTopUp>>>;
export type RejectManualTopUpMutationError = ErrorType<ErrorResponse>;
/**
* @summary Reject a manual top-up request
*/
export declare const useRejectManualTopUp: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof rejectManualTopUp>>, TError, {
        id: string;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof rejectManualTopUp>>, TError, {
    id: string;
}, TContext>;
export declare const getUpdateManualPaymentInstructionsUrl: () => string;
/**
 * @summary Set payment instructions displayed to users
 */
export declare const updateManualPaymentInstructions: (manualPaymentInstructionsInput: ManualPaymentInstructionsInput, options?: RequestInit) => Promise<ManualTopUpConfig>;
export declare const getUpdateManualPaymentInstructionsMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof updateManualPaymentInstructions>>, TError, {
        data: BodyType<ManualPaymentInstructionsInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof updateManualPaymentInstructions>>, TError, {
    data: BodyType<ManualPaymentInstructionsInput>;
}, TContext>;
export type UpdateManualPaymentInstructionsMutationResult = NonNullable<Awaited<ReturnType<typeof updateManualPaymentInstructions>>>;
export type UpdateManualPaymentInstructionsMutationBody = BodyType<ManualPaymentInstructionsInput>;
export type UpdateManualPaymentInstructionsMutationError = ErrorType<ErrorResponse>;
/**
* @summary Set payment instructions displayed to users
*/
export declare const useUpdateManualPaymentInstructions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof updateManualPaymentInstructions>>, TError, {
        data: BodyType<ManualPaymentInstructionsInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof updateManualPaymentInstructions>>, TError, {
    data: BodyType<ManualPaymentInstructionsInput>;
}, TContext>;
export {};
//# sourceMappingURL=api.d.ts.map