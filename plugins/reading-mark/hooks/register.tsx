import { atom, read, update } from 'claude-code'
import type { Register, EngineInterface } from 'claude-code'

import type { Marks, MenuState } from '../types'

const DEFAULT_RECENT = ['#b9a7ef', '#86cfae', '#f2a983']
const RECENT_KEY = 'recent-colors'
const DARK = '#1f1e1c'

const marks = atom({ plugin: 'reading-mark', key: 'marks' } as const, { byId: {}, byText: {} } as Marks, { shape: 'marks-1' })
const recent = atom({ plugin: 'reading-mark', key: 'recent' } as const, DEFAULT_RECENT, { shape: 'recent-1' })
const menu = atom({ plugin: 'reading-mark', key: 'menu' } as const, { open: null, palette: false } as MenuState)

// Paleta: 12 odcieni x 5 jasności = 60 kolorów.
function hsl(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => {
    const k = (n + h / 30) % 12
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(c * 255).toString(16).padStart(2, '0')
  }
  return `#${f(0)}${f(8)}${f(4)}`
}
const HUES = [0, 25, 45, 60, 90, 140, 170, 195, 215, 250, 280, 320]
const LIGHTS = [0.88, 0.78, 0.68, 0.56, 0.44]
const PALETTE: string[][] = LIGHTS.map(l => HUES.map(h => hsl(h, 0.7, l)))

function hashText(t: string): string {
  const s = t.trim()
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return `${s.length}:${(h >>> 0).toString(36)}`
}

function tint(hex: string, surface: string): string {
  if (surface !== 'terminal') return `${hex}55`
  // Terminal nie zna przezroczystości: przyciemniamy kolor.
  const n = parseInt(hex.slice(1), 16)
  const mix = (c: number) => Math.round(c * 0.35).toString(16).padStart(2, '0')
  return `#${mix((n >> 16) & 255)}${mix((n >> 8) & 255)}${mix(n & 255)}`
}

type Row = { role: 'user' | 'assistant'; text: string; uuid?: string; toolResults?: unknown[] }

const isPersonPrompt = (r: Row) => r.role === 'user' && !(r.toolResults && r.toolResults.length) && r.text.trim() !== ''
const isClaudeText = (r: Row) => r.role === 'assistant' && r.text.trim() !== ''

async function paint($: EngineInterface, requestId: string, text: string, color: string) {
  const got = await $.session.messages({ last: 4096 })
  const rows: Row[] = 'deny' in got ? [] : (got as Row[])
  const key = hashText(text)
  let idx = rows.findIndex(r => r.uuid === requestId)
  if (idx < 0) {
    for (let i = rows.length - 1; i >= 0; i--) { const r = rows[i]!; if (isClaudeText(r) && hashText(r.text) === key) { idx = i; break } }
  }
  await update($, marks, m => {
    const byId = { ...m.byId }
    const byText = { ...m.byText }
    const markOf = (r: Row) => (r.uuid && byId[r.uuid]) || byText[hashText(r.text)]
    const set = (r: Row, c: string | null) => {
      if (c) { if (r.uuid) byId[r.uuid] = c; byText[hashText(r.text)] = c }
      else { if (r.uuid) delete byId[r.uuid]; delete byText[hashText(r.text)] }
    }
    if (idx < 0) {
      // Nie znaleziono wiadomości w historii: zaznacz tylko ją.
      const cur = byId[requestId] || byText[key]
      if (cur === color) { delete byId[requestId]; delete byText[key] } else { byId[requestId] = color; byText[key] = color }
      return { byId, byText }
    }
    const target = rows[idx]!
    const removing = markOf(target) === color
    for (let i = idx; i >= 0; i--) {
      const r = rows[i]!
      if (isPersonPrompt(r)) break
      if (!isClaudeText(r)) continue
      const cur = markOf(r)
      if (removing) {
        if (cur !== color) break
        set(r, null)
      } else {
        if (i !== idx && cur && cur !== color) break
        set(r, color)
      }
    }
    if (requestId !== target.uuid) { if (removing) delete byId[requestId]; else byId[requestId] = color }
    return { byId, byText }
  }, { lasts: 'transcript' })
  const after = await read($, marks)
  if (after.byId[requestId] || after.byText[key]) {
    await update($, recent, list => [color, ...list.filter(c => c !== color)].slice(0, 3))
    void $.store.set(RECENT_KEY, await read($, recent))
  }
  await update($, menu, () => ({ open: null, palette: false }))
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'tu', description: 'Wstawia dwie poziome kreski: tu skończyłem czytać', immediate: true })
    const stored = await $.store.get(RECENT_KEY)
    if (Array.isArray(stored) && stored.every(c => typeof c === 'string')) {
      await update($, recent, () => (stored as string[]).slice(0, 3))
    }
    return next(e)
  })

  on('command.run', { command: 'tu' }, async () => {
    const line = '\u2501'.repeat(24)
    return { text: `${line}\n${line}` }
  })

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    const row = await next(e)
    const { Box, Text, Button } = $.ui.resolve(e)
    const m = await read($, marks)
    const ui = await read($, menu)
    const id = e.requestId
    const text = e.props.text
    const current = m.byId[id] || m.byText[hashText(text)]
    const isOpen = ui.open === id

    const toggle = () => update($, menu, s => ({ open: s.open === id ? null : id, palette: false }))
    const pick = (c: string) => () => paint($, id, text, c)

    const square = (c: string, k: string) => {
      const btn = (
        <Button key={`rm-${k}-${id}`} plain label={c === current ? 'Odznacz' : 'Kolor'} onPress={pick(c)}>
          <Text size="title" backgroundColor={c}>{' '}</Text>
        </Button>
      )
      return c === current
        ? <Box borderStyle="round" borderColor="#ffffff">{btn}</Box>
        : <Box borderStyle="round" borderColor={DARK}>{btn}</Box>
    }

    let popover = null
    if (isOpen && !ui.palette) {
      const rec = await read($, recent)
      popover = (
        <Box alignSelf="flex-end" flexDirection="row" gap="xs" padding="xs" backgroundColor={DARK}>
          {rec.map((c, i) => square(c, `r${i}`))}
          <Box borderStyle="round" borderColor={DARK}>
            <Button key={`rm-rainbow-${id}`} plain label="Nowy kolor" onPress={() => update($, menu, s => ({ ...s, palette: true }))}>
              <Text size="title" backgroundColor="#f2a983">{' '}</Text>
              <Text size="title" backgroundColor="#e3cc5f">{' '}</Text>
              <Text size="title" backgroundColor="#86cfae">{' '}</Text>
              <Text size="title" backgroundColor="#b9a7ef">{' '}</Text>
            </Button>
          </Box>
        </Box>
      )
    } else if (isOpen) {
      popover = (
        <Box alignSelf="flex-end" flexDirection="column" padding="xs" backgroundColor={DARK}>
          {PALETTE.map((line, li) => (
            <Box flexDirection="row">{line.map((c, ci) => square(c, `p${li}-${ci}`))}</Box>
          ))}
        </Box>
      )
    }

    return (
      <Box flexDirection="column" backgroundColor={current ? tint(current, e.surface) : undefined}>
        {row}
        <Box flexDirection="row" justifyContent="flex-end">
          <Button key={`rm-open-${id}`} plain dimColor={!current} label="Zakładka czytania" onPress={toggle}>
            <Text size="caption" color={current ?? '#9a968c'}>{current ? '■' : '□'}</Text>
          </Button>
        </Box>
        {popover}
      </Box>
    )
  })
}
