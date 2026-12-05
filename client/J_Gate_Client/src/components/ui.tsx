import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './Icon'
import type { IconName } from './Icon'
import { useToast } from '../lib/toast'

/* ------------------------------------------------------------------ Buttons */

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'subtle'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: 'sm' | 'md'
  loading?: boolean
  icon?: IconName
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  className = '',
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      className={`btn btn-${variant} btn-${size} ${className}`.trim()}
      disabled={disabled || loading}
    >
      {loading ? (
        <span className="spinner" aria-hidden="true" />
      ) : icon ? (
        <Icon name={icon} size={size === 'sm' ? 15 : 16} />
      ) : null}
      {children}
    </button>
  )
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  icon: IconName
  tone?: 'ghost' | 'secondary' | 'danger'
}

export function IconButton({
  label,
  icon,
  tone = 'ghost',
  className = '',
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      className={`icon-btn icon-btn-${tone} ${className}`.trim()}
      aria-label={label}
      title={label}
    >
      <Icon name={icon} size={17} />
    </button>
  )
}

/* ------------------------------------------------------------------- Badges */

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'primary' | 'neutral'

export function Badge({
  tone = 'neutral',
  dot = false,
  children,
}: {
  tone?: BadgeTone
  dot?: boolean
  children: ReactNode
}) {
  return (
    <span className={`badge badge-${tone}`}>
      {dot && <span className="badge-dot" aria-hidden="true" />}
      {children}
    </span>
  )
}

export function statusTone(status: string): BadgeTone {
  switch (status.toUpperCase()) {
    case 'ACTIVE':
    case 'SUCCESS':
    case 'SUCCEEDED':
      return 'success'
    case 'PENDING':
    case 'DEACTIVATED':
      return 'warning'
    case 'SUSPENDED':
    case 'FAILED':
    case 'FAILURE':
    case 'ERROR':
      return 'danger'
    case 'CREATED':
      return 'info'
    case 'DELETED':
      return 'neutral'
    default:
      return 'neutral'
  }
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge tone={statusTone(status)} dot>
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </Badge>
  )
}

export function ActiveBadge({ active }: { active: boolean }) {
  return (
    <Badge tone={active ? 'success' : 'neutral'} dot>
      {active ? 'Active' : 'Inactive'}
    </Badge>
  )
}

export function ResultBadge({ result }: { result: string }) {
  return (
    <Badge tone={statusTone(result)} dot>
      {result.charAt(0) + result.slice(1).toLowerCase()}
    </Badge>
  )
}

/* ------------------------------------------------------------------- Fields */

export function Field({
  label,
  hint,
  error,
  required,
  className = '',
  children,
}: {
  label: string
  hint?: string
  error?: string
  required?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <div className={`field ${className}`.trim()}>
      <span className="field-label">
        {label}
        {required && <span className="field-required">*</span>}
      </span>
      {children}
      {error ? (
        <span className="field-error">{error}</span>
      ) : hint ? (
        <span className="field-hint">{hint}</span>
      ) : null}
    </div>
  )
}

export function Input({ className = '', ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`input ${className}`.trim()} {...rest} />
}

export function Textarea({
  className = '',
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`input textarea ${className}`.trim()} {...rest} />
}

export function Select({
  className = '',
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`input select ${className}`.trim()} {...rest}>
      {children}
    </select>
  )
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search…',
  className = '',
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
}) {
  return (
    <div className={`search ${className}`.trim()}>
      <Icon name="search" size={16} />
      <input
        className="input"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        aria-label={placeholder}
      />
    </div>
  )
}

export function Toggle({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label?: string
  disabled?: boolean
}) {
  return (
    <span className="toggle-wrap">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label ?? 'Toggle'}
        className="switch"
        data-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
      />
      {label && <span className="toggle-label">{label}</span>}
    </span>
  )
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (value: T) => void
  options: Array<{ value: T; label: string; count?: number }>
}) {
  return (
    <div className="segmented" role="tablist">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={option.value === value}
          className={option.value === value ? 'active' : ''}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.count !== undefined && <span className="seg-count">{option.count}</span>}
        </button>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ Overlays */

function useOverlay(open: boolean, onClose: () => void) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!open) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current()
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])
}

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  footer?: ReactNode
  children: ReactNode
}

export function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  footer,
  children,
}: ModalProps) {
  useOverlay(open, onClose)
  if (!open) return null

  return createPortal(
    <div
      className="overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      role="presentation"
    >
      <div
        className={`modal modal-${size}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal-header">
          <div>
            <h2 className="modal-title">{title}</h2>
            {description && <p className="modal-description">{description}</p>}
          </div>
          <IconButton label="Close dialog" icon="x" onClick={onClose} />
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-footer">{footer}</footer>}
      </div>
    </div>,
    document.body,
  )
}

interface DrawerProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  size?: 'md' | 'lg'
  footer?: ReactNode
  children: ReactNode
}

export function Drawer({
  open,
  onClose,
  title,
  description,
  size = 'md',
  footer,
  children,
}: DrawerProps) {
  useOverlay(open, onClose)
  if (!open) return null

  return createPortal(
    <div className="overlay overlay-drawer" onMouseDown={onClose} role="presentation">
      <div
        className={`drawer drawer-${size}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="drawer-header">
          <div>
            <h2 className="modal-title">{title}</h2>
            {description && <p className="modal-description">{description}</p>}
          </div>
          <IconButton label="Close panel" icon="x" onClick={onClose} />
        </header>
        <div className="drawer-body">{children}</div>
        {footer && <footer className="modal-footer">{footer}</footer>}
      </div>
    </div>,
    document.body,
  )
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  tone = 'danger',
  loading = false,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  message: ReactNode
  confirmLabel?: string
  tone?: 'danger' | 'primary'
  loading?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className={`confirm-body confirm-${tone}`}>
        <span className="confirm-icon">
          <Icon name={tone === 'danger' ? 'alert' : 'info'} size={20} />
        </span>
        <div className="confirm-message">{message}</div>
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------------- Layout */

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="page-head">
      <div className="page-head-text">
        <h1 className="page-title">{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  )
}

export function Card({
  className = '',
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return <section className={`card ${className}`.trim()}>{children}</section>
}

export function CardHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <header className="card-header">
      <div>
        <h2 className="card-title">{title}</h2>
        {description && <p className="card-description">{description}</p>}
      </div>
      {actions && <div className="card-actions">{actions}</div>}
    </header>
  )
}

export function StatCard({
  label,
  value,
  icon,
  tone = 'primary',
  hint,
  loading = false,
}: {
  label: string
  value: ReactNode
  icon: IconName
  tone?: 'primary' | 'success' | 'warning' | 'danger' | 'info'
  hint?: string
  loading?: boolean
}) {
  return (
    <div className={`stat-card stat-${tone}`}>
      <span className="stat-icon">
        <Icon name={icon} size={20} />
      </span>
      <div className="stat-content">
        {loading ? (
          <span className="skeleton skeleton-stat" aria-hidden="true" />
        ) : (
          <div className="stat-value">{value}</div>
        )}
        <div className="stat-label">{label}</div>
        {hint && <div className="stat-hint">{hint}</div>}
      </div>
    </div>
  )
}

export function EmptyState({
  icon = 'search',
  title,
  description,
  action,
}: {
  icon?: IconName
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon name={icon} size={22} />
      </span>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  )
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string
  onRetry?: () => void
}) {
  return (
    <div className="alert alert-error" role="alert">
      <Icon name="alert" size={18} />
      <div className="alert-message">{message}</div>
      {onRetry && (
        <Button size="sm" variant="secondary" icon="refresh" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  )
}

export function InfoBanner({
  message,
  icon = 'info',
}: {
  message: ReactNode
  icon?: IconName
}) {
  return (
    <div className="alert alert-info">
      <Icon name={icon} size={18} />
      <div className="alert-message">{message}</div>
    </div>
  )
}

export function TableSkeletonRows({
  rows = 5,
  columns = 5,
}: {
  rows?: number
  columns?: number
}) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <tr key={rowIndex} className="skeleton-row">
          {Array.from({ length: columns }).map((__, columnIndex) => (
            <td key={columnIndex}>
              <span
                className="skeleton skeleton-line"
                style={{ width: `${45 + ((rowIndex + columnIndex) % 4) * 12}%` }}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

/* ------------------------------------------------------------------ Actions */

export interface MenuAction {
  label: string
  icon?: IconName
  onSelect: () => void
  danger?: boolean
  disabled?: boolean
  divider?: boolean
}

export function ActionsMenu({
  items,
  label = 'Open actions',
}: {
  items: MenuAction[]
  label?: string
}) {
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState<{ top: number; right: number } | null>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const close = useCallback(() => setOpen(false), [])

  const toggle = useCallback(() => {
    setOpen((current) => {
      if (current) return false
      const rect = wrapRef.current?.getBoundingClientRect()
      if (rect) {
        setPosition({
          top: rect.bottom + 6,
          right: Math.max(8, window.innerWidth - rect.right),
        })
      }
      return true
    })
  }, [])

  // Refine the placement once the real menu height is known, flipping above
  // the trigger when there is not enough room below.
  useLayoutEffect(() => {
    if (!open) return
    const trigger = wrapRef.current?.getBoundingClientRect()
    const menu = menuRef.current
    if (!trigger || !menu) return

    const gap = 6
    const height = menu.offsetHeight
    const spaceBelow = window.innerHeight - trigger.bottom
    const flipsUp = spaceBelow < height + gap + 8 && trigger.top > height + gap
    const top = flipsUp ? trigger.top - height - gap : trigger.bottom + gap

    setPosition({
      top: Math.max(8, Math.min(top, window.innerHeight - height - 8)),
      right: Math.max(8, window.innerWidth - trigger.right),
    })
  }, [open, items.length])

  useEffect(() => {
    if (!open) return

    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (wrapRef.current?.contains(target) || menuRef.current?.contains(target)) return
      close()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    const onReposition = () => close()

    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('scroll', onReposition, true)
    window.addEventListener('resize', onReposition)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('scroll', onReposition, true)
      window.removeEventListener('resize', onReposition)
    }
  }, [open, close])

  return (
    <div className="menu-wrap" ref={wrapRef} onClick={(event) => event.stopPropagation()}>
      <IconButton
        label={label}
        icon="more"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="menu"
      />
      {open &&
        position &&
        createPortal(
          <div
            className="menu menu-floating"
            role="menu"
            ref={menuRef}
            style={{ top: position.top, right: position.right }}
            onClick={(event) => event.stopPropagation()}
          >
            {items.map((item) => (
              <Fragment key={item.label}>
                {item.divider && <div className="menu-divider" role="separator" />}
                <button
                  type="button"
                  role="menuitem"
                  className={`menu-item${item.danger ? ' menu-item-danger' : ''}`}
                  disabled={item.disabled}
                  onClick={() => {
                    close()
                    item.onSelect()
                  }}
                >
                  {item.icon && <Icon name={item.icon} size={15} />}
                  <span>{item.label}</span>
                </button>
              </Fragment>
            ))}
          </div>,
          document.body,
        )}
    </div>
  )
}

export function CopyButton({ value, label = 'Copy to clipboard' }: { value: string; label?: string }) {
  const toast = useToast()

  return (
    <IconButton
      label={label}
      icon="copy"
      className="copy-btn"
      onClick={() => {
        void navigator.clipboard
          .writeText(value)
          .then(() => toast.success('Copied to clipboard'))
          .catch(() => toast.error('Could not access the clipboard'))
      }}
    />
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <span className={`skeleton ${className}`.trim()} aria-hidden="true" />
}
