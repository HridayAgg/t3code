import type { OrchestrationV2TurnItem } from "@t3tools/contracts/orchestrationV2";
import { describe, expect, it } from "vite-plus/test";
import { deriveTimelineEntriesFromVisibleTurnItems } from "../../session-logic";
import { makeStreamingWorkTimelineFixture, withStreamedText } from "../../test-fixtures";
import {
  deriveMessagesTimelineRows,
  deriveMessagesTimelineRowsWithState,
  type MessagesTimelineRow,
  type MessagesTimelineRowsInput,
} from "./MessagesTimeline.logic";

const fixture = makeStreamingWorkTimelineFixture("reasoning");

function visibleItems(
  thought: string,
  tools: ReadonlyArray<Partial<OrchestrationV2TurnItem>> = [],
  after = false,
) {
  const rows = withStreamedText(
    fixture.visibleTurnItems,
    fixture.streamingItemId,
    thought,
    fixture.time(8),
  );
  const template = rows.find((row) => row.item.id === "live-work")!;
  const extra = tools.map((tool, index) => {
    const item = {
      ...fixture.base(`tool-${index}`, fixture.runId, after ? 20 + index : 6),
      ...tool,
    } as OrchestrationV2TurnItem;
    return { ...template, sourceItemId: item.id, item };
  });
  const at = after ? rows.length : rows.findIndex((row) => row.item.id === "live-work") + 1;
  return [...rows.slice(0, at), ...extra, ...rows.slice(at)].map((row, position) => ({
    ...row,
    position,
  }));
}

function input(
  items: ReturnType<typeof visibleItems>,
  overrides: Partial<MessagesTimelineRowsInput> = {},
): MessagesTimelineRowsInput {
  return {
    timelineEntries: deriveTimelineEntriesFromVisibleTurnItems({
      visibleTurnItems: items,
      optimisticMessages: [],
    }),
    isWorking: true,
    runningRunId: fixture.runId,
    activeTurnStartedAt: fixture.time(5),
    turnDiffSummaries: [],
    supportsConversationRollback: false,
    liveActivityFeed: true,
    ...overrides,
  };
}

const liveSteps = (rows: ReadonlyArray<MessagesTimelineRow>) =>
  rows.flatMap((row) => (row.kind === "work" && row.live ? [row] : []));

const search = (results: number) => ({
  type: "web_search" as const,
  patterns: ["t3 code"],
  results: Array.from({ length: results }, (_, index) => ({ url: `https://example.com/${index}` })),
});

describe("live activity feed", () => {
  it("lists every step of the running turn on its own row", () => {
    const rows = deriveMessagesTimelineRows(input(visibleItems("Checking the docs", [search(14)])));
    expect(liveSteps(rows).map((row) => row.groupedEntries.map((entry) => entry.itemType))).toEqual(
      [["dynamic_tool"], ["web_search"], ["reasoning"]],
    );
    expect(rows.some((row) => row.kind === "work-live" || row.kind === "thinking")).toBe(false);
    expect(liveSteps(rows)[1]?.displayLabel).toBe("Found 14 web pages · t3 code");
    expect(liveSteps(rows)[2]?.groupedEntries[0]?.toolLifecycleStatus).toBe("inProgress");
  });

  it("shows Thinking while nothing visible runs, also after a failed step", () => {
    const failed = { type: "command_execution" as const, status: "failed" as const, input: "ls" };
    const rows = deriveMessagesTimelineRows(input(visibleItems("Done", [failed], true)));
    expect(liveSteps(rows)).toHaveLength(3);
    expect(rows.at(-1)).toMatchObject({ kind: "thinking" });
    expect(rows.at(-1)).not.toHaveProperty("groupId");
    // The step before a newer one is finished, so its thought closes.
    expect(liveSteps(rows)[1]?.groupedEntries[0]?.toolLifecycleStatus).toBe("completed");
  });

  it("streams thought text without rebuilding the other rows", () => {
    const items = visibleItems("Check", [search(2)]);
    const before = deriveMessagesTimelineRowsWithState(input(items));
    const nextItems = withStreamedText(items, fixture.streamingItemId, "Checking", fixture.time(9));
    const entries = deriveTimelineEntriesFromVisibleTurnItems({
      visibleTurnItems: nextItems,
      optimisticMessages: [],
    }).map((entry) => {
      const previous = before.input.timelineEntries.find((candidate) => candidate.id === entry.id);
      return entry.id === before.input.timelineEntries.at(-1)?.id ? entry : (previous ?? entry);
    });
    const after = deriveMessagesTimelineRowsWithState(
      { ...before.input, timelineEntries: entries },
      before,
    );
    expect(liveSteps(after.rows).at(-1)?.groupedEntries[0]?.detail).toBe("Checking");
    expect(after.rows.slice(0, -1).every((row, index) => row === before.rows[index])).toBe(true);
  });

  it.each([
    ["the setting is off", { liveActivityFeed: false }],
    ["successful tool calls are hidden", { toolCallVisibility: "hideSuccessful" as const }],
    ["the turn is over", { isWorking: false, runningRunId: null }],
  ])("keeps the summary rows when %s", (_, overrides) => {
    const rows = deriveMessagesTimelineRows(input(visibleItems("Checking"), overrides));
    expect(liveSteps(rows)).toEqual([]);
  });
});
