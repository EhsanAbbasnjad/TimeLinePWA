import { useMemo, useRef, useState } from 'react'
import { Download, FileJson } from 'lucide-react'
import { calculateTimeline } from '../../engine/layout/timeline'
import { exportDimensions, exportPresets } from '../../engine/export/presets'
import { TimelineSvg } from '../../engine/renderers/TimelineSvg'
import { useLanguage } from '../../locales/studio'
import type { ExportSettings, TimelineProject } from '../../types/timeline'
import { numeral } from '../../utils/dates'
import { Button, Field, Modal, NumberField, SelectField, Toggle } from '../ui/controls'

export default function ExportDialog({ project, onClose, onDownload }: { project: TimelineProject; onClose: () => void; onDownload: (notice: string) => void }) {
  const { t, language } = useLanguage()
  const source = useRef<SVGSVGElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [includeDetailCards, setIncludeDetailCards] = useState(true)
  const hasDetailCards = project.events.some((event) => event.detailCard && event.description.trim())
  const [options, setOptions] = useState<ExportSettings>({
    format: 'png', scale: 2, preset: 'content', width: 1920, height: 1080, filename: project.name,
    transparent: project.appearance.transparent, title: true, legend: project.appearance.legend, descriptions: project.appearance.descriptions,
  })
  const update = (patch: Partial<ExportSettings>) => setOptions((current) => ({ ...current, ...patch }))
  const art = useMemo((): TimelineProject => ({ ...project,
    settings: options.title ? project.settings : { ...project.settings, title: '', subtitle: '' },
    events: includeDetailCards ? project.events : project.events.map((event) => event.detailCard ? { ...event, detailCard: false, description: '' } : event),
    appearance: { ...project.appearance, transparent: options.transparent && options.format !== 'jpeg', legend: options.legend, descriptions: options.descriptions },
  }), [project, options.title, options.legend, options.descriptions, options.transparent, options.format, includeDetailCards])
  const layout = useMemo(() => calculateTimeline(art, language), [art, language])
  const dimensions = exportDimensions(options, layout.width, layout.height)
  const raster = options.format === 'png' || options.format === 'jpeg'
  const download = async () => {
    setBusy(true)
    setError('')
    try {
      const { downloadTimeline } = await import('../../engine/export/download')
      await downloadTimeline(project, options, source.current)
      onDownload(t('Export downloaded'))
    } catch { setError(t('The export could not be generated. Try a smaller size.')) }
    finally { setBusy(false) }
  }
  return <Modal title={t('Export timeline')} onClose={onClose} className="export-modal">
    <div className="export-content"><div className="export-preview">
      <h3>{t('Export preview')}</h3>
      {options.format === 'json' ? <div className="json-preview"><FileJson size={44} /><strong>{project.name}.json</strong></div>
        : <><div className="export-preview-stage"><div className="export-sheet" style={{ aspectRatio: `${dimensions.width} / ${dimensions.height}`,
          width: `min(100%, ${330 * dimensions.width / dimensions.height}px)`, backgroundColor: art.appearance.transparent ? undefined : art.appearance.background }}>
          <TimelineSvg project={art} language={language} calculatedLayout={layout} svgRef={source} />
        </div></div><p className="export-size"><bdi>{numeral(dimensions.width * (raster ? options.scale : 1), language)} × {numeral(dimensions.height * (raster ? options.scale : 1), language)}</bdi> {t('Pixels')}</p></>}
    </div><div className="export-fields">
      <Field label={t('Format')}><SelectField value={options.format} onChange={(event) => update({ format: event.target.value as ExportSettings['format'] })}>
        {['png', 'svg', 'pdf', 'jpeg', 'json'].map((value) => <option key={value} value={value}>{value.toUpperCase()}</option>)}
      </SelectField></Field>
      {options.format !== 'json' && <><Field label={t('Preset')}><SelectField value={options.preset} onChange={(event) => update({ preset: event.target.value as ExportSettings['preset'] })}>
        {Object.entries(exportPresets).map(([value, preset]) => <option key={value} value={value}>{t(preset.name)}</option>)}
      </SelectField></Field>
      {options.preset === 'custom' && <><NumberField label={t('Canvas width')} value={options.width} min={64} max={16384} unit={t('Pixels')} onChange={(width) => update({ width })} />
        <NumberField label={t('Canvas height')} value={options.height} min={64} max={16384} unit={t('Pixels')} onChange={(height) => update({ height })} /></>}
      {raster && <Field label={t('Resolution')}><SelectField value={options.scale} onChange={(event) => update({ scale: Number(event.target.value) as ExportSettings['scale'] })}>
        {[1, 2, 4].map((scale) => <option key={scale} value={scale}>{numeral(scale, language)}×</option>)}
      </SelectField></Field>}
      {options.format !== 'jpeg' && <Toggle label={t('Transparent background')} checked={options.transparent} onChange={(transparent) => update({ transparent })} />}
      <Toggle label={t('Include title')} checked={options.title} onChange={(title) => update({ title })} />
      <Toggle label={t('Category legend')} checked={options.legend} onChange={(legend) => update({ legend })} />
      {hasDetailCards && <Toggle label={t('Description cards')} checked={includeDetailCards} onChange={setIncludeDetailCards} />}
      <Toggle label={t('Event descriptions')} checked={options.descriptions} onChange={(descriptions) => update({ descriptions })} /></>}
      <Field label={t('Filename')}><input className="input" value={options.filename} onChange={(event) => update({ filename: event.target.value })} maxLength={150} /></Field>
    </div></div>
    {error && <p className="field-error export-error" role="alert">{error}</p>}
    <div className="modal-actions"><Button onClick={onClose}>{t('Close')}</Button><Button icon={Download} variant="primary" disabled={busy} onClick={download}>
      {t(busy ? 'Preparing…' : 'Download')}</Button></div>
  </Modal>
}
