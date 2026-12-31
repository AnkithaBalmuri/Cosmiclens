from functools import lru_cache
from typing import Literal

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_env: Literal["development", "test", "production"] = "development"
    frontend_origins: list[str] = ["http://localhost:3000"]
    mongodb_uri: SecretStr = SecretStr("")
    mongodb_database: str = "cosmiclens"
    session_hours: int = Field(default=168, ge=1, le=720)
    groq_api_key: SecretStr = SecretStr("")
    groq_model: str = "openai/gpt-oss-20b"
    groq_vision_model: str = "qwen/qwen3.8-27b"
    embedding_model: str = "BAAI/bge-small-en-v1.5"
    embedding_cache: str = "./data/embeddings"
    embedding_local_only: bool = True
    upload_path: str = "./data/uploads"
    storage_mode: Literal["auto", "local", "cloudinary"] = "auto"
    chunk_size: int = Field(default=1200, ge=400, le=4000)
    chunk_overlap: int = Field(default=180, ge=0, le=300)
    nasa_api_key: SecretStr = SecretStr("")
    cloudinary_url: SecretStr = SecretStr("")
    chroma_path: str = "./data/chroma"

    @field_validator("frontend_origins")
    @classmethod
    def validate_origins(cls, origins: list[str]) -> list[str]:
        from urllib.parse import urlsplit

        for origin in origins:
            parsed = urlsplit(origin)
            if (parsed.scheme not in {"http", "https"} or not parsed.netloc
                    or parsed.path or parsed.query or parsed.fragment or parsed.username
                    or "*" in origin):
                raise ValueError("Origins must be explicit HTTP(S) origins without paths")
        return origins


@lru_cache
def get_settings() -> Settings:
    return Settings()
