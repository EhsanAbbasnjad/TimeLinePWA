import { useState } from 'react'
import { Search } from 'lucide-react'
import { useLanguage } from '../../locales/studio'
import { numeral } from '../../utils/dates'
import { Button, Modal } from '../ui/controls'
import { iconGroups } from './library'

const aliases: Record<string, string> = {
  Bot: 'robot automation هوش مصنوعی اتوماسیون', House: 'home', Gauge: 'speedometer عملکرد',
  GraduationCap: 'education دانشگاه آموزش', Banknote: 'cash money پول نقد', Building2: 'office سازمان دفتر',
  CalendarDays: 'date schedule تاریخ', Camera: 'photo photography عکاسی', Truck: 'shipping delivery ارسال پست',
  FileText: 'document گزارش', BadgeCheck: 'verified تیک', Lock: 'privacy security امنیت',
}

function searchKey(value: string) {
  return value.toLocaleLowerCase().replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/(?:\s|\u200c|\u200d|-)+/g, ' ').trim()
}

export function IconPicker({ current, onChoose, onClose }: { current?: string; onChoose: (icon: string) => void; onClose: () => void }) {
  const { t, language } = useLanguage()
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState<string>('all')
  const words = searchKey(query).split(' ').filter(Boolean)
  const matching = iconGroups.filter((group) => topic === 'all' || topic === group.id).map((group) => ({
    ...group, icons: group.icons.filter(({ name, title }) => {
      const key = searchKey(`${title} ${name} ${name.replace(/([a-z])([A-Z])/g, '$1 $2')} ${aliases[name] ?? ''}`)
      return words.every((word) => key.includes(word))
    }),
  })).filter((group) => group.icons.length)
  const count = matching.reduce((sum, group) => sum + group.icons.length, 0)
  return <Modal title={t('Choose icon')} onClose={onClose} className="icon-modal">
    <div className="search-field"><Search size={16} aria-hidden="true" /><input type="search" className="input" aria-label={t('Search icons')}
      placeholder={t('Search icons')} value={query} onChange={(event) => setQuery(event.target.value)} /></div>
    <div className="icon-topics" role="group" aria-label={t('Icon topics')}>
      <Button variant="quiet" aria-pressed={topic === 'all'} onClick={() => setTopic('all')}>{t('All icons')}</Button>
      {iconGroups.map(({ id, label }) => <Button key={id} variant="quiet" aria-pressed={topic === id} onClick={() => setTopic(id)}>{label}</Button>)}
    </div>
    <p className="icon-count" role="status">{numeral(count, language)} {t('Icon')}</p>
    <div className="icon-results">
      {matching.map(({ id, label, icons }) => <section key={id} className="icon-topic-results" aria-label={label}>
        {topic === 'all' && <h3>{label}</h3>}
        <div className="icon-grid">{icons.map(({ name, Icon, title }) => <button key={name} type="button" title={title}
          aria-pressed={name === current} className="button button-quiet icon-option" onClick={() => { onChoose(name); onClose() }}>
          <Icon size={22} aria-hidden="true" /><span>{title}</span></button>)}</div>
      </section>)}
      {!count && <p className="dialog-note">{t('No icons found.')}</p>}
    </div>
  </Modal>
}
