export function approximateWidth(text: string, size: number) {
  return Array.from(text).reduce((sum, character) => {
    if (/\s/u.test(character)) return sum + 0.3
    if (/[ilI.,'|!]/u.test(character)) return sum + 0.32
    if (/[MW@%]/u.test(character)) return sum + 0.91
    if (/\p{Script=Han}|\p{Extended_Pictographic}/u.test(character)) return sum + 1.05
    return sum + 0.65
  }, 0) * size
}

export function wrapText(text: string, width: number, size: number): string[] {
  if (!text.trim()) return []
  const lines: string[] = []
  const fits = (value: string) => approximateWidth(value, size) <= width
  for (const paragraph of text.trim().split(/\r?\n/)) {
    let line = ''
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word
      if (fits(next)) { line = next; continue }
      if (line) lines.push(line)
      line = ''
      for (const character of Array.from(word)) {
        if (line && !fits(line + character)) { lines.push(line); line = '' }
        line += character
      }
    }
    if (line) lines.push(line)
  }
  return lines
}

export function colorAt(colors: string[], ratio: number) {
  const index = Math.min(colors.length - 2, Math.floor(ratio * (colors.length - 1)))
  const factor = ratio * (colors.length - 1) - index
  const start = colors[index].slice(1).match(/../g) ?? []
  const end = colors[index + 1].slice(1).match(/../g) ?? []
  return `#${start.map((channel, i) => Math.round(parseInt(channel, 16) * (1 - factor) + parseInt(end[i], 16) * factor).toString(16).padStart(2, '0')).join('')}`
}
