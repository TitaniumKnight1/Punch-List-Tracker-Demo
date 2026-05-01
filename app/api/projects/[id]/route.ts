import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteParams) {
  try {
    const { id } = await context.params;

    const project = await prisma.project.findUnique({
      where: { id },
      include: {
        items: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    return NextResponse.json({
      id: project.id,
      name: project.name,
      address: project.address,
      status: project.status,
      createdAt: project.createdAt.toISOString(),
      items: project.items.map((item) => ({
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
    });
  } catch (error) {
    console.error("GET /api/projects/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to load project" },
      { status: 500 },
    );
  }
}

type PatchBody = {
  status?: unknown;
};

export async function PATCH(request: Request, context: RouteParams) {
  try {
    const { id } = await context.params;
    const json: unknown = await request.json();
    const body = json as PatchBody;

    if (typeof body.status !== "string") {
      return NextResponse.json(
        { error: "Request body must include status string" },
        { status: 400 },
      );
    }

    const project = await prisma.project.findUnique({ where: { id } });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    if (body.status === "complete") {
      const openOrInProgress = await prisma.punchItem.count({
        where: {
          projectId: id,
          status: { not: "complete" },
        },
      });
      if (openOrInProgress > 0) {
        return NextResponse.json(
          {
            error:
              "Cannot complete project with open or in-progress items",
          },
          { status: 400 },
        );
      }
    }

    const updated = await prisma.project.update({
      where: { id },
      data: { status: body.status },
    });

    return NextResponse.json({
      id: updated.id,
      name: updated.name,
      address: updated.address,
      status: updated.status,
      createdAt: updated.createdAt.toISOString(),
    });
  } catch (error) {
    console.error("PATCH /api/projects/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to update project" },
      { status: 500 },
    );
  }
}
