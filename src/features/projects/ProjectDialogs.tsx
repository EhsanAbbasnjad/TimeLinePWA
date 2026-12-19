import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button, Field, Modal } from '../../components/ui/controls'
import { useLanguage } from '../../locales/studio'

const schema = z.object({ name: z.string().trim().min(1, 'Enter a name.').max(100) })

export function ProjectNameDialog({ initialName, onClose, onSave }: { initialName?: string; onClose: () => void; onSave: (name: string) => void }) {
  const { t } = useLanguage()
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { name: initialName ?? '' } })
  return <Modal title={t(initialName ? 'Rename' : 'New project')} onClose={onClose}>
    <form onSubmit={handleSubmit(({ name }) => onSave(name))}>
      <div className="name-dialog-field"><Field label={t('Project name')}><input className="input" aria-invalid={Boolean(errors.name)} maxLength={100}
        placeholder={t('Untitled roadmap')} {...register('name')} /></Field>
        {errors.name?.message && <span className="field-error" role="alert">{t(errors.name.message)}</span>}
      </div>
      <div className="modal-actions"><Button onClick={onClose}>{t('Cancel')}</Button><Button type="submit" variant="primary">{t(initialName ? 'Save' : 'Create project')}</Button></div>
    </form>
  </Modal>
}
