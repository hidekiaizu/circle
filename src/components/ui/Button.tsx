import type { ComponentProps } from "react";

type Variant = "primary" | "solid" | "quiet" | "ghost" | "danger";
type Size = "md" | "sm";

const VARIANT: Record<Variant, string> = {
  // The one accent-filled button on a surface: its main action.
  primary: "bg-accent text-on-accent hover:bg-accent-strong",
  solid: "bg-ink text-surface hover:bg-ink/85",
  quiet: "bg-sunken text-ink hover:bg-line",
  ghost: "text-muted hover:bg-sunken hover:text-ink",
  danger: "border border-danger/35 text-danger hover:bg-danger/5",
};

// 44px tall under a finger, a little smaller under a mouse.
const SIZE: Record<Size, string> = {
  md: "min-h-11 px-4 text-[15px] pointer-fine:min-h-10",
  sm: "min-h-11 px-3 text-sm pointer-fine:min-h-9",
};

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: Variant;
  size?: Size;
  /** Stretch to the container's width. */
  block?: boolean;
}

export function buttonClass({
  variant = "quiet",
  size = "md",
  block = false,
  className = "",
}: Pick<ButtonProps, "variant" | "size" | "block" | "className">): string {
  return `inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 ${VARIANT[variant]} ${SIZE[size]} ${block ? "w-full" : ""} ${className}`;
}

export default function Button({
  variant,
  size,
  block,
  className,
  type = "button",
  ...rest
}: ButtonProps) {
  return <button type={type} className={buttonClass({ variant, size, block, className })} {...rest} />;
}

/** A square, icon-only button. Always give it an aria-label. */
export function IconButton({
  className = "",
  type = "button",
  ...rest
}: ComponentProps<"button">) {
  return (
    <button
      type={type}
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-sunken hover:text-ink disabled:opacity-40 lg:h-9 lg:w-9 ${className}`}
      {...rest}
    />
  );
}
