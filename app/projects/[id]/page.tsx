"use client";

import Link from "next/link";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useState,
} from "react";
import { useParams } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

type PunchItemRow = {
  id: string;
  projectId: string;
  location: string;
  description: string;
  status: string;
  priority: string;
  assignedTo: string | null;
  photo: string | null;
  createdAt: string;
};

type ProjectDetail = {
  id: string;
  name: string;
  address: string;
  status: string;
  createdAt: string;
  items: PunchItemRow[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Parse JSON error bodies; fall back when the server returns HTML or empty. */
async function readErrorPayload(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text.trim()) {
    return { status: res.status, statusText: res.statusText };
  }
  try {
    const parsed = JSON.parse(text) as unknown;
    if (
      parsed !== null &&
      typeof parsed === "object" &&
      Object.keys(parsed as object).length === 0
    ) {
      return {
        _note: "Server returned empty JSON object",
        status: res.status,
        statusText: res.statusText,
      };
    }
    return parsed;
  } catch {
    return {
      status: res.status,
      statusText: res.statusText,
      raw: text.slice(0, 400),
    };
  }
}

function parseUploadUrl(value: unknown): string | null {
  if (!isRecord(value)) {
    return null;
  }
  if (typeof value.url !== "string" || !value.url.trim()) {
    return null;
  }
  return value.url.trim();
}

function parsePunchItem(value: unknown): PunchItemRow | null {
  if (!isRecord(value)) {
    return null;
  }
  if (
    typeof value.id !== "string" ||
    typeof value.projectId !== "string" ||
    typeof value.location !== "string" ||
    typeof value.description !== "string" ||
    typeof value.status !== "string" ||
    typeof value.priority !== "string" ||
    typeof value.createdAt !== "string"
  ) {
    return null;
  }
  const assignedTo =
    value.assignedTo === null || typeof value.assignedTo === "string"
      ? value.assignedTo
      : null;
  const photo =
    value.photo === null || typeof value.photo === "string"
      ? value.photo
      : null;
  return {
    id: value.id,
    projectId: value.projectId,
    location: value.location,
    description: value.description,
    status: value.status,
    priority: value.priority,
    assignedTo,
    photo,
    createdAt: value.createdAt,
  };
}

function parseProjectDetail(value: unknown): ProjectDetail | null {
  if (!isRecord(value)) {
    return null;
  }
  if (
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.address !== "string" ||
    typeof value.status !== "string" ||
    typeof value.createdAt !== "string" ||
    !Array.isArray(value.items)
  ) {
    return null;
  }
  const items: PunchItemRow[] = [];
  for (const el of value.items) {
    const row = parsePunchItem(el);
    if (!row) {
      return null;
    }
    items.push(row);
  }
  return {
    id: value.id,
    name: value.name,
    address: value.address,
    status: value.status,
    createdAt: value.createdAt,
    items,
  };
}

function ProjectStatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  if (normalized === "complete") {
    return (
      <Badge
        className="border border-emerald-500/30 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
        variant="outline"
      >
        {status}
      </Badge>
    );
  }
  if (normalized === "active") {
    return (
      <Badge
        className="border border-blue-500/30 bg-blue-500/15 text-blue-800 dark:text-blue-200"
        variant="outline"
      >
        {status}
      </Badge>
    );
  }
  return <Badge variant="secondary">{status}</Badge>;
}

function PriorityBadge({ priority }: { priority: string }) {
  const p = priority.toLowerCase();
  if (p === "low") {
    return (
      <Badge className="bg-muted text-muted-foreground" variant="secondary">
        {priority}
      </Badge>
    );
  }
  if (p === "normal") {
    return (
      <Badge
        className="border border-blue-500/30 bg-blue-500/15 text-blue-800 dark:text-blue-200"
        variant="outline"
      >
        {priority}
      </Badge>
    );
  }
  if (p === "high") {
    return (
      <Badge
        className="border border-red-500/40 bg-red-500/15 text-red-800 dark:text-red-200"
        variant="outline"
      >
        {priority}
      </Badge>
    );
  }
  return <Badge variant="secondary">{priority}</Badge>;
}

function ItemStatusBadge({ status }: { status: string }) {
  const s = status.toLowerCase();
  if (s === "open") {
    return (
      <Badge
        className="border border-amber-500/40 bg-amber-400/20 text-amber-950 dark:text-amber-100"
        variant="outline"
      >
        {status}
      </Badge>
    );
  }
  if (s === "in_progress") {
    return (
      <Badge
        className="border border-orange-500/40 bg-orange-400/15 text-orange-900 dark:text-orange-100"
        variant="outline"
      >
        {status.replace(/_/g, " ")}
      </Badge>
    );
  }
  if (s === "complete") {
    return (
      <Badge
        className="border border-emerald-500/30 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
        variant="outline"
      >
        {status}
      </Badge>
    );
  }
  return <Badge variant="secondary">{status}</Badge>;
}

type PriorityValue = "low" | "normal" | "high";

function completionPercent(items: PunchItemRow[]): number {
  const total = items.length;
  if (total === 0) {
    return 0;
  }
  const done = items.filter((i) => i.status === "complete").length;
  return Math.round((done / total) * 100);
}

function aggregateLocation(items: PunchItemRow[]) {
  const map = new Map<
    string,
    { open: number; complete: number }
  >();
  for (const item of items) {
    const loc = item.location || "(unspecified)";
    if (!map.has(loc)) {
      map.set(loc, { open: 0, complete: 0 });
    }
    const row = map.get(loc);
    if (!row) {
      continue;
    }
    if (item.status === "complete") {
      row.complete += 1;
    } else {
      row.open += 1;
    }
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
}

function aggregatePriority(items: PunchItemRow[]) {
  const keys: PriorityValue[] = ["low", "normal", "high"];
  const map = new Map<
    string,
    { open: number; complete: number }
  >();
  for (const k of keys) {
    map.set(k, { open: 0, complete: 0 });
  }
  for (const item of items) {
    const pk = item.priority.toLowerCase();
    const row = map.get(pk);
    if (!row) {
      continue;
    }
    if (item.status === "complete") {
      row.complete += 1;
    } else {
      row.open += 1;
    }
  }
  return keys.map((k) => [k, map.get(k)!] as const);
}

function aggregateAssignee(items: PunchItemRow[]) {
  const map = new Map<
    string,
    { open: number; complete: number }
  >();
  for (const item of items) {
    if (!item.assignedTo || !item.assignedTo.trim()) {
      continue;
    }
    const key = item.assignedTo.trim();
    if (!map.has(key)) {
      map.set(key, { open: 0, complete: 0 });
    }
    const row = map.get(key);
    if (!row) {
      continue;
    }
    if (item.status === "complete") {
      row.complete += 1;
    } else {
      row.open += 1;
    }
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
}

export default function ProjectDetailPage() {
  const params = useParams();
  const projectId =
    typeof params.id === "string" ? params.id : undefined;

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<PriorityValue>("normal");
  const [assignedTo, setAssignedTo] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [submittingItem, setSubmittingItem] = useState(false);

  const [markingComplete, setMarkingComplete] = useState(false);
  const [itemActionId, setItemActionId] = useState<string | null>(null);

  const loadProject = useCallback(async () => {
    if (!projectId) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`/api/projects/${projectId}`);
      if (res.status === 404) {
        setNotFound(true);
        setProject(null);
        return;
      }
      if (!res.ok) {
        console.error("Failed to load project:", res.status);
        setProject(null);
        return;
      }
      const json: unknown = await res.json();
      const parsed = parseProjectDetail(json);
      if (!parsed) {
        console.error("Invalid project payload");
        setProject(null);
        return;
      }
      setNotFound(false);
      setProject(parsed);
    } catch (error) {
      console.error("Failed to load project:", error);
      setProject(null);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadProject();
  }, [loadProject]);

  async function handleAddItem(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!projectId) {
      return;
    }
    setSubmittingItem(true);
    try {
      let photoUrl: string | undefined;

      if (photoFile && photoFile.size > 0) {
        const uploadForm = new FormData();
        uploadForm.set("file", photoFile);
        const uploadRes = await fetch("/api/upload", {
          method: "POST",
          body: uploadForm,
        });
        if (!uploadRes.ok) {
          const err = await readErrorPayload(uploadRes);
          console.error("Failed to upload photo:", uploadRes.status, err);
          return;
        }
        const uploadJson: unknown = await uploadRes.json();
        const parsedUrl = parseUploadUrl(uploadJson);
        if (!parsedUrl) {
          console.error("Invalid upload response:", uploadJson);
          return;
        }
        photoUrl = parsedUrl;
      }

      const res = await fetch(`/api/projects/${projectId}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          location,
          description,
          priority,
          assignedTo: assignedTo.trim() ? assignedTo.trim() : undefined,
          ...(photoUrl !== undefined ? { photo: photoUrl } : {}),
        }),
      });
      if (!res.ok) {
        const err = await readErrorPayload(res);
        console.error("Failed to create item:", res.status, err);
        return;
      }
      setLocation("");
      setDescription("");
      setPriority("normal");
      setAssignedTo("");
      setPhotoFile(null);
      setDialogOpen(false);
      await loadProject();
    } catch (error) {
      console.error("Failed to create item:", error);
    } finally {
      setSubmittingItem(false);
    }
  }

  async function advanceItemStatus(item: PunchItemRow, next: string) {
    if (!projectId) {
      return;
    }
    setItemActionId(item.id);
    try {
      const res = await fetch(
        `/api/projects/${projectId}/items/${item.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: next }),
        },
      );
      if (!res.ok) {
        const err = await readErrorPayload(res);
        console.error("Failed to update item:", res.status, err);
        return;
      }
      await loadProject();
    } catch (error) {
      console.error("Failed to update item:", error);
    } finally {
      setItemActionId(null);
    }
  }

  async function handleMarkProjectComplete() {
    if (!projectId) {
      return;
    }
    setMarkingComplete(true);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "complete" }),
      });
      if (!res.ok) {
        const err = await readErrorPayload(res);
        console.error("Failed to complete project:", res.status, err);
        return;
      }
      await loadProject();
    } catch (error) {
      console.error("Failed to complete project:", error);
    } finally {
      setMarkingComplete(false);
    }
  }

  if (!projectId) {
    return (
      <main>
        <p className="text-muted-foreground">Invalid project link.</p>
      </main>
    );
  }

  if (loading && !project) {
    return (
      <main>
        <p className="text-muted-foreground">Loading project…</p>
      </main>
    );
  }

  if (notFound || !project) {
    return (
      <main>
        <Link className="text-sm text-primary underline-offset-4 hover:underline" href="/">
          ← Back to projects
        </Link>
        <p className="mt-6 text-muted-foreground">Project not found.</p>
      </main>
    );
  }

  const items = project.items;
  const pct = completionPercent(items);
  const allItemsComplete =
    items.length > 0 && items.every((i) => i.status === "complete");
  const markCompleteDisabled =
    !allItemsComplete ||
    project.status.toLowerCase() === "complete" ||
    markingComplete;

  return (
    <main className="flex flex-col">
      <div className="mb-6">
        <Link
          className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          href="/"
        >
          ← Back to projects
        </Link>
      </div>

      <header className="mb-8 flex flex-col gap-3 border-b border-border pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            {project.name}
          </h1>
          <p className="text-muted-foreground">{project.address}</p>
        </div>
        <ProjectStatusBadge status={project.status} />
      </header>

      <Tabs defaultValue="items">
        <TabsList className="mb-6 w-full max-w-md">
          <TabsTrigger className="flex-1" value="items">
            Items
          </TabsTrigger>
          <TabsTrigger className="flex-1" value="dashboard">
            Dashboard
          </TabsTrigger>
        </TabsList>

        <TabsContent className="outline-none" value="items">
          <div className="mb-6 flex justify-end">
            <Button onClick={() => setDialogOpen(true)} type="button">
              Add Item
            </Button>
          </div>

          {items.length === 0 ? (
            <Card className="border-dashed">
              <CardHeader>
                <CardTitle>No punch items yet</CardTitle>
                <CardDescription>
                  Add an item to track work that needs to be finished on site.
                </CardDescription>
              </CardHeader>
            </Card>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {items.map((item) => (
                <li key={item.id}>
                  <Card>
                    <CardHeader className="gap-3 space-y-3">
                      <div className="space-y-1">
                        <CardTitle className="text-base leading-snug">
                          {item.location}
                        </CardTitle>
                        <CardDescription className="text-foreground/90">
                          {item.description}
                        </CardDescription>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <PriorityBadge priority={item.priority} />
                        <ItemStatusBadge status={item.status} />
                      </div>
                      {item.assignedTo ? (
                        <p className="text-xs text-muted-foreground">
                          Assigned to <span className="font-medium">{item.assignedTo}</span>
                        </p>
                      ) : null}
                      {item.photo ? (
                        <button
                          className="relative block w-full overflow-hidden rounded-lg border bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                          onClick={() => {
                            if (item.photo) {
                              window.open(
                                item.photo,
                                "_blank",
                                "noopener,noreferrer",
                              );
                            }
                          }}
                          type="button"
                        >
                          {/* External Supabase URLs — avoid next/image remote config */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            alt=""
                            className="h-36 w-full object-cover"
                            src={item.photo}
                          />
                          <span className="sr-only">Open photo</span>
                        </button>
                      ) : null}
                      <div className="flex flex-wrap gap-2 pt-1">
                        {item.status === "open" ? (
                          <Button
                            disabled={itemActionId === item.id}
                            onClick={() =>
                              void advanceItemStatus(item, "in_progress")
                            }
                            size="sm"
                            type="button"
                            variant="secondary"
                          >
                            {itemActionId === item.id ? "…" : "Start"}
                          </Button>
                        ) : null}
                        {item.status === "in_progress" ? (
                          <Button
                            disabled={itemActionId === item.id}
                            onClick={() =>
                              void advanceItemStatus(item, "complete")
                            }
                            size="sm"
                            type="button"
                          >
                            {itemActionId === item.id ? "…" : "Complete"}
                          </Button>
                        ) : null}
                      </div>
                    </CardHeader>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent className="outline-none" value="dashboard">
          <section className="space-y-8">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Overall completion</CardTitle>
                <CardDescription>
                  Share of punch items marked complete for this project.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-4xl font-semibold tabular-nums">
                    {pct}%
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {items.filter((i) => i.status === "complete").length} /{" "}
                    {items.length} items
                  </span>
                </div>
                <Progress
                  className="w-full [&_[data-slot=progress-track]]:min-h-2"
                  value={pct}
                />
              </CardContent>
            </Card>

            <div className="space-y-2">
              <Button
                className={cn(
                  "w-full sm:w-auto",
                  "disabled:cursor-not-allowed disabled:opacity-45 disabled:saturate-50",
                )}
                disabled={markCompleteDisabled}
                onClick={() => void handleMarkProjectComplete()}
                type="button"
              >
                {markingComplete ? "Updating…" : "Mark Project Complete"}
              </Button>
              <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
                All items must be complete to close this project.
              </p>
            </div>

            {items.length === 0 ? (
              <Card className="border-dashed">
                <CardHeader>
                  <CardTitle className="text-base">No punch items yet</CardTitle>
                  <CardDescription>
                    Switch to the Items tab and add work items. Breakdowns by
                    location, priority, and assignee will show here once you have
                    data.
                  </CardDescription>
                </CardHeader>
              </Card>
            ) : (
              <>
                <section className="space-y-3">
                  <h2 className="font-heading text-base font-semibold">
                    By location
                  </h2>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {aggregateLocation(items).map(([loc, counts]) => (
                      <Card key={loc}>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm font-medium">{loc}</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-1 text-sm text-muted-foreground">
                          <p>Open / in progress: {counts.open}</p>
                          <p>Complete: {counts.complete}</p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </section>

                <section className="space-y-3">
                  <h2 className="font-heading text-base font-semibold">
                    By priority
                  </h2>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {aggregatePriority(items).map(([pri, counts]) => (
                      <Card key={pri}>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm font-medium capitalize">
                            {pri}
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-1 text-sm text-muted-foreground">
                          <p>Open / in progress: {counts.open}</p>
                          <p>Complete: {counts.complete}</p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </section>

                <section className="space-y-3">
                  <h2 className="font-heading text-base font-semibold">
                    By assignee
                  </h2>
                  {aggregateAssignee(items).length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No assigned items yet (assignees are optional).
                    </p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {aggregateAssignee(items).map(([name, counts]) => (
                        <Card key={name}>
                          <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">{name}</CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-1 text-sm text-muted-foreground">
                            <p>Open / in progress: {counts.open}</p>
                            <p>Complete: {counts.complete}</p>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </section>
        </TabsContent>
      </Tabs>

      <Dialog onOpenChange={setDialogOpen} open={dialogOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={(e) => void handleAddItem(e)}>
            <DialogHeader>
              <DialogTitle>Add punch item</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-2">
              <div className="grid gap-2">
                <Label htmlFor="item-location">Location</Label>
                <Input
                  id="item-location"
                  onChange={(ev) => setLocation(ev.target.value)}
                  placeholder="e.g. Unit 12 — Kitchen"
                  required
                  value={location}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="item-description">Description</Label>
                <Input
                  id="item-description"
                  onChange={(ev) => setDescription(ev.target.value)}
                  placeholder="What needs to be fixed?"
                  required
                  value={description}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="item-priority">Priority</Label>
                <Select
                  onValueChange={(v) => setPriority(v as PriorityValue)}
                  value={priority}
                >
                  <SelectTrigger className="w-full" id="item-priority">
                    <SelectValue placeholder="Priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="item-assigned">Assigned to (optional)</Label>
                <Input
                  id="item-assigned"
                  onChange={(ev) => setAssignedTo(ev.target.value)}
                  placeholder="Name or crew"
                  value={assignedTo}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="item-photo">Photo (optional)</Label>
                <Input
                  accept="image/*"
                  id="item-photo"
                  onChange={(ev) => {
                    const f = ev.target.files?.[0];
                    setPhotoFile(f ?? null);
                  }}
                  type="file"
                />
              </div>
            </div>
            <DialogFooter className="border-0 bg-transparent p-0 pt-2 sm:justify-end">
              <Button disabled={submittingItem} type="submit">
                {submittingItem ? "Saving…" : "Add item"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}
