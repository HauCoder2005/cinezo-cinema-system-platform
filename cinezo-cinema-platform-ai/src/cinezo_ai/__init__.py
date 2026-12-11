"""Cinezo AI: tiêu thụ release dataset, chạy Qwen và chấm điểm function calling.

Không import ``cinezo_data``; chỉ đọc ``contracts/`` và ``datasets/releases/<version>/``.
"""

from typing import Final, Literal

SUPPORTED_SCHEMA_VERSION: Final[Literal["1.4.0"]] = "1.4.0"
