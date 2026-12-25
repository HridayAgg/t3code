import { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2TurnItem } from "@t3tools/contracts/orchestrationV2";
import { createRef } from "react";
import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { render } from "../../../test/render";
import { deriveTimelineEntriesFromVisibleTurnItems } from "../../session-logic";
import { makeStreamingWorkTimelineFixture, withStreamedText } from "../../test-fixtures";
import { MessagesTimeline } from "./MessagesTimeline";

const fixture = makeStreamingWorkTimelineFixture("reasoning");

/** The turn in the order its steps arrive: a read, a search, a running command, then a thought. */
function timeline(thought: string, thoughtDone = false) {
  const rows = withStreamedText(
    fixture.visibleTurnItems,
    fixture.streamingItemId,
    thought,
    fixture.time(9),
  );
  const template = rows.find((row) => row.item.id === "live-work")!;
  const step = (id: string, second: number, fields: object) => {
    const item = {
      ...fixture.base(id, fixture.runId, second),
      ...fields,
    } as OrchestrationV2TurnItem;
    return { ...template, sourceItemId: item.id, item };
  };
  const search = step("search", 6, {
    type: "web_search",
    patterns: ["live activity feed"],
    results: [
      { url: "https://example.com/a", title: "First page", snippet: "About feeds" },
      { url: "https://example.com/b", title: "Second page" },
    ],
  });
  const command = step("command", 10, {
    type: "command_execution",
    status: "running",
    completedAt: null,
    input: "pnpm test",
    output: "",
  });
  const items = [...rows.slice(0, -1), search, rows.at(-1)!, ...(thoughtDone ? [command] : [])];
  return deriveTimelineEntriesFromVisibleTurnItems({
    visibleTurnItems: items.map((row, position) => ({ ...row, position })),
    optimisticMessages: [],
  });
}

function element(entries: ReturnType<typeof timeline>, isWorking = true) {
  return (
    <MessagesTimeline
      isWorking={isWorking}
      listRef={listRef}
      latestRun={null}
      runningRunId={isWorking ? fixture.runId : null}
      activeTurnStartedAt={fixture.time(5)}
      turnDiffSummaries={[]}
      runs={[]}
      routeThreadKey="environment-local:live-feed"
      onOpenThread={() => {}}
      onForkFromRun={async () => {}}
      supportsConversationRollback={false}
      onRevertToTurnCount={() => {}}
      isRevertingCheckpoint={false}
      onImageExpand={() => {}}
      activeThreadEnvironmentId={EnvironmentId.make("environment-local")}
      markdownCwd={undefined}
      resolvedTheme="light"
      timestampFormat="locale"
      workspaceRoot={undefined}
      anchorMessageId={null}
      onAnchorReady={() => {}}
      onAnchorSizeChanged={() => {}}
      contentInsetEndAdjustment={0}
      emptyPlaceholderInset={0}
      liveFollowEnabled
      onIsAtEndChange={() => {}}
      timelineEntries={entries}
    />
  );
}
const listRef = createRef<never>();

describe("live activity feed", () => {
  it("streams the current thought open, closes it when it ends, and expands any step", async () => {
    const container = document.createElement("div");
    container.style.cssText = "height: 640px; width: 820px; display: flex; flex-direction: column;";
    const screen = await render(element(timeline("Comparing the two pages")), { container });
    const thought = page.getByRole("button", { name: "Thinking" });
    await expect.element(thought).toHaveAttribute("aria-expanded", "true");
    await expect.element(page.getByText("Comparing the two pages")).toBeVisible();

    const more = "Comparing the two pages\n\nThe second one covers streaming.";
    await screen.rerender(element(timeline(more)));
    await expect.element(page.getByText("The second one covers streaming.")).toBeVisible();

    const search = page.getByRole("button", { name: /Found 2 web pages/ });
    await expect.element(search).toHaveAttribute("aria-expanded", "false");
    await search.click();
    await expect.element(page.getByRole("link", { name: "Second page" })).toBeVisible();

    await screen.rerender(element(timeline(more, true)));
    const settled = page.getByRole("button", { name: /Comparing the two pages/ });
    await expect.element(settled).toHaveAttribute("aria-expanded", "false");
    await expect.element(page.getByRole("button", { name: /pnpm test/ })).toBeVisible();
    await settled.click();
    await expect.element(page.getByText("The second one covers streaming.")).toBeVisible();
  });

  it("keeps a running thought closed once the user closes it", async () => {
    const container = document.createElement("div");
    container.style.cssText = "height: 640px; width: 820px; display: flex; flex-direction: column;";
    const screen = await render(element(timeline("First idea")), { container });
    await page.getByRole("button", { name: "Thinking" }).click();
    await screen.rerender(element(timeline("First idea, then another")));
    await expect
      .element(page.getByRole("button", { name: /First idea, then another/ }))
      .toHaveAttribute("aria-expanded", "false");
  });
});
