import { type ReactNode, useEffect } from 'react'

interface ModalProps {
  title: string
  onClose: () => void
  children: ReactNode
}

export function Modal({ title, onClose, children }: ModalProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div className='modal-backdrop'>
      <section
        className='modal-panel'
        role='dialog'
        aria-modal='true'
        aria-label={title}
      >
        <header className='modal-header'>
          <h2>{title}</h2>
          <button
            type='button'
            className='icon-button'
            onClick={onClose}
            aria-label='Cerrar'
          >
            ×
          </button>
        </header>
        {children}
      </section>
    </div>
  )
}
