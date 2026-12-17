import { chatGPTSignOutPath, requireChatGPTUser } from "./chatgpt-auth";
import Dashboard from "./ledger/Dashboard";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await requireChatGPTUser("/");
  const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
  return <Dashboard today={today} username={user.displayName} logout={chatGPTSignOutPath()} />;
}
