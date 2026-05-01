import { uploadPhoto } from "@/lib/storage";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

const PRIORITIES = ["low", "normal", "high"] as const;
type Priority = (typeof PRIORITIES)[number];

function isPriority(value: unknown): value is Priority {
  return typeof value === "string" && PRIORITIES.includes(value as Priority);
}

/**
 * FormData file parts in Next.js may be `Blob` instances that do not pass
 * `instanceof File` (different `File` constructor than the global one).
 */
function uploadableFromFormEntry(
  entry: FormDataEntryValue | null,
): { blob: Blob; filename: string } | null {
  if (entry === null || typeof entry === "string") {
    return null;
  }
  if (typeof entry !== "object") {
    return null;
  }
  const maybe = entry as { size?: unknown; name?: unknown };
  if (typeof maybe.size !== "number" || maybe.size <= 0) {
    return null;
  }
  const blob = entry as Blob;
  const nameField = (entry as { name?: unknown }).name;
  const filename =
    typeof nameField === "string" && nameField.trim().length > 0
      ? nameField.trim()
      : "upload.jpg";
  return { blob, filename };
}

function errorMessageFromUnknown(error: unknown): string {
  if (typeof error === "string" && error.trim()) {
    return error;
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  if (typeof error === "object" && error !== null) {
    const o = error as Record<string, unknown>;
    if (typeof o.message === "string" && o.message.trim()) {
      return o.message;
    }
    if (typeof o.msg === "string" && o.msg.trim()) {
      return o.msg;
    }
    if (typeof o.error === "string" && o.error.trim()) {
      return o.error;
    }
    try {
      return JSON.stringify(error);
    } catch {
      return "Failed to create item";
    }
  }
  return "Failed to create item";
}

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteParams) {
  try {
    const { id: projectId } = await context.params;

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const items = await prisma.punchItem.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(
      items.map((item) => ({
        id: item.id,
        projectId: item.projectId,
        location: item.location,
        description: item.description,
        status: item.status,
        priority: item.priority,
        assignedTo: item.assignedTo,
        photo: item.photo,
        createdAt: item.createdAt.toISOString(),
      })),
    );
  } catch (error) {
    console.error("GET /api/projects/[id]/items failed:", error);
    return NextResponse.json(
      { error: "Failed to load items" },
      { status: 500 },
    );
  }
}

type JsonCreateBody = {
  location?: unknown;
  description?: unknown;
  priority?: unknown;
  assignedTo?: unknown;
  photo?: unknown;
};

export async function POST(request: Request, context: RouteParams) {
  try {
    const { id: projectId } = await context.params;

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const contentType = request.headers.get("content-type") ?? "";

    let location: string;
    let description: string;
    let priority: Priority;
    let assignedTo: string | null = null;
    let photo: string | null = null;

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      location = String(form.get("location") ?? "").trim();
      description = String(form.get("description") ?? "").trim();
      const priorityRaw = String(form.get("priority") ?? "normal").trim();
      if (!isPriority(priorityRaw)) {
        return NextResponse.json(
          { error: "priority must be one of: low, normal, high" },
          { status: 400 },
        );
      }
      priority = priorityRaw;
      const assignedRaw = form.get("assignedTo");
      if (typeof assignedRaw === "string" && assignedRaw.trim()) {
        assignedTo = assignedRaw.trim();
      }
      const uploadable = uploadableFromFormEntry(form.get("photo"));
      if (uploadable) {
        // Buffer into a fresh Blob: FormData-backed streams are not always
        // replayable when Supabase re-uploads via fetch (can yield 500 / empty errors).
        const bytes = await uploadable.blob.arrayBuffer();
        const isolated = new Blob([bytes], {
          type:
            uploadable.blob.type && uploadable.blob.type.length > 0
              ? uploadable.blob.type
              : "application/octet-stream",
        });
        photo = await uploadPhoto(isolated, uploadable.filename);
      }
    } else {
      const json: unknown = await request.json();
      const body = json as JsonCreateBody;
      if (typeof body.location !== "string" || typeof body.description !== "string") {
        return NextResponse.json(
          { error: "location and description are required strings" },
          { status: 400 },
        );
      }
      location = body.location.trim();
      description = body.description.trim();
      if (!location || !description) {
        return NextResponse.json(
          { error: "location and description cannot be empty" },
          { status: 400 },
        );
      }
      const pri = body.priority ?? "normal";
      if (!isPriority(pri)) {
        return NextResponse.json(
          { error: "priority must be one of: low, normal, high" },
          { status: 400 },
        );
      }
      priority = pri;
      if (typeof body.assignedTo === "string" && body.assignedTo.trim()) {
        assignedTo = body.assignedTo.trim();
      }
      if (typeof body.photo === "string" && body.photo.trim()) {
        photo = body.photo.trim();
      }
    }

    if (!location || !description) {
      return NextResponse.json(
        { error: "location and description cannot be empty" },
        { status: 400 },
      );
    }

    const item = await prisma.punchItem.create({
      data: {
        projectId,
        location,
        description,
        priority,
        assignedTo,
        photo,
        status: "open",
      },
    });

    return NextResponse.json(
      {
        id: item.id,
        projectId: item.projectId,
        location: item.location,
        description: item.description,
        status: item.status,
        priority: item.priority,
        assignedTo: item.assignedTo,
        photo: item.photo,
        createdAt: item.createdAt.toISOString(),
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST /api/projects/[id]/items failed:", error);
    return NextResponse.json(
      { error: errorMessageFromUnknown(error) },
      { status: 500 },
    );
  }
}
