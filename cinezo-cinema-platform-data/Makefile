UV ?= uv

.PHONY: setup download lint test kernel eda eda-agent notebooks label-sample label-eval build-release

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

kernel:
	$(UV) run python -m ipykernel install --prefix .venv --name cinezo-data --display-name 'Python (cinezo-data)'

eda: kernel
	$(UV) run python -m cinezo_data.cli process
	mkdir -p reports/notebooks
	@for name in 01_overview 02_quality_outliers 03_findings; do \
		JUPYTER_PATH=.venv/share/jupyter $(UV) run papermill -k cinezo-data notebooks/$$name.ipynb reports/notebooks/$$name.ipynb || exit $$?; \
		$(UV) run jupyter nbconvert --to html --output-dir reports/notebooks reports/notebooks/$$name.ipynb || exit $$?; \
	done
	$(UV) run python -m cinezo_data.eda_report

RELEASE ?=
eda-agent: kernel
	mkdir -p reports/notebooks
	@for name in 04_agent_dataset_overview 05_agent_dataset_quality 06_benchmark_composition 07_xlam_vs_cinezo; do \
		JUPYTER_PATH=.venv/share/jupyter $(UV) run papermill -k cinezo-data -p release '$(RELEASE)' notebooks/$$name.ipynb reports/notebooks/$$name.ipynb || exit $$?; \
		$(UV) run jupyter nbconvert --to html --output-dir reports/notebooks reports/notebooks/$$name.ipynb || exit $$?; \
	done

notebooks: eda eda-agent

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

.PHONY: paraphrase-static
paraphrase-static:
	$(UV) run --no-sync python -m cinezo_data.cli paraphrase --provider static --file scenarios/paraphrases/paraphrases.jsonl

.PHONY: sft-export
EXPORT_DATE ?=
sft-export:
	$(UV) run python -m cinezo_data.sft_export --release '$(RELEASE)' $(if $(EXPORT_DATE),--date '$(EXPORT_DATE)')
