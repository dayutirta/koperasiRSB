/**
 * BRI SNAP BI Client
 *
 * Mode sandbox: semua BRI call dibungkus try/catch.
 * Jika BRI return error (network, 4xx, 5xx), fallback ke response dummy
 * yang strukturnya identik dengan response BRI asli.
 * Saat production: ganti BRI_ENV=production, base URL otomatis ke prod.
 */
import axios from "axios";
import { env } from "../config/env.js";
import { signBriToken, signBriRequest, nowISOForToken, nowWIB } from "./crypto.js";

// ── HTTP Client ───────────────────────────────────────────────────────────────

const http = axios.create({
  baseURL: env.bri.baseUrl,
  timeout: 15_000,
});

http.interceptors.response.use(
  (res) => res,
  (err) => {
    throw {
      statusCode: err.response?.status ?? 500,
      message: err.response?.data?.responseMessage ?? err.message ?? "BRI API error",
      raw: env.isSandbox ? err.response?.data : undefined,
    };
  }
);

// ── Token Cache ───────────────────────────────────────────────────────────────

let tokenCache: { accessToken: string | null; expiresAt: number } = {
  accessToken: null,
  expiresAt: 0,
};
let pendingRefresh: Promise<string> | null = null;

export async function getBriToken(): Promise<string> {
  const now = Date.now();

  if (tokenCache.accessToken && tokenCache.expiresAt > now + 60_000) {
    return tokenCache.accessToken;
  }

  if (pendingRefresh) return pendingRefresh;

  pendingRefresh = _doRefresh().finally(() => {
    pendingRefresh = null;
  });
  return pendingRefresh;
}

async function _doRefresh(): Promise<string> {
  const timestamp = nowISOForToken();
  const signature = signBriToken(timestamp);

  const { data } = await http.post(
    "/snap/v1.0/access-token/b2b",
    { grantType: "client_credentials" },
    {
      headers: {
        "Content-Type": "application/json",
        "X-CLIENT-KEY": env.bri.clientId,
        "X-TIMESTAMP": timestamp,
        "X-SIGNATURE": signature,
      },
    }
  );

  const expiresIn = parseInt(String(data.expiresIn ?? data.expires_in ?? "900"), 10);
  tokenCache = {
    accessToken: data.accessToken ?? data.access_token,
    expiresAt: Date.now() + expiresIn * 1000,
  };

  return tokenCache.accessToken!;
}

export function invalidateBriToken() {
  tokenCache = { accessToken: null, expiresAt: 0 };
  pendingRefresh = null;
}

// ── SNAP Headers Builder ──────────────────────────────────────────────────────

const xExternalId = () => Date.now().toString().slice(-9);

async function snapHeaders(method: string, path: string, body: unknown) {
  const token = await getBriToken();
  const ts = new Date().toISOString();
  const signature = signBriRequest({ method, path, accessToken: token, body, timestamp: ts });

  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "X-TIMESTAMP": ts,
    "X-CLIENT-KEY": env.bri.clientId,
    "X-PARTNER-ID": env.bri.clientId,
    "X-EXTERNAL-ID": xExternalId(),
    "CHANNEL-ID": env.bri.channelId,
    "X-SIGNATURE": signature,
  };
}

// ── Dummy Response Factories ──────────────────────────────────────────────────
// Struktur identik dengan response BRI asli — hanya data di-mock.
// Semua bertanda [SANDBOX-DUMMY].

function dummyBalance(accountNo: string) {
  return {
    responseCode: "2001100",
    responseMessage: "Successful",
    accountNo,
    name: "KOPERASI RSB [SANDBOX-DUMMY]",
    accountInfos: {
      balanceType: "Cash",
      amount: { value: "50000000.00", currency: "IDR" },
      floatAmount: { value: "0.00", currency: "IDR" },
      holdAmount: { value: "0.00", currency: "IDR" },
      availableBalance: { value: "50000000.00", currency: "IDR" },
      ledgerBalance: { value: "50000000.00", currency: "IDR" },
      currentMultilateralLimit: { value: "0.00", currency: "IDR" },
      registrationStatusCode: "0001",
      status: "0001",
    },
  };
}

function dummyStatement(accountNo: string) {
  return {
    responseCode: "2001100",
    responseMessage: "Successful",
    accountNo,
    detailData: [
      {
        transactionDate: nowWIB(),
        remark: "CR SETORAN TUNAI [SANDBOX-DUMMY]",
        type: "C",
        amount: { value: "1000000.00", currency: "IDR" },
        balance: { value: "50000000.00", currency: "IDR" },
      },
      {
        transactionDate: nowWIB(new Date(Date.now() - 86_400_000)),
        remark: "DR TRANSFER KELUAR [SANDBOX-DUMMY]",
        type: "D",
        amount: { value: "500000.00", currency: "IDR" },
        balance: { value: "49000000.00", currency: "IDR" },
      },
    ],
  };
}

function dummyTransfer(partnerReferenceNo: string, amount: number) {
  return {
    responseCode: "2001100",
    responseMessage: "Successful",
    referenceNo: `BRI${Date.now()}DUMMY`,
    partnerReferenceNo,
    amount: { value: amount.toFixed(2), currency: "IDR" },
    beneficiaryAccountNo: "DUMMY",
    transactionDate: nowWIB(),
    additionalInfo: { sandbox: true },
  };
}

function dummyStatus(originalPartnerReferenceNo: string) {
  return {
    responseCode: "2001100",
    responseMessage: "Successful",
    originalReferenceNo: `BRI${Date.now()}DUMMY`,
    originalPartnerReferenceNo,
    serviceCode: "17",
    latestTransactionStatus: "00",
    transactionStatusDesc: "SUCCESS [SANDBOX-DUMMY]",
    amount: { value: "0.00", currency: "IDR" },
    transactionDate: nowWIB(),
  };
}

// ── Public API — semua dengan sandbox fallback ────────────────────────────────

export async function briBalanceInquiry(accountNo: string) {
  const path = "/snap/v1.0/balance-inquiry";
  const body = { accountNo };
  try {
    const headers = await snapHeaders("POST", path, body);
    const { data } = await http.post(path, body, { headers });
    return data;
  } catch (err) {
    if (!env.isSandbox) throw err;
    console.warn("[BRI] Balance inquiry gagal (sandbox), pakai dummy");
    return dummyBalance(accountNo);
  }
}

export async function briBankStatement(
  accountNo: string,
  dateFrom: string,
  dateTo: string
) {
  const path = "/snap/v1.1/bank-statement";

  const from = new Date(`${dateFrom}T00:00:00+07:00`);
  let to = new Date(`${dateTo}T00:00:00+07:00`);
  if (to <= from) to = new Date(from.getTime() + 86_400_000);
  const maxTo = new Date(from.getTime() + 7 * 86_400_000);
  if (to > maxTo) to = maxTo;

  const pad = (n: number) => String(n).padStart(2, "0");
  const fmtWib = (d: Date) => {
    const w = new Date(d.getTime() + 7 * 3_600_000);
    return `${w.getUTCFullYear()}-${pad(w.getUTCMonth() + 1)}-${pad(w.getUTCDate())}T00:00:00+07:00`;
  };

  const body = {
    accountNo,
    fromDateTime: fmtWib(from),
    toDateTime: fmtWib(to),
  };

  try {
    const headers = await snapHeaders("POST", path, body);
    const { data } = await http.post(path, body, { headers });
    return data;
  } catch (err) {
    if (!env.isSandbox) throw err;
    console.warn("[BRI] Bank statement gagal (sandbox), pakai dummy");
    return dummyStatement(accountNo);
  }
}

export async function briTransferIntrabank(params: {
  sourceAccountNo: string;
  beneficiaryAccountNo: string;
  amount: number;
  remark?: string;
  partnerReferenceNo?: string;
  customerReference?: string;
}) {
  const path = "/intrabank/snap/v2.0/transfer-intrabank";
  const partnerRef = params.partnerReferenceNo ?? Date.now().toString();
  const body = {
    partnerReferenceNo: partnerRef,
    amount: { value: params.amount.toFixed(2), currency: "IDR" },
    beneficiaryAccountNo: params.beneficiaryAccountNo,
    sourceAccountNo: params.sourceAccountNo,
    transactionDate: nowWIB(),
    customerReference: params.customerReference ?? "REF001",
    feeType: "OUR",
    remark: params.remark ?? "Transfer Koperasi RSB",
    additionalInfo: {},
  };
  try {
    const headers = await snapHeaders("POST", path, body);
    const { data } = await http.post(path, body, { headers });
    return data;
  } catch (err) {
    if (!env.isSandbox) throw err;
    console.warn("[BRI] Transfer intrabank gagal (sandbox), pakai dummy");
    return dummyTransfer(partnerRef, params.amount);
  }
}

export async function briTransferInterbank(params: {
  sourceAccountNo: string;
  beneficiaryBankCode: string;
  beneficiaryBankName?: string;
  beneficiaryAccountNo: string;
  beneficiaryAccountName?: string;
  amount: number;
  remark?: string;
  partnerReferenceNo?: string;
  customerReference?: string;
}) {
  const path = "/interbank/snap/v1.0/transfer-interbank";
  const partnerRef = params.partnerReferenceNo ?? Date.now().toString().slice(-20);

  let resolvedName = params.beneficiaryAccountName?.trim() ?? "";
  if (!resolvedName) {
    // Coba inquiry, fallback dummy di sandbox
    try {
      const inquiryPath = "/interbank/snap/v1.0/account-inquiry-external";
      const inquiryBody = {
        beneficiaryBankCode: params.beneficiaryBankCode,
        beneficiaryAccountNo: params.beneficiaryAccountNo,
        additionalInfo: { serviceCode: "16", deviceId: "12345679237", channel: "mobilephone" },
      };
      const headers = await snapHeaders("POST", inquiryPath, inquiryBody);
      const { data } = await http.post(inquiryPath, inquiryBody, { headers });
      resolvedName = data?.beneficiaryAccountName ?? "Dummy";
    } catch {
      resolvedName = "Dummy";
    }
  }

  const body = {
    partnerReferenceNo: partnerRef,
    amount: { value: params.amount.toFixed(2), currency: "IDR" },
    beneficiaryAccountName: resolvedName,
    beneficiaryAccountNo: params.beneficiaryAccountNo,
    beneficiaryBankCode: params.beneficiaryBankCode,
    beneficiaryBankName: params.beneficiaryBankName ?? "",
    sourceAccountNo: params.sourceAccountNo,
    transactionDate: nowWIB(),
    customerReference: params.customerReference ?? "REF001",
    additionalInfo: {
      deviceId: "12345679237",
      channel: "mobilephone",
      serviceCode: "18",
    },
  };

  try {
    const headers = await snapHeaders("POST", path, body);
    const { data } = await http.post(path, body, { headers });
    return data;
  } catch (err) {
    if (!env.isSandbox) throw err;
    console.warn("[BRI] Transfer interbank gagal (sandbox), pakai dummy");
    return dummyTransfer(partnerRef, params.amount);
  }
}

export async function briStatusInquiry(params: {
  originalReferenceNo?: string;
  originalPartnerReferenceNo?: string;
  serviceCode?: string;
}) {
  const path = "/snap/v1.0/transfer/status";
  const body = {
    originalReferenceNo: params.originalReferenceNo ?? "",
    originalPartnerReferenceNo: params.originalPartnerReferenceNo ?? "",
    serviceCode: params.serviceCode ?? "17",
    transactionDate: nowWIB(),
    additionalInfo: {},
  };
  try {
    const headers = await snapHeaders("POST", path, body);
    const { data } = await http.post(path, body, { headers });
    return data;
  } catch (err) {
    if (!env.isSandbox) throw err;
    console.warn("[BRI] Status inquiry gagal (sandbox), pakai dummy");
    return dummyStatus(params.originalPartnerReferenceNo ?? "");
  }
}
