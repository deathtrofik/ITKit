export interface Group {
  id: string
  title: string
  description: string
  aliases: string[]
}

export const groups: Group[] = [
  { id: "cron", title: "cron", description: "cron_desc", aliases: ["cron", "крон"] },
  { id: "converters", title: "converters", description: "converters_desc", aliases: ["converters", "converter", "конвертеры", "конвертер"] },
  { id: "encoding", title: "encoding", description: "encoding_desc", aliases: ["encoding", "encodings", "codecs", "codec", "кодирование", "кодировки", "кодировка", "кодеки", "кодек"] },
  { id: "formatters", title: "formatters", description: "formatters_desc", aliases: ["formatters", "formatter", "format", "форматеры", "форматер", "форматирование"] },
  { id: "generators", title: "generators", description: "generators_desc", aliases: ["generators", "generator", "генераторы", "генератор"] }
]

export const tools = [
  { id: "json", group: "formatters", aliases: ["json"] },
  { id: "uuid", group: "generators", aliases: ["uuid", "guid"] },
  { id: "random", group: "generators", aliases: ["random", "рандом", "случайные"] }
] as const
