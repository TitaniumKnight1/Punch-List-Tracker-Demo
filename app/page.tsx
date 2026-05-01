"use client";

import Link from "next/link";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useState,
} from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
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

type ProjectListItem = {
  id: string;
  name: string;
  address: string;
  status: string;
  createdAt: string;
  _count: {
    items: number;
    completed: number;
  };
};

function isProjectListItem(value: unknown): value is ProjectListItem {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const row = value as Record<string, unknown>;
  if (
    typeof row.id !== "string" ||
    typeof row.name !== "string" ||
    typeof row.address !== "string" ||
    typeof row.status !== "string" ||
    typeof row.createdAt !== "string"
  ) {
    return false;
  }
  const count = row._count;
  if (typeof count !== "object" || count === null) {
    return false;
  }
  const c = count as Record<string, unknown>;
  return (
    typeof c.items === "number" &&
    typeof c.completed === "number"
  );
}

function completionPercent(total: number, completed: number): number {
  if (total === 0) {
    return 0;
  }
  return Math.round((completed / total) * 100);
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

export default function Home() {
  const [projects, setProjects] = useState<ProjectListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/projects");
      if (!res.ok) {
        console.error("Failed to fetch projects:", res.status);
        return;
      }
      const data: unknown = await res.json();
      if (!Array.isArray(data)) {
        console.error("Unexpected projects response shape");
        return;
      }
      setProjects(data.filter(isProjectListItem));
    } catch (error) {
      console.error("Failed to fetch projects:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  async function handleCreateProject(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          address,
        }),
      });
      if (!res.ok) {
        console.error("Failed to create project:", res.status);
        return;
      }
      setName("");
      setAddress("");
      setDialogOpen(false);
      await loadProjects();
    } catch (error) {
      console.error("Failed to create project:", error);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col">
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Punch List Tracker
        </h1>
        <Button
          className="shrink-0 self-start sm:self-auto"
          onClick={() => setDialogOpen(true)}
          type="button"
        >
          New Project
        </Button>
      </header>

      {loading ? (
        <p className="text-muted-foreground">Loading projects…</p>
      ) : projects.length === 0 ? (
        <Card className="border-dashed">
          <CardHeader>
            <CardTitle>No projects yet</CardTitle>
            <CardDescription>
              Create a project to start tracking punch list items on site.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {projects.map((project) => {
            const total = project._count.items;
            const done = project._count.completed;
            const pct = completionPercent(total, done);
            return (
              <li key={project.id}>
                <Link className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" href={`/projects/${project.id}`}>
                  <Card className="h-full border-border/80 shadow-sm transition-all hover:border-primary/25 hover:bg-muted/35 hover:shadow-md">
                    <CardHeader className="gap-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <CardTitle className="text-base leading-snug">
                            {project.name}
                          </CardTitle>
                          <CardDescription className="line-clamp-2">
                            {project.address}
                          </CardDescription>
                        </div>
                        <ProjectStatusBadge status={project.status} />
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                          <span>
                            {done} / {total} complete
                          </span>
                          <span>{pct}%</span>
                        </div>
                        <Progress
                          className="w-full [&_[data-slot=progress-track]]:min-h-2"
                          value={pct}
                        />
                      </div>
                    </CardHeader>
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog onOpenChange={setDialogOpen} open={dialogOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleCreateProject}>
            <DialogHeader>
              <DialogTitle>New project</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-2">
              <div className="grid gap-2">
                <Label htmlFor="project-name">Project name</Label>
                <Input
                  autoComplete="organization"
                  id="project-name"
                  name="name"
                  onChange={(ev) => setName(ev.target.value)}
                  placeholder="e.g. Riverside Tower — Phase 2"
                  required
                  value={name}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="project-address">Address</Label>
                <Input
                  autoComplete="street-address"
                  id="project-address"
                  name="address"
                  onChange={(ev) => setAddress(ev.target.value)}
                  placeholder="Street, city, state"
                  required
                  value={address}
                />
              </div>
            </div>
            <DialogFooter className="border-0 bg-transparent p-0 pt-2 sm:justify-end">
              <Button disabled={submitting} type="submit">
                {submitting ? "Creating…" : "Create project"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
