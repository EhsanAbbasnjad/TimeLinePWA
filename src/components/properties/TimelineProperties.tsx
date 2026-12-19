import { useState } from 'react'
import { ChevronsUpDown, Plus, X } from 'lucide-react'
import { palettes } from '../../features/projects/defaults'
import { TemplateGraphic, templateNames } from '../../features/templates/templates'
import { useLanguage } from '../../locales/studio'
import { colorModes, fontOptions, templates } from '../../types/timeline'
import type { AppearanceSettings, TimelineProject, TimelineTemplate } from '../../types/timeline'
import { Button, ColorField, Field, IconButton, Modal, NumberField, SelectField, Toggle } from '../ui/controls'

type Update = (patch: Partial<AppearanceSettings>, batch?: string) => void
type Numeric = { [K in keyof AppearanceSettings]-?: AppearanceSettings[K] extends number ? K : never }[keyof AppearanceSettings]
const colorNames = ['Gradient', 'Category colors', 'Solid color', 'Manual colors']
const paletteNames = ['Corporate', 'Pastel', 'Ocean', 'Emerald', 'Purple', 'Monochrome', 'Sunset']

function NumericControl({ appearance, update, entry }: { appearance: AppearanceSettings; update: Update; entry: [Numeric, string, number, number, number?] }) {
  const [key, label, min, max, step = 1] = entry
  const { t } = useLanguage()
  return <NumberField label={t(label)} value={appearance[key]} min={min} max={max} step={step} onChange={(value) => update({ [key]: value }, key)} unit={key === 'columns' ? undefined : t('Pixels')} />
}

export function TimelineProperties({ project, update, mode, onTemplate }: { project: TimelineProject; update: Update; mode: 'timeline' | 'appearance'; onTemplate: (template: TimelineTemplate) => void }) {
  const { t } = useLanguage()
  const [picker, setPicker] = useState(false)
  const a = project.appearance
  const growth = project.template === 'growth'
  const numeric = (entry: [Numeric, string, number, number, number?]) => <NumericControl key={entry[0]} appearance={a} update={update} entry={entry} />
  const palette = Object.entries(palettes).find(([, colors]) => JSON.stringify(colors) === JSON.stringify(a.gradient))?.[0] ?? 'custom'
  const updateColor = (index: number, value: string) => update({ gradient: a.gradient.map((color, i) => i === index ? value : color) }, `gradient-${index}`)
  const modeControl = <Field label={t('Color mode')}><SelectField value={a.colorMode} onChange={(event) => update({ colorMode: event.target.value as AppearanceSettings['colorMode'] })}>
    {colorModes.map((value, i) => <option key={value} value={value}>{t(colorNames[i])}</option>)}</SelectField></Field>
  if (mode === 'timeline') return <>
    <section className="panel-section template-section"><h3>{t('Template')}</h3>
      <button className="template-select" onClick={() => setPicker(true)} aria-label={t('Choose template')}>
        <div className="template-graphic"><TemplateGraphic template={project.template} /></div>
        <span className="template-select-label">{t(templateNames[project.template])}<ChevronsUpDown size={14} /></span>
      </button>
    </section>
    <section className="panel-section"><h3>{t('Layout')}</h3>
      {!growth && project.template !== 'vertical' && project.template !== 'horizontal' && numeric(['columns', 'Nodes per row', 1, 12])}
      {project.template !== 'horizontal' && numeric(['rowGap', 'Row spacing', 110, 380, 8])}
      {numeric(['nodeGap', 'Node spacing', 8, 150, 4])}
      {!growth && <Toggle label={t('Directional arrows')} checked={a.arrows} onChange={(arrows) => update({ arrows })} />}
    </section>
    <section className="panel-section"><h3>{t('Colors')}</h3>{modeControl}
      {a.colorMode === 'gradient' && <div className="swatch-strip" aria-label={t('Gradient')}>
        {a.gradient.map((color, index) => <input key={index} type="color" value={color} aria-label={`${t('Gradient color')} ${index + 1}`} onChange={(event) => updateColor(index, event.target.value)} />)}
      </div>}
      {a.colorMode === 'solid' && <ColorField label={t('Path color')} value={a.pathColor} onChange={(pathColor) => update({ pathColor }, 'path color')} />}
      <Toggle label={t('Category legend')} checked={a.legend} onChange={(legend) => update({ legend })} />
      <Toggle label={t('Event descriptions')} checked={a.descriptions} onChange={(descriptions) => update({ descriptions })} />
    </section>
    {picker && <Modal title={t('Choose template')} onClose={() => setPicker(false)} className="template-modal">
      <div className="template-grid">{templates.map((template) => <button key={template} className="template-select" aria-pressed={project.template === template}
        onClick={() => { onTemplate(template); setPicker(false) }}><div className="template-graphic"><TemplateGraphic template={template} /></div>
        <span className="template-select-label">{t(templateNames[template])}</span></button>)}</div>
    </Modal>}
  </>
  return <>
    <section className="panel-section"><h3>{t('Colors')}</h3>{modeControl}
      {a.colorMode === 'gradient' && <><Field label={t('Palette')}><SelectField value={palette} onChange={(event) => {
        const colors = palettes[event.target.value as keyof typeof palettes]
        if (colors) update({ gradient: [...colors] })
      }}>{Object.keys(palettes).map((name, i) => <option key={name} value={name}>{t(paletteNames[i])}</option>)}<option value="custom" disabled>{t('Custom')}</option></SelectField></Field>
        <div className="gradient-settings">{a.gradient.map((color, index) => <div key={index} className="gradient-field"><input type="color" value={color}
          aria-label={`${t('Gradient color')} ${index + 1}`} onChange={(event) => updateColor(index, event.target.value)} />
          {a.gradient.length > 2 && <IconButton icon={X} label={`${t('Remove color')} ${index + 1}`} onClick={() => update({ gradient: a.gradient.filter((_, i) => i !== index) })} />}</div>)}</div>
        {a.gradient.length < 16 && <Button icon={Plus} onClick={() => update({ gradient: [...a.gradient, a.pathColor] })}>{t('Add color')}</Button>}
      </>}
      <ColorField label={t('Path color')} value={a.pathColor} onChange={(pathColor) => update({ pathColor }, 'path color')} />
      <ColorField label={t('Background')} value={a.background} onChange={(background) => update({ background }, 'background')} />
      <Toggle label={t('Transparent background')} checked={a.transparent} onChange={(transparent) => update({ transparent })} />
      <ColorField label={t('Text color')} value={a.text} onChange={(text) => update({ text }, 'text color')} />
    </section>
    <section className="panel-section"><h3>{t('Layout')}</h3>
      {!growth && <>{numeric(['pathThickness', 'Path thickness', 2, 28])}{numeric(['nodeSize', 'Node size', 34, 96, 2])}
      {numeric(['nodeBorder', 'Node border', 1, 10])}</>}{numeric(['iconSize', 'Icon size', 12, 44])}
      <ColorField label={t('Icon color')} value={a.iconColor ?? a.text} onChange={(iconColor) => update({ iconColor }, 'icon color')} />
      {a.iconColor && <Button onClick={() => update({ iconColor: undefined })}>{t('Reset to automatic')}</Button>}
      {!growth && <Toggle label={t('Alternate labels')} checked={a.alternate} onChange={(alternate) => update({ alternate })} />}
    </section>
    <section className="panel-section"><h3>{t('Typography')}</h3>
      <Field label={t('Font')}><SelectField value={a.font} onChange={(event) => update({ font: event.target.value as AppearanceSettings['font'] })}>
        {fontOptions.map((font, i) => <option key={font} value={font}>{t(['Inter', 'Vazirmatn', 'Georgia', 'Consolas'][i])}</option>)}</SelectField></Field>
      {numeric(['fontSize', 'Font size', 12, 30])}
    </section>
    <section className="panel-section"><h3>{t('Canvas')}</h3>
      {numeric(['width', 'Canvas width', 480, 4000, 40])}{numeric(['height', 'Canvas height', 300, 6000, 40])}
      {numeric(['padding', 'Canvas padding', 32, 160, 4])}{numeric(['cornerRadius', 'Corner radius', 0, 50, 2])}{!growth && numeric(['shadow', 'Shadow', 0, 40, 2])}
      <p className="field-hint">{t('Canvas dimensions grow to fit the milestones.')}</p>
    </section>
  </>
}
