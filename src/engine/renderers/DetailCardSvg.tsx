import { useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import type { DetailCardColors, DetailCardPlacement, Language } from '../../types/timeline'
import { detailCardTextColor } from '../../utils/detailCardColors'
import { detailCardPlacement, positionDetailCard } from '../layout/detailCard'
import type { DetailCardBounds, DetailCardLayout } from '../layout/detailCard'
import type { LayoutNode, TimelineLayout } from '../layout/timeline'

interface CardEditor {
  description: string
  title: string
  language: Language
  bounds: DetailCardBounds
  onSelect?: () => void
  onPlacementChange: (placement: DetailCardPlacement) => void
}

type Gesture = 'move' | 'resize'
interface Drag {
  pointer: number
  kind: Gesture
  inverse: DOMMatrix
  clientX: number
  clientY: number
}

function changePlacement(card: DetailCardLayout, kind: Gesture, x: number, y: number): DetailCardPlacement {
  const placement = detailCardPlacement(card)
  return kind === 'move' ? { ...placement, offsetX: placement.offsetX + x, offsetY: placement.offsetY + y }
    : { ...placement, width: placement.width + x, height: placement.height + y }
}

function DetailCardSvg({ card, color, background, text, colors, rtl, editor }: {
  card: DetailCardLayout; color: string; background: string; text: string; colors?: DetailCardColors; rtl: boolean; editor?: CardEditor
}) {
  const drag = useRef<Drag | null>(null)
  const suppressClick = useRef(false)
  const [draft, setDraft] = useState<DetailCardLayout | null>(null)
  const display = draft ?? card
  const { x, y, width, height, padding, font, lineHeight, lines, captionLines, arrow } = display
  const textX = rtl ? x + width - padding : x + padding
  const top = y + padding + font
  const textStart = top + (captionLines.length ? captionLines.length * lineHeight + 4 : 0)
  const moveX = x + width / 2
  const resizeX = x + width - 18
  const resizeY = y + height - 18
  const arrowColor = colors?.arrow ?? color
  const surface = colors?.background ?? background

  const begin = (event: PointerEvent<SVGGElement>) => {
    if (!editor || event.button !== 0 || !event.isPrimary) return
    const matrix = event.currentTarget.ownerSVGElement?.getScreenCTM()
    if (!matrix) return
    suppressClick.current = false
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { pointer: event.pointerId, kind: (event.target as Element).closest('[data-detail-resize]') ? 'resize' : 'move',
      inverse: matrix.inverse(), clientX: event.clientX, clientY: event.clientY }
  }
  const gestureCard = (event: PointerEvent<SVGGElement>) => {
    const active = drag.current
    if (!editor || !active || active.pointer !== event.pointerId) return null
    if (!suppressClick.current && Math.hypot(event.clientX - active.clientX, event.clientY - active.clientY) < 3) return null
    suppressClick.current = true
    const start = new DOMPoint(active.clientX, active.clientY).matrixTransform(active.inverse)
    const next = new DOMPoint(event.clientX, event.clientY).matrixTransform(active.inverse)
    return positionDetailCard(card, editor.description, changePlacement(card, active.kind, next.x - start.x, next.y - start.y), editor.bounds)
  }
  const cancel = () => { drag.current = null; setDraft(null) }
  const commit = (result: DetailCardLayout) => {
    if (result.x !== card.x || result.y !== card.y || result.width !== card.width || result.height !== card.height) {
      editor?.onPlacementChange(detailCardPlacement(result))
    }
  }
  const finish = (event: PointerEvent<SVGGElement>) => {
    if (drag.current?.pointer !== event.pointerId) return
    const result = gestureCard(event)
    cancel()
    if (result) commit(result)
  }
  const keyChange = (event: KeyboardEvent<SVGGElement>, kind: Gesture) => {
    if (!editor) return
    const step = event.shiftKey ? 16 : 4
    const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key]
    if (delta) {
      event.preventDefault()
      event.stopPropagation()
      const result = positionDetailCard(card, editor.description, changePlacement(card, kind, delta[0], delta[1]), editor.bounds)
      commit(result)
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      editor.onSelect?.()
    }
  }
  const moveLabel = editor?.language === 'fa' ? 'جابه‌جایی کادر توضیحات' : 'Move description card'
  const resizeLabel = editor?.language === 'fa' ? 'تغییر اندازهٔ کادر توضیحات' : 'Resize description card'

  return <g className={`timeline-detail-card${editor ? ' detail-card-editable' : ''}${draft ? ' detail-card-dragging' : ''}`}
    onPointerDown={editor ? begin : undefined} onPointerMove={editor ? (event) => { const result = gestureCard(event); if (result) setDraft(result) } : undefined}
    onPointerUp={editor ? finish : undefined} onPointerCancel={editor ? cancel : undefined} onLostPointerCapture={editor ? cancel : undefined}
    onClick={editor ? () => { if (!suppressClick.current) editor.onSelect?.(); suppressClick.current = false } : undefined}>
    <path d={display.connector} fill="none" stroke={arrowColor} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />
    <path d="M -5 -4 L 0 0 L -5 4" fill="none" stroke={arrowColor} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none"
      transform={`translate(${arrow.x} ${arrow.y}) rotate(${arrow.angle})`} />
    <rect x={x} y={y} width={width} height={height} rx="10" fill={surface} />
    <rect x={x} y={y} width={width} height={height} rx="10" fill={colors?.background ? 'none' : color} fillOpacity=".055"
      stroke={colors?.border ?? color} strokeOpacity={colors?.border ? 1 : .82} strokeWidth="1.3" />
    <g direction={rtl ? 'rtl' : 'ltr'} textAnchor="start" fontSize={font} fill={detailCardTextColor(text, colors)}>
      {captionLines.map((line, index) => <text x={textX} y={top + index * lineHeight} fontWeight="690" key={index}>{line}</text>)}
      {lines.map((line, index) => line && <text x={textX} y={textStart + index * lineHeight} key={index}>{line}</text>)}
    </g>
    {editor && <>
      <g data-editor-only="true" className="detail-card-handle" role="button" tabIndex={0} aria-label={`${moveLabel} ${editor.title}`}
        aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight" onKeyDown={(event) => keyChange(event, 'move')}>
        <rect x={moveX - 13} y={y - 7} width="26" height="15" rx="5" fill={background} stroke={color} strokeWidth="1.4" />
        {[-5, 0, 5].map((offset) => <circle key={offset} cx={moveX + offset} cy={y + .5} r="1.25" fill={color} />)}
      </g>
      <g data-editor-only="true" data-detail-resize="true" className="detail-card-handle detail-card-resize" role="button" tabIndex={0}
        aria-label={`${resizeLabel} ${editor.title}`} aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight" onKeyDown={(event) => keyChange(event, 'resize')}>
        <rect x={resizeX - 7} y={resizeY - 7} width="30" height="30" fill="transparent" />
        <rect x={resizeX} y={resizeY} width="20" height="20" rx="4" fill={background} stroke={color} strokeWidth="1.4" />
        <path d={`M ${resizeX + 6} ${resizeY + 14} l 8 -8 m -3 8 l 3 -3`} stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" />
      </g>
    </>}
  </g>
}

export function DetailCardsSvg({ layout, background, text, rtl, language, selected, onSelect, onPlacement }: {
  layout: TimelineLayout; background: string; text: string; rtl: boolean; language: Language; selected?: string
  onSelect?: (node: LayoutNode) => void; onPlacement?: (id: string, placement: DetailCardPlacement) => void
}) {
  const cards = layout.nodes.filter((node) => node.detailCard)
  if (selected) cards.sort((a, b) => Number(a.event.id === selected) - Number(b.event.id === selected))
  return <g>{cards.map((node) => <DetailCardSvg key={node.event.id} card={node.detailCard!} color={node.color} background={background} text={text} colors={node.event.detailCardColors} rtl={rtl}
    editor={onPlacement ? { description: node.event.description, title: node.event.title, language, bounds: layout,
      onSelect: onSelect ? () => onSelect(node) : undefined, onPlacementChange: (placement) => onPlacement(node.event.id, placement) } : undefined} />)}</g>
}
