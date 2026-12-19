import type { DetailCardColors } from '../types/timeline'

function luminance(hex: string) {
  const channels = [1, 3, 5].map((index) => {
    const channel = Number.parseInt(hex.slice(index, index + 2), 16) / 255
    return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4
  })
  return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722
}

export function detailCardTextColor(ink: string, colors?: DetailCardColors) {
  if (colors?.text || !colors?.background) return colors?.text
  const fill = luminance(colors.background)
  const text = luminance(ink)
  if ((Math.max(fill, text) + .05) / (Math.min(fill, text) + .05) >= 4.5) return ink
  return fill >= .179 ? '#000000' : '#ffffff'
}
