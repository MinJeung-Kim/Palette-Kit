"""환경 변수에서 설정을 읽는다. 다른 모듈은 os.environ을 직접 읽지 않는다."""

from collections.abc import Mapping
from dataclasses import dataclass

INTERNAL_TOKEN_MIN_LENGTH = 32


@dataclass(frozen=True)
class Settings:
    """서버 설정. 내부 토큰은 API 서버와 나눠 갖는 공유 비밀이다."""

    internal_token: str


def load_settings(env: Mapping[str, str]) -> Settings:
    """환경 변수로 설정을 만든다. 내부 토큰이 없거나 짧으면 기동을 실패시킨다."""
    token = env.get("INTERNAL_TOKEN", "")
    if len(token) < INTERNAL_TOKEN_MIN_LENGTH:
        raise ValueError(f"INTERNAL_TOKEN은 {INTERNAL_TOKEN_MIN_LENGTH}자 이상이어야 합니다")
    return Settings(internal_token=token)
