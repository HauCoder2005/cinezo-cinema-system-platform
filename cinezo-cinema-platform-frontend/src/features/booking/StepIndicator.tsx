interface StepIndicatorProps {
  currentStep: number;
}

const steps = [
  { number: 1, label: "Chọn ghế" },
  { number: 2, label: "Chọn Combo" },
  { number: 3, label: "Thanh toán" },
  { number: 4, label: "Hoàn thành" },
];

export default function StepIndicator({ currentStep }: StepIndicatorProps) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-y-2 gap-x-2 sm:gap-3 px-4 py-6">
      {steps.map((step, index) => {
        const isCurrent = step.number === currentStep;
        const isCompleted = step.number < currentStep;
        return (
          <div key={step.number} className="flex items-center">
            <div className="flex items-center gap-2">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                  isCurrent
                    ? "bg-[var(--cz-accent)] text-white shadow-sm"
                    : isCompleted
                      ? "bg-[var(--cz-brand-blue-fill)] text-white"
                      : "bg-[var(--cz-elevated)] text-[var(--cz-text-muted)] border border-[var(--cz-border)]"
                }`}
              >
                {step.number}
              </div>
              <span
                className={`text-sm font-semibold ${
                  isCurrent
                    ? "text-[var(--cz-accent)]"
                    : isCompleted
                      ? "text-[var(--cz-text)]"
                      : "text-[var(--cz-text-muted)]"
                }`}
              >
                {step.label}
              </span>
            </div>
            {index < steps.length - 1 && (
              <div
                className={`w-6 sm:w-8 h-0.5 mx-2 sm:mx-3 ${
                  isCompleted
                    ? "bg-[var(--cz-brand-blue)]/60"
                    : "bg-[var(--cz-border-strong)]"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
