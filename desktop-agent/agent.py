from __future__ import annotations

import hmac
import os
import secrets
import webbrowser
from pathlib import Path
from urllib.parse import urlsplit

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

APP_DIR = Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / "SilviaAI"
TOKEN_FILE = APP_DIR / "agent.token"
ALLOWED_ORIGINS = [
    "https://ederteccelulares-creator.github.io",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]


def load_or_create_token() -> str:
    APP_DIR.mkdir(parents=True, exist_ok=True)
    if TOKEN_FILE.exists():
        token = TOKEN_FILE.read_text(encoding="utf-8").strip()
        if len(token) >= 40:
            return token
    token = secrets.token_urlsafe(48)
    TOKEN_FILE.write_text(token, encoding="utf-8")
    try:
        os.chmod(TOKEN_FILE, 0o600)
    except OSError:
        pass  # Windows ACLs inherit from the user's LocalAppData directory.
    return token


AGENT_TOKEN = load_or_create_token()
app = FastAPI(title="Silvia Desktop Agent", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


class OpenUrlRequest(BaseModel):
    url: str = Field(min_length=8, max_length=2048)


def require_token(authorization: str | None = Header(default=None)) -> None:
    expected = f"Bearer {AGENT_TOKEN}"
    if not authorization or not hmac.compare_digest(authorization, expected):
        raise HTTPException(status_code=401, detail="Pareamento necessário.")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "online", "agent": "silvia-desktop", "version": "0.1.0"}


@app.get("/v1/status", dependencies=[Depends(require_token)])
def status() -> dict[str, str]:
    return {"status": "paired", "capability": "open_url_only"}


@app.post("/v1/browser/open", dependencies=[Depends(require_token)])
def open_browser(request: OpenUrlRequest) -> dict[str, str]:
    parsed = urlsplit(request.url.strip())
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise HTTPException(status_code=400, detail="Use um endereço iniciado por http:// ou https://.")
    if parsed.username or parsed.password:
        raise HTTPException(status_code=400, detail="Endereços com credenciais embutidas não são permitidos.")
    opened = webbrowser.open(request.url.strip(), new=2)
    if not opened:
        raise HTTPException(status_code=503, detail="O Windows não conseguiu abrir o navegador padrão.")
    return {"status": "requested", "action": "open_url"}


if __name__ == "__main__":
    import uvicorn

    print("\nSilvia Desktop Agent iniciado somente em 127.0.0.1.")
    print("Token de pareamento local (não compartilhe):")
    print(AGENT_TOKEN)
    print("\nMantenha esta janela aberta enquanto usar o agente. Ctrl+C encerra.")
    uvicorn.run(app, host="127.0.0.1", port=8765, log_level="warning")
