/** Kiểu dữ liệu của dashboard.json (xem dashboard_data() trong cinezo_ai/report_html.py). */

export const SCHEMA_VERSION = 3;

export interface GpuLive {
  utilization_percent: number;
  memory_used_mib: number;
  memory_total_mib: number;
  temperature_c: number;
}

export interface LossRow {
  epoch: number;
  train_loss: number | null;
  eval_loss: number | null;
}

export interface TrainReport {
  samples_train: number;
  samples_validation: number;
  elapsed_seconds: number;
  finished_at: string | null;
  epochs: number | null;
  max_steps: number | null;
  smoke: boolean;
  best_eval_loss: number | null;
  best_epoch: number | null;
  trainable_parameters: number;
  lora_r: number | null;
  lora_alpha: number | null;
  gpu_name: string | null;
  vram_bytes: number | null;
  peak_vram_bytes: number | null;
  precision: string | null;
  git_commit: string | null;
  dataset_manifest_sha256: string | null;
  config: Record<string, unknown>;
  losses: LossRow[];
  learning_rates: { epoch: number; learning_rate: number }[];
}

export interface TrainProgress {
  step: number;
  total: number;
  elapsed_seconds: number;
  remaining_seconds: number;
  seconds_per_step: number;
  updated_at: string;
  expected_finish: string;
  stalled: boolean;
  evaluating: { done: number; total: number } | null;
  losses: LossRow[];
}

export interface MetricValue {
  percent: number;
  n: number;
}

export interface AgentMetric {
  name: string;
  base: MetricValue | null;
  lora: MetricValue | null;
}

export interface AgentResult {
  agent: string;
  label: string;
  samples: number;
  metrics: AgentMetric[];
}

export interface ErrorCell {
  text: string;
  tags: string[];
}

export interface Evaluation {
  file: string;
  metric_names: string[];
  agents: AgentResult[];
  groups: {
    agent: string;
    group: string;
    model: string;
    samples: number;
    metrics: Record<string, MetricValue | null>;
  }[];
  errors: { headers: string[]; rows: ErrorCell[][] };
}

export interface Run {
  date: string;
  release: string | null;
  dataset: string | null;
  train: TrainReport | null;
  smoke: TrainReport | null;
  progress: TrainProgress | null;
  evaluation: Evaluation | null;
  benchmark?: Evaluation | null;
}

export interface DashboardData {
  schema_version: number;
  generated_at: string;
  metric_help: Record<string, string>;
  gpu_live: GpuLive | null;
  /** Mới nhất trước. */
  runs: Run[];
}
