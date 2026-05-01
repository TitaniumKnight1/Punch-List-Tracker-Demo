import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const projects = await prisma.project.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: { items: true },
        },
      },
    });
    const completedGroups = await prisma.punchItem.groupBy({
      by: ["projectId"],
      where: { status: "complete" },
      _count: { id: true },
    });

    const completedByProjectId = new Map<string, number>(
      completedGroups.map((row) => [row.projectId, row._count.id]),
    );

    const payload = projects.map((project) => ({
      id: project.id,
      name: project.name,
      address: project.address,
      status: project.status,
      createdAt: project.createdAt.toISOString(),
      _count: {
        items: project._count.items,
        completed: completedByProjectId.get(project.id) ?? 0,
      },
    }));

    return NextResponse.json(payload);
  } catch (error) {
    console.error("GET /api/projects failed:", error);
    return NextResponse.json(
      { error: "Failed to load projects" },
      { status: 500 },
    );
  }
}

type ParsedCreateBody =
  | { ok: true; name: string; address: string }
  | { ok: false };

function parseCreateBody(body: unknown): ParsedCreateBody {
  if (typeof body !== "object" || body === null) {
    return { ok: false };
  }
  const record = body as Record<string, unknown>;
  if (typeof record.name !== "string" || typeof record.address !== "string") {
    return { ok: false };
  }
  const name = record.name.trim();
  const address = record.address.trim();
  if (!name || !address) {
    return { ok: false };
  }
  return { ok: true, name, address };
}

export async function POST(request: Request) {
  try {
    const json: unknown = await request.json();
    const parsed = parseCreateBody(json);
    if (!parsed.ok) {
      return NextResponse.json(
        { error: "Request body must include non-empty name and address strings" },
        { status: 400 },
      );
    }

    const project = await prisma.project.create({
      data: {
        name: parsed.name,
        address: parsed.address,
      },
    });

    return NextResponse.json(
      {
        id: project.id,
        name: project.name,
        address: project.address,
        status: project.status,
        createdAt: project.createdAt.toISOString(),
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST /api/projects failed:", error);
    return NextResponse.json(
      { error: "Failed to create project" },
      { status: 500 },
    );
  }
}
