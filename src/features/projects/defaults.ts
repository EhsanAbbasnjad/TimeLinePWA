import type { AppearanceSettings, TimelineCategory, TimelineEvent, TimelineProject, TimelineSettings, TimelineTemplate } from '../../types/timeline'
import { dateParts, yearBounds } from '../../utils/dates'

export const palettes = {
  corporate: ['#3153eb', '#5075f4', '#269ccd', '#07a9a0'],
  pastel: ['#ada5e8', '#eda5bb', '#efbe83', '#72c7ba'],
  ocean: ['#163ca8', '#3369ef', '#129bd0', '#0fb8af'],
  emerald: ['#218250', '#269568', '#38ab83', '#79ca80'],
  purple: ['#5536cb', '#784ce9', '#ad72e9', '#e37fc0'],
  mono: ['#2b3346', '#515d73', '#7a869e', '#929fb4'],
  sunset: ['#e7a722', '#ec823c', '#ea5780', '#9b5bdf', '#397fed', '#119eab', '#27a76a'],
}

export const defaultAppearance: AppearanceSettings = {
  background: '#ffffff', transparent: false, text: '#161d35', pathColor: '#3153eb', colorMode: 'gradient', gradient: palettes.sunset,
  pathThickness: 13, nodeSize: 64, nodeBorder: 4, iconSize: 25, font: 'inter', fontSize: 17, rowGap: 142,
  nodeGap: 24, cornerRadius: 0, shadow: 0, columns: 4, width: 1120, height: 720, padding: 48,
  legend: true, descriptions: false, arrows: true, alternate: false,
}

export function newProject(name = 'نقشه راه بدون نام', year?: number, calendar: TimelineSettings['calendar'] = 'persian'): TimelineProject {
  const targetYear = year ?? dateParts(new Date().toISOString().slice(0, 10), calendar)[0]
  const range = yearBounds(targetYear, calendar)!
  return {
    version: 1, id: crypto.randomUUID(), name, updatedAt: new Date().toISOString(), template: 'serpentine',
    settings: { ...range, title: name, subtitle: '', year: targetYear, calendar, direction: 'rtl', numerals: 'fa', grouping: 'monthly', sort: 'date' },
    appearance: { ...defaultAppearance, font: 'vazirmatn', gradient: [...defaultAppearance.gradient] }, categories: [], events: [],
  }
}

const demoCategories = [
  ['strategy', 'Strategy', 'راهبرد', 'Planning and alignment', 'برنامه‌ریزی و هماهنگی تیم', '#e5a222', 'Target'],
  ['design', 'Design', 'طراحی', 'Research and product design', 'پژوهش و طراحی محصول', '#ea5b8b', 'PenTool'],
  ['development', 'Development', 'توسعه', 'Engineering and testing', 'مهندسی و آزمون', '#4e6beb', 'Code2'],
  ['launch', 'Launch', 'عرضه', 'Release and measurement', 'انتشار و ارزیابی', '#1aa780', 'Rocket'],
] as const

const demoMilestones = [
  ['Kickoff', 'آغاز پروژه', '06', 'strategy', 'Flag', 'Align the team on goals and the annual plan.', 'توافق تیم بر سر هدف‌ها و برنامهٔ سالانه.'],
  ['Discovery', 'شناخت نیازها', '12', 'strategy', 'Search', 'Interview customers and document the main opportunities.', 'گفت‌وگو با مشتریان و ثبت فرصت‌ها.'],
  ['Concept design', 'طراحی مفهومی', '16', 'design', 'Lightbulb', 'Explore concepts and choose a direction.', 'بررسی ایده‌ها و انتخاب مسیر طراحی.'],
  ['Prototype', 'نمونهٔ اولیه', '14', 'design', 'Boxes', 'Create an interactive product prototype.', 'ساخت نمونهٔ تعاملی محصول.'],
  ['Build sprint', 'چرخهٔ ساخت', '10', 'development', 'Code2', 'Build the core experience and prepare integrations.', 'توسعهٔ بخش‌های اصلی و آماده‌سازی یکپارچه‌سازی‌ها.'],
  ['Internal alpha', 'نسخهٔ آزمایشی داخلی', '18', 'development', 'FlaskConical', 'Run an internal release and gather feedback.', 'انتشار داخلی و گردآوری بازخورد.'],
  ['Design QA', 'کنترل کیفیت طراحی', '12', 'design', 'ScanLine', 'Review the experience across key devices and flows.', 'بازبینی تجربه روی دستگاه‌ها و مسیرهای اصلی.'],
  ['Beta release', 'انتشار بتا', '20', 'development', 'Zap', 'Invite beta users and triage feedback.', 'دعوت از کاربران آزمایشی و اولویت‌بندی بازخوردها.'],
  ['Launch prep', 'آمادگی برای عرضه', '13', 'launch', 'Megaphone', 'Prepare communications and the release checklist.', 'آماده‌سازی اطلاع‌رسانی و فهرست کارهای انتشار.'],
  ['Public launch', 'عرضهٔ عمومی', '08', 'launch', 'Rocket', 'Roll out the product to all customers.', 'ارائهٔ محصول به همهٔ مشتریان.'],
  ['Measure impact', 'سنجش اثر', '15', 'launch', 'ChartNoAxesColumnIncreasing', 'Compare adoption and retention with launch targets.', 'مقایسهٔ پذیرش و ماندگاری با هدف‌های عرضه.'],
  ['Year in review', 'مرور سال', '10', 'strategy', 'CircleCheck', 'Document lessons and set priorities for next year.', 'ثبت آموخته‌ها و تعیین اولویت‌های سال بعد.'],
] as const

export function demoProject(): TimelineProject {
  const project = newProject('نقشه راه سالانه', 2027, 'gregorian')
  project.settings.title = 'نقشه راه ۲۰۲۷'
  project.settings.subtitle = 'از راهبرد تا عرضه'
  project.categories = demoCategories.map(([id, , name, , description, color, icon]) => ({ id, name, description, color, icon, visible: true }))
  project.events = demoMilestones.map(([, title, day, categoryId, icon, , description], index): TimelineEvent => ({
    id: `milestone-${index + 1}`, title, start: `2027-${String(index + 1).padStart(2, '0')}-${day}`,
    categoryId, icon, description, status: 'planned', priority: 'normal', progress: 0,
  }))
  return withPersianSampleDates(project)
}

function withPersianSampleDates(project: TimelineProject): TimelineProject {
  return { ...project, settings: { ...project.settings, calendar: 'persian', yearCalendar: 'gregorian', year: dateParts(project.settings.start, 'persian')[0] } }
}

export function prepareSavedProject(project: TimelineProject): TimelineProject {
  const localized = localizeLegacyDemo(project)
  if (localized.settings.yearCalendar || localized.settings.calendar !== 'gregorian') return localized
  const starter = localized.settings.title === 'نقشه راه ۲۰۲۷' && localized.events.some((event) => event.id === 'milestone-1')
  const growth = localized.settings.title === 'مسیر رشد شرکت' && localized.settings.subtitle === 'نمونهٔ نقاط عطف محصول، مشتری و بازار'
    && localized.settings.start === '2023-01-01' && localized.settings.end === '2024-12-31'
  return starter || growth ? withPersianSampleDates(localized) : localized
}

export function localizeLegacyDemo(project: TimelineProject): TimelineProject {
  if (project.name !== 'Annual Roadmap' || project.settings.title !== '2027 Roadmap' || !project.events.some((event) => event.id === 'milestone-1')) return project
  return {
    ...project, name: 'نقشه راه سالانه',
    settings: { ...project.settings, title: 'نقشه راه ۲۰۲۷', direction: 'rtl', numerals: 'fa',
      subtitle: project.settings.subtitle === 'From strategy to launch' ? 'از راهبرد تا عرضه' : project.settings.subtitle },
    categories: project.categories.map((category) => {
      const original = demoCategories.find(([id]) => id === category.id)
      if (!original) return category
      return { ...category, name: category.name === original[1] ? original[2] : category.name,
        description: category.description === original[3] ? original[4] : category.description }
    }),
    events: project.events.map((event) => {
      const index = /^milestone-(\d+)$/.exec(event.id)
      const original = index ? demoMilestones[Number(index[1]) - 1] : undefined
      if (!original) return event
      return { ...event, title: event.title === original[0] ? original[1] : event.title,
        description: event.description === original[5] ? original[6] : event.description }
    }),
  }
}

const growthColors = { background: '#0b0d12', text: '#f0f3f8' }

export function applyTemplate(project: TimelineProject, template: TimelineTemplate): TimelineProject {
  if (template === project.template) return project
  const a = project.appearance
  if (template === 'growth') {
    return { ...project, template, settings: { ...project.settings, direction: 'rtl' }, appearance: { ...a,
      background: a.background === defaultAppearance.background ? growthColors.background : a.background,
      text: a.text === defaultAppearance.text ? growthColors.text : a.text,
      colorMode: 'category', descriptions: true,
    } }
  }
  if (project.template !== 'growth') return { ...project, template }
  return { ...project, template, appearance: { ...a,
    background: a.background === growthColors.background ? defaultAppearance.background : a.background,
    text: a.text === growthColors.text ? defaultAppearance.text : a.text,
  } }
}

const growthCategories: TimelineCategory[] = [
  { id: 'product', name: 'عرضهٔ محصول', description: '', color: '#51a2ff', icon: 'PackagePlus', visible: true },
  { id: 'acquisition', name: 'مشتری جدید', description: '', color: '#3bd599', icon: 'UserRoundPlus', visible: true },
  { id: 'expansion', name: 'گسترش خدمات', description: '', color: '#c18cff', icon: 'TrendingUp', visible: true },
  { id: 'churn', name: 'ریزش مشتری', description: '', color: '#ff777f', icon: 'UserRoundMinus', visible: true },
]

const growthMilestones = [
  ['2023-02-11', 'عرضهٔ محصول', 'معرفی ماژول جدید کارگزاری', 'product'],
  ['2023-05-22', 'جذب مشتری', 'شروع همکاری با یک کارگزاری جدید', 'acquisition'],
  ['2023-08-03', 'فروش مکمل', 'افزودن خدمت مدیریت اعتبار', 'expansion'],
  ['2023-11-18', 'ریزش مشتری', 'پایان همکاری با یکی از مشتریان', 'churn'],
  ['2024-02-14', 'عرضهٔ محصول جدید', 'راه‌اندازی بستر تأمین مالی جمعی', 'product'],
  ['2024-06-02', 'جذب مشتری سازمانی', 'آغاز همکاری با یک مؤسسهٔ مالی', 'acquisition'],
  ['2024-11-16', 'گسترش بازار', 'آغاز ارائهٔ خدمات مدیریت ثروت', 'expansion', 'Rocket'],
] as const

export function growthDemoProject(): TimelineProject {
  const project = applyTemplate(newProject('مسیر رشد شرکت', 2023, 'gregorian'), 'growth')
  return withPersianSampleDates({ ...project, settings: { ...project.settings, end: '2024-12-31', grouping: 'annual', subtitle: 'نمونهٔ نقاط عطف محصول، مشتری و بازار' },
    categories: growthCategories.map((category) => ({ ...category })),
    events: growthMilestones.map(([start, title, description, categoryId, icon]) => ({ ...newEvent(project, start, title), categoryId, description,
      icon, status: 'completed', progress: 100 })),
  })
}

export function newEvent(project: TimelineProject, date = project.settings.start, title = 'نقطه عطف جدید'): TimelineEvent {
  return { id: crypto.randomUUID(), title, description: '', start: date, status: 'planned', priority: 'normal', progress: 0, categoryId: project.categories[0]?.id }
}

export function newCategory(project: TimelineProject, name = 'دستهٔ جدید'): TimelineCategory {
  return { id: crypto.randomUUID(), name, description: '', color: palettes.corporate[project.categories.length % palettes.corporate.length], icon: 'Circle', visible: true }
}
