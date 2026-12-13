import { T, useGT } from "gt-react";

import { isElectron } from "~/env";
import { workspaceAreaProps } from "~/lib/workspaceFocus";
import { WorkspaceBreadcrumb, WorkspaceBreadcrumbItem } from "~/components/WorkspaceBreadcrumb";
import { WorkspacePageHeader } from "~/components/WorkspacePageHeader";
import { Button } from "~/components/ui/button";
import { SidebarInset } from "~/components/ui/sidebar";

// Same-site embed: DSH auth cookie is SameSite=Strict, so this page must be
// served from the same tailnet host as the harness (port differs only).
function resolveDeepSeekUrl(): string {
  const hostname = typeof window !== "undefined" ? window.location.hostname : "";
  const host =
    hostname === "" || hostname === "localhost" || hostname === "127.0.0.1"
      ? "adad.tailb6b8fb.ts.net"
      : hostname;
  return `https://${host}:8447/`;
}

export function DeepSeekPage() {
  const gt = useGT();
  const deepseekUrl = resolveDeepSeekUrl();
  return (
    <SidebarInset
      {...workspaceAreaProps("deepseek", 1)}
      className="h-dvh min-h-0 overflow-hidden overscroll-y-none"
    >
      <div className="relative flex min-h-0 flex-1 flex-col">
        <WorkspacePageHeader electron={isElectron} className="relative bg-background">
          <WorkspaceBreadcrumb ariaLabel={gt`DeepSeek Harness breadcrumb`}>
            <WorkspaceBreadcrumbItem current>
              <h1 className="truncate">
                <T context="page title, DeepSeek Harness">DeepSeek Harness</T>
              </h1>
            </WorkspaceBreadcrumbItem>
          </WorkspaceBreadcrumb>
          <div className="min-w-0 flex-1" />
          <Button
            variant="outline"
            size="sm"
            render={
              <a href={deepseekUrl} target="_blank" rel="noopener noreferrer">
                <T context="DeepSeek sign-in button">Open full page to sign in</T>
              </a>
            }
          />
        </WorkspacePageHeader>
        <iframe
          title={gt`DeepSeek Harness`}
          sandbox="allow-scripts allow-forms allow-popups allow-modals"
          src={deepseekUrl}
          className="min-h-0 flex-1 border-0 bg-background"
          allow="clipboard-write; fullscreen"
        />
      </div>
    </SidebarInset>
  );
}
