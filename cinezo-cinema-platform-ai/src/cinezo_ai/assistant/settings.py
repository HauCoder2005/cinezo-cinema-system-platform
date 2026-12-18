import os
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[3]
SNAPSHOT = os.environ.get("CINEZO_ASSISTANT_SERVING_SNAPSHOT")
CONFIG = Path(SNAPSHOT) / "configs" if SNAPSHOT else ROOT / "configs"
DATA = Path(SNAPSHOT) / "data" if SNAPSHOT else ROOT.parent / "cinezo-cinema-platform-data"
RC9 = DATA / "datasets/training/2026-12-15-rc9-first-turn/customer"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="CINEZO_ASSISTANT_")
    base_model: str = "Qwen/Qwen3.5-4B"
    adapter_dir: Path = Path.home() / "cinezo-models/2026-12-15-qwen35-4b-first-turn-lora/checkpoint-145"
    precision: Literal["qlora", "bf16", "auto"] = "qlora"
    backend_url: str = "http://127.0.0.1:8080"
    internal_token: SecretStr = Field(min_length=1)
    max_steps: int = Field(default=4, ge=1)
    max_calls_per_step: int = Field(default=3, ge=1)
    max_calls_total: int = Field(default=6, ge=1)
    max_new_tokens: int = Field(default=256, ge=1)
    http_timeout_s: float = Field(default=8, gt=0)
    trace_dir: Path = Path.home() / "Documents/cinezo-log/assistant-traces"
    timezone: str = "Asia/Ho_Chi_Minh"
    executor: Literal["backend", "mock"] = "backend"
