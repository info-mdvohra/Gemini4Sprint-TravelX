from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    APP_NAME: str = "Travel-AgentX"
    API_PREFIX: str = "/api/v1"
    DEMO_MODE: bool = True
    DEMO_PASSWORD: str = "Demo@1234"
    JWT_SECRET: str = "travel-agentx-demo-jwt-secret-key-2027-infoservices"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 1440

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.8-flash"
    GEMINI_VISION_MODEL: str = ""
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"

    DATA_DIR: str = ""
    DATABASE_URL: str = ""
    UPLOAD_DIR: str = ""
    STATIC_DIR: str = ""

    model_config = SettingsConfigDict(
        env_file=(str(BACKEND_ROOT.parent / ".env"), ".env"),
        extra="ignore",
    )

    def model_post_init(self, __context) -> None:
        data_path = Path(self.DATA_DIR) if self.DATA_DIR else BACKEND_ROOT / "data"
        data_path.mkdir(parents=True, exist_ok=True)
        self.DATA_DIR = str(data_path)

        if not self.DATABASE_URL:
            self.DATABASE_URL = f"sqlite+aiosqlite:///{(data_path / 'travel_agentx.db').as_posix()}"

        upload_path = Path(self.UPLOAD_DIR) if self.UPLOAD_DIR else data_path / "uploads"
        upload_path.mkdir(parents=True, exist_ok=True)
        self.UPLOAD_DIR = str(upload_path)

        if not self.STATIC_DIR:
            self.STATIC_DIR = str(BACKEND_ROOT / "static")

        if not self.GEMINI_VISION_MODEL:
            self.GEMINI_VISION_MODEL = self.GEMINI_MODEL


@lru_cache
def get_settings() -> Settings:
    return Settings()
