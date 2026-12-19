import { useEffect, useId, useRef, useState } from 'react'
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'
import { ChevronDown, Minus, Plus, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useLanguage } from '../../locales/studio'
import type { TimelineSettings } from '../../types/timeline'
import { editableDate, englishDigits, numeral, parseEditableDate } from '../../utils/dates'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { icon?: LucideIcon; variant?: 'primary' | 'default' | 'quiet' | 'danger' }
export function Button({ icon: Icon, variant = 'default', className = '', children, ...props }: ButtonProps) {
  return <button type="button" className={`button button-${variant} ${className}`} {...props}>{Icon && <Icon size={16} aria-hidden="true" />}{children}</button>
}

export function IconButton({ icon, label, className = '', ...props }: Omit<ButtonProps, 'children' | 'icon'> & { icon: LucideIcon; label: string }) {
  return <Button icon={icon} aria-label={label} title={label} variant="quiet" className={`icon-button ${className}`} {...props} />
}

export function SelectField({ children, className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <span className="select-wrap"><select className={`input ${className}`} {...props}>{children}</select><ChevronDown size={14} aria-hidden="true" /></span>
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span className="field-label">{label}</span>{children}</label>
}

export function CommitInput({ value, onCommit, className = '', ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & { value: string; onCommit: (value: string) => void }) {
  const [draft, setDraft] = useState(value)
  const [last, setLast] = useState(value)
  if (last !== value) {
    setLast(value)
    setDraft(value)
  }
  return <input {...props} className={`input ${className}`} value={draft} onChange={(event) => setDraft(event.currentTarget.value)}
    onBlur={() => { if (draft !== value) onCommit(draft); setDraft(value) }}
    onKeyDown={(event) => {
      if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur() }
      if (event.key === 'Escape') setDraft(value)
      props.onKeyDown?.(event)
    }} />
}

export function NumberField({ label, value, min, max, step = 1, onChange, unit }: { label: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void; unit?: string }) {
  const { t, language } = useLanguage()
  const update = (next: number) => { if (Number.isFinite(next)) onChange(Math.min(max, Math.max(min, Math.round(next)))) }
  return <div className="number-field"><Field label={label}>
    <CommitInput type="text" inputMode="numeric" value={numeral(value, language)} onCommit={(draft) => { if (draft.trim()) update(Number(englishDigits(draft))) }} />
  </Field>{unit && <span className="number-unit">{unit}</span>}
  <div className="step-buttons"><IconButton icon={Minus} label={`${t('Decrease')} ${label}`} disabled={value <= min} onClick={() => update(value - step)} />
    <IconButton icon={Plus} label={`${t('Increase')} ${label}`} disabled={value >= max} onClick={() => update(value + step)} /></div></div>
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <label className="toggle-row"><span>{label}</span><input type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.currentTarget.checked)} /><span className="toggle" aria-hidden="true" /></label>
}

export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <div className="color-field"><Field label={label}><span className="color-control">
    <input type="color" aria-label={label} value={value} onChange={(event) => onChange(event.currentTarget.value)} />
    <span dir="ltr">{value.toUpperCase()}</span></span></Field></div>
}

export function DateField({ label, value, settings, onChange, optional }: { label: string; value: string; settings: TimelineSettings; onChange: (value: string) => void; optional?: boolean }) {
  const { t } = useLanguage()
  const [invalid, setInvalid] = useState(false)
  const shown = editableDate(value, settings)
  return <><Field label={label}><CommitInput value={shown} dir="ltr" inputMode="text" placeholder={numeral(`${settings.year}/01/01`, settings.numerals)} aria-invalid={invalid}
    onCommit={(draft) => {
      if (!draft && optional) { onChange(''); setInvalid(false); return }
      const next = parseEditableDate(draft, settings.calendar)
      setInvalid(!next)
      if (next) onChange(next)
    }} /></Field>{invalid && <span className="field-error" role="alert">{t('Invalid date')}</span>}</>
}

export function Modal({ title, children, onClose, className = '' }: { title: string; children: ReactNode; onClose: () => void; className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()
  const { t } = useLanguage()
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => { if (element?.open) element.close() }
  }, [])
  return <dialog ref={dialog} className={`modal ${className}`} aria-labelledby={heading}
    onCancel={(event) => { event.preventDefault(); onClose() }} onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <div className="modal-body"><header className="modal-header"><h2 id={heading}>{title}</h2><IconButton icon={X} label={t('Close')} onClick={onClose} /></header>{children}</div>
  </dialog>
}

export function Confirm({ title, detail, onClose, onConfirm }: { title: string; detail: string; onClose: () => void; onConfirm: () => void }) {
  const { t } = useLanguage()
  return <Modal title={title} onClose={onClose}><p className="dialog-note">{detail}</p><div className="modal-actions">
    <Button onClick={onClose}>{t('Cancel')}</Button><Button variant="danger" onClick={onConfirm}>{t('Delete')}</Button>
  </div></Modal>
}
