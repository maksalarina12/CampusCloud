import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
export const LOCAL = import.meta.env.VITE_CAMPUSCLOUD_MODE !== "aws";
export const SHARED_DEMO =
  import.meta.env.VITE_CAMPUSCLOUD_MODE === "shared-demo";
export const FRONTEND_PREVIEW =
  import.meta.env.VITE_FRONTEND_PREVIEW === "true";
export const API = import.meta.env.VITE_API_URL ?? "/v1";
const tokenKey = "campuscloud.access";
export const accessToken = () => sessionStorage.getItem(tokenKey);
export const setAccessToken = (token?: string) =>
  token
    ? sessionStorage.setItem(tokenKey, token)
    : sessionStorage.removeItem(tokenKey);
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; key?: string } = {},
): Promise<T> {
  if (FRONTEND_PREVIEW) {
    throw new ApiError(
      "Preview frontend: backend AWS belum terhubung. Login dan transaksi belum tersedia online.",
      503,
      "FRONTEND_PREVIEW",
    );
  }
  const token = accessToken();
  const response = await fetch(`${API}${path}`, {
    method: options.method ?? "GET",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.key ? { "Idempotency-Key": options.key } : {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
  const payload = await response.json();
  if (!response.ok) {
    if (response.status === 401 && token) {
      setAccessToken();
      window.dispatchEvent(new Event("campuscloud:expired"));
    }
    const fields = payload.error?.fieldErrors
      ?.map(
        (e: { field: string; message: string }) => `${e.field}: ${e.message}`,
      )
      .join("; ");
    throw new ApiError(
      fields ||
        payload.error?.message ||
        "Permintaan belum berhasil. Coba lagi.",
      response.status,
      payload.error?.code ?? "UNKNOWN",
    );
  }
  return payload.data as T;
}
export function useData<T>(path: string | undefined, poll = false) {
  return useQuery<T, ApiError>({
    queryKey: [path],
    queryFn: () => api<T>(path!),
    enabled: !!path,
    staleTime: 10000,
    refetchInterval: SHARED_DEMO ? 5000 : poll ? 20000 : false,
    refetchIntervalInBackground: false,
    retry: (count, e) => e.status >= 500 && count < 2,
  });
}
export function useAction<T, V>(
  fn: (variables: V) => Promise<T>,
  onSuccess?: (value: T) => void,
) {
  const query = useQueryClient();
  return useMutation<T, Error, V>({
    mutationFn: fn,
    onSuccess: async (value) => {
      await query.invalidateQueries();
      onSuccess?.(value);
    },
  });
}
export async function uploadFile(ticketId: string, file: File) {
  if (
    !["image/png", "image/jpeg"].includes(file.type) ||
    file.size > (SHARED_DEMO ? 2 : 5) * 1024 * 1024
  )
    throw new Error(`Pilih JPG/PNG maksimal ${SHARED_DEMO ? 2 : 5} MiB.`);
  const p = await api<{
    attachment: { id: string };
    upload: {
      url: string;
      method: "PUT" | "POST";
      fields?: Record<string, string>;
    };
  }>(`/tickets/${ticketId}/attachments/presign`, {
    method: "POST",
    body: { mime: file.type, size: file.size },
  });
  let response: Response;
  if (p.upload.method === "POST") {
    const form = new FormData();
    for (const [key, value] of Object.entries(p.upload.fields ?? {}))
      form.append(key, value);
    form.append("file", file);
    response = await fetch(p.upload.url, { method: "POST", body: form });
  } else {
    const url = p.upload.url.startsWith("/v1")
      ? `${API}${p.upload.url.slice(3)}`
      : p.upload.url;
    response = await fetch(url, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken()}`,
        "Content-Type": file.type,
      },
      body: file,
    });
  }
  if (!response.ok)
    throw new Error(
      "Unggahan gagal. Periksa tipe dan ukuran file lalu coba lagi.",
    );
  return api(`/tickets/${ticketId}/attachments/complete`, {
    method: "POST",
    body: { attachmentId: p.attachment.id },
  });
}
export async function downloadAttachment(
  ticketId: string,
  attachmentId: string,
  extension: string,
) {
  const r = await fetch(
    `${API}/tickets/${ticketId}/attachments/${attachmentId}`,
    { headers: { Authorization: `Bearer ${accessToken()}` } },
  );
  if (!r.ok) throw new Error("Lampiran tidak dapat diunduh.");
  if (r.headers.get("content-type")?.includes("application/json")) {
    const result = await r.json();
    const url = new URL(result.data.url);
    if (url.protocol !== "https:")
      throw new Error("Tautan unduhan tidak aman.");
    const a = document.createElement("a");
    a.href = url.href;
    a.rel = "noreferrer";
    a.click();
    return;
  }
  const url = URL.createObjectURL(await r.blob()),
    a = document.createElement("a");
  a.href = url;
  a.download = `lampiran.${extension}`;
  a.click();
  URL.revokeObjectURL(url);
}
