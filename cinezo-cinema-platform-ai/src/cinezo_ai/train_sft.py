"""Validate first-turn supervision and train a text-only Qwen3.5 adapter."""

import argparse
import hashlib
import json
import subprocess
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Literal

import yaml
from pydantic import BaseModel, Field

from cinezo_ai.data import (
    BenchmarkLeakageError,
    DatasetIntegrityError,
    ManifestFile,
    Purpose,
    _release_file,
    ensure_not_benchmark,
)
from cinezo_ai.llm import parse_qwen_tool_calls
from cinezo_ai.reply_renderer import parse_structured_reply

MODULE_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_CONFIG = MODULE_ROOT / "configs/2026-12-12-qwen35-4b-first-turn-lora.yaml"
AGENTS = ("customer", "business")
IGNORE_INDEX = -100
TURN_END = "<|im_end|>"
Precision = Literal["auto", "qlora", "bf16"]


class FirstTurnManifest(BaseModel):
    format: Literal["first_turn"]
    format_version: Literal["1"]
    files: tuple[ManifestFile, ...]


class FirstTurnSample(BaseModel):
    sample_id: str
    agent: Literal["customer", "business"]
    split: Literal["train", "validation", "test", "benchmark"]
    messages: list[dict[str, Any]]
    tools: list[dict[str, Any]]
    unproven_dependency: bool


def _load_first_turn_manifest(root: Path) -> FirstTurnManifest:
    manifest = FirstTurnManifest.model_validate_json((root / "manifest.json").read_bytes())
    paths = [entry.path for entry in manifest.files]
    expected = {
        f"{agent}/{split}.jsonl"
        for agent in ("customer", "business")
        for split in ("train", "validation", "test", "benchmark")
    }
    if len(paths) != len(expected) or set(paths) != expected:
        raise DatasetIntegrityError("expected exactly eight first-turn manifest entries")
    return manifest


def _verified_first_turn_bytes(root: Path, entry: ManifestFile) -> bytes:
    payload = _release_file(root, entry.path).read_bytes()
    if hashlib.sha256(payload).hexdigest() != entry.sha256:
        raise DatasetIntegrityError(f"sha256 mismatch: {entry.path}")
    if len(payload.splitlines()) != entry.record_count:
        raise DatasetIntegrityError(f"wrong record count: {entry.path}")
    return payload


def verify_first_turn(root: Path) -> None:
    """Verify every file of a first-turn package before transferring or using it."""
    for entry in _load_first_turn_manifest(root).files:
        _verified_first_turn_bytes(root, entry)


def load_first_turn(root: Path, agent: str, split: str, purpose: Purpose) -> list[FirstTurnSample]:
    relative = f"{agent}/{split}.jsonl"
    path = root / relative
    ensure_not_benchmark(path, purpose)
    if purpose == Purpose.TRAINING and split not in ("train", "validation"):
        raise DatasetIntegrityError(f"invalid split for training: {split}")
    manifest = _load_first_turn_manifest(root)
    entry = next((item for item in manifest.files if item.path == relative), None)
    if entry is None:
        raise DatasetIntegrityError(f"file not in first-turn manifest: {relative}")
    records = _verified_first_turn_bytes(root, entry).splitlines()
    samples = []
    identifiers: set[str] = set()
    for record in records:
        sample = FirstTurnSample.model_validate_json(record)
        if sample.split == "benchmark" and purpose == Purpose.TRAINING:
            raise BenchmarkLeakageError("benchmark sample cannot be loaded for training")
        roles = [message.get("role") for message in sample.messages]
        if (
            sample.agent != agent
            or sample.split != split
            or roles
            not in (
                ["system", "user", "assistant"],
                ["user", "assistant"],
            )
        ):
            raise DatasetIntegrityError(f"invalid first-turn sample: {sample.sample_id}")
        if sample.sample_id in identifiers:
            raise DatasetIntegrityError(f"duplicate first-turn sample: {sample.sample_id}")
        identifiers.add(sample.sample_id)
        samples.append(sample)
    return samples


class TrainConfig(BaseModel):
    model: str
    dataset_dir: Path
    output_dir: Path
    report: Path
    max_seq_length: int = Field(gt=0)
    lora_r: int = Field(gt=0)
    lora_alpha: int = Field(gt=0)
    lora_dropout: float = Field(ge=0, lt=1)
    learning_rate: float = Field(gt=0)
    warmup_ratio: float = Field(ge=0, lt=1)
    epochs: int = Field(gt=0)
    micro_batch_size: int = Field(gt=0)
    effective_batch_size: int = Field(gt=0)
    gradient_checkpointing: bool
    seed: int

    @classmethod
    def load(cls, path: Path) -> "TrainConfig":
        config = cls.model_validate(yaml.safe_load(path.read_text(encoding="utf-8")))
        return config.model_copy(
            update={
                key: (path.resolve().parent / getattr(config, key).expanduser()).resolve()
                for key in ("dataset_dir", "output_dir", "report")
            }
        )


def generation_prompt(sample: FirstTurnSample, tokenizer: Any) -> str:
    return str(
        tokenizer.apply_chat_template(
            sample.messages[:-1],
            tools=sample.tools,
            tokenize=False,
            add_generation_prompt=True,
            enable_thinking=False,
        )
    )


def encode_sample(sample: FirstTurnSample, tokenizer: Any, max_seq_length: int) -> dict[str, list[int]]:
    rendered = tokenizer.apply_chat_template(
        sample.messages,
        tools=sample.tools,
        tokenize=False,
        add_generation_prompt=False,
        enable_thinking=False,
    )
    prefix = generation_prompt(sample, tokenizer)
    suffix = TURN_END + "\n"
    if not rendered.startswith(prefix) or not rendered.endswith(suffix):
        raise ValueError(f"{sample.sample_id}: incompatible Qwen3.5 assistant framing")
    response = rendered[len(prefix) : -len(suffix)]
    expected_calls = sample.messages[-1].get("tool_calls")
    if expected_calls:
        calls = parse_qwen_tool_calls(response)
        expected = [(call["name"], set(call["arguments"])) for call in expected_calls]
        if (
            not response.startswith("<tool_call>")
            or [(call.name, set(call.arguments)) for call in calls] != expected
        ):
            raise ValueError(f"{sample.sample_id}: invalid rendered tool calls")
    elif parse_structured_reply(response) is None:
        raise ValueError(f"{sample.sample_id}: assistant target must be a tool call or structured reply")

    encoded = tokenizer(rendered, add_special_tokens=False, return_offsets_mapping=True, truncation=False)
    ids: list[int] = encoded["input_ids"]
    if len(ids) > max_seq_length:
        raise ValueError(f"{sample.sample_id}: {len(ids)} tokens exceed {max_seq_length}")
    # Keep the prompt and reasoning block as context. Supervise the response and its turn terminator.
    end = len(rendered) - 1
    labels = [
        token if len(prefix) <= left < right <= end else IGNORE_INDEX
        for token, (left, right) in zip(ids, encoded["offset_mapping"], strict=True)
    ]
    decoded = tokenizer.decode(
        [token for token in labels if token != IGNORE_INDEX], clean_up_tokenization_spaces=False
    )
    if decoded != response + TURN_END:
        raise ValueError(f"{sample.sample_id}: loss mask does not decode to the final assistant response")
    return {"input_ids": ids, "attention_mask": [1] * len(ids), "labels": labels}


def prepare_data(config: TrainConfig, tokenizer: Any) -> dict[str, list[dict[str, list[int]]]]:
    outputs: dict[str, list[dict[str, list[int]]]] = {"train": [], "validation": []}
    seen: set[str] = set()
    longest = (0, "")
    for split, rows in outputs.items():
        for agent in AGENTS:
            samples = load_first_turn(config.dataset_dir, agent, split, Purpose.TRAINING)
            if not samples:
                raise ValueError(f"empty training input: {agent}/{split}")
            loss_tokens = 0
            for sample in samples:
                if sample.sample_id in seen or sample.unproven_dependency:
                    raise ValueError(f"duplicate or unproven training sample: {sample.sample_id}")
                seen.add(sample.sample_id)
                row = encode_sample(sample, tokenizer, config.max_seq_length)
                loss_tokens += sum(token != IGNORE_INDEX for token in row["labels"])
                longest = max(longest, (len(row["input_ids"]), sample.sample_id))
                rows.append(row)
            print(f"{agent}/{split}: {len(samples)} samples, {loss_tokens} loss tokens")
    print(f"Longest: {longest[0]} tokens ({longest[1]})")
    return outputs


def load_text_model(model_id: str, precision: Precision) -> tuple[Any, dict[str, Any]]:
    import torch
    from transformers import AutoConfig, BitsAndBytesConfig, Qwen3_5ForCausalLM

    if not torch.cuda.is_available():
        raise RuntimeError("A CUDA GPU is required for weights. Use --dry-run on a CPU.")
    device = torch.cuda.current_device()
    gpu = torch.cuda.get_device_properties(device)
    quantized = precision == "qlora" or (precision == "auto" and gpu.total_memory < 16 * 1024**3)
    supports_bf16 = torch.cuda.is_bf16_supported(including_emulation=False)
    if not quantized and not supports_bf16:
        raise RuntimeError("This GPU cannot train in bf16. Pass --precision qlora for 4-bit FP16.")
    dtype = torch.bfloat16 if supports_bf16 else torch.float16
    options: dict[str, Any] = {}
    if quantized:
        options["quantization_config"] = BitsAndBytesConfig(
            load_in_4bit=True,
            bnb_4bit_quant_type="nf4",
            bnb_4bit_use_double_quant=True,
            bnb_4bit_compute_dtype=dtype,
        )
    text_config = AutoConfig.from_pretrained(model_id).get_text_config()
    model, loading = Qwen3_5ForCausalLM.from_pretrained(
        model_id,
        config=text_config,
        dtype=dtype,
        device_map={"": device},
        output_loading_info=True,
        **options,
    )
    if loading["missing_keys"] or loading["mismatched_keys"]:
        raise RuntimeError(f"Qwen text weights were not fully loaded: {loading}")
    return model, {
        "name": gpu.name,
        "vram_bytes": gpu.total_memory,
        "cuda": torch.version.cuda,
        "precision": "qlora" if quantized else "bf16",
        "compute_dtype": str(dtype),
    }


def train(
    config: TrainConfig, tokenizer: Any, rows: dict[str, list[dict[str, list[int]]]], precision: Precision
) -> None:
    from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
    from transformers import DataCollatorForSeq2Seq, Trainer, TrainingArguments, set_seed

    accumulation, remainder = divmod(config.effective_batch_size, config.micro_batch_size)
    if remainder or accumulation < 1:
        raise ValueError("effective batch size must be divisible by the micro batch size")
    if config.output_dir.resolve().is_relative_to(MODULE_ROOT.parent):
        raise ValueError("adapter output must be outside the Cinezo checkout")
    if config.output_dir.exists() and any(config.output_dir.iterdir()):
        raise FileExistsError(f"adapter output is not empty: {config.output_dir}")
    started_at = datetime.now(UTC)
    commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=MODULE_ROOT, text=True).strip()
    dataset_sha = hashlib.sha256((config.dataset_dir / "manifest.json").read_bytes()).hexdigest()
    set_seed(config.seed)
    model, gpu = load_text_model(config.model, precision)
    model.config.use_cache = False
    if gpu["precision"] == "qlora":
        model = prepare_model_for_kbit_training(model, use_gradient_checkpointing=False)
    model = get_peft_model(
        model,
        LoraConfig(
            task_type="CAUSAL_LM",
            target_modules="all-linear",
            r=config.lora_r,
            lora_alpha=config.lora_alpha,
            lora_dropout=config.lora_dropout,
        ),
    )
    args = TrainingArguments(
        output_dir=str(config.output_dir),
        per_device_train_batch_size=config.micro_batch_size,
        per_device_eval_batch_size=1,
        gradient_accumulation_steps=accumulation,
        num_train_epochs=config.epochs,
        learning_rate=config.learning_rate,
        lr_scheduler_type="cosine",
        warmup_steps=config.warmup_ratio,
        gradient_checkpointing=config.gradient_checkpointing,
        gradient_checkpointing_kwargs={"use_reentrant": False},
        seed=config.seed,
        data_seed=config.seed,
        logging_strategy="epoch",
        eval_strategy="epoch",
        save_strategy="best",
        save_total_limit=1,
        load_best_model_at_end=True,
        metric_for_best_model="eval_loss",
        greater_is_better=False,
        prediction_loss_only=True,
        bf16=gpu["compute_dtype"] == "torch.bfloat16",
        fp16=gpu["compute_dtype"] == "torch.float16",
        report_to="none",
    )
    if args.world_size != 1:
        raise ValueError("Launch this configuration as a single GPU process")
    trainer = Trainer(
        model=model,
        args=args,
        train_dataset=rows["train"],
        eval_dataset=rows["validation"],
        data_collator=DataCollatorForSeq2Seq(tokenizer, label_pad_token_id=IGNORE_INDEX),
        processing_class=tokenizer,
    )
    trainer.train()
    trainer.save_model(str(config.output_dir))
    finished_at = datetime.now(UTC)
    report = {
        "config": config.model_dump(mode="json"),
        "dataset_manifest_sha256": dataset_sha,
        "git_commit": commit,
        "gpu": gpu,
        "started_at": started_at.isoformat(),
        "finished_at": finished_at.isoformat(),
        "elapsed_seconds": (finished_at - started_at).total_seconds(),
        "best_checkpoint": trainer.state.best_model_checkpoint,
        "best_eval_loss": trainer.state.best_metric,
        "epoch_losses": [
            entry for entry in trainer.state.log_history if "loss" in entry or "eval_loss" in entry
        ],
    }
    config.report.parent.mkdir(parents=True, exist_ok=True)
    config.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Adapter: {config.output_dir}\nReport: {config.report}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path, default=DEFAULT_CONFIG)
    parser.add_argument("--dataset-dir", type=Path)
    parser.add_argument("--output-dir", type=Path)
    parser.add_argument("--precision", choices=("auto", "qlora", "bf16"), default="auto")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    config = TrainConfig.load(args.config)
    config = config.model_copy(
        update={
            key: value.expanduser().resolve()
            for key in ("dataset_dir", "output_dir")
            if (value := getattr(args, key)) is not None
        }
    )

    from transformers import AutoTokenizer

    tokenizer = AutoTokenizer.from_pretrained(config.model)
    rows = prepare_data(config, tokenizer)
    if not args.dry_run:
        train(config, tokenizer, rows, args.precision)


if __name__ == "__main__":
    main()
