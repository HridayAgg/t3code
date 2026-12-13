import { createFileRoute } from "@tanstack/react-router";

import { DeepSeekPage } from "../components/wall/DeepSeekPage";

export const Route = createFileRoute("/_chat/deepseek")({
  component: DeepSeekPage,
});
