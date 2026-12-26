
import { useEffect, useMemo, useState } from 'react'
import {
  Bell, Home, Search, CalendarDays, Settings,
  Plus, ChevronRight, ChevronLeft, Music2, Cloud, X,
  ChartNoAxesColumnIncreasing, ArrowRight,
  SlidersHorizontal, Pencil, Trash2, CheckCircle2, Download, Database, Info, BellRing,
  CalendarPlus,
  History, TrendingUp, Wallet, Clock3,
} from 'lucide-react'
import './App.css'

type Category =
  | 'Видео и кино'
  | 'Музыка и аудио'
  | 'Игры'
  | 'Книги и литература'
  | 'Образование'
  | 'Облако и хранение'
  | 'Работа и продуктивность'
  | 'Дизайн и творчество'
  | 'ИИ-сервисы'
  | 'Спорт и фитнес'
  | 'Здоровье и медитация'
  | 'Новости и медиа'
  | 'Социальные сети и общение'
  | 'Фото и видео'
  | 'Покупки и доставка'
  | 'Еда и рестораны'
  | 'Финансы'
  | 'Дом и устройства'
  | 'Другое'

type Subscription = {
  id: number
  active?: boolean
  name: string
  plan: string
  price: number
  date: string
  color: string
  icon: string
  period: string
  reminder: string
  category: Category
  logoDomain?: string
  billingDay?: number
  billingMonth?: number
}

type Payment = {
  id: string
  subscriptionId: number
  name: string
  amount: number
  category: Category
  date: string
  source: 'manual' | 'automatic'
}

type PendingReview = {
  id: string
  subscriptionId: number
  name: string
  amount: number
  category: Category
  dueDate: string
  period: string
  status: 'today' | 'missed'
}

type SubscriptionEvent = {
  id: string
  subscriptionId: number
  name: string
  type: 'created' | 'cancelled' | 'price_changed'
  date: string
  oldPrice?: number
  newPrice?: number
}

const STORAGE_KEY = 'subscout-subscriptions'
const APP_VERSION = '1.2.0'
const VERSION_HISTORY = [{
  version: '1.2.0',
  date: '26 декабря 2026',
  title: 'Обновлённая главная SubScout',
  changes: [
    'Главная показывает план регулярных списаний отдельно от уже учтённых платежей.',
    'Добавлено сравнение расходов за одинаковое количество дней текущего и предыдущего месяца.',
    'На главной доступны ближайшие списания и полный список активных подписок.',
    'Уточнены стили поиска, списка подписок и настроек.',
  ],
}, {
  version: '1.1.0',
  date: '25 декабря 2026',
  title: 'Больше контроля над подписками',
  changes: [
    'Добавлен календарь ожидаемых списаний с просмотром платежей по выбранной дате.',
    'Обновлён раздел «Мои подписки»: список стал компактнее, без повторения сводки с главной.',
    'Добавлен фирменный логотип SubScout, а также обновлены иконки приложения и браузера.',
  ],
}]
const LAST_SEEN_VERSION_KEY = 'subscout-last-seen-version'

const SETTINGS_KEY = 'subscout-settings'
const PAYMENTS_KEY = 'subscout-payments'
const PENDING_KEY = 'subscout-pending-reviews'
const EVENTS_KEY = 'subscout-events'

type AppSettings = {
  remindersEnabled: boolean
  defaultReminder: string
  showAmounts: boolean
}

const defaultSettings: AppSettings = {
  remindersEnabled: true,
  defaultReminder: 'За 1 день',
  showAmounts: true,
}

function loadSettings(): AppSettings {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY)
    return saved ? { ...defaultSettings, ...JSON.parse(saved) } : defaultSettings
  } catch {
    return defaultSettings
  }
}

function readStoredArray<T>(key: string): T[] {
  try {
    const value = localStorage.getItem(key)
    const parsed = value ? JSON.parse(value) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function localDateISO(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function addPeriodToDate(value: string, period: string, anchorDay?: number, anchorMonth?: number) {
  const [year, month, day] = value.split('-').map(Number)
  const stableDay = anchorDay || day
  const stableMonth = anchorMonth || month
  const date = new Date(year, month - 1, day, 12)
  if (period === 'Еженедельно') {
    date.setDate(date.getDate() + 7)
    return localDateISO(date)
  }
  if (period === 'Ежегодно') {
    const targetYear = year + 1
    const lastDay = new Date(targetYear, stableMonth, 0).getDate()
    return `${targetYear}-${String(stableMonth).padStart(2, '0')}-${String(Math.min(stableDay, lastDay)).padStart(2, '0')}`
  }
  const targetMonthIndex = month
  const targetYear = year + Math.floor(targetMonthIndex / 12)
  const normalizedMonth = targetMonthIndex % 12 + 1
  const lastDay = new Date(targetYear, normalizedMonth, 0).getDate()
  return `${targetYear}-${String(normalizedMonth).padStart(2, '0')}-${String(Math.min(stableDay, lastDay)).padStart(2, '0')}`
}

function monthLabel(value: string) {
  const [year, month] = value.split('-').map(Number)
  return new Date(year, month - 1, 1).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })
}

function calendarDateLabel(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day, 12).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
}

const categories: Category[] = [
  'Видео и кино',
  'Музыка и аудио',
  'Игры',
  'Книги и литература',
  'Образование',
  'Облако и хранение',
  'Работа и продуктивность',
  'Дизайн и творчество',
  'ИИ-сервисы',
  'Спорт и фитнес',
  'Здоровье и медитация',
  'Новости и медиа',
  'Социальные сети и общение',
  'Фото и видео',
  'Покупки и доставка',
  'Еда и рестораны',
  'Финансы',
  'Дом и устройства',
  'Другое',
]

const catalog = [
  { name: 'Кинопоиск', category: 'Видео и кино' as Category, color: '#FFCC00', icon: 'К', logoDomain: 'hd.kinopoisk.ru', popular: true },
  { name: 'Okko', category: 'Видео и кино' as Category, color: '#111111', icon: 'O', logoDomain: 'okko.tv', popular: true },
  { name: 'Иви', category: 'Видео и кино' as Category, color: '#6C4BFF', icon: 'И', logoDomain: 'ivi.ru', popular: true },
  { name: 'Wink', category: 'Видео и кино' as Category, color: '#6A35D4', icon: 'W', logoDomain: 'wink.ru', popular: true },
  { name: 'KION', category: 'Видео и кино' as Category, color: '#FF3B30', icon: 'K', logoDomain: 'kion.ru', popular: true },
  { name: 'START', category: 'Видео и кино' as Category, color: '#111111', icon: 'S', logoDomain: 'start.ru', popular: false },
  { name: 'PREMIER', category: 'Видео и кино' as Category, color: '#6A36D9', icon: 'P', logoDomain: 'premier.one', popular: false },
  { name: 'Amediateka', category: 'Видео и кино' as Category, color: '#1A1A1A', icon: 'A', logoDomain: 'amediateka.ru', popular: false },
  { name: 'Netflix', category: 'Видео и кино' as Category, color: '#E50914', icon: 'N', logoDomain: 'netflix.com', popular: true },
  { name: 'Disney+', category: 'Видео и кино' as Category, color: '#113CCF', icon: 'D', logoDomain: 'disneyplus.com', popular: false },
  { name: 'Max', category: 'Видео и кино' as Category, color: '#111111', icon: 'M', logoDomain: 'max.com', popular: false },
  { name: 'Prime Video', category: 'Видео и кино' as Category, color: '#00A8E0', icon: 'P', logoDomain: 'primevideo.com', popular: false },
  { name: 'Apple TV+', category: 'Видео и кино' as Category, color: '#111111', icon: 'A', logoDomain: 'tv.apple.com', popular: false },
  { name: 'Crunchyroll', category: 'Видео и кино' as Category, color: '#F47521', icon: 'C', logoDomain: 'crunchyroll.com', popular: false },
  { name: 'Яндекс Музыка', category: 'Музыка и аудио' as Category, color: '#FFCC00', icon: 'Я', logoDomain: 'music.yandex.ru', popular: true },
  { name: 'VK Музыка', category: 'Музыка и аудио' as Category, color: '#2787F5', icon: 'VK', logoDomain: 'vk.com', popular: true },
  { name: 'Звук', category: 'Музыка и аудио' as Category, color: '#8B5CF6', icon: 'З', logoDomain: 'zvuk.com', popular: true },
  { name: 'МТС Музыка', category: 'Музыка и аудио' as Category, color: '#E30611', icon: 'М', logoDomain: 'music.mts.ru', popular: false },
  { name: 'Spotify', category: 'Музыка и аудио' as Category, color: '#1DB954', icon: 'S', logoDomain: 'spotify.com', popular: true },
  { name: 'Apple Music', category: 'Музыка и аудио' as Category, color: '#FA4568', icon: 'A', logoDomain: 'music.apple.com', popular: true },
  { name: 'YouTube Music', category: 'Музыка и аудио' as Category, color: '#FF0033', icon: 'Y', logoDomain: 'music.youtube.com', popular: false },
  { name: 'Deezer', category: 'Музыка и аудио' as Category, color: '#7B4DFF', icon: 'D', logoDomain: 'deezer.com', popular: false },
  { name: 'Tidal', category: 'Музыка и аудио' as Category, color: '#000000', icon: 'T', logoDomain: 'tidal.com', popular: false },
  { name: 'SoundCloud Go+', category: 'Музыка и аудио' as Category, color: '#FF5500', icon: 'S', logoDomain: 'soundcloud.com', popular: false },
  { name: 'PlayStation Plus', category: 'Игры' as Category, color: '#2345A5', icon: 'PS', logoDomain: 'playstation.com', popular: true },
  { name: 'Xbox Game Pass', category: 'Игры' as Category, color: '#107C10', icon: 'X', logoDomain: 'xbox.com', popular: true },
  { name: 'Nintendo Switch Online', category: 'Игры' as Category, color: '#E60012', icon: 'N', logoDomain: 'nintendo.com', popular: false },
  { name: 'EA Play', category: 'Игры' as Category, color: '#FF4747', icon: 'EA', logoDomain: 'ea.com', popular: false },
  { name: 'Ubisoft+', category: 'Игры' as Category, color: '#000000', icon: 'U', logoDomain: 'ubisoft.com', popular: false },
  { name: 'Discord Nitro', category: 'Игры' as Category, color: '#5865F2', icon: 'D', logoDomain: 'discord.com', popular: false },
  { name: 'Литрес', category: 'Книги и литература' as Category, color: '#FF6B00', icon: 'Л', logoDomain: 'litres.ru', popular: true },
  { name: 'Яндекс Книги', category: 'Книги и литература' as Category, color: '#FFCC00', icon: 'Я', logoDomain: 'books.yandex.ru', popular: false },
  { name: 'MyBook', category: 'Книги и литература' as Category, color: '#6B4EFF', icon: 'M', logoDomain: 'mybook.ru', popular: false },
  { name: 'Bookmate', category: 'Книги и литература' as Category, color: '#00A676', icon: 'B', logoDomain: 'bookmate.com', popular: false },
  { name: 'Audible', category: 'Книги и литература' as Category, color: '#F7991C', icon: 'A', logoDomain: 'audible.com', popular: false },
  { name: 'Kindle Unlimited', category: 'Книги и литература' as Category, color: '#232F3E', icon: 'K', logoDomain: 'amazon.com', popular: false },
  { name: 'Яндекс Практикум', category: 'Образование' as Category, color: '#FFCC00', icon: 'Я', logoDomain: 'practicum.yandex.ru', popular: false },
  { name: 'Skillbox', category: 'Образование' as Category, color: '#6B4EFF', icon: 'S', logoDomain: 'skillbox.ru', popular: false },
  { name: 'Нетология', category: 'Образование' as Category, color: '#F04E37', icon: 'Н', logoDomain: 'netology.ru', popular: false },
  { name: 'Stepik', category: 'Образование' as Category, color: '#00A699', icon: 'S', logoDomain: 'stepik.org', popular: false },
  { name: 'Coursera Plus', category: 'Образование' as Category, color: '#0056D2', icon: 'C', logoDomain: 'coursera.org', popular: false },
  { name: 'Duolingo Super', category: 'Образование' as Category, color: '#58CC02', icon: 'D', logoDomain: 'duolingo.com', popular: false },
  { name: 'Skyeng', category: 'Образование' as Category, color: '#00AEEF', icon: 'S', logoDomain: 'skyeng.ru', popular: false },
  { name: 'iCloud+', category: 'Облако и хранение' as Category, color: '#4198F5', icon: 'i', logoDomain: 'icloud.com', popular: true },
  { name: 'Google One', category: 'Облако и хранение' as Category, color: '#4285F4', icon: 'G', logoDomain: 'one.google.com', popular: true },
  { name: 'Яндекс 360', category: 'Облако и хранение' as Category, color: '#FFCC00', icon: 'Я', logoDomain: '360.yandex.ru', popular: false },
  { name: 'Облако Mail', category: 'Облако и хранение' as Category, color: '#168DE2', icon: 'M', logoDomain: 'cloud.mail.ru', popular: false },
  { name: 'Microsoft OneDrive', category: 'Облако и хранение' as Category, color: '#0078D4', icon: 'O', logoDomain: 'onedrive.live.com', popular: false },
  { name: 'Dropbox', category: 'Облако и хранение' as Category, color: '#0061FF', icon: 'D', logoDomain: 'dropbox.com', popular: false },
  { name: 'MEGA', category: 'Облако и хранение' as Category, color: '#D9272E', icon: 'M', logoDomain: 'mega.io', popular: false },
  { name: 'Microsoft 365', category: 'Работа и продуктивность' as Category, color: '#D83B01', icon: 'M', logoDomain: 'microsoft.com', popular: true },
  { name: 'Google Workspace', category: 'Работа и продуктивность' as Category, color: '#4285F4', icon: 'G', logoDomain: 'workspace.google.com', popular: false },
  { name: 'Notion', category: 'Работа и продуктивность' as Category, color: '#111111', icon: 'N', logoDomain: 'notion.so', popular: false },
  { name: 'Evernote', category: 'Работа и продуктивность' as Category, color: '#00A82D', icon: 'E', logoDomain: 'evernote.com', popular: false },
  { name: 'Todoist Pro', category: 'Работа и продуктивность' as Category, color: '#E44332', icon: 'T', logoDomain: 'todoist.com', popular: false },
  { name: 'Zoom Workplace', category: 'Работа и продуктивность' as Category, color: '#2D8CFF', icon: 'Z', logoDomain: 'zoom.us', popular: false },
  { name: 'Adobe Creative Cloud', category: 'Дизайн и творчество' as Category, color: '#DA1F26', icon: 'A', logoDomain: 'adobe.com', popular: true },
  { name: 'Figma Professional', category: 'Дизайн и творчество' as Category, color: '#F24E1E', icon: 'F', logoDomain: 'figma.com', popular: true },
  { name: 'Canva Pro', category: 'Дизайн и творчество' as Category, color: '#7D2AE8', icon: 'C', logoDomain: 'canva.com', popular: false },
  { name: 'CapCut Pro', category: 'Дизайн и творчество' as Category, color: '#111111', icon: 'C', logoDomain: 'capcut.com', popular: false },
  { name: 'Picsart Gold', category: 'Дизайн и творчество' as Category, color: '#E83E8C', icon: 'P', logoDomain: 'picsart.com', popular: false },
  { name: 'ChatGPT Plus', category: 'ИИ-сервисы' as Category, color: '#10A37F', icon: 'AI', logoDomain: 'chatgpt.com', popular: true },
  { name: 'Claude Pro', category: 'ИИ-сервисы' as Category, color: '#C96442', icon: 'C', logoDomain: 'claude.ai', popular: false },
  { name: 'Google AI Pro', category: 'ИИ-сервисы' as Category, color: '#4285F4', icon: 'G', logoDomain: 'gemini.google.com', popular: false },
  { name: 'Midjourney', category: 'ИИ-сервисы' as Category, color: '#111111', icon: 'M', logoDomain: 'midjourney.com', popular: false },
  { name: 'Perplexity Pro', category: 'ИИ-сервисы' as Category, color: '#20B8CD', icon: 'P', logoDomain: 'perplexity.ai', popular: false },
  { name: 'Cursor Pro', category: 'ИИ-сервисы' as Category, color: '#111111', icon: 'C', logoDomain: 'cursor.com', popular: false },
  { name: 'Strava', category: 'Спорт и фитнес' as Category, color: '#FC4C02', icon: 'S', logoDomain: 'strava.com', popular: false },
  { name: 'Fitbit Premium', category: 'Спорт и фитнес' as Category, color: '#00B0B9', icon: 'F', logoDomain: 'fitbit.com', popular: false },
  { name: 'YAZIO Pro', category: 'Спорт и фитнес' as Category, color: '#6E56CF', icon: 'Y', logoDomain: 'yazio.com', popular: false },
  { name: 'Headspace', category: 'Здоровье и медитация' as Category, color: '#F47B5B', icon: 'H', logoDomain: 'headspace.com', popular: false },
  { name: 'Calm', category: 'Здоровье и медитация' as Category, color: '#2C6E91', icon: 'C', logoDomain: 'calm.com', popular: false },
  { name: 'The New York Times', category: 'Новости и медиа' as Category, color: '#111111', icon: 'NYT', logoDomain: 'nytimes.com', popular: false },
  { name: 'The Economist', category: 'Новости и медиа' as Category, color: '#E3120B', icon: 'E', logoDomain: 'economist.com', popular: false },
  { name: 'Telegram Premium', category: 'Социальные сети и общение' as Category, color: '#229ED9', icon: 'T', logoDomain: 'telegram.org', popular: true },
  { name: 'VK Donut', category: 'Социальные сети и общение' as Category, color: '#2787F5', icon: 'VK', logoDomain: 'vk.com', popular: false },
  { name: 'Google Photos', category: 'Фото и видео' as Category, color: '#4285F4', icon: 'G', logoDomain: 'photos.google.com', popular: false },
  { name: 'YouTube Premium', category: 'Видео и кино' as Category, color: '#FF0033', icon: 'Y', logoDomain: 'youtube.com', popular: true },
  { name: 'Яндекс Плюс', category: 'Видео и кино' as Category, color: '#FFCC00', icon: 'Я', logoDomain: 'plus.yandex.ru', popular: true },
  { name: 'СберПрайм', category: 'Другое' as Category, color: '#21A038', icon: 'С', logoDomain: 'sber.ru', popular: true },
  { name: 'МТС Premium', category: 'Другое' as Category, color: '#E30611', icon: 'М', logoDomain: 'mts.ru', popular: false },
  { name: 'VK Combo', category: 'Другое' as Category, color: '#2787F5', icon: 'VK', logoDomain: 'vk.com', popular: false },
  { name: 'Amazon Prime', category: 'Покупки и доставка' as Category, color: '#00A8E0', icon: 'A', logoDomain: 'amazon.com', popular: false },
  { name: 'Яндекс Плюс Мульти', category: 'Другое' as Category, color: '#FFCC00', icon: 'Я', logoDomain: 'plus.yandex.ru', popular: false },
  { name: 'MEGOGO', category: 'Видео и кино' as Category, color: '#FF5A00', icon: 'M', logoDomain: 'megogo.net', popular: false },
  { name: 'BeeTV', category: 'Видео и кино' as Category, color: '#6A35D4', icon: 'B', logoDomain: 'beetv.kz', popular: false },
  { name: 'Ozon Premium', category: 'Покупки и доставка' as Category, color: '#005BFF', icon: 'O', logoDomain: 'ozon.ru', popular: false },
  { name: 'Яндекс Маркет', category: 'Покупки и доставка' as Category, color: '#FFCC00', icon: 'Я', logoDomain: 'market.yandex.ru', popular: false },
  { name: 'Яндекс Еда', category: 'Еда и рестораны' as Category, color: '#FFCC00', icon: 'Я', logoDomain: 'eda.yandex.ru', popular: false },
  { name: 'T-Банк Pro', category: 'Финансы' as Category, color: '#FFDD2D', icon: 'T', logoDomain: 'tbank.ru', popular: false },
  { name: '1Password', category: 'Дом и устройства' as Category, color: '#176BDE', icon: '1', logoDomain: '1password.com', popular: false },
  { name: 'Kaspersky Premium', category: 'Дом и устройства' as Category, color: '#006D5B', icon: 'K', logoDomain: 'kaspersky.com', popular: false },
  { name: 'Ring Protect', category: 'Дом и устройства' as Category, color: '#199ED9', icon: 'R', logoDomain: 'ring.com', popular: false },
  { name: 'Apple One', category: 'Другое' as Category, color: '#111111', icon: 'A', logoDomain: 'apple.com', popular: false },
]

const featuredCatalogNames = ['Яндекс Плюс', 'Кинопоиск', 'Spotify', 'YouTube Premium', 'iCloud+', 'ChatGPT Plus']

function inferCategory(name: string): Category {
  const service = catalog.find(
    item => item.name.toLowerCase() === name.toLowerCase()
  )
  return service?.category || 'Другое'
}

function normalizeSubscriptions(items: unknown[]): Subscription[] {
  return items.map((item: any) => ({
    ...item,
    active: item.active !== false,
    billingDay: item.billingDay || Number(String(item.date || '').slice(8, 10)) || undefined,
    billingMonth: item.billingMonth || Number(String(item.date || '').slice(5, 7)) || undefined,
    category: categories.includes(item.category)
      ? item.category
      : inferCategory(item.name || ''),
    logoDomain: item.logoDomain || catalog.find(service => service.name.toLowerCase() === String(item.name || '').toLowerCase())?.logoDomain,
  }))
}

function loadSubscriptions(): Subscription[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return []

    const parsed = JSON.parse(saved)
    if (!Array.isArray(parsed)) return []

    // Remove only the original seeded records by their fixed IDs and names.
    // User-created subscriptions use timestamp IDs, so they remain untouched.
    const demoRecords = [
      { id: 1, name: 'Spotify' },
      { id: 2, name: 'Яндекс Плюс' },
      { id: 3, name: 'iCloud' },
    ]

    const cleaned = parsed.filter((item: any) => !demoRecords.some(demo =>
      Number(item?.id) === demo.id &&
      String(item?.name || '').trim() === demo.name
    ))

    return normalizeSubscriptions(cleaned)
  } catch {
    return []
  }
}

function ServiceIcon({ icon, logoDomain }: { icon: string; logoDomain?: string }) {
  const [logoFailed, setLogoFailed] = useState(false)

  if (logoDomain && !logoFailed) {
    return (
      <img
        className="service-brand-logo"
        src={`https://www.google.com/s2/favicons?domain=${logoDomain}&sz=128`}
        alt=""
        loading="lazy"
        onError={() => setLogoFailed(true)}
      />
    )
  }

  if (icon === 'spotify') return <Music2 size={21} color="#34443a" />
  if (icon === 'cloud') return <Cloud size={21} color="#34443a" />
  if (icon === 'yandex') return <span className="yandex-icon">Я</span>
  return <span className="catalog-service-letter">{icon}</span>
}

function formatDate(value: string) {
  if (!value) return ''
  const date = new Date(value + 'T12:00:00')
  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
  })
}

function dateToInput(value: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value

  const months: Record<string, string> = {
    января: '01', февраля: '02', марта: '03', апреля: '04',
    мая: '05', июня: '06', июля: '07', августа: '08',
    сентября: '09', октября: '10', ноября: '11', декабря: '12',
  }

  const match = value.match(/(\d{1,2})\s+([а-яё]+)/i)
  if (!match) return ''

  const month = months[match[2].toLowerCase()]
  if (!month) return ''

  return `2026-${month}-${match[1].padStart(2, '0')}`
}

function getMonthlyPrice(item: Subscription) {
  if (item.period === 'Ежегодно') return item.price / 12
  if (item.period === 'Еженедельно') return item.price * 52 / 12
  return item.price
}

function App() {
  const [showOnboarding, setShowOnboarding] = useState(() => {
    try {
      return localStorage.getItem('subscout-onboarding-complete') !== 'true'
    } catch {
      return true
    }
  })
  const [onboardingStep, setOnboardingStep] = useState(0)
  const [showWhatsNew, setShowWhatsNew] = useState(false)
  const [showVersionHistory, setShowVersionHistory] = useState(false)
  const [subscriptions, setSubscriptions] = useState<Subscription[]>(loadSubscriptions)
  const [selected, setSelected] = useState<Subscription | null>(null)
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState(false)

  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [plan, setPlan] = useState('')
  const [period, setPeriod] = useState('Ежемесячно')
  const [paymentDate, setPaymentDate] = useState('')
  const [reminder, setReminder] = useState('За 1 день')
  const [category, setCategory] = useState<Category>('Другое')

  const [activeTab, setActiveTab] = useState('Главная')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState('Все')
  const [subscriptionQuery, setSubscriptionQuery] = useState('')
  const [subscriptionCategory, setSubscriptionCategory] = useState('Все')
  const [sortBy, setSortBy] = useState('date')
  const [showFilters, setShowFilters] = useState(false)
  const [subscriptionView, setSubscriptionView] = useState<'list' | 'calendar'>('list')
  const [calendarMonth, setCalendarMonth] = useState(() => localDateISO().slice(0, 7))
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(() => localDateISO())
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [settings, setSettings] = useState<AppSettings>(loadSettings)

  useEffect(() => {
    if (showOnboarding) return
    try {
      if (localStorage.getItem(LAST_SEEN_VERSION_KEY) !== APP_VERSION) setShowWhatsNew(true)
    } catch (error) {
      console.error('Не удалось проверить версию приложения:', error)
    }
  }, [showOnboarding])

  function closeWhatsNew() {
    try { localStorage.setItem(LAST_SEEN_VERSION_KEY, APP_VERSION) }
    catch (error) { console.error('Не удалось сохранить просмотр версии:', error) }
    setShowWhatsNew(false)
  }

  const [confirmClearData, setConfirmClearData] = useState(false)
  const [addedSubscription, setAddedSubscription] = useState<Subscription | null>(null)
  const [payments, setPayments] = useState<Payment[]>(() => readStoredArray<Payment>(PAYMENTS_KEY))
  const [pendingReviews, setPendingReviews] = useState<PendingReview[]>(() => readStoredArray<PendingReview>(PENDING_KEY))
  const [subscriptionEvents, setSubscriptionEvents] = useState<SubscriptionEvent[]>(() => readStoredArray<SubscriptionEvent>(EVENTS_KEY))
  const [declineReview, setDeclineReview] = useState<PendingReview | null>(null)
  const [reviewDismissed, setReviewDismissed] = useState(false)
  const [analyticsMonth, setAnalyticsMonth] = useState(() => localDateISO().slice(0, 7))
  const [todayKey, setTodayKey] = useState(() => localDateISO())

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(subscriptions))
    } catch (error) {
      console.error('Не удалось сохранить подписки:', error)
    }
  }, [subscriptions])

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
    } catch (error) {
      console.error('Не удалось сохранить настройки:', error)
    }
  }, [settings])

  useEffect(() => {
    const refreshDate = () => setTodayKey(localDateISO())
    const intervalId = window.setInterval(refreshDate, 60 * 1000)
    window.addEventListener('focus', refreshDate)
    document.addEventListener('visibilitychange', refreshDate)
    return () => {
      window.clearInterval(intervalId)
      window.removeEventListener('focus', refreshDate)
      document.removeEventListener('visibilitychange', refreshDate)
    }
  }, [])

  useEffect(() => { localStorage.setItem(PAYMENTS_KEY, JSON.stringify(payments)) }, [payments])
  useEffect(() => { localStorage.setItem(PENDING_KEY, JSON.stringify(pendingReviews)) }, [pendingReviews])
  useEffect(() => { localStorage.setItem(EVENTS_KEY, JSON.stringify(subscriptionEvents)) }, [subscriptionEvents])

  // Remove reminders left behind by subscriptions that no longer exist or are inactive.
  useEffect(() => {
    const activeSubscriptionIds = new Set(subscriptions.filter(item => item.active !== false).map(item => item.id))
    setPendingReviews(prev => {
      const validReviews = prev.filter(item => activeSubscriptionIds.has(item.subscriptionId))
      return validReviews.length === prev.length ? prev : validReviews
    })
  }, [subscriptions])
  useEffect(() => { setReviewDismissed(false) }, [pendingReviews.length])

  // Обработка наступивших дат. Напоминание, показанное в день списания,
  // автоматически учитывается на следующий день. Если дата уже прошла,
  // а приложение не показывало напоминание в этот день, платёж попадёт в список пропущенных.
  useEffect(() => {
    const today = todayKey
    const activeSubscriptionIds = new Set(subscriptions.filter(item => item.active !== false).map(item => item.id))
    const validPendingReviews = pendingReviews.filter(item => activeSubscriptionIds.has(item.subscriptionId))
    const pendingIds = new Set(validPendingReviews.map(item => item.id))
    const paymentIds = new Set(payments.map(item => item.id))
    const additions: PendingReview[] = []
    const maturedTodayReviews = validPendingReviews.filter(item => item.status === 'today' && item.dueDate < today)
    const maturedIds = new Set(maturedTodayReviews.map(item => item.id))
    const maturedPayments: Payment[] = maturedTodayReviews
      .filter(item => !paymentIds.has(item.id))
      .map(item => ({
        id: item.id,
        subscriptionId: item.subscriptionId,
        name: item.name,
        amount: item.amount,
        category: item.category,
        date: item.dueDate,
        source: 'automatic',
      }))

    let subscriptionsChanged = false
    const nextSubscriptions = subscriptions.map(subscription => {
      if (subscription.active === false) return subscription
      let cursor = subscription.date
      let guard = 0
      while (cursor && cursor <= today && guard < 500) {
        const reviewId = `${subscription.id}-${cursor}`
        if (!pendingIds.has(reviewId) && !paymentIds.has(reviewId)) {
          additions.push({
            id: reviewId,
            subscriptionId: subscription.id,
            name: subscription.name,
            amount: subscription.price,
            category: subscription.category,
            dueDate: cursor,
            period: subscription.period,
            status: cursor === today ? 'today' : 'missed',
          })
          pendingIds.add(reviewId)
        }
        cursor = addPeriodToDate(cursor, subscription.period, subscription.billingDay, subscription.billingMonth)
        guard += 1
      }
      if (cursor !== subscription.date) subscriptionsChanged = true
      return cursor !== subscription.date ? { ...subscription, date: cursor } : subscription
    })

    if (subscriptionsChanged) setSubscriptions(nextSubscriptions)
    if (additions.length) setPendingReviews(prev => [...prev, ...additions])
    if (maturedIds.size) setPendingReviews(prev => prev.filter(item => !maturedIds.has(item.id)))
    if (maturedPayments.length) {
      setPayments(prev => {
        const known = new Set(prev.map(item => item.id))
        return [...prev, ...maturedPayments.filter(item => !known.has(item.id))]
      })
      setToast({ id: Date.now(), message: 'Платёж учтён автоматически' })
    }
  }, [subscriptions, pendingReviews, payments, todayKey])

  useEffect(() => {
    if (!toast) return
    const timeoutId = window.setTimeout(() => setToast(null), 2800)
    return () => window.clearTimeout(timeoutId)
  }, [toast])

  const availableCategories = useMemo(() => {
    const used = new Set(subscriptions.filter(item => item.active !== false).map(item => item.category))
    return ['Все', ...categories.filter(item => used.has(item))]
  }, [subscriptions])

  useEffect(() => {
    if (!availableCategories.includes(subscriptionCategory)) {
      setSubscriptionCategory('Все')
    }
  }, [availableCategories, subscriptionCategory])

  const activeSubscriptions = subscriptions.filter(item => item.active !== false)

  const total = activeSubscriptions.reduce(
    (sum, item) => sum + getMonthlyPrice(item),
    0
  )

  const selectedMonthPayments = useMemo(() => payments.filter(item => item.date.slice(0, 7) === analyticsMonth), [payments, analyticsMonth])
  const previousMonth = useMemo(() => {
    const [year, month] = analyticsMonth.split('-').map(Number)
    const date = new Date(year, month - 2, 1)
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  }, [analyticsMonth])
  const previousMonthPayments = payments.filter(item => item.date.slice(0, 7) === previousMonth)
  const spentThisMonth = selectedMonthPayments.reduce((sum, item) => sum + item.amount, 0)
  const spentPreviousMonth = previousMonthPayments.reduce((sum, item) => sum + item.amount, 0)
  const monthChange = spentPreviousMonth > 0 ? (spentThisMonth - spentPreviousMonth) / spentPreviousMonth * 100 : null
  const currentMonthKey = todayKey.slice(0, 7)
  const homeMonthPayments = useMemo(() => payments.filter(item => item.date.slice(0, 7) === currentMonthKey), [payments, currentMonthKey])
  const homePreviousMonthKey = useMemo(() => {
    const [year, month] = currentMonthKey.split('-').map(Number)
    const date = new Date(year, month - 2, 1)
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  }, [currentMonthKey])
  const [currentYear, currentMonth, currentDay] = todayKey.split('-').map(Number)
  const daysElapsed = currentDay
  const previousMonthDays = new Date(currentYear, currentMonth - 1, 0).getDate()
  const comparisonDay = Math.min(daysElapsed, previousMonthDays)
  const homeComparablePreviousPayments = useMemo(() => payments.filter(item => {
    const day = Number(item.date.slice(8, 10))
    return item.date.slice(0, 7) === homePreviousMonthKey && day <= comparisonDay
  }), [payments, homePreviousMonthKey, comparisonDay])
  const homeSpent = homeMonthPayments.reduce((sum, item) => sum + item.amount, 0)
  const homePreviousSpent = homeComparablePreviousPayments.reduce((sum, item) => sum + item.amount, 0)
  const homeMonthChange = homeSpent > 0 && homePreviousSpent > 0 ? (homeSpent - homePreviousSpent) / homePreviousSpent * 100 : null
  const upcomingSubscriptions = [...activeSubscriptions].sort((a, b) => dateToInput(a.date).localeCompare(dateToInput(b.date))).slice(0, 3)
  const newSubscriptionsThisMonth = subscriptionEvents.filter(item => item.type === 'created' && item.date.slice(0, 7) === analyticsMonth).length
  const paymentCategoryExpenses = Object.entries(selectedMonthPayments.reduce((result, item) => {
    result[item.category] = (result[item.category] || 0) + item.amount
    return result
  }, {} as Record<string, number>)).map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount)

  const chartColors = ['#55B98A', '#91D4B0', '#B9E6CC', '#76A9D1', '#A99AD8', '#E4B875', '#E58F91', '#9BAAA0']

  const filteredCatalog = catalog.filter(service =>
    service.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
    (activeCategory === 'Все' || service.category === activeCategory)
  )

  const filteredSubscriptions = useMemo(() => {
    const result = activeSubscriptions.filter(item => {
      const matchesName = item.name.toLowerCase().includes(
        subscriptionQuery.toLowerCase()
      )
      const matchesCategory =
        subscriptionCategory === 'Все' || item.category === subscriptionCategory

      return matchesName && matchesCategory
    })

    return [...result].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name, 'ru')
      if (sortBy === 'price') return b.price - a.price

      return dateToInput(a.date).localeCompare(dateToInput(b.date))
    })
  }, [activeSubscriptions, subscriptionQuery, subscriptionCategory, sortBy])

  const calendarPayments = useMemo(() => {
    const [year, month] = calendarMonth.split('-').map(Number)
    const monthStart = calendarMonth + '-01'
    const monthEnd = calendarMonth + '-' + String(new Date(year, month, 0).getDate()).padStart(2, '0')
    const result: Record<string, Subscription[]> = {}
    activeSubscriptions.forEach(subscription => {
      let cursor = subscription.date
      let guard = 0
      while (cursor < monthStart && guard < 600) {
        cursor = addPeriodToDate(cursor, subscription.period, subscription.billingDay, subscription.billingMonth)
        guard += 1
      }
      while (cursor <= monthEnd && guard < 700) {
        if (cursor >= monthStart) result[cursor] = [...(result[cursor] || []), subscription]
        const next = addPeriodToDate(cursor, subscription.period, subscription.billingDay, subscription.billingMonth)
        if (next <= cursor) break
        cursor = next
        guard += 1
      }
    })
    return result
  }, [activeSubscriptions, calendarMonth])

  const calendarCells = useMemo(() => {
    const [year, month] = calendarMonth.split('-').map(Number)
    const offset = (new Date(year, month - 1, 1).getDay() + 6) % 7
    const days = new Date(year, month, 0).getDate()
    return [...Array.from({ length: offset }, () => null), ...Array.from({ length: days }, (_, i) => calendarMonth + '-' + String(i + 1).padStart(2, '0'))]
  }, [calendarMonth])

  const calendarMonthTitle = useMemo(() => {
    const [year, month] = calendarMonth.split('-').map(Number)
    return new Date(year, month - 1, 1).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })
  }, [calendarMonth])
  const selectedDaySubscriptions = selectedCalendarDate ? calendarPayments[selectedCalendarDate] || [] : []
  const selectedDayTotal = selectedDaySubscriptions.reduce((sum, item) => sum + item.price, 0)
  function finishOnboarding() {
    try {
      localStorage.setItem('subscout-onboarding-complete', 'true')
    } catch (error) {
      console.error('Не удалось сохранить статус знакомства:', error)
    }
    setShowOnboarding(false)
    setOnboardingStep(0)
  }

  function openAddForm(serviceName = '', serviceCategory?: Category) {
    setName(serviceName)
    setPrice('')
    setPlan('')
    setPeriod('Ежемесячно')
    setPaymentDate('')
    setReminder(settings.remindersEnabled ? settings.defaultReminder : 'Не напоминать')
    setCategory(serviceCategory || inferCategory(serviceName))
    setSelected(null)
    setEditing(false)
    setAdding(true)
  }

  function openEditForm(item: Subscription) {
    setSelected(item)
    setName(item.name)
    setPrice(String(item.price))
    setPlan(item.plan)
    setPeriod(item.period)
    setPaymentDate(dateToInput(item.date))
    setReminder(item.reminder)
    setCategory(item.category)
    setEditing(true)
    setAdding(true)
  }

  function closeModal() {
    setSelected(null)
    setAdding(false)
    setEditing(false)
    setConfirmDelete(false)
  }

  function saveSubscription() {
    if (!name.trim() || !price || Number(price) <= 0 || !paymentDate) return

    const service = catalog.find(
      item => item.name.toLowerCase() === name.trim().toLowerCase()
    )

    if (editing && selected) {
      if (selected.price !== Number(price)) {
        setSubscriptionEvents(prev => [...prev, { id: `${selected.id}-price-${Date.now()}`, subscriptionId: selected.id, name: selected.name, type: 'price_changed', date: localDateISO(), oldPrice: selected.price, newPrice: Number(price) }])
      }
      setSubscriptions(prev => prev.map(item =>
        item.id === selected.id
          ? {
              ...item,
              name: name.trim(),
              plan: plan.trim() || 'Мой тариф',
              price: Number(price),
              date: paymentDate,
              billingDay: Number(paymentDate.slice(8, 10)),
              billingMonth: Number(paymentDate.slice(5, 7)),
              period,
              reminder,
              category,
              color: service?.color || item.color,
              icon: service?.icon || item.icon,
              logoDomain: service?.logoDomain || item.logoDomain,
            }
          : item
      ))
      setToast({ id: Date.now(), message: 'Изменения сохранены' })
      closeModal()
    } else {
      const newSubscription: Subscription = {
        id: Date.now(),
        name: name.trim(),
        plan: plan.trim() || 'Мой тариф',
        price: Number(price),
        date: paymentDate,
        billingDay: Number(paymentDate.slice(8, 10)),
        billingMonth: Number(paymentDate.slice(5, 7)),
        color: service?.color || '#58B98B',
        icon: service?.icon || 'custom',
        logoDomain: service?.logoDomain,
        period,
        reminder,
        category,
        active: true,
      }

      setSubscriptions(prev => [...prev, newSubscription])
      setSubscriptionEvents(prev => [...prev, { id: `${newSubscription.id}-created`, subscriptionId: newSubscription.id, name: newSubscription.name, type: 'created', date: localDateISO() }])
      closeModal()
      setAddedSubscription(newSubscription)
    }

    setActiveTab('Подписки')
  }

  function confirmPayment(review: PendingReview, source: 'manual' | 'automatic' = 'manual') {
    setPayments(prev => prev.some(item => item.id === review.id) ? prev : [...prev, {
      id: review.id,
      subscriptionId: review.subscriptionId,
      name: review.name,
      amount: review.amount,
      category: review.category,
      date: review.dueDate,
      source,
    }])
    setPendingReviews(prev => prev.filter(item => item.id !== review.id))
    setToast({ id: Date.now(), message: source === 'manual' ? 'Платёж добавлен в историю' : 'Платёж учтён автоматически' })
  }

  function skipPayment(review: PendingReview) {
    setPendingReviews(prev => prev.filter(item => item.id !== review.id))
    setDeclineReview(null)
    setToast({ id: Date.now(), message: 'Платёж пропущен' })
  }

  function cancelSubscriptionFromReview(review: PendingReview) {
    setSubscriptions(prev => prev.map(item => item.id === review.subscriptionId ? { ...item, active: false } : item))
    setSubscriptionEvents(prev => [...prev, { id: `${review.subscriptionId}-cancel-${Date.now()}`, subscriptionId: review.subscriptionId, name: review.name, type: 'cancelled', date: localDateISO() }])
    setPendingReviews(prev => prev.filter(item => item.subscriptionId !== review.subscriptionId))
    setDeclineReview(null)
    setToast({ id: Date.now(), message: 'Подписка перенесена в неактивные' })
  }

  function escapeCalendarText(value: string) {
    return value
      .replace(/\\/g, '\\\\')
      .replace(/\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;')
  }

  function addSubscriptionToCalendar(item: Subscription) {
    const reminderDays: Record<string, number> = {
      'В день списания': 0,
      'За 1 день': 1,
      'За 3 дня': 3,
      'За 7 дней': 7,
    }
    const alarmDays = reminderDays[item.reminder]
    const date = item.date.replace(/-/g, '')
    const now = new Date()
    const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
    const title = `Списание ${item.name} — ${item.price.toLocaleString('ru-RU')} ₽`
    const recurrence = item.period === 'Еженедельно'
      ? 'RRULE:FREQ=WEEKLY;INTERVAL=1'
      : item.period === 'Ежегодно'
        ? 'RRULE:FREQ=YEARLY;INTERVAL=1'
        : 'RRULE:FREQ=MONTHLY;INTERVAL=1'
    const recurrenceLabel = item.period === 'Еженедельно'
      ? 'Повторяется каждую неделю'
      : item.period === 'Ежегодно'
        ? 'Повторяется каждый год'
        : 'Повторяется каждый месяц'
    const description = `Подписка: ${item.name}\nТариф: ${item.plan}\nСтоимость: ${item.price.toLocaleString('ru-RU')} ₽\n${recurrenceLabel}.\nПроверь подписку в SubScout.`
    const alarm = alarmDays === undefined
      ? ''
      : `BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:${escapeCalendarText(`Напоминание о списании: ${item.name}`)}\r\nTRIGGER:${alarmDays === 0 ? 'PT0M' : `-P${alarmDays}D`}\r\nEND:VALARM\r\n`

    const calendarContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//SubScout//Subscription Reminder//RU',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      `UID:subscout-${item.id}@subscout.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${date}T100000`,
      `DTEND:${date}T101500`,
      recurrence,
      `SUMMARY:${escapeCalendarText(title)}`,
      `DESCRIPTION:${escapeCalendarText(description)}`,
      alarm.trimEnd(),
      'END:VEVENT',
      'END:VCALENDAR',
    ].filter(Boolean).join('\r\n') + '\r\n'

    const blob = new Blob([calendarContent], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `SubScout-${item.name.replace(/[^a-z0-9а-яё-]/gi, '-')}.ics`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 3000)
  }

  function removeSubscription(id: number) {
    const removed = subscriptions.find(item => item.id === id)
    if (removed) setSubscriptionEvents(prev => [...prev, { id: `${id}-deleted-${Date.now()}`, subscriptionId: id, name: removed.name, type: 'cancelled', date: localDateISO() }])
    setSubscriptions(prev => prev.filter(item => item.id !== id))
    setPendingReviews(prev => prev.filter(item => item.subscriptionId !== id))
    setSelected(null)
    setConfirmDelete(false)
    setToast({ id: Date.now(), message: 'Подписка удалена' })
  }

  function updateSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    setSettings(prev => ({ ...prev, [key]: value }))
  }

  function exportSubscriptions() {
    const header = ['Название', 'Тариф', 'Стоимость', 'Периодичность', 'Категория', 'Следующее списание', 'Напоминание']
    const rows = subscriptions.map(item => [
      item.name, item.plan, String(item.price), item.period, item.category, item.date, item.reminder,
    ])
    const csv = [header, ...rows]
      .map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(';'))
      .join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'subscout-subscriptions.csv'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    setToast({ id: Date.now(), message: 'Экспорт подготовлен' })
  }

  function clearAllData() {
    setSubscriptions([])
    setPayments([])
    setPendingReviews([])
    setSubscriptionEvents([])
    setSubscriptionCategory('Все')
    setSubscriptionQuery('')
    setConfirmClearData(false)
    setToast({ id: Date.now(), message: 'Данные подписок удалены' })
  }

  function getSubscriptionCountLabel(count: number) {
    const lastTwo = count % 100
    const last = count % 10

    if (lastTwo >= 11 && lastTwo <= 14) return 'активных подписок'
    if (last === 1) return 'активная подписка'
    if (last >= 2 && last <= 4) return 'активные подписки'
    return 'активных подписок'
  }

  function subscriptionCard(item: Subscription) {
    return (
      <button
        className="subscription-row"
        key={item.id}
        onClick={() => setSelected(item)}
      >
        <div className="service-icon" style={{ backgroundColor: item.color }}>
          <ServiceIcon icon={item.icon} logoDomain={item.logoDomain} />
        </div>

        <div className="service-info">
          <strong>{item.name}</strong>
          <span>{item.plan} · {item.category}</span>
        </div>

        <div className="subscription-row-price">
          <strong className="service-price">
            {settings.showAmounts ? `${item.price.toLocaleString('ru-RU')} ₽` : '••••'}
          </strong>
          <span>{formatDate(item.date)}</span>
        </div>

        <ChevronRight className="row-chevron" size={18} />
      </button>
    )
  }

  return (
    <div className="app">
      {showOnboarding && (
        <div className="onboarding-overlay" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
          <div className="onboarding-card">
            <div className="onboarding-topline">
              <span className="onboarding-brand">SubScout<span>.</span></span>
              <button className="onboarding-skip" onClick={finishOnboarding}>Пропустить</button>
            </div>

            <div className="onboarding-progress" aria-label={`Шаг ${onboardingStep + 1} из 5`}>
              {[0, 1, 2, 3, 4].map(step => (
                <span key={step} className={step <= onboardingStep ? 'active' : ''} />
              ))}
            </div>

            <div className="onboarding-content" key={onboardingStep}>
              <div className="onboarding-illustration">
                {onboardingStep === 0 && <Wallet size={34} />}
                {onboardingStep === 1 && <Plus size={34} />}
                {onboardingStep === 2 && <ChartNoAxesColumnIncreasing size={34} />}
                {onboardingStep === 3 && <CalendarDays size={34} />}
                {onboardingStep === 4 && <Pencil size={34} />}
              </div>

              <p className="onboarding-eyebrow">ЗНАКОМСТВО С ПРИЛОЖЕНИЕМ</p>
              <h1 id="onboarding-title">
                {[
                  'Все подписки в одном месте',
                  'Добавляй подписки',
                  'Следи за расходами',
                  'Контролируй списания',
                  'Управляй подписками',
                ][onboardingStep]}
              </h1>
              <p className="onboarding-description">
                {[
                  'SubScout помогает учитывать регулярные платежи, видеть общую сумму расходов и держать подписки под контролем.',
                  'Найди сервис в каталоге или добавь свой. Укажи тариф, стоимость, периодичность и дату следующего списания.',
                  'В разделе «Аналитика» смотри расходы по категориям, историю платежей и прогноз регулярных затрат.',
                  'Проверяй ближайшие даты платежей в календаре и настрой напоминания при добавлении подписки.',
                  'Открывай карточку подписки, чтобы посмотреть детали, изменить тариф или стоимость, а также удалить ненужный сервис.',
                ][onboardingStep]}
              </p>

              <div className="onboarding-tip">
                <span className="onboarding-tip-icon">
                  {onboardingStep === 0 && <Wallet size={18} />}
                  {onboardingStep === 1 && <Plus size={18} />}
                  {onboardingStep === 2 && <ChartNoAxesColumnIncreasing size={18} />}
                  {onboardingStep === 3 && <Bell size={18} />}
                  {onboardingStep === 4 && <Trash2 size={18} />}
                </span>
                <span>
                  {[
                    'Начни с добавления первой подписки — главная страница заполнится автоматически.',
                    'Все добавленные сервисы появятся в разделе «Подписки» и на главной странице.',
                    'Суммы и графики будут формироваться на основе твоих подписок и отмеченных платежей.',
                    'Экспорт события в календарь доступен из карточки подписки.',
                    'Изменения сохраняются в этом браузере автоматически.',
                  ][onboardingStep]}
                </span>
              </div>
            </div>

            <div className="onboarding-footer">
              <button
                className="onboarding-back"
                onClick={() => setOnboardingStep(step => Math.max(0, step - 1))}
                disabled={onboardingStep === 0}
              >
                Назад
              </button>
              <span className="onboarding-step-count">{onboardingStep + 1} / 5</span>
              {onboardingStep < 4 ? (
                <button className="onboarding-next" onClick={() => setOnboardingStep(step => Math.min(4, step + 1))}>
                  Далее <ChevronRight size={17} />
                </button>
              ) : (
                <button className="onboarding-next" onClick={finishOnboarding}>
                  Всё понятно <CheckCircle2 size={17} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {showWhatsNew && !showOnboarding && (
        <div className="release-overlay" role="dialog" aria-modal="true" aria-labelledby="release-title">
          <div className="release-card">
            <div className="release-brand-mark"><img src="/brand/subscout-logo.png" alt="" /></div>
            <p className="release-eyebrow">ОБНОВЛЕНИЕ SUBSCOUT · ВЕРСИЯ {APP_VERSION}</p>
            <h2 id="release-title">{VERSION_HISTORY[0].title}</h2>
            <p className="release-date">{VERSION_HISTORY[0].date}</p>
            <ul className="release-changes">
              {VERSION_HISTORY[0].changes.map(change => <li key={change}>{change}</li>)}
            </ul>
            <button className="release-confirm" onClick={closeWhatsNew}>Всё понятно</button>
          </div>
        </div>
      )}

      {showVersionHistory && (
        <div className="release-overlay" role="dialog" aria-modal="true" aria-labelledby="history-title">
          <div className="release-card release-history-card">
            <div className="release-history-heading">
              <div><p className="release-eyebrow">SUBSCOUT</p><h2 id="history-title">История обновлений</h2></div>
              <button className="release-close" onClick={() => setShowVersionHistory(false)} aria-label="Закрыть историю обновлений"><X size={20}/></button>
            </div>
            <div className="release-history-list">
              {VERSION_HISTORY.map(release => (
                <article className="release-history-item" key={release.version}>
                  <div className="release-history-meta"><strong>Версия {release.version}</strong><span>{release.date}</span></div>
                  <h3>{release.title}</h3>
                  <ul>{release.changes.map(change => <li key={change}>{change}</li>)}</ul>
                </article>
              ))}
            </div>
            <button className="release-confirm release-history-done" onClick={() => setShowVersionHistory(false)}>Закрыть</button>
          </div>
        </div>
      )}

      <header className="topbar">
        <a
          className="logo"
          href="#"
          onClick={e => {
            e.preventDefault()
            setActiveTab('Главная')
          }}
        >
          <img className="brand-mark" src="/brand/subscout-logo.png" alt="" aria-hidden="true" />
          <span className="logo-wordmark">SubScout</span>
        </a>
      </header>

      <main className="dashboard">

        {activeTab === 'Главная' && (
          <>
            <section className="home-intro">
              <p className="eyebrow">ВАШ ФИНАНСОВЫЙ ОБЗОР</p>
            </section>

            <section className="expense-card home-finance-card" aria-label="Обзор расходов">
              <div className="home-finance-main">
                <p className="card-label">План списаний в этом месяце</p>
                <h2>{settings.showAmounts ? `${Math.round(total).toLocaleString('ru-RU')} ₽` : '••••'}</h2>
                <p className="home-finance-caption">Прогноз по {activeSubscriptions.length} активным подпискам</p>
              </div>
              <div className="home-finance-fact">
                <span>Потрачено на подписки в этом месяце</span>
                <strong>{settings.showAmounts ? `${Math.round(homeSpent).toLocaleString('ru-RU')} ₽` : '••••'}</strong>
              </div>
              <div className="home-finance-foot">
                {homeMonthChange !== null ? (
                  <p className={`home-trend ${homeMonthChange > 0 ? 'up' : homeMonthChange < 0 ? 'down' : ''}`}>
                    <TrendingUp size={16} aria-hidden="true" />
                    {homeMonthChange === 0 ? 'Без изменений' : `${Math.abs(homeMonthChange).toFixed(0)}% ${homeMonthChange > 0 ? 'выше' : 'ниже'}`}
                    <span> за {daysElapsed} дн. к {comparisonDay} дн. прошлого месяца</span>
                  </p>
                ) : <p className="home-trend-empty">Сравнение за первые {comparisonDay} дн. появится после платежей в обоих периодах</p>}
                <button className="home-analytics-link" onClick={() => setActiveTab('Аналитика')}>
                  Смотреть аналитику <ArrowRight size={16} />
                </button>
              </div>
            </section>

            <section className="content-section">
              <div className="section-title">
                <div>
                  <h3>Ближайшие списания</h3>
                  <p>Следующие по расписанию</p>
                </div>

                <button className="see-all" onClick={() => setActiveTab('Подписки')}>
                  См. все
                </button>
              </div>

              {upcomingSubscriptions.length ? <div className="subscription-list home-upcoming-list">
                {upcomingSubscriptions.map(item => (
                  <button
                    className="subscription-row home-upcoming-row"
                    key={item.id}
                    onClick={() => setSelected(item)}
                  >
                    <div className="service-icon" style={{ backgroundColor: item.color }}>
                      <ServiceIcon icon={item.icon} logoDomain={item.logoDomain} />
                    </div>

                    <div className="service-info">
                      <strong>{item.name}</strong>
                      <span className="home-next-date">Следующее списание · {formatDate(item.date)}</span>
                    </div>

                    <strong className="service-price">
                      {settings.showAmounts ? `${item.price.toLocaleString('ru-RU')} ₽` : '••••'}
                    </strong>

                    <ChevronRight className="row-chevron" size={18} />
                  </button>
                ))}
              </div> : <div className="home-empty-state">Ближайших списаний пока нет. Добавьте подписку, чтобы видеть платежи здесь.</div>}
            </section>

            <section className="content-section home-all-subscriptions">
              <div className="section-title">
                <div><h3>Мои подписки</h3><p>{activeSubscriptions.length} {getSubscriptionCountLabel(activeSubscriptions.length)}</p></div>
                <button className="see-all" onClick={() => setActiveTab('Подписки')}>Все подписки</button>
              </div>
              {activeSubscriptions.length ? <div className="subscription-list">
                {[...activeSubscriptions].sort((a, b) => dateToInput(a.date).localeCompare(dateToInput(b.date))).map(item => (
                  <button className="subscription-row" key={item.id} onClick={() => setSelected(item)}>
                    <div className="service-icon" style={{ backgroundColor: item.color }}>
                      <ServiceIcon icon={item.icon} logoDomain={item.logoDomain} />
                    </div>
                    <div className="service-info"><strong>{item.name}</strong><span>{item.plan || 'Мой тариф'}</span></div>
                    <strong className="service-price">{settings.showAmounts ? `${item.price.toLocaleString('ru-RU')} ₽` : '••••'}</strong>
                    <ChevronRight className="row-chevron" size={18} />
                  </button>
                ))}
              </div> : <div className="home-empty-state">Активных подписок пока нет. Добавьте подписку, чтобы она появилась в этом списке.</div>}
            </section>

            <button
              className="add-subscription floating-add-button"
              onClick={() => {
                setActiveTab('Поиск')
                setSearchQuery('')
                setActiveCategory('Все')
              }}
            >
              <Plus size={19} />
              Добавить подписку
            </button>
          </>
        )}

        {activeTab === 'Поиск' && (
          <section className="catalog-screen">
            <div className="welcome">
              <div>
                <p className="eyebrow">КАТАЛОГ СЕРВИСОВ</p>
                <h1>Найди свою подписку</h1>
              </div>
            </div>

            <div className="search-field">
              <Search size={20} />
              <input
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Поиск сервиса"
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')}>
                  <X size={18} />
                </button>
              )}
            </div>

            <div className="category-list">
              {['Все', ...categories].map(item => (
                <button
                  key={item}
                  className={activeCategory === item ? 'category-chip selected' : 'category-chip'}
                  onClick={() => setActiveCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>

            {!searchQuery && activeCategory === 'Все' && (
              <>
                <div className="section-title">
                  <div>
                    <h3>Популярные сервисы</h3>
                    <p>Самые востребованные подписки</p>
                  </div>
                </div>

                <div className="popular-grid">
                  {catalog
                    .filter(service => featuredCatalogNames.includes(service.name))
                    .sort((a, b) => featuredCatalogNames.indexOf(a.name) - featuredCatalogNames.indexOf(b.name))
                    .map(service => (
                    <button
                      className="popular-card"
                      key={service.name}
                      onClick={() => openAddForm(service.name, service.category)}
                    >
                      <span className="popular-card-icon">
                        <ServiceIcon icon={service.icon} logoDomain={service.logoDomain} />
                      </span>
                      <strong>{service.name}</strong>
                      <Plus size={17} />
                    </button>
                  ))}
                </div>
              </>
            )}

            <div className="section-title catalog-heading">
              <div>
                <h3>Все сервисы</h3>
                <p>Выбери нужную подписку</p>
              </div>
            </div>

            <div className="subscription-list">
              {filteredCatalog.map(service => (
                <button
                  className="subscription-row"
                  key={service.name}
                  onClick={() => openAddForm(service.name, service.category)}
                >
                  <div
                    className="service-icon catalog-service-icon"
                    style={{ backgroundColor: service.color }}
                  >
                    <ServiceIcon icon={service.icon} logoDomain={service.logoDomain} />
                  </div>

                  <div className="service-info">
                    <strong>{service.name}</strong>
                    <span>{service.category}</span>
                  </div>

                  <Plus className="row-chevron" size={20} />
                </button>
              ))}

              {filteredCatalog.length === 0 && (
                <div className="empty-search">
                  <Search size={30} />
                  <strong>Сервис не найден</strong>
                  <span>Попробуй изменить запрос или добавь свой сервис.</span>
                </div>
              )}
            </div>

            <button
              className="add-subscription custom-service-button"
              onClick={() => openAddForm(searchQuery)}
            >
              <Plus size={19} />
              Добавить свой сервис
            </button>
          </section>
        )}

        {activeTab === 'Подписки' && (
          <section className="subscriptions-screen">
            <div className="welcome">
              <div>
                <p className="eyebrow">ТВОИ СЕРВИСЫ</p>
                <h1>Мои подписки</h1>
                <p className="welcome-caption">Все твои активные подписки в одном месте</p>
              </div>
            </div>
            <div className="section-title subscriptions-heading">
              <div>
                <h3>{subscriptionView === 'list' ? 'Список подписок' : 'Календарь списаний'}</h3>
                <p>{subscriptionView === 'list' ? `${filteredSubscriptions.length} из ${activeSubscriptions.length} сервисов` : 'Предстоящие платежи по датам'}</p>
              </div>
              <div className="subscription-view-toggle" role="group" aria-label="Режим просмотра подписок">
                <button className={subscriptionView === 'list' ? 'selected' : ''} onClick={() => setSubscriptionView('list')} aria-pressed={subscriptionView === 'list'}>
                  <SlidersHorizontal size={17} /><span>Список</span>
                </button>
                <button className={subscriptionView === 'calendar' ? 'selected' : ''} onClick={() => setSubscriptionView('calendar')} aria-pressed={subscriptionView === 'calendar'}>
                  <CalendarDays size={17} /><span>Календарь</span>
                </button>
              </div>
            </div>
            {subscriptionView === 'list' ? (
              <>
                <div className="search-field">
                  <Search size={20} />
                  <input value={subscriptionQuery} onChange={e => setSubscriptionQuery(e.target.value)} placeholder="Поиск по подпискам" />
                  {subscriptionQuery && <button onClick={() => setSubscriptionQuery('')} aria-label="Очистить поиск"><X size={18} /></button>}
                </div>
                <div className="subscription-list-tools">
                  <div className="category-list subscription-category-list">
                    {availableCategories.map(item => (
                      <button key={item} className={subscriptionCategory === item ? 'category-chip selected' : 'category-chip'} onClick={() => setSubscriptionCategory(item)}>{item}</button>
                    ))}
                  </div>
                  <button className={`filter-button ${showFilters ? 'filter-active' : ''}`} onClick={() => setShowFilters(prev => !prev)} aria-label="Настройки сортировки" aria-expanded={showFilters}>
                    <SlidersHorizontal size={18} />
                  </button>
                </div>
                {showFilters && <div className="filter-panel"><label>Сортировка<select value={sortBy} onChange={e => setSortBy(e.target.value)}><option value="date">По дате списания</option><option value="name">По названию</option><option value="price">По стоимости</option></select></label></div>}
                {filteredSubscriptions.length > 0 ? (
                  <div className="subscription-list">{filteredSubscriptions.map(subscriptionCard)}</div>
                ) : (
                  <div className="empty-search">
                    <CalendarDays size={30} />
                    <strong>{activeSubscriptions.length === 0 ? 'У тебя пока нет подписок' : 'Ничего не найдено'}</strong>
                    <span>{activeSubscriptions.length === 0 ? 'Добавь первый сервис, чтобы начать вести учёт.' : 'Попробуй изменить поисковый запрос или категорию.'}</span>
                  </div>
                )}
              </>
            ) : (
              <div className="subscription-calendar">
                <div className="calendar-month-heading">
                  <div><span>ПЛАТЕЖИ ПО МЕСЯЦАМ</span><h3>{calendarMonthTitle}</h3></div>
                  <div className="calendar-month-controls">
                    <button onClick={() => { const [y,m] = calendarMonth.split('-').map(Number); const d = new Date(y,m-2,1); setCalendarMonth(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')); setSelectedCalendarDate('') }} aria-label="Предыдущий месяц"><ChevronLeft size={18}/></button>
                    <button onClick={() => { const [y,m] = calendarMonth.split('-').map(Number); const d = new Date(y,m,1); setCalendarMonth(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')); setSelectedCalendarDate('') }} aria-label="Следующий месяц"><ChevronRight size={18}/></button>
                  </div>
                </div>
                <div className="calendar-weekdays" aria-hidden="true">{['ПН','ВТ','СР','ЧТ','ПТ','СБ','ВС'].map(day => <span key={day}>{day}</span>)}</div>
                <div className="calendar-grid">
                  {calendarCells.map((date,index) => {
                    if (!date) return <span className="calendar-empty-cell" key={`empty-${index}`} />
                    const daySubscriptions = calendarPayments[date] || []
                    const isToday = date === todayKey
                    const isSelected = date === selectedCalendarDate
                    return (
                      <button key={date} className={`calendar-day ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''} ${daySubscriptions.length ? 'has-payments' : ''}`} onClick={() => setSelectedCalendarDate(current => current === date ? '' : date)} aria-pressed={isSelected} aria-label={`${calendarDateLabel(date)}${daySubscriptions.length ? `, списаний: ${daySubscriptions.length}` : ', списаний нет'}`}>
                        <span>{Number(date.slice(-2))}</span>{daySubscriptions.length > 0 && <i />}
                      </button>
                    )
                  })}
                </div>
                <div className="calendar-legend"><span><i /> День с запланированными списаниями</span><span><b /> Сегодня</span></div>
                {selectedCalendarDate && (
                  <div className="calendar-day-details">
                    <div className="calendar-day-details-heading">
                      <div><span>ВЫБРАННАЯ ДАТА</span><h4>{calendarDateLabel(selectedCalendarDate)}</h4></div>
                      <button onClick={() => setSelectedCalendarDate('')} aria-label="Закрыть детали даты"><X size={18}/></button>
                    </div>
                    {selectedDaySubscriptions.length > 0 ? (
                      <>
                        <div className="calendar-payment-list">
                          {selectedDaySubscriptions.map(item => (
                            <button className="calendar-payment-row" key={item.id} onClick={() => setSelected(item)}>
                              <span className="service-icon" style={{ backgroundColor: item.color }}><ServiceIcon icon={item.icon} logoDomain={item.logoDomain} /></span>
                              <span className="calendar-payment-copy"><strong>{item.name}</strong><small>{item.plan || item.category}</small></span>
                              <strong>{settings.showAmounts ? `${item.price.toLocaleString('ru-RU')} ₽` : '••••'}</strong><ChevronRight size={16}/>
                            </button>
                          ))}
                        </div>
                        <div className="calendar-day-total"><span>Всего за день</span><strong>{settings.showAmounts ? `${selectedDayTotal.toLocaleString('ru-RU')} ₽` : '••••'}</strong></div>
                      </>
                    ) : <p className="calendar-no-payments">На эту дату списаний не запланировано.</p>}
                  </div>
                )}
              </div>
            )}
            <button className="add-subscription floating-add-button" onClick={() => setActiveTab('Поиск')}><Plus size={19}/>Добавить подписку</button>
          </section>
        )}

        {activeTab === 'Аналитика' && (
          <section className="analytics-screen">
            <div className="welcome">
              <div>
                <p className="eyebrow">ТВОИ РАСХОДЫ</p>
                <h1>Аналитика</h1>
                <p className="welcome-caption">Плановые расходы и история платежей</p>
              </div>
            </div>

            <label className="analytics-month-picker">
              <span>Период аналитики</span>
              <input type="month" value={analyticsMonth} onChange={e => setAnalyticsMonth(e.target.value)} />
            </label>

            <div className="analytics-metric-grid">
              <section className="expense-card analytics-metric-card">
                <p className="card-label">Потрачено за {monthLabel(analyticsMonth)}</p>
                <h2>{settings.showAmounts ? `${Math.round(spentThisMonth).toLocaleString('ru-RU')} ₽` : '••••'}</h2>
                <span>{selectedMonthPayments.length} платежей</span>
              </section>
              <section className="analytics-card analytics-metric-card">
                <p className="card-label">Расчётные расходы в месяц</p>
                <h2>{settings.showAmounts ? `${Math.round(total).toLocaleString('ru-RU')} ₽` : '••••'}</h2>
                <span>{activeSubscriptions.length} активных подписок</span>
              </section>
            </div>

            <section className="analytics-card analytics-insight-card">
              <div className="section-title analytics-card-title">
                <div><h3>Сравнение с предыдущим месяцем</h3><p>{monthLabel(previousMonth)}</p></div>
                <TrendingUp size={21} />
              </div>
              {monthChange === null ? (
                <p className="analytics-muted">Недостаточно данных для сравнения с предыдущим месяцем.</p>
              ) : (
                <div className="analytics-comparison">
                  <strong className={monthChange > 0 ? 'comparison-up' : monthChange < 0 ? 'comparison-down' : ''}>
                    {monthChange > 0 ? '+' : ''}{monthChange.toFixed(1).replace('.', ',')}%
                  </strong>
                  <span>{settings.showAmounts ? `${Math.round(spentPreviousMonth).toLocaleString('ru-RU')} ₽ → ${Math.round(spentThisMonth).toLocaleString('ru-RU')} ₽` : '•••• → ••••'}</span>
                </div>
              )}
              <div className="analytics-mini-stats">
                <div><span>Новых подписок</span><strong>{newSubscriptionsThisMonth}</strong></div>
                <div><span>Платежей</span><strong>{selectedMonthPayments.length}</strong></div>
              </div>
            </section>

            <section className="analytics-card">
              <div className="section-title analytics-card-title">
                <div><h3>Фактические платежи</h3><p>Учтённые платежи за выбранный месяц</p></div>
                <Wallet size={20} />
              </div>
              {selectedMonthPayments.length ? (
                <div className="payment-history-list">
                  {[...selectedMonthPayments].sort((a, b) => b.date.localeCompare(a.date)).map(payment => (
                    <div className="payment-history-row" key={payment.id}>
                      <div className="payment-history-icon"><History size={17} /></div>
                      <div className="payment-history-copy"><strong>{payment.name}</strong><span>{formatDate(payment.date)} · {payment.source === 'automatic' ? 'Учтено автоматически' : 'Подтверждено'}</span></div>
                      <strong>{settings.showAmounts ? `${payment.amount.toLocaleString('ru-RU')} ₽` : '••••'}</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="analytics-empty"><Wallet size={28}/><strong>Платежей за этот месяц пока нет</strong><span>Подтверждай продления подписок, и они появятся здесь.</span></div>
              )}
            </section>

            <section className="analytics-card">
              <div className="section-title analytics-card-title"><div><h3>Расходы по категориям</h3><p>Фактические платежи за выбранный месяц</p></div></div>
              {paymentCategoryExpenses.length ? (
                <div className="category-expense-list">
                  {paymentCategoryExpenses.map((item, index) => (
                    <div className="category-expense-row" key={item.name}>
                      <span className="category-expense-dot" style={{ backgroundColor: chartColors[index % chartColors.length] }} />
                      <span className="category-expense-name">{item.name}</span>
                      <strong>{settings.showAmounts ? `${Math.round(item.amount).toLocaleString('ru-RU')} ₽` : '••••'}</strong>
                      <span className="category-expense-percent">{spentThisMonth ? Math.round(item.amount / spentThisMonth * 100) : 0}%</span>
                    </div>
                  ))}
                </div>
              ) : <p className="analytics-muted">Категорийные расходы появятся после первых платежей.</p>}
            </section>

            <section className="expense-card analytics-total-card">
              <p className="card-label">Прогноз расходов на год</p>
              <h2>{settings.showAmounts ? `${Math.round(total * 12).toLocaleString('ru-RU')} ₽` : '••••'}</h2>
              <p className="analytics-muted">Расчёт основан на текущих активных подписках и их периодичности. Это прогноз, а не гарантированная сумма списаний.</p>
            </section>
            <p className="analytics-disclaimer">История платежей включает подтверждённые пользователем и автоматически учтённые продления. Автоматический учёт не подтверждает фактическое списание банком.</p>
          </section>
        )}

        {activeTab === 'Настройки' && (
          <section className="settings-screen">
            <div className="welcome">
              <div>
                <p className="eyebrow">ПАРАМЕТРЫ ПРИЛОЖЕНИЯ</p>
                <h1>Настройки</h1>
                <p className="welcome-caption">Управляй работой SubScout</p>
              </div>
            </div>

            <section className="settings-group">
              <div className="settings-group-heading">
                <BellRing size={18} />
                <h3>Уведомления</h3>
              </div>
              <div className="settings-row">
                <div className="settings-row-copy">
                  <strong>Напоминания о списаниях</strong>
                  <span>Настройка значения по умолчанию для новых подписок</span>
                </div>
                <input
                  className="settings-switch"
                  type="checkbox"
                  checked={settings.remindersEnabled}
                  onChange={e => updateSetting('remindersEnabled', e.target.checked)}
                  aria-label="Включить напоминания по умолчанию"
                />
              </div>
              <label className={`settings-select-row ${!settings.remindersEnabled ? 'settings-disabled' : ''}`}>
                <span>Напоминать заранее</span>
                <select
                  value={settings.defaultReminder}
                  disabled={!settings.remindersEnabled}
                  onChange={e => updateSetting('defaultReminder', e.target.value)}
                >
                  <option>В день списания</option>
                  <option>За 1 день</option>
                  <option>За 3 дня</option>
                  <option>За 7 дней</option>
                </select>
              </label>
              <p className="settings-note">Эти параметры подставляются при добавлении новой подписки. После сохранения можно будет создать напоминание в календаре iPhone.</p>
            </section>

            <section className="settings-group">
              <div className="settings-group-heading">
                <SlidersHorizontal size={18} />
                <h3>Основные настройки</h3>
              </div>
              <div className="settings-row">
                <div className="settings-row-copy">
                  <strong>Валюта</strong>
                  <span>Валюта отображения стоимости</span>
                </div>
                <span className="settings-value">Российский рубль (₽)</span>
              </div>
              <div className="settings-row">
                <div className="settings-row-copy">
                  <strong>Показывать суммы</strong>
                  <span>Отображать стоимость подписок в интерфейсе</span>
                </div>
                <input
                  className="settings-switch"
                  type="checkbox"
                  checked={settings.showAmounts}
                  onChange={e => updateSetting('showAmounts', e.target.checked)}
                  aria-label="Показывать суммы"
                />
              </div>
              <p className="settings-note">Сейчас доступна только светлая тема и отображение в рублях.</p>
            </section>

            <section className="settings-group">
              <div className="settings-group-heading">
                <Database size={18} />
                <h3>Управление данными</h3>
              </div>
              <button className="settings-action-row" onClick={exportSubscriptions}>
                <span><Download size={18} /><span><strong>Экспорт подписок</strong><small>Скачать список в формате CSV</small></span></span>
                <ChevronRight size={18} />
              </button>
              <button className="settings-action-row settings-danger-row" onClick={() => setConfirmClearData(true)}>
                <span><Trash2 size={18} /><span><strong>Удалить все подписки</strong><small>Очистить сохранённый список</small></span></span>
                <ChevronRight size={18} />
              </button>
            </section>

            <section className="settings-group about-group">
              <div className="settings-group-heading">
                <Info size={18} />
                <h3>О приложении</h3>
              </div>
              <div className="settings-row">
                <div className="settings-row-copy"><strong>SubScout</strong><span>Менеджер подписок</span></div>
                <span className="settings-value">Версия {APP_VERSION}</span>
              </div>
              <button className="settings-action-row" onClick={() => setShowVersionHistory(true)}>
                <span><History size={18} /><span><strong>История обновлений</strong><small>Новые функции и улучшения приложения</small></span></span>
                <ChevronRight size={18} />
              </button>
            </section>
          </section>
        )}

        {activeTab !== 'Главная' &&
          activeTab !== 'Поиск' &&
          activeTab !== 'Подписки' &&
          activeTab !== 'Аналитика' &&
          activeTab !== 'Настройки' && (
            <section className="welcome">
              <div>
                <p className="eyebrow">SUBSCOUT</p>
                <h1>{activeTab}</h1>
                <p className="welcome-caption">Этот раздел скоро появится.</p>
              </div>
            </section>
          )}
      </main>

      <nav className="bottom-navigation">
        {[
          { label: 'Главная', icon: Home },
          { label: 'Поиск', icon: Search },
          { label: 'Подписки', icon: CalendarDays },
          { label: 'Настройки', icon: Settings },
        ].map(({ label, icon: Icon }) => (
          <button
            key={label}
            className={`nav-item ${activeTab === label ? 'active' : ''}`}
            onClick={() => setActiveTab(label)}
          >
            <Icon size={21} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {pendingReviews.length > 0 && !reviewDismissed && !adding && !selected && !addedSubscription && !declineReview && (
        <div className="payment-review-overlay" role="presentation">
          <div className="payment-review-card" role="dialog" aria-modal="true" aria-labelledby="payment-review-title">
            <div className="payment-review-icon"><Clock3 size={25} /></div>
            <p className="eyebrow">ПРОВЕРКА ПЛАТЕЖЕЙ</p>
            <h2 id="payment-review-title">{pendingReviews[0].status === 'missed' ? 'Пропущенные списания' : 'Сегодня дата списания'}</h2>
            <p className="payment-review-intro">{pendingReviews[0].status === 'missed' ? `Мы нашли ${pendingReviews.length} неразобранных списаний. Проверь каждое из них.` : 'Подписка продлилась? Подтверди оплату, чтобы добавить её в историю расходов.'}</p>
            <div className="payment-review-list">
              {pendingReviews.slice(0, 5).map(review => (
                <div className="payment-review-row" key={review.id}>
                  <div><strong>{review.name}</strong><span>{formatDate(review.dueDate)} · {review.status === 'missed' ? 'Пропущено' : 'Сегодня'}</span></div>
                  <strong>{settings.showAmounts ? `${review.amount.toLocaleString('ru-RU')} ₽` : '••••'}</strong>
                  <div className="payment-review-actions">
                    <button className="payment-confirm-button" onClick={() => confirmPayment(review)}><CheckCircle2 size={16}/> Оплатил</button>
                    <button className="payment-skip-button" onClick={() => setDeclineReview(review)}>Не продлевал</button>
                  </div>
                </div>
              ))}
            </div>
            {pendingReviews.length > 5 && <p className="analytics-muted">И ещё {pendingReviews.length - 5} списаний — они будут показаны после обработки текущих.</p>}
            <button className="payment-review-later" onClick={() => setReviewDismissed(true)}>Разобраться позже</button>
          </div>
        </div>
      )}

      {declineReview && (
        <div className="payment-review-overlay" role="presentation">
          <div className="payment-review-card" role="dialog" aria-modal="true" aria-labelledby="decline-review-title">
            <div className="payment-review-icon muted"><X size={24}/></div>
            <h2 id="decline-review-title">Не продлевал подписку?</h2>
            <p className="payment-review-intro">Что сделать с «{declineReview.name}»?</p>
            <button className="payment-cancel-subscription" onClick={() => cancelSubscriptionFromReview(declineReview)}>Отменить подписку</button>
            <button className="payment-skip-button wide" onClick={() => skipPayment(declineReview)}>Только пропустить этот платёж</button>
            <button className="payment-review-later" onClick={() => setDeclineReview(null)}>Назад</button>
          </div>
        </div>
      )}

      {addedSubscription && (
        <div className="added-success-overlay" onClick={() => setAddedSubscription(null)} role="presentation">
          <div
            className="added-success-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="added-success-title"
            onClick={e => e.stopPropagation()}
          >
            <div className="added-success-icon"><CheckCircle2 size={28} /></div>
            <h2 id="added-success-title">Подписка добавлена</h2>
            <p className="added-success-service">{addedSubscription.name} · {addedSubscription.price.toLocaleString('ru-RU')} ₽</p>
            <div className="added-success-reminder">
              <div className="added-success-reminder-heading">
                <CalendarDays size={18} />
                <strong>Следующее списание</strong>
              </div>
              <strong className="added-success-date">{formatDate(addedSubscription.date)}</strong>
              <span>
                {addedSubscription.reminder === 'Не напоминать'
                  ? 'Событие добавится без предупреждения'
                  : `Предупреждение: ${addedSubscription.reminder.toLowerCase()}`}
              </span>
            </div>
            <button
              className="add-subscription calendar-add-button"
              onClick={() => addSubscriptionToCalendar(addedSubscription)}
            >
              <CalendarPlus size={19} />
              Добавить в календарь
            </button>
            <p className="added-success-hint">Открой скачанный файл и подтверди добавление события в календарь iPhone.</p>
            <button className="added-success-skip" onClick={() => setAddedSubscription(null)}>
              Пока не нужно
            </button>
          </div>
        </div>
      )}

      {(selected || adding) && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                {adding
                  ? editing ? 'Редактировать подписку' : 'Новая подписка'
                  : selected?.name}
              </h3>
              <button className="modal-close" onClick={closeModal}>
                <X size={20} />
              </button>
            </div>

            {adding ? (
              <div className="modal-form">
                <div className="form-service-preview">
                  <span
                    className="form-preview-icon"
                    style={{
                      backgroundColor:
                        catalog.find(item => item.name === name)?.color || '#d7f0e1'
                    }}
                  >
                    {catalog.find(item => item.name.toLowerCase() === name.trim().toLowerCase())
                      ? <ServiceIcon
                          icon={catalog.find(item => item.name.toLowerCase() === name.trim().toLowerCase())!.icon}
                          logoDomain={catalog.find(item => item.name.toLowerCase() === name.trim().toLowerCase())!.logoDomain}
                        />
                      : <Plus size={22} />}
                  </span>
                  <div>
                    <strong>{name || 'Новая подписка'}</strong>
                    <span>Настрой параметры подписки</span>
                  </div>
                </div>

                <label>
                  Название сервиса
                  <input
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Например, Netflix"
                  />
                </label>

                {!catalog.some(item => item.name.toLowerCase() === name.trim().toLowerCase()) && (
                  <label>
                    Категория сервиса
                    <select
                      value={category}
                      onChange={e => setCategory(e.target.value as Category)}
                    >
                      {categories.map(item => <option key={item}>{item}</option>)}
                    </select>
                  </label>
                )}

                <label>
                  Название тарифа
                  <input
                    value={plan}
                    onChange={e => setPlan(e.target.value)}
                    placeholder="Например, Премиум"
                  />
                </label>

                <label>
                  Стоимость (₽)
                  <input
                    type="number"
                    min="1"
                    value={price}
                    onChange={e => setPrice(e.target.value)}
                    placeholder="Например, 399"
                  />
                </label>

                <label>
                  Периодичность оплаты
                  <select value={period} onChange={e => setPeriod(e.target.value)}>
                    <option>Ежемесячно</option>
                    <option>Ежегодно</option>
                    <option>Еженедельно</option>
                  </select>
                </label>

                <label>
                  Дата следующего списания
                  <input
                    type="date"
                    value={paymentDate}
                    onChange={e => setPaymentDate(e.target.value)}
                  />
                </label>

                <label>
                  Напоминание о списании
                  <select value={reminder} onChange={e => setReminder(e.target.value)}>
                    <option>Не напоминать</option>
                    <option>В день списания</option>
                    <option>За 1 день</option>
                    <option>За 3 дня</option>
                    <option>За 7 дней</option>
                  </select>
                </label>

                <button
                  className="add-subscription"
                  onClick={saveSubscription}
                  disabled={!name.trim() || !price || Number(price) <= 0 || !paymentDate}
                >
                  {editing ? <Pencil size={18} /> : <Plus size={18} />}
                  {editing ? 'Сохранить изменения' : 'Добавить подписку'}
                </button>
              </div>
            ) : selected && (
              <div className="subscription-details">
                <div
                  className="service-icon detail-icon"
                  style={{ backgroundColor: selected.color }}
                >
                  <ServiceIcon icon={selected.icon} logoDomain={selected.logoDomain} />
                </div>

                <p>{selected.category}</p>
                <p>{selected.plan}</p>
                {selected.active === false && <p className="inactive-subscription-label">Неактивная подписка</p>}

                <h2>
                  {settings.showAmounts ? `${selected.price.toLocaleString('ru-RU')} ₽` : '••••'}
                  <span>
                    {' / '}
                    {selected.period === 'Ежегодно'
                      ? 'год'
                      : selected.period === 'Еженедельно' ? 'неделю' : 'месяц'}
                  </span>
                </h2>

                <p>Следующее списание: {formatDate(selected.date)}</p>
                <p>Напоминание: {selected.reminder}</p>

                <button
                  className="add-subscription edit-subscription-button"
                  onClick={() => openEditForm(selected)}
                >
                  <Pencil size={17} />
                  Редактировать
                </button>

                <button
                  className="add-subscription detail-calendar-button"
                  onClick={() => addSubscriptionToCalendar(selected)}
                >
                  <CalendarPlus size={17} />
                  Добавить напоминание в календарь
                </button>

                <button
                  className="add-subscription delete-subscription-button"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 size={17} />
                  Удалить подписку
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {confirmDelete && selected && !adding && (
        <div
          className="confirm-overlay"
          onClick={() => setConfirmDelete(false)}
          role="presentation"
        >
          <div
            className="confirm-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-title"
            onClick={e => e.stopPropagation()}
          >
            <div className="confirm-icon">
              <Trash2 size={22} />
            </div>
            <h3 id="confirm-delete-title">Удалить подписку?</h3>
            <p>Подписка «{selected.name}» будет удалена. Это действие нельзя отменить.</p>
            <div className="confirm-actions">
              <button
                className="confirm-cancel"
                onClick={() => setConfirmDelete(false)}
              >
                Отмена
              </button>
              <button
                className="confirm-delete"
                onClick={() => removeSubscription(selected.id)}
              >
                Удалить
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmClearData && (
        <div className="confirm-overlay" onClick={() => setConfirmClearData(false)} role="presentation">
          <div className="confirm-card" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <div className="confirm-icon"><Trash2 size={22} /></div>
            <h3>Удалить все подписки?</h3>
            <p>Будут удалены подписки, история платежей и события. Настройки приложения останутся без изменений.</p>
            <div className="confirm-actions">
              <button className="confirm-cancel" onClick={() => setConfirmClearData(false)}>Отмена</button>
              <button className="confirm-delete" onClick={clearAllData}>Удалить</button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast-container" aria-live="polite" aria-atomic="true">
          <div key={toast.id} className="toast-message">
            <CheckCircle2 size={18} />
            {toast.message}
          </div>
        </div>
      )}
    </div>
  )
}

export default App
