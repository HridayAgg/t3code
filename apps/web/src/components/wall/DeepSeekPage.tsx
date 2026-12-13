import { T, useGT } from "gt-react";

import { isElectron } from "~/env";
import { workspaceAreaProps } from "~/lib/workspaceFocus";
import { WorkspaceBreadcrumb, WorkspaceBreadcrumbItem } from "~/components/WorkspaceBreadcrumb";
import { WorkspacePageHeader } from "~/components/WorkspacePageHeader";
import { Button } from "~/components/ui/button";
import { SidebarInset } from "~/components/ui/sidebar";

// Same-site embed: DSH auth cookie is SameSite=Strict, so this page must be
// served from the same host as the harness (port differs only). Override with
// VITE_DEEPSEEK_URL when the harness lives elsewhere; loopback/IP hosts keep
// their own host with the harness port, never a baked-in hostname.
function resolveDeepSeekUrl(): string {
  const configured = (import.meta.env as Record<string, string | undefined>).VITE_DEEPSEEK_URL;
  if (configured) {
    try {
      return new URL(configured, window.location.href).toString();
    } catch {
      // Fall through to same-host derivation.
    }
  }
  const url = new URL(window.location.href);
  url.port = "8447";
  url.pathname = "/";
  url.search = "";
  url.hash = "";
  return url.toString();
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
        {/* No allow-same-origin: sign-in rides the top-level full-page button
            (SameSite=Strict cookie), embedded view stays storage-free. */}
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
