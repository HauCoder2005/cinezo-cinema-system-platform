"""Lệnh tải và kiểm tra snapshot dữ liệu xLAM."""

import argparse
import json
import sys
from itertools import islice
from os.path import relpath

import pyarrow as pa  # type: ignore[import-untyped]
import pyarrow.parquet as pq  # type: ignore[import-untyped]
from huggingface_hub import HfApi

from cinezo_data.categorize import RuleBasedCategorizer
from cinezo_data.config import MODULE_ROOT, Settings
from cinezo_data.labeling import (
    evaluate_labels,
    read_labels,
    stratified_sample,
    unique_functions,
    write_labeling_sample,
)
from cinezo_data.models import Sample, XlamTool
from cinezo_data.processing import process_xlam
from cinezo_data.sources import CachedSource, HuggingFaceSource, LocalSource


def download() -> None:
    """Ghim revision Hub, tải Parquet và in mô tả schema thực tế."""
    settings = Settings()
    path = settings.raw_dir / "xlam" / "xlam.parquet"
    metadata = pq.read_metadata(path).metadata or {} if path.is_file() else {}
    cached_revision = (
        metadata.get(b"cinezo_source_revision", b"").decode()
        if metadata.get(b"cinezo_source_name") == settings.xlam_repo_id.encode()
        else ""
    )
    if cached_revision and (settings.xlam_revision is None or settings.xlam_revision == cached_revision):
        revision = cached_revision
    else:
        if settings.hf_token:
            info = HfApi().dataset_info(
                settings.xlam_repo_id, revision=settings.xlam_revision, token=settings.hf_token
            )
        else:
            info = HfApi().dataset_info(settings.xlam_repo_id, revision=settings.xlam_revision)
        if not info.sha:
            raise RuntimeError("Hugging Face did not return a dataset commit hash")
        revision = info.sha
    source = CachedSource(
        HuggingFaceSource(settings.xlam_repo_id, revision),
        settings.raw_dir,
    )
    path = source.cache_path()
    # Streaming through CachedSource writes the complete snapshot before reporting it.
    for _ in source.records():
        pass

    parquet = pq.ParquetFile(path)
    schema = parquet.schema_arrow
    row_count = parquet.metadata.num_rows
    examples = list(islice(LocalSource(path, source.name).records(), 3))
    expected = {"id", "query", "tools", "answers"}
    actual = set(schema.names)
    missing = sorted(expected - actual)
    extra = sorted(actual - expected)
    wrong_types = [
        name
        for name in ("tools", "answers")
        if name in actual and not schema.field(name).type.equals(pa.string())
    ]
    samples_json = json.dumps(examples, ensure_ascii=False, indent=2, default=str)
    schema_text = str(schema.remove_metadata())
    comparison = (
        f"- Thiếu trường: {missing or 'không'}\n"
        f"- Trường bổ sung: {extra or 'không'}\n"
        f"- `tools`/`answers` không phải chuỗi: {wrong_types or 'không'}"
    )
    report = (
        "# Schema thực tế của xLAM\n\n"
        f"- Nguồn: `{source.name}`\n"
        f"- Revision: `{source.revision}`\n"
        f"- Cache: `{relpath(path, MODULE_ROOT)}`\n"
        f"- Số dòng: **{row_count:,}**\n"
        f"- Dung lượng Parquet: **{path.stat().st_size:,} bytes**\n\n"
        "## Arrow schema\n\n```text\n"
        f"{schema_text}\n```\n\n## Đối chiếu kỳ vọng\n\n"
        f"{comparison}\n\n## Ba mẫu đầu\n\n```json\n{samples_json}\n```\n"
    )
    print(report, end="")


LABELING_CSV = MODULE_ROOT / "reports" / "labeling" / "function_category_sample.csv"


def label_sample(size: int = 100) -> None:
    """Xuất mẫu hàm (chỉ hàm được gọi trong mẫu xLAM hợp lệ) để gán nhãn tay."""
    settings = Settings()
    categorizer = RuleBasedCategorizer()
    tools: list[XlamTool] = []
    for row in pq.read_table(settings.processed_dir / "xlam.parquet", columns=["payload"]).to_pylist():
        sample = Sample.model_validate_json(row["payload"])
        called = {call.name for call in sample.expected_calls}
        tools.extend(tool for tool in sample.xlam_tools if tool.name in called)
    rows, population = stratified_sample(unique_functions(tools), categorizer, size, settings.seed)
    write_labeling_sample(rows, population, LABELING_CSV, seed=settings.seed, categorizer=categorizer.name)
    print(f"Wrote {len(rows)} rows to {LABELING_CSV}; population {population}")


def label_eval() -> None:
    """Đo precision/recall sau khi điền cột human_label."""
    meta = json.loads(LABELING_CSV.with_suffix(".meta.json").read_text(encoding="utf-8"))
    result = evaluate_labels(read_labels(LABELING_CSV), meta["population"])
    print(result.model_dump_json(indent=2))


def main() -> None:
    if sys.argv[1:2] == ["paraphrase"]:
        from cinezo_data.paraphrase import main as paraphrase_main

        paraphrase_main(sys.argv[2:])
        return
    if sys.argv[1:2] == ["handwritten"]:
        from cinezo_data.handwritten import main as handwritten_main

        handwritten_main(sys.argv[2:])
        return
    parser = argparse.ArgumentParser(description="Cinezo dataset commands")
    parser.add_argument("command", choices=["download", "process", "label-sample", "label-eval"])
    args = parser.parse_args()
    if args.command == "download":
        download()
    elif args.command == "process":
        print(json.dumps(process_xlam(Settings()), ensure_ascii=False, indent=2))
    elif args.command == "label-sample":
        label_sample()
    elif args.command == "label-eval":
        label_eval()


if __name__ == "__main__":
    main()
