import { Button as BaseButton } from '@base-ui/react/button'
import type { ComponentProps } from 'react'
import { cn } from '@/shared/lib/cn'

const VARIANTS = {
  primary: 'bg-brand text-white hover:bg-brand-light',
  secondary: 'bg-raised text-soft inset-ring inset-ring-edge hover:text-ink hover:inset-ring-muted',
  danger: 'bg-down-deep text-white hover:brightness-115',
  quiet: 'text-body hover:bg-raised hover:text-ink',
}

const SIZES = {
  small: 'h-8 px-3.5 text-sm',
  medium: 'h-10 px-4.5',
}

interface ButtonStyle {
  variant?: keyof typeof VARIANTS
  size?: keyof typeof SIZES
}

interface ButtonProps extends ComponentProps<typeof BaseButton>, ButtonStyle {
  busy?: boolean
}

export const buttonClass = (
  { variant = 'secondary', size = 'medium' }: ButtonStyle,
  className?: string,
) =>
  cn(
    'inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition',
    'active:scale-97 disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100',
    VARIANTS[variant],
    SIZES[size],
    className,
  )

export const Button = ({
  variant,
  size,
  busy = false,
  disabled,
  className,
  ...props
}: ButtonProps) => (
  <BaseButton
    disabled={disabled || busy}
    aria-busy={busy}
    className={buttonClass({ variant, size }, className as string)}
    {...props}
  />
)
