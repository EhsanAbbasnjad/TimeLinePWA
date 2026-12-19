import type { Ref } from 'react'
import { Plus } from 'lucide-react'
import { iconPaint, StudioIcon } from '../../components/icons/StudioIcon'
import type { AnnualDate, DetailCardPlacement, Language, TimelineProject } from '../../types/timeline'
import { numeral } from '../../utils/dates'
import type { DateRange } from '../../utils/dates'
import type { GrowthDetails } from '../layout/growth'
import { approximateWidth } from '../layout/metrics'
import type { LayoutNode, TimelineLayout } from '../layout/timeline'
import { DetailCardsSvg } from './DetailCardSvg'

interface Props {
  project: TimelineProject
  layout: TimelineLayout
  details: GrowthDetails
  fontFamily: string
  language: Language
  selected?: string
  onSelect?: (node: LayoutNode) => void
  onAddForYear?: (annual: AnnualDate) => void
  onAddForMonth?: (month: DateRange) => void
  onDetailCardPlacement?: (id: string, placement: DetailCardPlacement) => void
  onTitle?: () => void
  svgRef?: Ref<SVGSVGElement>
}

export function GrowthSvg({ project, layout, details, fontFamily, language, selected, onSelect, onAddForYear, onAddForMonth, onDetailCardPlacement, onTitle, svgRef }: Props) {
  const { appearance: a, settings } = project
  const { width, height, header } = layout
  const { inset, sections, pills, fontSize, detailSize, iconSize } = details
  const rtl = settings.direction === 'rtl'
  const start = rtl ? width - inset : inset
  const finish = rtl ? inset : width - inset
  const titleEnd = header.y + header.titles.length * (header.titleSize + 5)
  const heading = settings.title || project.name
  const addLabel = language === 'fa' ? 'افزودن کارت' : 'Add card'
  const addWidth = 115
  const addX = (label: string, size: number) => {
    const gap = approximateWidth(label, size) + 13
    return rtl ? start - gap - addWidth : start + gap
  }
  return <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`}
    className="timeline-svg growth-svg" aria-label={heading} role={onSelect || onAddForYear || onAddForMonth ? 'group' : 'img'} direction={settings.direction}
    fontFamily={fontFamily} fill={a.text}>
    {!a.transparent && <rect width={width} height={height} fill={a.background} rx={a.cornerRadius} />}
    <rect x="14" y="14" width={width - 28} height={height - 28} rx={Math.max(14, a.cornerRadius)} fill="none" stroke={a.text} strokeOpacity=".15" />
    {(header.titles.length > 0 || header.subtitles.length > 0) && <g textAnchor="start" onClick={onTitle}
      tabIndex={onTitle ? 0 : undefined} role={onTitle ? 'button' : undefined} style={onTitle ? { cursor: 'pointer' } : undefined}
      aria-label={onTitle ? (language === 'fa' ? 'ویرایش عنوان اینفوگرافیک' : 'Edit infographic title') : undefined}
      onKeyDown={onTitle ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onTitle() } } : undefined}>
      {header.titles.map((title, index) => <text key={index} x={start} y={header.y + index * (header.titleSize + 5)} fontSize={header.titleSize} fontWeight="760">{title}</text>)}
      {header.subtitles.map((subtitle, index) => <text key={index} x={start}
        y={(header.titles.length ? titleEnd - header.titleSize * .2 : inset + detailSize) + index * (detailSize + 8)}
        fontSize={detailSize + 1} opacity=".72">{subtitle}</text>)}
    </g>}
    {sections.map(({ id, label, subtitle, annual, month, baseline, bottom, entries }) => {
      const monthAdd = month && onAddForMonth ? () => onAddForMonth(month) : undefined
      const yearAdd = onAddForYear && annual && annual.year >= 1 && annual.year <= (annual.calendar === 'persian' ? 9377 : 9999)
        ? () => onAddForYear(annual) : undefined
      const add = monthAdd ?? yearAdd
      const headingSize = month ? Math.min(fontSize + 2, 24) : fontSize + 2
      const periodName = annual ? numeral(annual.year, language) : label
      return <g key={id} data-timeline-month={month?.start}>
      <text x={start} y={baseline} fontWeight="750" fontSize={headingSize}>{label}</text>
      {subtitle && <text x={finish} y={baseline} fontWeight="520" textAnchor="end" fontSize={detailSize} opacity=".72">{subtitle}</text>}
      {add && <foreignObject data-editor-only="true" x={addX(label, headingSize)} y={baseline - 26} width={addWidth} height="38">
        <button type="button" className="growth-year-add" data-add-card-year={annual?.year} data-add-card-month={month?.start} dir={language === 'fa' ? 'rtl' : 'ltr'} style={{ color: a.text }}
          aria-label={language === 'fa' ? `${addLabel} برای ${annual ? 'سال ' : ''}${periodName}` : `${addLabel} for ${periodName}`}
          onClick={add}>
          <Plus size={16} aria-hidden="true" />{addLabel}
        </button>
      </foreignObject>}
      {!entries.length && <text x={start} y={baseline + 42} fontSize={detailSize} opacity=".65">{language === 'fa' ? 'بدون نقطه عطف' : 'No milestones'}</text>}
      {entries.map(({ node, height: entryHeight }, index) => {
        const { x, y, event, category } = node
        const next = entries[index + 1]?.node
        const image = event.icon ? undefined : category?.image
        const selectedNode = selected === event.id
        const select = onSelect ? () => onSelect(node) : undefined
        const buttonWidth = Math.min((width - inset * 2) * .94, width * .8)
        return <g key={event.id}>
          {next && <path d={`M ${x} ${y + iconSize / 2 + 9} V ${next.y - iconSize / 2 - 9}`} fill="none" stroke={a.text} strokeOpacity=".21" strokeWidth="1.5" strokeLinecap="round" />}
          <g className={select ? 'svg-node growth-event' : undefined} role={select ? 'button' : undefined} tabIndex={select ? 0 : undefined}
            aria-label={select ? `${event.title}، ${node.date}` : undefined} aria-pressed={select ? selectedNode : undefined} onClick={select}
            onKeyDown={select ? (keyboardEvent) => { if (keyboardEvent.key === 'Enter' || keyboardEvent.key === ' ') { keyboardEvent.preventDefault(); select() } } : undefined}>
            {select && <rect data-editor-only="true" className="growth-hit-target" x={rtl ? start - buttonWidth + 8 : start - 8} y={y - iconSize / 2 - 9}
              width={buttonWidth} height={entryHeight - 3} rx="10" fill={selectedNode ? node.color : 'transparent'} fillOpacity={selectedNode ? .14 : 1} />}
            <StudioIcon name={event.icon ?? category?.icon} fallback="CircleCheck" image={image} {...iconPaint(node.color, a.iconColor, event, category)}
              x={x - iconSize / 2} y={y - iconSize / 2} size={iconSize} strokeWidth={1.8} />
            {node.titles.map((title, line) => <text key={line} x={node.labelX} y={y + fontSize * .33 + line * (fontSize + 5)} fontSize={fontSize} fontWeight="680">{title}</text>)}
            <text x={finish} y={y + fontSize * .33} fontSize={Math.min(detailSize, 19)} textAnchor="end" opacity=".7">{node.date}</text>
            {node.descriptions.map((description, line) => <text key={line} x={node.labelX}
              y={y + fontSize * .33 + node.titles.length * (fontSize + 5) + line * (detailSize + 5)} fontSize={detailSize} opacity=".77">{description}</text>)}
          </g>
        </g>
      })}
      <path d={`M ${inset} ${bottom} H ${width - inset}`} fill="none" stroke={a.text} strokeOpacity=".12" />
    </g>})}
    {!sections.length && <text x={width / 2} y={height * .53} textAnchor="middle" fontSize={fontSize} opacity=".68">
      {language === 'fa' ? 'نقطه عطفی در این بازه وجود ندارد' : 'No milestones in this date range'}</text>}
    {pills.map((pill) => <g key={pill.id} aria-label={pill.name}>
      <rect x={pill.x} y={pill.y} width={pill.width} height="29" rx="14.5" fill={pill.color} fillOpacity=".13" stroke={pill.color} strokeOpacity=".23" />
      <circle cx={rtl ? pill.x + pill.width - 15 : pill.x + 15} cy={pill.y + 14.5} r="3" fill={pill.color} />
      <text x={rtl ? pill.x + pill.width - 25 : pill.x + 25} y={pill.y + 20} fill={pill.color} fontWeight="600" fontSize={detailSize - 1}>{pill.label}</text>
    </g>)}
    <DetailCardsSvg layout={layout} background={a.background} text={a.text} rtl={rtl} language={language} selected={selected}
      onSelect={onSelect} onPlacement={onDetailCardPlacement} />
  </svg>
}
