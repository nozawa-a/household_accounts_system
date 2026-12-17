import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";

export const dynamic = "force-dynamic";

function error(message: string, status: number) {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "private, no-store" } });
}

// Forward only the ledger API. Identity and credentials never come from the client.
async function forward(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return error("ログインし直してください。", 401);

  const url = new URL(request.url);
  if (!/^\/api\/(records(\/[1-9][0-9]*)?|summary|import)$/.test(url.pathname)) {
    return error("指定した操作はありません。", 404);
  }
  const method = request.method;
  const hasBody = method === "POST" || method === "PUT";
  if (method !== "GET") {
    const origin = request.headers.get("origin");
    const site = request.headers.get("sec-fetch-site");
    if ((origin && origin !== url.origin) || (site && site !== "same-origin" && site !== "none")) {
      return error("このサイトから操作してください。", 403);
    }
    if (hasBody && request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
      return error("JSON形式で送信してください。", 415);
    }
  }

  const headers = new Headers();
  if (hasBody) headers.set("Content-Type", "application/json");
  let base: string;
  if (import.meta.env.DEV) {
    base = "http://127.0.0.1:8100";
  } else {
    if (!env.HOUSEHOLD_API_TOKEN || !env.HOUSEHOLD_API_URL?.startsWith("https://")) {
      return error("家計簿サーバーが設定されていません。", 503);
    }
    base = new URL(env.HOUSEHOLD_API_URL).origin;
    headers.set("Authorization", "Bearer " + env.HOUSEHOLD_API_TOKEN);
    headers.set("X-Owner-Id", user.userId);
  }
  const target = new URL(url.pathname, base);
  if (url.searchParams.has("month")) target.searchParams.set("month", url.searchParams.get("month")!);
  try {
    const result = await fetch(target, {
      method, headers, body: hasBody ? request.body : undefined,
      redirect: "manual", signal: AbortSignal.timeout(30000),
    });
    if ((result.status >= 300 && result.status < 400) || !result.headers.get("content-type")?.includes("application/json")) {
      return error("家計簿サーバーからの応答を確認できません。", 502);
    }
    return new Response(result.body, {
      status: result.status,
      headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" },
    });
  } catch {
    return error("家計簿に接続できませんでした。少し待ってから再度お試しください。", 502);
  }
}

export { forward as GET, forward as POST, forward as PUT, forward as DELETE };
