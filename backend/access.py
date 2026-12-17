"""公開用の認証と、プロキシを通さないローカル専用モード。"""

import hmac
import re

from fastapi import HTTPException, Request


def owner_for(request: Request, token: str | None) -> str:
    headers = request.headers
    if token:
        authorization = headers.get("authorization", "").encode()
        if not hmac.compare_digest(authorization, f"Bearer {token}".encode()):
            raise HTTPException(401, "認証に失敗しました。")
        owner = headers.get("x-owner-id", "")
        if not re.fullmatch(r"[!-~]{1,256}", owner):
            raise HTTPException(403, "利用者を確認できません。")
        return owner

    local_client = request.client and request.client.host in {"127.0.0.1", "::1"}
    local_host = re.fullmatch(r"(localhost|127\.0\.0\.1)(:[0-9]{1,5})?", headers.get("host", ""))
    forwarded = any(
        name.startswith("x-forwarded-") or name in {"forwarded", "x-real-ip", "cf-connecting-ip", "via"}
        for name in headers
    )
    if not local_client or not local_host or forwarded:
        raise HTTPException(403, "ローカルからの直接接続のみ利用できます。")
    return "local"


def check_write(request: Request):
    origin = request.headers.get("origin")
    site = request.headers.get("sec-fetch-site")
    if (origin and origin != str(request.base_url).rstrip("/")) or site not in (None, "same-origin", "none"):
        raise HTTPException(403, "同じサイトから操作してください。")

    content_type = request.headers.get("content-type", "").partition(";")[0].strip().lower()
    if request.method in {"POST", "PUT"} and content_type != "application/json":
        raise HTTPException(415, "JSON形式で送信してください。")
