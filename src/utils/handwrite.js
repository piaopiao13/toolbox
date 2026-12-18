// 手写记录文本解析（零成本规则解析）。
// 输入为 Notability「转换为文本」后粘贴的纯文本，输出可写入每日记录的结构化条目。

// 时长单位（小时类 → ×60 转为分钟）
const TIME_RE = /(\d+(?:\.\d+)?)\s*(小时|小時|時|时|hrs|hr|h|分钟|分鐘|分|mins|min|m)/i
// 次数单位
const COUNT_RE = /(\d+(?:\.\d+)?)\s*(次|个|個|遍|条|條|页|頁|篇|本|天|套|节|節)/
// 行首裸数字（无单位时作为数量/时长的兜底）
const BARE_RE = /^\s*(\d+(?:\.\d+)?)/

function pad(n) {
  return String(n).padStart(2, '0')
}

// 解析日期行，返回 'YYYY-MM-DD' 或 null（年月日缺失时用 fallbackYear 补全）
export function parseDateLine(line, fallbackYear) {
  const s = line.trim()
  let m = s.match(/^(\d{4})[-/年](\d{1,2})[-/月](\d{1,2})[日号]?$/)
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`
  m = s.match(/^(\d{1,2})月(\d{1,2})[日号]?$/)
  if (m) return `${fallbackYear}-${pad(m[1])}-${pad(m[2])}`
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})$/)
  if (m) return `${fallbackYear}-${pad(m[1])}-${pad(m[2])}`
  return null
}

function toMinutes(n, unit) {
  return /^(小时|小時|時|时|h|hr|hrs)$/i.test(unit) ? n * 60 : n
}

// 匹配一行中的规则：规则名或手写别名，取匹配到的最长 token（更具体优先）
function findMatch(line, rules) {
  let best = null // { rule, token, index }
  for (const rule of rules) {
    const tokens = [rule.name, ...(rule.aliases || [])].filter(Boolean)
    for (const token of tokens) {
      const idx = line.indexOf(token)
      if (idx !== -1 && (!best || token.length > best.token.length)) {
        best = { rule, token, index: idx }
      }
    }
  }
  return best
}

function stripLeadingBullet(line) {
  return line.replace(/^[-–—*·•◦▪●]\s*/, '')
}

function cleanNote(s) {
  return s.replace(/^[-–—:：,，、·•\s]+/, '').trim()
}

// 从规则名之后的剩余文本里抽取数量/时长
function extractAmount(rest, unitType) {
  if (unitType === 'per_time') {
    const time = rest.match(TIME_RE)
    if (time) {
      return { amount: { durationMinutes: Number(toMinutes(parseFloat(time[1]), time[2]).toFixed(1)) }, index: time.index, length: time[0].length }
    }
    const bare = rest.match(BARE_RE)
    if (bare) return { amount: { durationMinutes: parseFloat(bare[1]) }, index: 0, length: bare[0].length }
    return null
  }
  const cnt = rest.match(COUNT_RE)
  if (cnt) return { amount: { count: parseInt(cnt[1], 10) }, index: cnt.index, length: cnt[0].length }
  const bare = rest.match(BARE_RE)
  if (bare) return { amount: { count: parseInt(bare[1], 10) }, index: 0, length: bare[0].length }
  return { amount: { count: 1 }, index: 0, length: 0 }
}

/**
 * 解析手写文本为每日记录条目。
 *
 * 格式约定（每行一条）：
 *   - 规则名（或其手写别名）在前，后可跟 数量/时长 与 备注，如「阅读 3次 三体」「跑步 30分钟」
 *   - 按次规则：`3次` / `×3` / `3` / 省略（默认 1 次）
 *   - 按时间规则：`30分钟` / `1小时` / `30min` / `30`（裸数字按分钟）
 *   - 可插入日期行（如 `2026-12-18` / `12月18日`），其后的条目归入该日期
 *
 * @param {string} text 粘贴的文本
 * @param {Array} rules 规则列表（需含 name / id / unitType，可选 aliases）
 * @param {string} defaultDate 'YYYY-MM-DD'，无日期行时的默认日期
 * @returns {{ items: Array, unmatched: string[] }}
 */
export function parseHandwriteText(text, rules, defaultDate) {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((l) => stripLeadingBullet(l).trim())
    .filter(Boolean)

  const fallbackYear = (defaultDate || '').slice(0, 4) || new Date().getFullYear()
  const sortedRules = [...(rules || [])]
    .filter((r) => r && r.name)
    .sort((a, b) => b.name.length - a.name.length)

  const items = []
  const unmatched = []
  let currentDate = defaultDate

  for (const line of lines) {
    const date = parseDateLine(line, fallbackYear)
    const match = findMatch(line, sortedRules)
    if (date && !match) {
      currentDate = date
      continue
    }

    if (!match) {
      unmatched.push(line)
      continue
    }

    const { rule, token, index } = match
    const rest = line.slice(index + token.length)
    const extracted = extractAmount(rest, rule.unitType)
    const note = extracted
      ? cleanNote(rest.slice(0, extracted.index) + rest.slice(extracted.index + extracted.length))
      : cleanNote(rest)

    items.push({
      rule,
      date: currentDate,
      count: rule.unitType === 'per_task' ? (extracted?.amount?.count ?? 1) : undefined,
      durationMinutes: rule.unitType === 'per_time' ? extracted?.amount?.durationMinutes : undefined,
      hasAmount: rule.unitType === 'per_time' ? !!extracted : true,
      note: note || undefined,
      raw: line,
    })
  }

  return { items, unmatched }
}
