"""Settings object: mọi đường dẫn, seed, ngưỡng và token budget đọc từ môi trường."""

from datetime import date, datetime
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

MODULE_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Cấu hình pipeline dataset. Biến môi trường có tiền tố ``CINEZO_DATA_``."""

    model_config = SettingsConfigDict(
        env_prefix="CINEZO_DATA_",
        extra="ignore",
        frozen=True,
    )

    # Đường dẫn
    contracts_dir: Path = MODULE_ROOT / "contracts"
    scenarios_dir: Path = MODULE_ROOT / "scenarios"
    raw_dir: Path = MODULE_ROOT / "datasets" / "raw"
    processed_dir: Path = MODULE_ROOT / "datasets" / "processed"
    releases_dir: Path = MODULE_ROOT / "datasets" / "releases"
    catalog_version: str = "v2"

    # Nguồn xLAM: revision phải được ghim (commit hash) trước khi build release.
    xlam_repo_id: str = "Salesforce/xlam-function-calling-60k"
    xlam_revision: str | None = None
    hf_token: str | None = Field(default=None, repr=False, exclude=True)

    # Tái lập
    seed: int = 42
    reference_now: datetime = datetime.fromisoformat("2026-12-10T10:00:00+07:00")
    max_variants_per_scenario: int = Field(default=30, ge=3)
    near_duplicate_threshold: float = Field(default=0.9, gt=0, le=1)

    # Chia tập (tỷ lệ áp dụng SAU khi đã tách benchmark)
    benchmark_fraction: float = Field(default=0.25, gt=0, lt=1)
    freeform_benchmark_fraction: float = Field(default=0.3, gt=0, lt=1)
    release_version: str = "agent-dataset-v0.1.0-rc6"
    # Earliest period used by the vetted freeform business fixture (ff_b005).
    report_data_start: date = date(2026, 10, 1)
    paraphrase_model: str = "gpt-4.1-mini"
    paraphrases_per_template: int = Field(default=8, gt=0)
    train_template_share: float = Field(default=0.25, gt=0, lt=1)
    train_alternative_category_cap: float = Field(default=0.4, gt=0, le=1)
    train_mix_tolerance: float = Field(default=0.03, ge=0, lt=1)
    train_ratio: float = Field(default=0.8, gt=0, lt=1)
    validation_ratio: float = Field(default=0.1, gt=0, lt=1)
    test_ratio: float = Field(default=0.1, gt=0, lt=1)

    # Ngưỡng outlier
    iqr_k: float = Field(default=1.5, gt=0)
    mad_threshold: float = Field(default=3.5, gt=0)

    # Token budget cho một mẫu (prompt + tools + expected output). Giá trị tạm,
    # cần xác nhận theo context window của model Qwen được chọn.
    max_sample_tokens: int = Field(default=4096, gt=0)
    # Ngưỡng mềm khi chọn mẫu cho tập trộn (không loại khỏi processed).
    mix_soft_max_tokens: int = Field(default=2048, gt=0)
    # Mẫu có nhiều lời gọi hơn ngưỡng được giữ trong processed nhưng gắn cờ exclude_from_mix.
    max_calls: int = Field(default=6, gt=0)
    # Tên phân đoạn phải khớp nguyên vẹn sau khi tách snake_case/camelCase.
    sensitive_parameter_segments: tuple[str, ...] = (
        "password",
        "passwd",
        "pin",
        "otp",
        "token",
        "apikey",
        "secret",
        "cvv",
    )
    sensitive_parameter_allowlist: tuple[str, ...] = (
        "next_token",
        "next_page_token",
        "page_token",
        "token_id",
        "token_ids",
    )
    sensitive_parameter_exact: tuple[str, ...] = ("api_key", "card_number")

    # Đường dẫn local hoặc repo ID đã được cache; pipeline không tự gọi mạng.
    qwen_tokenizer: str = "Qwen/Qwen3.5-4B"
    # Mặc định bắt buộc tokenizer đầy đủ (AutoTokenizer). Chỉ bật khi cache thiếu
    # tokenizer_config.json/tokenizer.json; số token khi đó KHÔNG phải chuẩn phát hành.
    allow_tokenizer_fallback: bool = False

    @property
    def reference_date(self) -> date:
        return self.reference_now.date()
