"""내부 전용 라우터 (/internal/*). API 서버만 X-Internal-Token으로 부른다."""

import hmac
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status

from palettekit_ai.config import Settings

INTERNAL_AUTH_HEADER = "X-Internal-Token"


def get_settings(request: Request) -> Settings:
    """앱 조립 때 넣어 둔 설정을 꺼낸다."""
    settings: Settings = request.app.state.settings
    return settings


def require_internal_token(
    settings: Annotated[Settings, Depends(get_settings)],
    token: Annotated[str | None, Header(alias=INTERNAL_AUTH_HEADER)] = None,
) -> None:
    """내부 토큰이 맞지 않으면 401. 시간 차로 토큰을 추측하지 못하게 상수 시간 비교를 한다."""
    if token is None or not hmac.compare_digest(token, settings.internal_token):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)


router = APIRouter(prefix="/internal", dependencies=[Depends(require_internal_token)])


@router.get("/health")
def health() -> dict[str, str]:
    """상태 확인."""
    return {"status": "ok"}
