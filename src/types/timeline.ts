import { z } from 'zod'

export const templates = ['serpentine', 'growth', 'horizontal', 'vertical', 'quarterly', 'minimal', 'curved', 'alternating'] as const
export const statuses = ['planned', 'in-progress', 'completed', 'delayed', 'cancelled'] as const
export const priorities = ['low', 'normal', 'high', 'critical'] as const
export const groupingModes = ['monthly', 'quarterly', 'annual', 'weekly', 'milestones', 'exact'] as const
export const fontOptions = ['inter', 'vazirmatn', 'serif', 'mono'] as const
export const colorModes = ['gradient', 'category', 'solid', 'manual'] as const
export const hexColor = z.string().regex(/^#[0-9a-f]{6}$/i)
export const isoDate = z.iso.date()
export const milestoneDescriptionLimit = 6000
export const detailCardFontRange = { min: 10, max: 44 }
const detailCardPlacementSchema = z.object({
  offsetX: z.number().min(-1_000_000).max(1_000_000), offsetY: z.number().min(-1_000_000).max(1_000_000),
  width: z.number().positive().max(1_000_000), height: z.number().positive().max(1_000_000),
})
const detailCardColorsSchema = z.object({ background: hexColor.optional(), border: hexColor.optional(), arrow: hexColor.optional(), text: hexColor.optional() })
const calendarSchema = z.enum(['gregorian', 'persian'])
const annualDateSchema = z.object({ year: z.number().int().min(1).max(9999), calendar: calendarSchema })
  .refine(({ year, calendar }) => calendar !== 'persian' || year <= 9377)

export const categorySchema = z.object({
  id: z.string().min(1), name: z.string().trim().min(1).max(80), description: z.string().max(800), color: hexColor,
  icon: z.string().max(80), iconColor: hexColor.optional(), image: z.string().regex(/^data:image\/(?:png|svg\+xml);base64,[A-Za-z0-9+/=]+$/).max(2_000_000).optional(),
  visible: z.boolean(),
})

export const eventSchema = z.object({
  id: z.string().min(1), title: z.string().trim().min(1).max(120), description: z.string().max(milestoneDescriptionLimit), detailCard: z.boolean().optional(),
  detailCardPlacement: detailCardPlacementSchema.optional(), detailCardColors: detailCardColorsSchema.optional(),
  detailCardFontSize: z.number().int().min(detailCardFontRange.min).max(detailCardFontRange.max).optional(),
  start: isoDate, end: isoDate.optional(), annual: annualDateSchema.optional(), categoryId: z.string().min(1).optional(),
  icon: z.string().max(80).optional(), iconColor: hexColor.optional(), color: hexColor.optional(), status: z.enum(statuses),
  priority: z.enum(priorities), progress: z.number().int().min(0).max(100),
}).refine((event) => !event.end || event.end >= event.start, { path: ['end'], message: 'End date must follow the start date.' })

export const settingsSchema = z.object({
  title: z.string().max(120), subtitle: z.string().max(240), year: z.number().int().min(1).max(9999),
  start: isoDate, end: isoDate, calendar: calendarSchema, yearCalendar: calendarSchema.optional(), direction: z.enum(['ltr', 'rtl']),
  numerals: z.enum(['en', 'fa']), grouping: z.enum(groupingModes), sort: z.enum(['date', 'manual']),
}).refine((settings) => settings.end >= settings.start, { path: ['end'], message: 'End date must follow the start date.' })

export const appearanceSchema = z.object({
  background: hexColor, transparent: z.boolean(), text: hexColor, iconColor: hexColor.optional(),
  pathColor: hexColor, colorMode: z.enum(colorModes), gradient: z.array(hexColor).min(2).max(16),
  pathThickness: z.number().min(2).max(28), nodeSize: z.number().min(34).max(96), nodeBorder: z.number().min(1).max(10),
  iconSize: z.number().min(12).max(44), font: z.enum(fontOptions), fontSize: z.number().min(12).max(30),
  rowGap: z.number().min(110).max(380), nodeGap: z.number().min(8).max(150), cornerRadius: z.number().min(0).max(50),
  shadow: z.number().min(0).max(40), columns: z.number().int().min(1).max(12), width: z.number().min(480).max(4000),
  height: z.number().min(300).max(6000), padding: z.number().min(32).max(160), legend: z.boolean(), descriptions: z.boolean(),
  arrows: z.boolean(), alternate: z.boolean(),
})

export const projectSchema = z.object({
  version: z.literal(1), id: z.string().min(1), name: z.string().trim().min(1).max(100), updatedAt: z.iso.datetime(),
  settings: settingsSchema, template: z.enum(templates), appearance: appearanceSchema,
  categories: z.array(categorySchema), events: z.array(eventSchema),
}).superRefine((project, context) => {
  if (new Set(project.categories.map(({ id }) => id)).size !== project.categories.length) {
    context.addIssue({ code: 'custom', path: ['categories'], message: 'Category IDs must be unique.' })
  }
  if (new Set(project.events.map(({ id }) => id)).size !== project.events.length) {
    context.addIssue({ code: 'custom', path: ['events'], message: 'Milestone IDs must be unique.' })
  }
})

export type TimelineCategory = z.infer<typeof categorySchema>
export type TimelineEvent = z.infer<typeof eventSchema>
export type DetailCardPlacement = z.infer<typeof detailCardPlacementSchema>
export type DetailCardColors = z.infer<typeof detailCardColorsSchema>
export type AnnualDate = z.infer<typeof annualDateSchema>
export type TimelineSettings = z.infer<typeof settingsSchema>
export type AppearanceSettings = z.infer<typeof appearanceSchema>
export type TimelineProject = z.infer<typeof projectSchema>
export type TimelineTemplate = TimelineProject['template']
export type Language = 'en' | 'fa'
export type Selection = { type: 'event' | 'category'; id: string } | null

export interface ExportSettings {
  format: 'png' | 'svg' | 'pdf' | 'jpeg' | 'json'
  scale: 1 | 2 | 4
  preset: 'content' | 'a4-landscape' | 'a4-portrait' | 'a3-landscape' | 'presentation' | 'full-hd' | '4k' | 'custom'
  width: number
  height: number
  filename: string
  transparent: boolean
  title: boolean
  legend: boolean
  descriptions: boolean
}
