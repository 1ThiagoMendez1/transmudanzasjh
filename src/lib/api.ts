export async function operation<T>(
  action: string,
  data: unknown = {},
): Promise<T> {
  const r = await fetch("/api/operations/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    cache: "no-store",
  });
  const body = await r.json();
  if (!r.ok) throw Error(body.error || "Operación fallida");
  return body as T;
}
export async function uploadFile(
  owner: "quote" | "journey",
  id: string,
  kind: "photo" | "document",
  file: File,
) {
  const r = await fetch(
    "/api/files?" + new URLSearchParams({ owner, id, kind }),
    {
      method: "POST",
      headers: {
        "Content-Type": file.type || "application/octet-stream",
        "X-File-Name": encodeURIComponent(file.name),
      },
      body: file,
    },
  );
  const value = await r.json();
  if (!r.ok) throw Error(value.error || "Falló la carga");
  return value.url as string;
}
