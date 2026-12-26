"use client";

import React, { forwardRef, useId, useState } from "react";
import { IconEye, IconEyeOff } from "@/components/icons/CinezoIcons";

export interface ClientFormFieldProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> {
  label: string;
  labelRight?: React.ReactNode;
  icon?: React.ReactNode;
  error?: string;
  passwordToggle?: boolean;
  toggleShowAriaLabel?: string;
  toggleHideAriaLabel?: string;
  trailingAction?: React.ReactNode;
  heightClass?: string;
  containerClassName?: string;
}

const ClientFormField = forwardRef<HTMLInputElement, ClientFormFieldProps>(
  (
    {
      id,
      label,
      labelRight,
      icon,
      error,
      type = "text",
      passwordToggle = false,
      toggleShowAriaLabel = "Hiện mật khẩu",
      toggleHideAriaLabel = "Ẩn mật khẩu",
      trailingAction,
      heightClass = "h-12",
      containerClassName = "",
      className = "",
      ...inputProps
    },
    ref,
  ) => {
    const generatedId = useId();
    const resolvedId = id ?? generatedId;
    const [visible, setVisible] = useState(false);

    const resolvedType = passwordToggle
      ? visible
        ? "text"
        : "password"
      : type;

    const paddingLeft = icon ? "pl-11" : "pl-3.5";
    const paddingRight = passwordToggle ? "pr-12" : "pr-4";

    const inputNode = (
      <div className="relative min-w-0 flex-1">
        {icon && (
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cz-text-subtle)]">
            {icon}
          </span>
        )}
        <input
          ref={ref}
          id={resolvedId}
          type={resolvedType}
          className={`${heightClass} min-h-[44px] w-full min-w-0 rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] ${paddingLeft} ${paddingRight} text-[15px] font-medium text-[var(--cz-text)] placeholder:text-[var(--cz-text-subtle)] transition-colors focus:border-[var(--cz-brand-blue)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-55 ${className}`.trim()}
          {...inputProps}
        />
        {passwordToggle && (
          <button
            type="button"
            onClick={() => setVisible((prev) => !prev)}
            aria-label={visible ? toggleHideAriaLabel : toggleShowAriaLabel}
            className="absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-[4px] text-[var(--cz-text-muted)] transition-colors hover:bg-[var(--cz-subtle)] hover:text-[var(--cz-text)]"
          >
            {visible ? <IconEyeOff size={17} /> : <IconEye size={17} />}
          </button>
        )}
      </div>
    );

    return (
      <div className={containerClassName}>
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <label
            htmlFor={resolvedId}
            className="block text-sm font-bold text-[var(--cz-text)]"
          >
            {label}
          </label>
          {labelRight}
        </div>

        {trailingAction ? (
          <div className="flex flex-col gap-2.5 sm:flex-row">
            {inputNode}
            {trailingAction}
          </div>
        ) : (
          inputNode
        )}

        {error && (
          <p
            role="alert"
            className="mt-1.5 break-words text-xs font-semibold leading-relaxed text-[var(--cz-danger)] [overflow-wrap:anywhere]"
          >
            {error}
          </p>
        )}
      </div>
    );
  },
);

ClientFormField.displayName = "ClientFormField";
export default ClientFormField;
