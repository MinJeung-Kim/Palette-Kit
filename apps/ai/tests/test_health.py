"""내부 health 엔드포인트와 내부 토큰 검사."""

import pytest
from fastapi.testclient import TestClient

from palettekit_ai.config import load_settings
from palettekit_ai.main import create_app

# 테스트 전용 가짜 토큰 (.claude/rules/privacy.md)
TEST_TOKEN = "test-internal-token-0000000000000000"


@pytest.fixture
def client() -> TestClient:
    return TestClient(create_app(load_settings({"INTERNAL_TOKEN": TEST_TOKEN})))


def test_내부_토큰이_맞으면_ok를_돌려준다(client: TestClient) -> None:
    response = client.get("/internal/health", headers={"X-Internal-Token": TEST_TOKEN})
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


@pytest.mark.parametrize("headers", [{}, {"X-Internal-Token": "wrong-token"}])
def test_내부_토큰이_없거나_틀리면_401이다(client: TestClient, headers: dict[str, str]) -> None:
    assert client.get("/internal/health", headers=headers).status_code == 401


def test_문서_화면은_열지_않는다(client: TestClient) -> None:
    assert client.get("/docs").status_code == 404


@pytest.mark.parametrize("token", ["", "short"])
def test_내부_토큰이_짧으면_기동을_실패시킨다(token: str) -> None:
    with pytest.raises(ValueError, match="INTERNAL_TOKEN"):
        load_settings({"INTERNAL_TOKEN": token})
