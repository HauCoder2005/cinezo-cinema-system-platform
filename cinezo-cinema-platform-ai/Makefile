UV ?= uv

.PHONY: setup lint test evaluate

setup:
	$(UV) sync --all-groups

lint:
	$(UV) run ruff check .
	$(UV) run ruff format --check .
	$(UV) run mypy

test:
	$(UV) run pytest

# Chưa triển khai.
evaluate:
