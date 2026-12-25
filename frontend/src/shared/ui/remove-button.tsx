import { Trash2 } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { ConfirmDialog } from './confirm-dialog'
import { IconButton } from './icon-button'

interface RemoveButtonProps {
  label: string
  title: string
  confirmLabel: string
  busy: boolean
  error: Error | null
  onConfirm: (close: () => void) => void
  children: ReactNode
}

export function RemoveButton({ label, onConfirm, children, ...dialog }: RemoveButtonProps) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return (
    <>
      <IconButton icon={Trash2} label={label} onClick={() => setOpen(true)} />
      <ConfirmDialog {...dialog} open={open} onClose={close} onConfirm={() => onConfirm(close)}>
        {children}
      </ConfirmDialog>
    </>
  )
}
