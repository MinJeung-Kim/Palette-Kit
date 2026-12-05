"""FastAPI 앱 조립."""

import os

from fastapi import FastAPI

from palettekit_ai.api.internal import router as internal_router
from palettekit_ai.config import Settings, load_settings


def create_app(settings: Settings) -> FastAPI:
    """앱을 만든다. 테스트는 원하는 설정으로 이 함수를 부른다. 문서 화면은 열지 않는다."""
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    app.state.settings = settings
    app.include_router(internal_router)
    return app


def create_app_from_env() -> FastAPI:
    """uvicorn 진입점: 환경 변수로 설정을 읽어 앱을 만든다 (`--factory`)."""
    return create_app(load_settings(os.environ))
