import { uploadPhoto } from "@/lib/storage";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json(
        { error: "Expected multipart/form-data with field file" },
        { status: 400 },
      );
    }

    const form = await request.formData();
    const entry = form.get("file");

    if (entry === null || typeof entry === "string") {
      return NextResponse.json(
        { error: 'Missing file field "file"' },
        { status: 400 },
      );
    }

    const maybe = entry as { size?: unknown };
    if (typeof maybe.size !== "number" || maybe.size <= 0) {
      return NextResponse.json({ error: "Empty file" }, { status: 400 });
    }

    const blob = entry as Blob;
    const nameField = (entry as { name?: unknown }).name;
    const filename =
      typeof nameField === "string" && nameField.trim().length > 0
        ? nameField.trim()
        : "upload.jpg";

    const bytes = await blob.arrayBuffer();
    const isolated = new Blob([bytes], {
      type:
        blob.type && blob.type.length > 0
          ? blob.type
          : "application/octet-stream",
    });

    const url = await uploadPhoto(isolated, filename);
    return NextResponse.json({ url });
  } catch (error) {
    console.error("POST /api/upload failed:", error);
    const message =
      error instanceof Error
        ? error.message
        : typeof error === "object" &&
            error !== null &&
            "message" in error &&
            typeof (error as { message: unknown }).message === "string"
          ? (error as { message: string }).message
          : "Upload failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
