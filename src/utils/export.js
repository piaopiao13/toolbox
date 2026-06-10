function escapeCsvField(value) {
  const str = String(value ?? '')
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return '"' + str.replace(/"/g, '""') + '"'
  }
  return str
}

export function exportDecisionToCSV(decision, weightedScores) {
  const { dimensions, options, name } = decision

  // Build header
  const headers = ['选项']
  dimensions.forEach((dim) => {
    headers.push(`${dim.name}_权重`, `${dim.name}_备注`, `${dim.name}_打分`)
  })
  headers.push('加权总分')

  // Build rows
  const rows = options.map((opt) => {
    const weighted = weightedScores.find((s) => s.optionId === opt.id)
    const row = [opt.name]
    dimensions.forEach((dim) => {
      row.push(
        dim.weight,
        (opt.details && opt.details[dim.id]) || '',
        opt.scores[dim.id] ?? 0,
      )
    })
    row.push(weighted ? weighted.score : 0)
    return row
  })

  // Compose CSV with BOM for Excel UTF-8 compatibility
  const BOM = '﻿'
  const lines = [headers, ...rows].map((row) => row.map(escapeCsvField).join(','))
  const csv = BOM + lines.join('\n')

  // Download
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  const dateStr = new Date().toISOString().slice(0, 10)
  a.download = `${name || '决策'}-${dateStr}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export function exportToJson(data, filename = 'toolbox-backup.json') {
  const json = JSON.stringify(data, null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function readJsonFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        resolve(JSON.parse(e.target.result))
      } catch {
        reject(new Error('JSON 格式解析失败，请检查文件'))
      }
    }
    reader.onerror = () => reject(new Error('文件读取失败'))
    reader.readAsText(file)
  })
}
