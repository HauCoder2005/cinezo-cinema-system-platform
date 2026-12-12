UV ?= uv

.PHONY: setup lint test evaluate

setup:
	$(UV) sync --group tokenizer

lint:
	$(UV) run ruff check .
	$(UV) run ruff format --check .
	$(UV) run mypy

test:
	$(UV) run pytest

# Chưa triển khai.
evaluate:
