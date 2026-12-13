import { memo, type CSSProperties } from "react";
import { useNavigate } from "@tanstack/react-router";
import { T, msg, part, plural, useGT, useMessages } from "gt-react";

import {
  hasUnseenCompletion,
  resolveThreadListRowStatus,
  type ThreadListStatus,
} from "@t3tools/client-runtime/state/thread-status";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";

import { isElectron } from "~/env";
import { cn } from "~/lib/utils";
import { workspaceAreaProps } from "~/lib/workspaceFocus";
import { useProjects, useVisibleThreadShells } from "~/state/entities";
import { WorkspaceBreadcrumb, WorkspaceBreadcrumbItem } from "~/components/WorkspaceBreadcrumb";
import { WorkspacePageContainer } from "~/components/WorkspacePageContainer";
import { WorkspacePageHeader } from "~/components/WorkspacePageHeader";
import { Badge } from "~/components/ui/badge";
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription } from "~/components/ui/empty";
import { SidebarInset } from "~/components/ui/sidebar";

const STATUS_COLOR: Record<ThreadListStatus, string> = {
  working: "var(--color-success)",
  preparing: "var(--color-success)",
  waiting: "var(--color-muted-foreground)",
  approval: "var(--color-warning)",
  input: "var(--color-warning)",
  request: "var(--color-warning)",
  limited: "var(--color-warning)",
  failed: "var(--color-error)",
  ready: "var(--color-info)",
  connecting: "var(--color-muted-foreground)",
  reconnecting: "var(--color-muted-foreground)",
  offline: "var(--color-muted-foreground)",
};

const STATUS_LABEL = {
  working: msg("Working"),
  preparing: msg("Setting up"),
  waiting: msg("Waiting"),
  approval: msg("Approval"),
  input: msg("Input"),
  request: msg("Request"),
  limited: msg("Limited"),
  failed: msg("Failed"),
  ready: msg("Done"),
  connecting: msg("Connecting"),
  reconnecting: msg("Reconnecting"),
  offline: msg("Offline"),
};

function hueOf(value: string): number {
  let hue = 0;
  for (const ch of value) hue = (hue * 31 + ch.charCodeAt(0)) % 360;
  return hue;
}

function elapsedMinutes(startedAt: string | null | undefined): number | null {
  if (!startedAt) return null;
  const ms = Date.now() - Date.parse(startedAt);
  if (!Number.isFinite(ms) || ms < 0) return null;
  return Math.floor(ms / 60_000);
}

interface AgentWallTileProps {
  readonly thread: EnvironmentThreadShell;
  readonly status: ThreadListStatus;
  readonly done: boolean;
  readonly projectTitle: string | null;
  readonly onOpen: (thread: EnvironmentThreadShell) => void;
}

const AgentWallTile = memo(function AgentWallTile({
  thread,
  status,
  done,
  projectTitle,
  onOpen,
}: AgentWallTileProps) {
  const resolve = useMessages();
  const label = resolve(done ? STATUS_LABEL.ready : STATUS_LABEL[status]);
  const color = STATUS_COLOR[status];
  const initials = (thread.title.trim().slice(0, 2) || "?").toUpperCase();
  const latestText = thread.source.latestVisibleMessage?.text?.trim();
  const gt = useGT();
  const elapsedMin = elapsedMinutes(thread.latestRun?.startedAt);
  const elapsed =
    elapsedMin === null
      ? null
      : elapsedMin < 1
        ? gt`<1m`
        : elapsedMin < 60
          ? gt`${{ minutes: elapsedMin }}m`
          : elapsedMin < 1440
            ? gt`${{ hours: Math.floor(elapsedMin / 60) }}h ${{ minutes: elapsedMin % 60 }}m`
            : gt`${{ days: Math.floor(elapsedMin / 1440) }}d`;
  const model = thread.modelSelection?.model;
  return (
    <button
      type="button"
      onClick={() => onOpen(thread)}
      className="flex cursor-pointer flex-col gap-2 rounded-xl border border-border bg-card p-3 text-left shadow-sm transition-colors hover:border-foreground/30 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      style={{ borderTop: `3px solid ${color}` }}
      aria-label={`${thread.title}: ${label}`}
    >
      <span className="flex w-full items-center gap-2">
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold text-background"
          style={
            {
              backgroundColor: `hsl(var(--wall-hue, ${hueOf(thread.title)}) 78% 64%)`,
            } as CSSProperties
          }
        >
          {initials}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{thread.title}</span>
        <span
          aria-hidden
          className={cn("size-2.5 shrink-0 rounded-full", status === "working" && "animate-pulse")}
          style={{ backgroundColor: color }}
        />
      </span>
      {latestText ? (
        <span className="line-clamp-2 text-xs text-muted-foreground">{latestText}</span>
      ) : null}
      <span className="flex flex-wrap items-center gap-1.5">
        <Badge variant={status === "failed" ? "error" : done ? "success" : "info"}>{label}</Badge>
        {thread.goal?.status === "active" ? (
          <Badge variant="info">
            <T context="agent wall goal badge">Goal</T>
          </Badge>
        ) : null}
        {thread.hasPendingApprovals ? (
          <Badge variant="warning">
            <T context="agent wall approval badge">Approval</T>
          </Badge>
        ) : null}
        {thread.hasPendingUserInput ? (
          <Badge variant="warning">
            <T context="agent wall input badge">Input</T>
          </Badge>
        ) : null}
        {(thread.runningSubagentCount ?? 0) > 0 ? (
          <Badge variant="outline">
            {thread.runningSubagentCount} <T context="agent wall sub-agents badge">sub-agents</T>
          </Badge>
        ) : null}
        {elapsed ? <Badge variant="outline">{elapsed}</Badge> : null}
      </span>
      <span className="mt-auto flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
        {projectTitle ? (
          <span className="truncate font-medium text-foreground">{projectTitle}</span>
        ) : null}
        {thread.branch ? <span className="truncate">{thread.branch}</span> : null}
        {model ? <span className="truncate">{model}</span> : null}
      </span>
      {thread.runtime?.lastError ? (
        <span className="line-clamp-1 text-xs text-destructive-foreground">
          {thread.runtime.lastError}
        </span>
      ) : null}
    </button>
  );
});

export function AgentWallPage() {
  const gt = useGT();
  const navigate = useNavigate();
  const threads = useVisibleThreadShells();
  const projects = useProjects();
  const projectTitles = new Map(projects.map((project) => [project.id, project.title]));
  const onOpen = (thread: EnvironmentThreadShell) => {
    void navigate({
      to: "/$environmentId/$threadId",
      params: { environmentId: thread.environmentId, threadId: thread.id },
    });
  };
  const workingCount = threads.filter(
    (thread) =>
      resolveThreadListRowStatus({ ...thread, lastVisitedAt: thread.lastVisitedAt }) === "working",
  ).length;

  return (
    <SidebarInset
      {...workspaceAreaProps("agent-wall", 1)}
      className="h-dvh min-h-0 overflow-hidden overscroll-y-none"
    >
      <div className="relative flex min-h-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden bg-background">
          <WorkspacePageHeader electron={isElectron} className="relative bg-background">
            <WorkspaceBreadcrumb ariaLabel={gt`Agent wall breadcrumb`}>
              <WorkspaceBreadcrumbItem current>
                <h1 className="truncate">
                  <T context="page title, agent wall">Agents</T>
                </h1>
              </WorkspaceBreadcrumbItem>
            </WorkspaceBreadcrumb>
            <div className="min-w-0 flex-1" />
            <span className="text-xs text-muted-foreground">
              {gt`${plural(
                { count: threads.length },
                {
                  one: part`${{ count: threads.length }} agent`,
                  other: part`${{ count: threads.length }} agents`,
                },
              )} · ${{ working: workingCount }} ${gt`working`}`}
            </span>
          </WorkspacePageHeader>

          <div className="topbar-scroll-fade scrollbar-gutter-both min-h-0 flex-1 overflow-y-auto">
            <WorkspacePageContainer width="expanded" className="min-h-full gap-4">
              {threads.length === 0 ? (
                <Empty className="flex-1">
                  <EmptyHeader>
                    <EmptyTitle>
                      <T context="agent wall empty title">No agents yet</T>
                    </EmptyTitle>
                    <EmptyDescription>
                      <T context="agent wall empty description">
                        Start a thread and it will appear here as a tile.
                      </T>
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <div className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(14rem,1fr))]">
                  {threads.map((thread) => {
                    const status = resolveThreadListRowStatus({
                      ...thread,
                      lastVisitedAt: thread.lastVisitedAt,
                    });
                    const done = status === "ready" && hasUnseenCompletion(thread);
                    return (
                      <AgentWallTile
                        key={`${thread.environmentId}:${thread.id}`}
                        thread={thread}
                        status={status}
                        done={done}
                        projectTitle={projectTitles.get(thread.projectId) ?? null}
                        onOpen={onOpen}
                      />
                    );
                  })}
                </div>
              )}
            </WorkspacePageContainer>
          </div>
        </div>
      </div>
    </SidebarInset>
  );
}
