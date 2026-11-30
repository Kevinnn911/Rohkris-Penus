// File: app/utils/admin-fetch-error.ts

/**
 * Helper terpusat untuk menerjemahkan galat HTTP pada aksi panel admin agar
 * status 401 (sesi berakhir) dan 403 (tidak berizin) tidak tersamar menjadi
 * pesan jaringan generik.
 */
export function parseAdminFetchError(
  err: unknown,
  fallbackMessage: string,
): { message: string; isSessionExpired: boolean; isForbidden: boolean } {
  const fetchErr = err as {
    status?: number;
    statusCode?: number;
    response?: { status?: number };
    data?: { statusMessage?: string; message?: string };
    statusMessage?: string;
    message?: string;
  };
  const status = fetchErr?.statusCode ?? fetchErr?.status ?? fetchErr?.response?.status;
  if (status === 401) {
    return {
      message: "Sesi admin telah berakhir. Silakan muat ulang halaman dan masuk kembali.",
      isSessionExpired: true,
      isForbidden: false,
    };
  }
  if (status === 403) {
    return {
      message:
        fetchErr?.data?.statusMessage ||
        fetchErr?.data?.message ||
        "Akun Anda tidak memiliki izin untuk melakukan aksi ini.",
      isSessionExpired: false,
      isForbidden: true,
    };
  }
  const serverMessage =
    fetchErr?.data?.statusMessage || fetchErr?.data?.message || fetchErr?.statusMessage;
  return {
    message: serverMessage || fallbackMessage,
    isSessionExpired: false,
    isForbidden: false,
  };
}
