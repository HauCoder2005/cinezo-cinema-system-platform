from collections.abc import Mapping, Sequence
from threading import Lock
from time import perf_counter
from typing import Any

from cinezo_ai.assistant.settings import Settings
from cinezo_ai.llm import ChatMessage, LLMResponse
from cinezo_ai.train_sft import load_text_model


def wire(message: ChatMessage) -> dict[str, Any]:
    data: dict[str, Any] = {"content": message.content, "role": message.role}
    if message.name:
        data["name"] = message.name
    if message.tool_calls:
        data["tool_calls"] = [
            {"type": "function", "function": call.model_dump()} for call in message.tool_calls
        ]
    return data


class LocalQwenClient:
    def __init__(self, settings: Settings):
        from peft import PeftModel
        from transformers import AutoTokenizer

        self.model_name = settings.base_model
        self.tokenizer = AutoTokenizer.from_pretrained(settings.base_model)
        base, _ = load_text_model(settings.base_model, settings.precision)
        self.model = PeftModel.from_pretrained(base, str(settings.adapter_dir.expanduser())).eval()
        self.limit = settings.max_new_tokens
        self.lock = Lock()

    def chat(self, messages: Sequence[ChatMessage], tools: Sequence[Mapping[str, Any]]) -> LLMResponse:
        import torch

        start = perf_counter()
        prompt = self.tokenizer.apply_chat_template(
            [wire(m) for m in messages],
            tools=list(tools),
            tokenize=False,
            add_generation_prompt=True,
            enable_thinking=False,
        )
        with self.lock, torch.inference_mode():
            inputs = self.tokenizer(prompt, return_tensors="pt", add_special_tokens=False).to(
                self.model.device
            )
            output = self.model.generate(
                **inputs,
                do_sample=False,
                temperature=None,
                top_p=None,
                top_k=None,
                max_new_tokens=self.limit,
                eos_token_id=self.tokenizer.eos_token_id,
                pad_token_id=self.tokenizer.pad_token_id,
            )
            raw = str(
                self.tokenizer.decode(
                    output[0, inputs.input_ids.shape[-1] :], clean_up_tokenization_spaces=False
                )
            )
        return LLMResponse(content=raw, raw=raw, tool_calls=(), latency_ms=(perf_counter() - start) * 1000)
