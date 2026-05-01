import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

const STATUS_ORDER: Record<string, number> = {
  open: 0,
  in_progress: 1,
  complete: 2,
};

type RouteParams = { params: Promise<{ id: string; itemId: string }> };

type PatchBody = {
  status?: unknown;
  assignedTo?: unknown;
  photo?: unknown;
};

export async function PATCH(request: Request, context: RouteParams) {
  try {
    const { id: projectId, itemId } = await context.params;
    const json: unknown = await request.json();
    const body = json as PatchBody;

    const item = await prisma.punchItem.findFirst({
      where: { id: itemId, projectId },
    });

    if (!item) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    const data: {
      status?: string;
      assignedTo?: string | null;
      photo?: string | null;
    } = {};

    if (body.assignedTo !== undefined) {
      if (body.assignedTo === null) {
        data.assignedTo = null;
      } else if (typeof body.assignedTo === "string") {
        const t = body.assignedTo.trim();
        data.assignedTo = t.length > 0 ? t : null;
      } else {
        return NextResponse.json(
          { error: "assignedTo must be a string or null" },
          { status: 400 },
        );
      }
    }

    if (body.photo !== undefined) {
      if (body.photo === null) {
        data.photo = null;
      } else if (typeof body.photo === "string") {
        const p = body.photo.trim();
        data.photo = p.length > 0 ? p : null;
      } else {
        return NextResponse.json(
          { error: "photo must be a string or null" },
          { status: 400 },
        );
      }
    }

    if (body.status !== undefined) {
      if (typeof body.status !== "string") {
        return NextResponse.json(
          { error: "status must be a string" },
          { status: 400 },
        );
      }
      const fromRank = STATUS_ORDER[item.status] ?? -1;
      const toRank = STATUS_ORDER[body.status] ?? -1;
      if (fromRank === -1 || toRank === -1) {
        return NextResponse.json(
          {
            error:
              "Status can only move forward: open → in_progress → complete",
          },
          { status: 400 },
        );
      }
      if (toRank < fromRank) {
        return NextResponse.json(
          {
            error:
              "Status can only move forward: open → in_progress → complete",
          },
          { status: 400 },
        );
      }
      if (toRank > fromRank && toRank !== fromRank + 1) {
        return NextResponse.json(
          {
            error:
              "Status can only move forward: open → in_progress → complete",
          },
          { status: 400 },
        );
      }
      data.status = body.status;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { error: "No valid fields to update" },
        { status: 400 },
      );
    }

    const updated = await prisma.punchItem.update({
      where: { id: itemId },
      data,
    });

    return NextResponse.json({
      id: updated.id,
      projectId: updated.projectId,
      location: updated.location,
      description: updated.description,
      status: updated.status,
      priority: updated.priority,
      assignedTo: updated.assignedTo,
      photo: updated.photo,
      createdAt: updated.createdAt.toISOString(),
    });
  } catch (error) {
    console.error("PATCH /api/projects/[id]/items/[itemId] failed:", error);
    return NextResponse.json(
      { error: "Failed to update item" },
      { status: 500 },
    );
  }
}
