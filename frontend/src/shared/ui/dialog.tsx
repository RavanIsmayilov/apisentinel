import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { dialogClass } from './popup'

interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  className?: string
  children: ReactNode
}

export const Dialog = ({
  open,
  onOpenChange,
  title,
  description,
  className,
  children,
}: DialogProps) => (
  <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
    <BaseDialog.Portal>
      <BaseDialog.Backdrop className="fixed inset-0 z-40 bg-black/65 transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0" />
      <BaseDialog.Popup className={cn(dialogClass, className)}>
        <BaseDialog.Title className="pr-10 text-[22px] leading-tight">{title}</BaseDialog.Title>
        {description && (
          <BaseDialog.Description className="mt-2">{description}</BaseDialog.Description>
        )}
        <BaseDialog.Close
          aria-label="Close"
          className="absolute top-4 right-4 grid size-9 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink"
        >
          <X className="size-4.5" />
        </BaseDialog.Close>
        <div className="mt-6">{children}</div>
      </BaseDialog.Popup>
    </BaseDialog.Portal>
  </BaseDialog.Root>
)

export const DialogActions = ({ children }: { children: ReactNode }) => (
  <div className="mt-2 flex flex-wrap justify-end gap-2">{children}</div>
)
