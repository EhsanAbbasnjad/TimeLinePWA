import { useId, useMemo } from 'react'
import type { Ref } from 'react'
import { iconPaint, StudioIcon } from '../../components/icons/StudioIcon'
import type { AnnualDate, DetailCardPlacement, Language, TimelineProject } from '../../types/timeline'
import type { DateRange } from '../../utils/dates'
import { calculateTimeline } from '../layout/timeline'
import type { LayoutNode, TimelineLayout } from '../layout/timeline'
import { GrowthSvg } from './GrowthSvg'
import { DetailCardsSvg } from './DetailCardSvg'

export function timelineFont(project: TimelineProject) {
  const font = project.appearance.font
  if (font === 'serif') return 'Georgia, Vazirmatn Variable, serif'
  if (font === 'mono') return 'Consolas, Vazirmatn Variable, monospace'
  return font === 'vazirmatn' ? 'Vazirmatn Variable, Inter Variable, sans-serif' : 'Inter Variable, Vazirmatn Variable, sans-serif'
}

interface Props {
  project: TimelineProject
  language: Language
  selected?: string
  onSelect?: (node: LayoutNode) => void
  onAddForYear?: (annual: AnnualDate) => void
  onAddForMonth?: (month: DateRange) => void
  onDetailCardPlacement?: (id: string, placement: DetailCardPlacement) => void
  onTitle?: () => void
  svgRef?: Ref<SVGSVGElement>
  thumbnail?: boolean
  calculatedLayout?: TimelineLayout
}

export function TimelineSvg({ project, language, selected, onSelect, onAddForYear, onAddForMonth, onDetailCardPlacement, onTitle, svgRef, thumbnail, calculatedLayout }: Props) {
  const generated = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const id = `timeline-${generated}`
  const layout = useMemo(() => calculatedLayout ?? calculateTimeline(project, language), [calculatedLayout, project, language])
  const { appearance: a, settings, template } = project
  const { header, vertical } = layout
  const font = a.fontSize
  const radius = a.nodeSize / 2
  const pathWidth = template === 'minimal' ? Math.min(a.pathThickness, 4) : a.pathThickness
  const nodeFill = a.transparent ? '#ffffff' : a.background
  const rtl = settings.direction === 'rtl'
  const titleY = header.y + 38
  const titleLine = header.titleSize * 1.04
  const subtitleY = titleY + header.titles.length * titleLine
  const titleKey = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onTitle?.() }
  }

  if (layout.growth) return <GrowthSvg project={project} layout={layout} details={layout.growth} fontFamily={timelineFont(project)}
    language={language} selected={selected} onSelect={onSelect} onAddForYear={onAddForYear} onAddForMonth={onAddForMonth}
    onDetailCardPlacement={onDetailCardPlacement} onTitle={onTitle} svgRef={svgRef} />

  return <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" width={layout.width} height={layout.height}
    viewBox={`0 0 ${layout.width} ${layout.height}`} aria-label={settings.title || project.name} role={onSelect ? 'group' : 'img'}
    className="timeline-svg" fontFamily={timelineFont(project)} fill={a.text}>
    <defs>
      {layout.segments.map((segment, index) => segment.startColor !== segment.endColor &&
        <linearGradient key={index} id={`${id}-stroke-${index}`} gradientUnits="userSpaceOnUse"
          x1={segment.from.x} y1={segment.from.y} x2={segment.to.x} y2={segment.to.y}>
          <stop offset="0%" stopColor={segment.startColor} /><stop offset="100%" stopColor={segment.endColor} />
        </linearGradient>)}
      {a.shadow > 0 && <filter id={`${id}-shadow`} x="-25%" y="-25%" width="150%" height="160%">
        <feDropShadow dx="0" dy="5" stdDeviation={a.shadow / 4} floodColor="#192641" floodOpacity={a.shadow / 140} />
      </filter>}
    </defs>
    {!a.transparent && <rect width={layout.width} height={layout.height} rx={a.cornerRadius} fill={a.background} />}
    {(header.titles.length > 0 || header.subtitles.length > 0) && <g textAnchor="middle" direction={rtl ? 'rtl' : 'ltr'}
      onClick={onTitle} onKeyDown={onTitle ? titleKey : undefined} tabIndex={onTitle ? 0 : undefined} role={onTitle ? 'button' : undefined}
      aria-label={onTitle ? (language === 'fa' ? 'ویرایش عنوان اینفوگرافیک' : 'Edit infographic title') : undefined}
      style={onTitle ? { cursor: 'pointer' } : undefined}>
      <text x={layout.width / 2} y={header.y} fontSize={15} fontWeight={650} letterSpacing={rtl ? 0 : 2.4} opacity="0.68">{header.date.toLocaleUpperCase(language)}</text>
      {header.titles.map((title, i) => <text key={i} x={layout.width / 2} y={titleY + i * titleLine}
        dominantBaseline="hanging" fontSize={header.titleSize} fontWeight="770" letterSpacing={rtl ? 0 : -2.6}>{title}</text>)}
      {header.subtitles.map((subtitle, i) => <text key={i} x={layout.width / 2} y={subtitleY + i * (font + 10) + font}
        fontSize={font + 3} fontWeight="450" opacity="0.72">{subtitle}</text>)}
    </g>}
    {layout.segments.map((segment, index) => <path key={index} d={segment.d} fill="none"
      stroke={segment.startColor === segment.endColor ? segment.startColor : `url(#${id}-stroke-${index})`}
      strokeWidth={pathWidth} strokeLinecap="round" strokeLinejoin="round" />)}
    {a.arrows && pathWidth >= 7 && layout.arrows.map(({ x, y, angle }, index) =>
      <path key={index} d="M -2 -3.2 L 1.7 0 L -2 3.2" transform={`translate(${x} ${y}) rotate(${angle})`}
        fill="none" stroke="white" strokeOpacity="0.85" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />)}
    {layout.markers.map(({ x, y, text }, index) => <text key={index} x={x} y={y} direction={rtl ? 'rtl' : 'ltr'} fontSize="15" fontWeight="750">{text}</text>)}
    {layout.nodes.map((node, index) => {
      const { x, y, event, category, side } = node
      const image = event.icon ? undefined : category?.image
      const active = selected === event.id
      const paint = iconPaint(a.colorMode === 'gradient' ? a.text : node.color, a.iconColor, event, category)
      const ring = template === 'minimal' ? a.nodeBorder / 1.7 : a.nodeBorder
      const firstOrLast = index === 0 || index === layout.nodes.length - 1
      const groupY = vertical ? y - 16 : y - side * (radius + 18) + (side === -1 ? 9 : 0)
      const textLength = node.titles.length * (font + 5) + (node.descriptions.length ? 7 + node.descriptions.length * (font + 2) : 0)
      const textY = vertical ? y + 10 : side === 1 ? y + radius + 24 : y - radius - 19 - Math.max(0, textLength - font)
      const select = onSelect ? () => onSelect(node) : undefined
      return <g key={event.id} onClick={select} tabIndex={select ? 0 : undefined} role={select ? 'button' : undefined}
        aria-label={select ? `${event.title}, ${node.date}` : undefined} aria-pressed={select ? active : undefined}
        onKeyDown={select ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select() } } : undefined}
        className={select ? 'svg-node' : undefined}>
        {active && <circle data-editor-only="true" cx={x} cy={y} r={radius + 8} fill="none" stroke="#3153eb" strokeWidth="2" strokeDasharray="4 4" />}
        {firstOrLast && <circle cx={x} cy={y} r={radius + 4.5} fill="none" stroke={node.color} strokeWidth="1.5" opacity="0.6" />}
        <circle className={select ? 'node-ring' : undefined} cx={x} cy={y} r={radius} fill={nodeFill} stroke={node.color} strokeWidth={ring}
          filter={a.shadow > 0 ? `url(#${id}-shadow)` : undefined} />
        {!thumbnail && <StudioIcon name={event.icon ?? category?.icon} fallback="Check" image={image} {...paint}
          x={x - a.iconSize / 2} y={y - a.iconSize / 2} size={a.iconSize} strokeWidth={1.8} />}
        {!thumbnail && <g textAnchor={node.anchor} direction={rtl ? 'rtl' : 'ltr'}>
          {(!node.detailCard || vertical) && (node.group || settings.grouping !== 'milestones') && <text x={node.labelX} y={groupY} fontSize={Math.max(14, font - 1)}
            letterSpacing={rtl ? 0 : 1.55} fontWeight="730" opacity="0.78">{node.group || node.date}</text>}
          {node.titles.map((title, line) => <text key={line} x={node.labelX} y={textY + line * (font + 5)} fontSize={font} fontWeight="670">{title}</text>)}
          {node.descriptions.map((description, line) => <text key={line} x={node.labelX} y={textY + node.titles.length * (font + 5) + line * (font + 2) + 3}
            fontSize={Math.max(12, font - 2)} opacity="0.74">{description}</text>)}
        </g>}
      </g>
    })}
    {!layout.nodes.length && <text textAnchor="middle" x={layout.width / 2} y={layout.height * .57} fontSize="22" opacity="0.55">
      {language === 'fa' ? 'نقطه عطفی در این بازه وجود ندارد' : 'No milestones in this date range'}</text>}
    {layout.legend.map((item) => <g key={item.id} direction={rtl ? 'rtl' : 'ltr'}>
      <circle cx={item.x} cy={item.y - 5} r="5" fill={item.color} />
      <text x={item.x + (rtl ? -14 : 14)} y={item.y} fontSize="15" opacity="0.8" fontWeight="550">{item.name}</text>
    </g>)}
    {!thumbnail && <DetailCardsSvg layout={layout} background={a.background} text={a.text} rtl={rtl} language={language} selected={selected}
      onSelect={onSelect} onPlacement={onDetailCardPlacement} />}
  </svg>
}
