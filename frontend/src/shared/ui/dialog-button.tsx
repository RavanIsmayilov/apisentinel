import { type ReactNode, useState } from 'react'
import { Button } from './button'
import { Dialog } from './dialog'

interface DialogButtonProps {
  label: string
  title: string
  description?: ReactNode
  variant?: 'primary' | 'secondary'
  children: (close: () => void) => ReactNode
}

export function DialogButton({
  label,
  title,
  description,
  variant = 'primary',
  children,
}: DialogButtonProps) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen} title={title} description={description}>
        {children(() => setOpen(false))}
      </Dialog>
    </>
  )
}
