import { createClient } from "@supabase/supabase-js";

function getServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY",
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Uploads a file to the `punch-photos` bucket and returns its public URL.
 * Accepts `Blob` because `FormData` entries in the App Router may not pass
 * `instanceof File` (undici vs global `File` constructor mismatch).
 * Requires a public bucket (or signed URLs — adjust when implementing).
 */
export async function uploadPhoto(
  body: Blob,
  filenameHint = "upload.bin",
): Promise<string> {
  const supabase = getServiceRoleClient();
  const extensionFromName = filenameHint.includes(".")
    ? filenameHint.split(".").pop()
    : undefined;
  const extension =
    extensionFromName && extensionFromName.length > 0
      ? extensionFromName
      : body.type === "image/png"
        ? "png"
        : body.type === "image/jpeg" || body.type === "image/jpg"
          ? "jpg"
          : body.type === "image/webp"
            ? "webp"
            : body.type === "image/gif"
              ? "gif"
              : "bin";
  const objectPath = `${crypto.randomUUID()}.${extension}`;

  const contentType =
    body.type && body.type.length > 0
      ? body.type
      : "application/octet-stream";

  const { error: uploadError } = await supabase.storage
    .from("punch-photos")
    .upload(objectPath, body, {
      contentType,
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadError) {
    throw uploadError;
  }

  const { data } = supabase.storage
    .from("punch-photos")
    .getPublicUrl(objectPath);

  return data.publicUrl;
}
