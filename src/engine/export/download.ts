import inter from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url'
import interExtended from '@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2?url'
import vazirmatn from '@fontsource-variable/vazirmatn/files/vazirmatn-arabic-wght-normal.woff2?url'
import vazirmatnLatin from '@fontsource-variable/vazirmatn/files/vazirmatn-latin-wght-normal.woff2?url'
import type { jsPDFOptions } from 'jspdf'
import type { ExportSettings, TimelineProject } from '../../types/timeline'
import { exportDimensions } from './presets'

let embeddedFonts: Promise<string> | undefined
const svgNs = 'http://www.w3.org/2000/svg'

function dataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

function svgFonts() {
  const fonts = [
    ['Inter Variable', interExtended, 'U+0100-024F,U+1E00-1EFF'],
    ['Inter Variable', inter, 'U+0000-00FF,U+2000-206F,U+20AC'],
    ['Vazirmatn Variable', vazirmatnLatin, 'U+0000-00FF,U+2000-206F,U+20AC'],
    ['Vazirmatn Variable', vazirmatn, 'U+0600-06FF,U+0750-077F,U+0870-089F,U+08A0-08FF,U+200C-200F,U+FB50-FDFF,U+FE70-FEFF'],
  ]
  embeddedFonts ??= Promise.all(fonts.map(async ([family, url, range]) => {
    const response = await fetch(url)
    if (!response.ok) throw new Error('Font could not be loaded')
    const source = await dataUrl(await response.blob())
    return `@font-face{font-family:"${family}";font-style:normal;font-weight:100 900;src:url("${source}") format("woff2");unicode-range:${range}}`
  })).then((rules) => rules.join('\n')).catch((error: unknown) => { embeddedFonts = undefined; throw error })
  return embeddedFonts
}

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

const nameFor = (name: string) => name.trim().replace(/[<>:"/\\|?*\p{Cc}]/gu, '-').replace(/[. ]+$/g, '') || 'timeline'

function rasterize(xml: string, width: number, height: number, scale: number) {
  return new Promise<HTMLCanvasElement>((resolve, reject) => {
    const canvas = document.createElement('canvas')
    canvas.width = width * scale
    canvas.height = height * scale
    if (canvas.width > 16384 || canvas.height > 16384 || canvas.width * canvas.height > 110_000_000) { reject(new Error('Export exceeds canvas size')); return }
    const context = canvas.getContext('2d')
    if (!context) { reject(new Error('Canvas unavailable')); return }
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }))
    const image = new Image()
    image.onload = () => {
      try { context.drawImage(image, 0, 0, canvas.width, canvas.height); resolve(canvas) }
      catch (error) { reject(error) }
      finally { URL.revokeObjectURL(url) }
    }
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image could not be rendered')) }
    image.src = url
  })
}

export async function downloadTimeline(project: TimelineProject, settings: ExportSettings, source: SVGSVGElement | null) {
  const extension = settings.format === 'jpeg' ? 'jpg' : settings.format
  const filename = `${nameFor(settings.filename).replace(/\.(png|svg|pdf|jpe?g|json)$/i, '') || 'timeline'}.${extension}`
  if (settings.format === 'json') {
    saveFile(new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }), filename)
    return
  }
  if (!source) throw new Error('Timeline is unavailable')
  await document.fonts.ready
  const size = exportDimensions(settings, source.viewBox.baseVal.width, source.viewBox.baseVal.height)
  const { width, height } = size
  const root = document.createElementNS(svgNs, 'svg')
  root.setAttribute('width', String(width))
  root.setAttribute('height', String(height))
  root.setAttribute('viewBox', `0 0 ${width} ${height}`)
  const style = document.createElementNS(svgNs, 'style')
  style.textContent = await svgFonts()
  root.append(style)
  if (!settings.transparent || settings.format === 'jpeg') {
    const background = document.createElementNS(svgNs, 'rect')
    background.setAttribute('width', String(width))
    background.setAttribute('height', String(height))
    background.setAttribute('fill', project.appearance.background)
    root.append(background)
  }
  const art = source.cloneNode(true) as SVGSVGElement
  art.removeAttribute('class')
  art.querySelectorAll('[data-editor-only]').forEach((item) => item.remove())
  art.setAttribute('width', String(width))
  art.setAttribute('height', String(height))
  art.setAttribute('preserveAspectRatio', 'xMidYMid meet')
  root.append(art)
  const xml = new XMLSerializer().serializeToString(root)
  if (settings.format === 'svg') {
    saveFile(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }), filename)
    return
  }
  if (settings.format === 'pdf') {
    const { jsPDF } = await import('jspdf')
    const orientation = width >= height ? 'landscape' : 'portrait'
    const pageScale = Math.min(.75, 14100 / Math.max(width, height))
    const pdfWidth = width * pageScale
    const pdfHeight = height * pageScale
    const options: jsPDFOptions = { orientation, format: [pdfWidth, pdfHeight], unit: 'pt', compress: true }
    const vectorText = !/[^\x20-\x7e\s–—‘’“”]/u.test(art.textContent ?? '') && project.appearance.font === 'inter' && !art.querySelector('image, filter')
    if (vectorText) {
      const { svg2pdf } = await import('svg2pdf.js')
      const pdf = new jsPDF(options)
      const vector = root.cloneNode(true) as SVGSVGElement
      vector.querySelector('style')?.remove()
      vector.querySelectorAll('[font-family]').forEach((element) => element.setAttribute('font-family', 'Helvetica'))
      vector.setAttribute('width', String(pdfWidth))
      vector.setAttribute('height', String(pdfHeight))
      try {
        await svg2pdf(vector, pdf, { width: pdfWidth, height: pdfHeight })
        saveFile(pdf.output('blob'), filename)
        return
      } catch { /* Continue with a raster PDF if the vector converter cannot draw this SVG. */ }
    }
    const pdf = new jsPDF(options)
    const canvas = await rasterize(xml, width, height, Math.max(1, Math.min(2, Math.floor(16384 / Math.max(width, height)), Math.floor(Math.sqrt(110_000_000 / (width * height))))))
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST')
    saveFile(pdf.output('blob'), filename)
    return
  }
  const type = settings.format === 'jpeg' ? 'image/jpeg' : 'image/png'
  let canvas: HTMLCanvasElement
  try { canvas = await rasterize(xml, width, height, settings.scale) }
  catch (error) {
    if (Math.max(width, height) * settings.scale > 16384 || width * height * settings.scale ** 2 > 110_000_000) throw error
    const holder = document.createElement('div')
    holder.style.cssText = `position:fixed;left:-20000px;width:${width}px;height:${height}px;`
    holder.append(root)
    document.body.append(holder)
    try {
      const { toCanvas } = await import('html-to-image')
      canvas = await toCanvas(holder, { width, height, pixelRatio: settings.scale, skipFonts: true })
    } finally { holder.remove() }
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, .94))
  if (!blob) throw new Error('Image encoding failed')
  saveFile(blob, filename)
}
