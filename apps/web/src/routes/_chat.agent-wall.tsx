import { createFileRoute } from "@tanstack/react-router";

import { AgentWallPage } from "../components/wall/AgentWallPage";

export const Route = createFileRoute("/_chat/agent-wall")({
  component: AgentWallPage,
});
