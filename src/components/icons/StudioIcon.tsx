import { useId } from 'react'
import { icons } from './library'

export function iconPaint(fallback?: string, global?: string, event?: { iconColor?: string }, category?: { iconColor?: string }) {
  const override = event?.iconColor ?? category?.iconColor
  return { color: override ?? global ?? fallback, tintImage: Boolean(override) }
}

interface IconProps {
  name?: string
  image?: string
  color?: string
  tintImage?: boolean
  fallback?: string
  size: number
  x?: number
  y?: number
  strokeWidth?: number
}

function UploadedIcon({ image, color, tintImage, size, x, y }: IconProps) {
  const id = `icon-mask-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  return <svg x={x} y={y} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    {tintImage && color ? <><defs><mask id={id} x="0" y="0" width="24" height="24" maskUnits="userSpaceOnUse" style={{ maskType: 'alpha' }}>
      <image href={image} width="24" height="24" />
    </mask></defs><rect width="24" height="24" fill={color} mask={`url(#${id})`} /></> : <image href={image} width="24" height="24" />}
  </svg>
}

export function StudioIcon({ name, fallback = 'Circle', ...props }: IconProps) {
  if (props.image) return <UploadedIcon {...props} />
  const Icon = (name && icons[name]) || icons[fallback]
  return <Icon x={props.x} y={props.y} size={props.size} color={props.color} strokeWidth={props.strokeWidth} aria-hidden="true" />
}
