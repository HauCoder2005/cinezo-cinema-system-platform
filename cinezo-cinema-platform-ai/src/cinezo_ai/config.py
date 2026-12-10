"""``ExperimentConfig``: một thí nghiệm = model + dataset_version + prompt_version + tools_version."""

from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class _Frozen(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")


class ModelConfig(_Frozen):
    provider: Literal["ollama"]
    name: str
    temperature: float = Field(ge=0)
    max_tokens: int = Field(gt=0)
    timeout_seconds: float = Field(gt=0)


class PromptPaths(_Frozen):
    customer: Path
    business: Path


class PathsConfig(_Frozen):
    data_module: Path
    reports_dir: Path


class ExperimentConfig(_Frozen):
    name: str = Field(pattern=r"^[a-z0-9][a-z0-9._-]*$")
    seed: int
    model: ModelConfig
    dataset_version: str
    tools_version: str
    prompt_version: str
    prompts: PromptPaths
    paths: PathsConfig
    eval_splits: tuple[Literal["train", "validation", "test", "benchmark"], ...] = Field(min_length=1)

    @classmethod
    def from_yaml(cls, path: Path) -> "ExperimentConfig":
        """Đọc YAML, giải đường dẫn tương đối theo thư mục module ai và validate."""
        raise NotImplementedError

    def release_dir(self) -> Path:
        """``<data_module>/datasets/releases/<dataset_version>``."""
        raise NotImplementedError

    def contracts_dir(self) -> Path:
        """``<data_module>/contracts``."""
        raise NotImplementedError
