import { useRef, useState } from 'react'
import { Copy, RotateCcw, Trash2, Upload } from 'lucide-react'
import { detailCardFontSize } from '../../engine/layout/detailCard'
import { iconLabel } from '../icons/library'
import { IconPicker } from '../icons/IconPicker'
import { iconPaint, StudioIcon } from '../icons/StudioIcon'
import { Button, ColorField, CommitInput, DateField, Field, NumberField, SelectField, Toggle } from '../ui/controls'
import { useLanguage } from '../../locales/studio'
import { detailCardFontRange, milestoneDescriptionLimit, priorities, statuses } from '../../types/timeline'
import type { DetailCardColors, TimelineCategory, TimelineEvent, TimelineProject } from '../../types/timeline'
import { detailCardTextColor } from '../../utils/detailCardColors'
import { yearBounds } from '../../utils/dates'

const statusNames = ['Planned', 'In progress', 'Completed', 'Delayed', 'Cancelled']
const priorityNames = ['Low', 'Normal', 'High', 'Critical']

function IconSelector({ name, image, color, tintImage, onChange }: { name?: string; image?: string; color?: string; tintImage?: boolean; onChange: (name: string) => void }) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  return <div className="icon-selector"><span className="field-label">{t('Icon')}</span>
    <Button onClick={() => setOpen(true)}><StudioIcon name={name} image={image} color={color} tintImage={tintImage} size={16} />
      {image ? t('Uploaded icon') : name ? iconLabel(name) : t('Choose icon')}</Button>
    {open && <IconPicker current={name} onChoose={onChange} onClose={() => setOpen(false)} />}
  </div>
}

async function readIcon(file: File) {
  if (file.type === 'image/svg+xml') {
    const parsed = new DOMParser().parseFromString(await file.text(), 'image/svg+xml')
    if (parsed.documentElement.localName !== 'svg' || parsed.querySelector('parsererror')) throw new Error('Invalid SVG')
    const tags = new Set(['svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polygon', 'polyline', 'linearGradient', 'radialGradient', 'stop', 'defs', 'title', 'desc'])
    const attrs = new Set('xmlns viewBox width height x y x1 y1 x2 y2 cx cy rx ry r d points fill fill-opacity fill-rule stroke stroke-width stroke-linecap stroke-linejoin stroke-opacity opacity transform id offset stop-color stop-opacity gradientUnits gradientTransform clip-rule'.split(' '))
    for (const element of [parsed.documentElement, ...parsed.documentElement.querySelectorAll('*')]) {
      if (!tags.has(element.localName)) { element.remove(); continue }
      for (const attribute of [...element.attributes]) {
        if (!attrs.has(attribute.name) || (/url\(/i.test(attribute.value) && !/^url\(#[\w.-]+\)$/i.test(attribute.value))) element.removeAttribute(attribute.name)
      }
    }
    file = new File([new XMLSerializer().serializeToString(parsed.documentElement)], file.name, { type: 'image/svg+xml' })
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

export function CategoryProperties({ category, globalIconColor, onChange, onDuplicate, onDelete }: { category: TimelineCategory; globalIconColor?: string; onChange: (patch: Partial<TimelineCategory>, batch?: string) => void; onDuplicate: () => void; onDelete: () => void }) {
  const { t } = useLanguage()
  const upload = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const paint = iconPaint(category.color, globalIconColor, undefined, category)
  return <><section className="panel-section"><h3>{t('Category')}</h3>
    <Field label={t('Category name')}><CommitInput required maxLength={80} value={category.name} onCommit={(name) => {
      if (name.trim()) onChange({ name: name.trim() })
    }} /></Field>
    <Field label={t('Description')}><textarea className="input" maxLength={800} rows={3} value={category.description} onChange={(event) => onChange({ description: event.target.value }, 'description')} /></Field>
    <ColorField label={t('Color')} value={category.color} onChange={(color) => onChange({ color }, 'color')} />
    <IconSelector name={category.icon} image={category.image} {...paint} onChange={(icon) => onChange({ icon, image: undefined })} />
    <ColorField label={t('Icon color')} value={paint.color ?? category.color} onChange={(iconColor) => onChange({ iconColor }, 'icon-color')} />
    {category.image && <p className="field-hint">{t('Uploaded icon tint')}</p>}
    {category.iconColor && <Button icon={RotateCcw} onClick={() => onChange({ iconColor: undefined })}>{t('Reset icon color')}</Button>}
    <input type="file" accept="image/png,image/svg+xml" ref={upload} hidden onChange={async (event) => {
      const file = event.currentTarget.files?.[0]
      event.currentTarget.value = ''
      if (!file) return
      if (!['image/png', 'image/svg+xml'].includes(file.type) || file.size > 1_000_000) { setError(t('A PNG or SVG under 1 MB is required.')); return }
      try { onChange({ image: await readIcon(file) }); setError('') }
      catch { setError(t('Icon upload failed.')) }
    }} />
    <Button icon={Upload} onClick={() => upload.current?.click()}>{t('Upload icon')}</Button>
    {category.image && <Button onClick={() => onChange({ image: undefined })}>{t('Remove uploaded icon')}</Button>}
    {error && <span className="field-error" role="alert">{error}</span>}
    <Toggle label={t('Visible on canvas')} checked={category.visible} onChange={(visible) => onChange({ visible })} />
  </section><div className="panel-section item-actions"><Button icon={Copy} onClick={onDuplicate}>{t('Duplicate')}</Button><Button icon={Trash2} onClick={onDelete}>{t('Delete')}</Button></div></>
}

export function EventProperties({ event, project, nodeColor, onChange, onDuplicate, onDelete }: { event: TimelineEvent; project: TimelineProject; nodeColor?: string; onChange: (patch: Partial<TimelineEvent>, batch?: string) => void; onDuplicate: () => void; onDelete: () => void }) {
  const { t } = useLanguage()
  const [dateError, setDateError] = useState(false)
  const category = project.categories.find((item) => item.id === event.categoryId)
  const detailColor = nodeColor ?? event.color ?? category?.color ?? project.appearance.pathColor
  const fallbackInk = project.template !== 'growth' && project.appearance.colorMode === 'gradient' ? project.appearance.text : detailColor
  const paint = iconPaint(fallbackInk, project.appearance.iconColor, event, category)
  const updateDetailColor = (key: keyof DetailCardColors, value: string) => onChange({ detailCardColors: { ...event.detailCardColors, [key]: value } }, `detail-color-${key}`)
  const updateDate = (key: 'start' | 'end', value: string) => {
    const invalid = key === 'start' ? Boolean(event.end && value > event.end) : Boolean(value && value < event.start)
    setDateError(invalid)
    if (!invalid) onChange({ [key]: value || undefined })
  }
  return <><section className="panel-section"><h3>{t('Milestone')}</h3>
    <Field label={t('Title')}><CommitInput required maxLength={120} value={event.title} onCommit={(title) => {
      if (title.trim()) onChange({ title: title.trim() })
    }} /></Field>
    <Field label={t('Description')}><textarea className="input" rows={5} maxLength={milestoneDescriptionLimit} value={event.description} onChange={(e) => onChange({ description: e.target.value }, 'description')} /></Field>
    <Toggle label={t('Description card on the timeline')} checked={Boolean(event.detailCard)} onChange={(detailCard) => onChange({ detailCard })} />
    {event.detailCard && event.detailCardPlacement && <Button icon={RotateCcw} onClick={() => onChange({ detailCardPlacement: undefined })}>
      {t('Reset description card position and size')}</Button>}
    {event.annual ? <NumberField label={`${t('Milestone year')} (${t(event.annual.calendar === 'persian' ? 'Jalali' : 'Gregorian')})`}
      value={event.annual.year} min={1} max={event.annual.calendar === 'persian' ? 9377 : 9999} onChange={(year) => {
        const calendar = event.annual!.calendar
        const range = yearBounds(year, calendar)
        if (range) onChange({ annual: { year, calendar }, start: range.start })
      }} /> : <>
      <DateField label={t('Start date')} value={event.start} settings={project.settings} onChange={(value) => updateDate('start', value)} />
      <DateField label={t('End date')} optional value={event.end ?? ''} settings={project.settings} onChange={(value) => updateDate('end', value)} />
      {dateError && <p className="field-error" role="alert">{t('End date must follow the start date.')}</p>}
    </>}
    <Field label={t('Category')}><SelectField value={event.categoryId ?? ''} onChange={(e) => onChange({ categoryId: e.target.value || undefined })}>
      <option value="">{t('Uncategorized')}</option>{project.categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
    </SelectField></Field>
  </section>{event.detailCard && <section className="panel-section"><h3>{t('Description card appearance')}</h3>
    <ColorField label={t('Description card background')} value={event.detailCardColors?.background ?? project.appearance.background} onChange={(color) => updateDetailColor('background', color)} />
    <ColorField label={t('Description card border')} value={event.detailCardColors?.border ?? detailColor} onChange={(color) => updateDetailColor('border', color)} />
    <ColorField label={t('Description card arrow')} value={event.detailCardColors?.arrow ?? detailColor} onChange={(color) => updateDetailColor('arrow', color)} />
    <ColorField label={t('Description card text color')} value={detailCardTextColor(project.appearance.text, event.detailCardColors) ?? project.appearance.text} onChange={(color) => updateDetailColor('text', color)} />
    {event.detailCardColors && <Button icon={RotateCcw} onClick={() => onChange({ detailCardColors: undefined })}>{t('Reset description card colors')}</Button>}
    <NumberField label={t('Description card font size')} value={detailCardFontSize(project, event)} {...detailCardFontRange} unit={t('Pixels')}
      onChange={(detailCardFontSize) => onChange({ detailCardFontSize }, 'detail-font-size')} />
    {event.detailCardFontSize !== undefined && <Button icon={RotateCcw} onClick={() => onChange({ detailCardFontSize: undefined })}>{t('Reset description card font size')}</Button>}
  </section>}<section className="panel-section"><h3>{t('Appearance')}</h3>
    <IconSelector name={event.icon ?? category?.icon} image={event.icon ? undefined : category?.image} {...paint} onChange={(icon) => onChange({ icon })} />
    {event.icon && <Button onClick={() => onChange({ icon: undefined })}>{t('Use category icon')}</Button>}
    <ColorField label={t('Icon color')} value={paint.color ?? fallbackInk} onChange={(iconColor) => onChange({ iconColor }, 'icon-color')} />
    {event.iconColor && <Button icon={RotateCcw} onClick={() => onChange({ iconColor: undefined })}>{t('Reset icon color')}</Button>}
    <ColorField label={t('Color')} value={event.color || category?.color || project.appearance.pathColor} onChange={(color) => onChange({ color }, 'color')} />
    {event.color && <Button onClick={() => onChange({ color: undefined })}>{t('Use category color')}</Button>}
  </section><section className="panel-section"><h3>{t('Status')}</h3>
    <Field label={t('Status')}><SelectField value={event.status} onChange={(e) => onChange({ status: e.target.value as TimelineEvent['status'] })}>
      {statuses.map((status, i) => <option key={status} value={status}>{t(statusNames[i])}</option>)}</SelectField></Field>
    <Field label={t('Priority')}><SelectField value={event.priority} onChange={(e) => onChange({ priority: e.target.value as TimelineEvent['priority'] })}>
      {priorities.map((priority, i) => <option key={priority} value={priority}>{t(priorityNames[i])}</option>)}</SelectField></Field>
    <NumberField label={t('Progress')} value={event.progress} min={0} max={100} step={5} unit="%" onChange={(progress) => onChange({ progress }, 'progress')} />
  </section><div className="panel-section item-actions"><Button icon={Copy} onClick={onDuplicate}>{t('Duplicate')}</Button><Button icon={Trash2} onClick={onDelete}>{t('Delete')}</Button></div></>
}
