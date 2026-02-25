import React from "react";
import { useFormContext, type FieldPath, type FieldValues } from "react-hook-form";

interface FormFieldProps<T extends FieldValues> {
  name: FieldPath<T>;
  label: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

/**
 * React Hook Form + Zod form field component.
 * Automatically displays validation errors from the form context.
 *
 * @example
 * <FormProvider {...form}>
 *   <FormField<LoginForm> name="email" label="Email" type="email" />
 *   <FormField<LoginForm> name="password" label="Password" type="password" />
 * </FormProvider>
 */
export function FormField<T extends FieldValues>({
  name,
  label,
  type = "text",
  placeholder,
  required = false,
  disabled = false,
  className = "",
}: FormFieldProps<T>) {
  const {
    register,
    formState: { errors },
  } = useFormContext<T>();

  // Get nested error message
  const error = name.split(".").reduce(
    (err: Record<string, unknown> | undefined, key: string) =>
      err?.[key] as Record<string, unknown> | undefined,
    errors as unknown as Record<string, unknown>
  );
  const errorMessage = (error as { message?: string } | undefined)?.message;

  return (
    <div className={`space-y-1.5 ${className}`}>
      <label
        htmlFor={name}
        className="block text-sm font-medium text-foreground"
      >
        {label}
        {required && <span className="text-destructive ml-0.5">*</span>}
      </label>

      {type === "textarea" ? (
        <textarea
          id={name}
          {...register(name)}
          placeholder={placeholder}
          disabled={disabled}
          rows={4}
          className={`w-full px-3 py-2 border rounded-md bg-background text-foreground
            ${errorMessage ? "border-destructive" : "border-border"}
            focus:outline-none focus:ring-2 focus:ring-ring
            disabled:opacity-50 disabled:cursor-not-allowed`}
        />
      ) : (
        <input
          id={name}
          type={type}
          {...register(name)}
          placeholder={placeholder}
          disabled={disabled}
          className={`w-full px-3 py-2 border rounded-md bg-background text-foreground
            ${errorMessage ? "border-destructive" : "border-border"}
            focus:outline-none focus:ring-2 focus:ring-ring
            disabled:opacity-50 disabled:cursor-not-allowed`}
        />
      )}

      {errorMessage && (
        <p className="text-sm text-destructive">{errorMessage}</p>
      )}
    </div>
  );
}
