from pathlib import Path

import pytest

from cinezo_ai.data import BenchmarkLeakageError, Purpose
from cinezo_ai.train_sft import (
    DEFAULT_CONFIG,
    IGNORE_INDEX,
    FirstTurnSample,
    TrainConfig,
    check_cuda_architecture,
    encode_sample,
    load_first_turn,
    supervised_trainer_class,
    training_arguments,
)


def test_training_rejects_benchmark_before_reading_manifest(tmp_path: Path) -> None:
    with pytest.raises(BenchmarkLeakageError):
        load_first_turn(tmp_path, "customer", "benchmark", Purpose.TRAINING)


def test_blackwell_requires_sm120_in_torch_wheel() -> None:
    with pytest.raises(RuntimeError, match=r"sm_120.*sm_90.*cu128"):
        check_cuda_architecture((12, 0), ["sm_90"])
    check_cuda_architecture((12, 0), ["sm_90", "sm_120"])


def test_supervised_loss_and_lora_gradients_match_tiny_qwen(tmp_path: Path) -> None:
    torch = pytest.importorskip("torch")
    peft = pytest.importorskip("peft")
    transformers = pytest.importorskip("transformers")
    torch.manual_seed(42)
    qwen = transformers.Qwen3_5ForCausalLM(
        transformers.Qwen3_5TextConfig(
            vocab_size=51,
            hidden_size=32,
            intermediate_size=48,
            num_hidden_layers=2,
            num_attention_heads=4,
            num_key_value_heads=2,
            head_dim=8,
            linear_key_head_dim=8,
            linear_value_head_dim=8,
            linear_num_key_heads=2,
            linear_num_value_heads=2,
            layer_types=["linear_attention", "full_attention"],
        )
    )
    qwen.enable_input_require_grads()
    qwen.activation_checkpointing_enable(activation_checkpointing_kwargs={"use_reentrant": False})
    model = peft.get_peft_model(
        qwen, peft.LoraConfig(task_type="CAUSAL_LM", target_modules="all-linear", r=2)
    )
    trainable = {name: parameter for name, parameter in model.named_parameters() if parameter.requires_grad}
    with torch.no_grad():
        for name, parameter in trainable.items():
            if "lora_B" in name:
                parameter.normal_(std=0.02)
    batch = {
        "input_ids": torch.tensor([[1, 2, 3, 4, 5], [6, 7, 8, 9, 0]]),
        "attention_mask": torch.tensor([[1, 1, 1, 1, 1], [1, 1, 1, 1, 0]]),
        "labels": torch.tensor([[1, -100, 3, -100, 5], [-100, -100, 8, 9, -100]]),
    }
    config = TrainConfig.load(DEFAULT_CONFIG).model_copy(update={"output_dir": tmp_path})
    args = training_arguments(config, 16, None, max_steps=-1, smoke=False)
    assert args.get_warmup_steps(100) == 3
    smoke_args = training_arguments(config, 16, None, max_steps=10, smoke=True)
    assert smoke_args.get_warmup_steps(10) == 1
    assert smoke_args.gradient_accumulation_steps == 4 and smoke_args.eval_steps == 10
    trainer = supervised_trainer_class()(model=model, args=args, eval_dataset=[batch])

    expected = model(**batch, use_cache=False).loss
    expected.backward()
    expected_grads = {name: parameter.grad.clone() for name, parameter in trainable.items()}
    model.zero_grad(set_to_none=True)
    count = trainer._get_num_items_in_batch([batch], torch.device("cpu"))
    assert count == 4
    head_inputs = []
    hook = qwen.lm_head.register_forward_pre_hook(lambda _, args: head_inputs.append(args[0].shape))
    actual = trainer.compute_loss(model, batch, num_items_in_batch=count)
    hook.remove()
    assert head_inputs == [(4, 32)]
    actual.backward()
    loss_delta = abs(actual.detach().item() - expected.detach().item())
    assert loss_delta < 1e-5
    max_gradient_delta = 0.0
    for name, parameter in trainable.items():
        torch.testing.assert_close(parameter.grad, expected_grads[name], atol=1e-6, rtol=1e-5)
        max_gradient_delta = max(
            max_gradient_delta, (parameter.grad - expected_grads[name]).abs().max().item()
        )
    model.eval()
    eval_loss, _, _ = trainer.prediction_step(model, batch, prediction_loss_only=True)
    torch.testing.assert_close(eval_loss, model(**batch, use_cache=False).loss, atol=1e-6, rtol=1e-5)
    print(f"Qwen CPU loss delta={loss_delta:.9g}; max LoRA gradient delta={max_gradient_delta:.9g}")


def test_qwen_template_supervises_only_tool_call_and_eos() -> None:
    transformers = pytest.importorskip("transformers")
    try:
        tokenizer = transformers.AutoTokenizer.from_pretrained("Qwen/Qwen3.5-4B", local_files_only=True)
    except OSError:
        pytest.skip("Qwen3.5 tokenizer is not cached")
    sample = FirstTurnSample(
        sample_id="customer.tool",
        agent="customer",
        split="train",
        messages=[
            {"role": "system", "content": "Bạn là trợ lý Cinezo."},
            {"role": "user", "content": "Tìm rạp Quận 1."},
            {
                "role": "assistant",
                "tool_calls": [{"name": "search_cinemas", "arguments": {"search": "Quận 1"}}],
            },
        ],
        tools=[{"name": "search_cinemas", "parameters": {"type": "object"}}],
        unproven_dependency=False,
    )
    row = encode_sample(sample, tokenizer, 2304)
    supervised = [token for token in row["labels"] if token != IGNORE_INDEX]
    start = row["labels"].index(supervised[0])
    assert "<think>\n\n</think>" in tokenizer.decode(row["input_ids"][:start])
    assert tokenizer.decode(supervised) == (
        "<tool_call>\n<function=search_cinemas>\n<parameter=search>\nQuận 1\n"
        "</parameter>\n</function>\n</tool_call><|im_end|>"
    )
    with pytest.raises(ValueError, match="tokens exceed"):
        encode_sample(sample, tokenizer, 20)
