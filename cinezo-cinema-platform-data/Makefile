UV ?= uv

.PHONY: setup download lint test eda label-sample label-eval build-release

setup:
	$(UV) sync

download:
	$(UV) run python -m cinezo_data.cli download

lint:
	$(UV) run ruff check .
	$(UV) run ruff format --check .
	$(UV) run mypy

test:
	$(UV) run pytest

eda:
	$(UV) run python -m cinezo_data.cli process
	$(UV) run python -m ipykernel install --prefix .venv --name cinezo-data
	JUPYTER_PATH=.venv/share/jupyter $(UV) run papermill -k cinezo-data notebooks/01_overview.ipynb /tmp/cinezo-01-overview-executed.ipynb
	JUPYTER_PATH=.venv/share/jupyter $(UV) run papermill -k cinezo-data notebooks/02_quality_outliers.ipynb /tmp/cinezo-02-quality-executed.ipynb
	JUPYTER_PATH=.venv/share/jupyter $(UV) run papermill -k cinezo-data notebooks/03_findings.ipynb /tmp/cinezo-03-findings-executed.ipynb
	$(UV) run python -m cinezo_data.eda_report

# Xuất reports/labeling/function_category_sample.csv (không ghi đè nếu đã có nhãn tay).
label-sample:
	$(UV) run python -m cinezo_data.cli label-sample

# Precision/recall của FunctionCategorizer sau khi điền cột human_label.
label-eval:
	$(UV) run python -m cinezo_data.cli label-eval

# Sinh release ứng viên Cinezo từ YAML cục bộ.
build-release:
	$(UV) run python -m cinezo_data.scenario_release

.PHONY: paraphrase
paraphrase:
	$(UV) run --with 'openai>=1,<3' python -m cinezo_data.cli paraphrase --scenario all
