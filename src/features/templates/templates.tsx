import type { TimelineTemplate } from '../../types/timeline'

export const templateNames: Record<TimelineTemplate, string> = {
  serpentine: 'Serpentine Roadmap', growth: 'Growth Journey', horizontal: 'Horizontal Timeline', vertical: 'Vertical Timeline',
  quarterly: 'Quarterly Roadmap', minimal: 'Minimal Corporate', curved: 'Curved Roadmap', alternating: 'Alternating Milestones',
}

export function TemplateGraphic({ template }: { template: TimelineTemplate }) {
  if (template === 'growth') return <svg viewBox="0 0 116 52" fill="none" aria-hidden="true">
    <rect x="18" y="1" width="80" height="50" rx="4" fill="#0b0d12" stroke="#65718a" />
    <path d="M 76 8 H 91 M 83 13 H 91 M 28 31 H 91 M 83 35 H 91" stroke="#e1e8fa" strokeOpacity=".68" strokeLinecap="round" />
    <path d="M 89 19 V 27 M 89 41 V 46" stroke="#374255" strokeWidth="1.2" />
    <path d="M 67 19 H 84 M 69 26 H 84 M 66 40 H 84 M 73 46 H 84" stroke="#e1e8fa" strokeOpacity=".76" strokeLinecap="round" />
    <circle cx="89" cy="19" r="1.7" fill="#51a2ff" /><circle cx="89" cy="26" r="1.7" fill="#3bd599" />
    <circle cx="89" cy="40" r="1.7" fill="#c18cff" /><circle cx="89" cy="46" r="1.7" fill="#ff777f" />
  </svg>
  const vertical = template === 'vertical'
  const horizontal = template === 'horizontal'
  const rows = vertical || horizontal ? 1 : 3
  const first = horizontal ? 24 : 9
  const path = vertical ? 'M 58 5 V 47' : horizontal ? 'M 17 24 H 99' : template === 'curved'
    ? 'M 18 9 Q 36 -1 55 9 T 93 9 Q 108 9 108 18 Q 108 25 96 25 Q 76 35 58 25 T 22 25 Q 9 25 9 33 Q 9 42 21 42 H 99'
    : 'M 17 9 H 97 C 111 9 111 25 97 25 H 19 C 5 25 5 42 19 42 H 100'
  const colors = ['#e7a722', '#ec823c', '#ea5780', '#9b5bdf', '#397fed', '#119eab', '#27a76a']
  return <svg viewBox="0 0 116 52" fill="none" aria-hidden="true"><defs>
    <linearGradient id={`template-${template}`} x1="17" y1="4" x2="102" y2="45" gradientUnits="userSpaceOnUse">
      {colors.map((color, i) => <stop key={color} offset={i / (colors.length - 1)} stopColor={color} />)}
    </linearGradient></defs><path d={path} stroke={`url(#template-${template})`} strokeWidth={template === 'minimal' ? 1.4 : 3.2} strokeLinecap="round" />
    {Array.from({ length: vertical ? 4 : rows * 4 }, (_, i) => {
      const row = Math.floor(i / 4)
      return <circle key={i} cx={vertical ? 58 : 26 + i % 4 * 21} cy={vertical ? 9 + i * 11 : first + row * 16.4}
        r={template === 'minimal' ? 2.45 : 3.6} stroke={colors[(i + row) % colors.length]} strokeWidth="1.3" fill="white" />
    })}</svg>
}
