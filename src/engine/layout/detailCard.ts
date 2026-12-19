import { wrapText } from './metrics'
import type { DetailCardPlacement, TimelineEvent, TimelineProject } from '../../types/timeline'

export function detailCardFontSize(project: TimelineProject, event: TimelineEvent) {
  return event.detailCardFontSize ?? (project.template === 'growth' ? Math.max(15, project.appearance.fontSize) : Math.max(14, project.appearance.fontSize - 1))
}

export interface DetailCardAnchor { x: number; y: number; radius: number }
export interface DetailCardBounds { width: number; height: number }

export interface DetailCardContent {
  width: number
  height: number
  padding: number
  font: number
  lineHeight: number
  lines: string[]
  caption?: string
  captionLines: string[]
}

export interface DetailCardLayout extends DetailCardContent {
  x: number
  y: number
  anchor: DetailCardAnchor
  connector: string
  arrow: { x: number; y: number; angle: number }
}

export function detailCardContent(description: string, width: number, font: number, caption?: string): DetailCardContent {
  const padding = 15
  const lineHeight = font + 7
  const lines = description.trim().split(/\r?\n/).flatMap((paragraph) => paragraph.trim() ? wrapText(paragraph, width - padding * 2, font) : [''])
  const captionLines = caption ? wrapText(caption, width - padding * 2, font) : []
  const content = { width, font, lineHeight, padding, lines, caption, captionLines }
  return { ...content, height: minimumHeight(content) }
}

function minimumHeight(card: Omit<DetailCardContent, 'height'>) {
  return card.padding * 2 + (card.lines.length + card.captionLines.length) * card.lineHeight + (card.captionLines.length ? 4 : 0)
}

export function sideDetailCard(content: DetailCardContent, anchor: DetailCardAnchor, edge: number, top: number, rtl: boolean): DetailCardLayout {
  const direction = rtl ? -1 : 1
  const tip = edge - direction * 3
  const elbow = anchor.x + direction * (anchor.radius + 5)
  const y = top + Math.min(content.height / 2, 20)
  return { ...content, x: rtl ? edge - content.width : edge, y: top, anchor,
    connector: `M ${anchor.x + direction * anchor.radius} ${anchor.y} H ${elbow} V ${y} H ${tip}`,
    arrow: { x: tip, y, angle: rtl ? 180 : 0 } }
}

export function detailCardPlacement(card: DetailCardLayout): DetailCardPlacement {
  return { offsetX: card.x - card.anchor.x, offsetY: card.y - card.anchor.y, width: card.width, height: card.height }
}

const inset = 6
const minWidth = 120
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(min, max), Math.max(min, value))

export function positionDetailCard(card: DetailCardLayout, description: string, placement: DetailCardPlacement, bounds: DetailCardBounds): DetailCardLayout {
  const { anchor } = card
  const width = clamp(placement.width, minWidth, bounds.width - inset * 2)
  const content = width === card.width
    ? { ...card, height: minimumHeight(card) }
    : detailCardContent(description, width, card.font, card.caption)
  const height = Math.max(content.height, Math.min(placement.height, bounds.height - inset * 2))
  const right = bounds.width - inset - width
  const bottom = bounds.height - inset - height
  const desired = { x: clamp(anchor.x + placement.offsetX, inset, right), y: clamp(anchor.y + placement.offsetY, inset, bottom) }
  const clearance = anchor.radius + 12
  const overlaps = desired.x < anchor.x + clearance && desired.x + width > anchor.x - clearance
    && desired.y < anchor.y + clearance && desired.y + height > anchor.y - clearance
  const alternatives = overlaps ? [
    { x: anchor.x - clearance - width, y: desired.y }, { x: anchor.x + clearance, y: desired.y },
    { x: desired.x, y: anchor.y - clearance - height }, { x: desired.x, y: anchor.y + clearance },
  ].filter(({ x, y }) => x >= inset && x <= right && y >= inset && y <= bottom) : []
  alternatives.sort((a, b) => Math.hypot(a.x - desired.x, a.y - desired.y) - Math.hypot(b.x - desired.x, b.y - desired.y))
  const { x, y } = overlaps ? alternatives[0] ?? { x: desired.x, y: anchor.y + clearance } : desired
  const edgeX = clamp(anchor.x, x, x + width)
  const edgeY = clamp(anchor.y, y, y + height)
  const dx = anchor.x - edgeX
  const dy = anchor.y - edgeY
  const distance = Math.hypot(dx, dy)
  const arrowGap = anchor.radius + 4
  const tipX = anchor.x - dx / distance * arrowGap
  const tipY = anchor.y - dy / distance * arrowGap
  return { ...content, x, y, height, anchor, connector: `M ${edgeX} ${edgeY} L ${tipX} ${tipY}`,
    arrow: { x: tipX, y: tipY, angle: Math.atan2(dy, dx) * 180 / Math.PI } }
}

export function layoutPlacedDetailCards(nodes: { event: TimelineEvent; detailCard?: DetailCardLayout }[], bounds: DetailCardBounds) {
  let height = bounds.height
  for (const node of nodes) {
    if (!node.detailCard || !node.event.detailCardPlacement) continue
    const placement = node.event.detailCardPlacement
    const minHeight = Math.max(bounds.height, node.detailCard.anchor.y + placement.offsetY + placement.height + inset)
    const card = positionDetailCard(node.detailCard, node.event.description, placement, { ...bounds, height: minHeight })
    node.detailCard = card
    height = Math.max(height, Math.ceil(card.y + card.height + inset * 2))
  }
  return height
}
