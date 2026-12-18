import type { PageContainerProps, SectionWindowProps, SectionWindowHeaderProps, SectionWindowBodyProps } from "./section-window.types";

/**
 * Unified max-width container for all Public pages (1320px).
 */
export function PageContainer({ children, className = "" }: PageContainerProps) {
  return (
    <div className={`mx-auto w-full max-w-[1220px] px-4 sm:px-6 lg:px-8 ${className}`}>
      {children}
    </div>
  );
}

/**
 * Standardized Section Window — consistent surface, 1px hairline border,
 * and 12px radius across both Public and Dashboard views.
 */
export function SectionWindow({ children, className = "", id }: SectionWindowProps) {
  return (
    <section
      id={id}
      className={`overflow-hidden rounded-[var(--cz-radius-window)] border border-[var(--cz-border)] bg-[var(--cz-window)] shadow-[var(--cz-shadow-window)] ${className}`}
    >
      {children}
    </section>
  );
}

export function SectionWindowHeader({
  title,
  subtitle,
  icon,
  actions,
  className = "",
}: SectionWindowHeaderProps) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 border-b border-[var(--cz-border)] px-5 py-4 sm:px-6 ${className}`}
    >
      <div className="flex min-w-0 items-center gap-3">
        {icon && (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] text-[var(--cz-accent)]">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h2 className="truncate text-base font-bold text-[var(--cz-text)] sm:text-lg">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 truncate text-xs text-[var(--cz-text-muted)] sm:text-sm">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SectionWindowBody({
  children,
  className = "",
  noPadding = false,
}: SectionWindowBodyProps) {
  return (
    <div className={noPadding ? className : `p-5 sm:p-6 ${className}`}>
      {children}
    </div>
  );
}
