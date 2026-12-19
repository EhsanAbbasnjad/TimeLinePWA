import type { ExportSettings } from '../../types/timeline'

export const exportPresets: Record<ExportSettings['preset'], { name: string; width?: number; height?: number }> = {
  content: { name: 'Fit to content' },
  'a4-landscape': { name: 'A4 landscape', width: 1123, height: 794 },
  'a4-portrait': { name: 'A4 portrait', width: 794, height: 1123 },
  'a3-landscape': { name: 'A3 landscape', width: 1587, height: 1123 },
  presentation: { name: 'Presentation 16:9', width: 1280, height: 720 },
  'full-hd': { name: 'Full HD', width: 1920, height: 1080 },
  '4k': { name: '4K', width: 3840, height: 2160 },
  custom: { name: 'Custom' },
}

export function exportDimensions(settings: ExportSettings, width: number, height: number) {
  const preset = exportPresets[settings.preset]
  if (settings.preset === 'custom') return { width: settings.width, height: settings.height }
  return { width: preset.width ?? width, height: preset.height ?? height }
}
