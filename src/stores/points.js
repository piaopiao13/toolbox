import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { generateId } from '../utils/common'

export const usePointsStore = defineStore('points', () => {
  const pointRules = ref([])
  const dailyRecords = ref([])
  const specialDays = ref([])

  function isWeekend(dateStr) {
    const d = new Date(dateStr)
    const day = d.getDay()
    return day === 0 || day === 6
  }

  function getDayMultiplier(dateStr) {
    const manual = specialDays.value.find((s) => s.date === dateStr)
    if (manual) return manual.multiplier
    if (isWeekend(dateStr)) return 1.5
    return 1
  }

  // ---- Rules ----
  function addRule(rule) {
    pointRules.value.push({
      id: generateId(),
      enabled: true,
      sortOrder: pointRules.value.length,
      createdAt: new Date().toISOString(),
      aliases: [],
      ...rule,
    })
  }

  function updateRule(id, data) {
    const idx = pointRules.value.findIndex((r) => r.id === id)
    if (idx !== -1) Object.assign(pointRules.value[idx], data)
  }

  function deleteRule(id) {
    pointRules.value = pointRules.value.filter((r) => r.id !== id)
  }

  function reorderRules(fromIndex, toIndex) {
    const item = pointRules.value.splice(fromIndex, 1)[0]
    pointRules.value.splice(toIndex, 0, item)
    // Re-assign sortOrder to match new positions
    pointRules.value.forEach((r, i) => { r.sortOrder = i })
  }

  const sortedRules = computed(() => {
    return [...pointRules.value].sort((a, b) => (a.sortOrder ?? Infinity) - (b.sortOrder ?? Infinity))
  })

  const ruleMap = computed(() => {
    const map = new Map()
    pointRules.value.forEach((r) => map.set(r.id, r))
    return map
  })

  function getRuleById(id) {
    return ruleMap.value.get(id)
  }

  // ---- Daily Records ----
  function calcEarnedPoints(rule, record, multiplier) {
    if (rule.unitType === 'per_task') {
      return Number((rule.points * (record.count || 1) * multiplier).toFixed(1))
    } else {
      const units = (record.durationMinutes || 0) / (rule.unitMinutes || 15)
      return Number((rule.points * units * multiplier).toFixed(1))
    }
  }

  function addRecord(record) {
    const rule = getRuleById(record.ruleId)
    if (!rule) return null

    const multiplier = getDayMultiplier(record.date)
    const earnedPoints = calcEarnedPoints(rule, record, multiplier)

    const newRecord = {
      id: generateId(),
      earnedPoints,
      createdAt: new Date().toISOString(),
      ...record,
    }
    dailyRecords.value.push(newRecord)
    return newRecord
  }

  function updateRecord(id, data) {
    const idx = dailyRecords.value.findIndex((r) => r.id === id)
    if (idx === -1) return

    const record = { ...dailyRecords.value[idx], ...data }
    const rule = getRuleById(record.ruleId)
    if (rule) {
      const multiplier = getDayMultiplier(record.date)
      record.earnedPoints = calcEarnedPoints(rule, record, multiplier)
    }
    dailyRecords.value[idx] = record
  }

  function deleteRecord(id) {
    dailyRecords.value = dailyRecords.value.filter((r) => r.id !== id)
  }

  function getRecordsByDate(dateStr) {
    return dailyRecords.value
      .filter((r) => r.date === dateStr)
      .map((r) => ({
        ...r,
        rule: getRuleById(r.ruleId),
      }))
      .filter((r) => r.rule)
  }

  // ---- Special Days ----
  function addSpecialDay(sd) {
    const existing = specialDays.value.findIndex((s) => s.date === sd.date)
    if (existing !== -1) {
      specialDays.value[existing] = { ...sd }
    } else {
      specialDays.value.push({ ...sd })
    }
  }

  function deleteSpecialDay(date) {
    specialDays.value = specialDays.value.filter((s) => s.date !== date)
  }

  // ---- Computed ----
  const todayRecords = computed(() => {
    const today = new Date().toISOString().slice(0, 10)
    return getRecordsByDate(today)
  })

  const todayPoints = computed(() => {
    return Number(todayRecords.value.reduce((sum, r) => sum + r.earnedPoints, 0).toFixed(1))
  })

  function getRecordsByDateRange(startDate, endDate) {
    return dailyRecords.value
      .filter((r) => r.date >= startDate && r.date <= endDate)
      .map((r) => ({
        ...r,
        rule: getRuleById(r.ruleId),
      }))
      .filter((r) => r.rule)
  }

  function getDatePoints(dateStr) {
    return Number(dailyRecords.value
      .filter((r) => r.date === dateStr)
      .reduce((sum, r) => sum + r.earnedPoints, 0)
      .toFixed(1))
  }

  function getWeekDates() {
    const dates = []
    const now = new Date()
    const dayOfWeek = now.getDay()
    const monday = new Date(now)
    monday.setDate(now.getDate() - ((dayOfWeek + 6) % 7))
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday)
      d.setDate(monday.getDate() + i)
      dates.push(d.toISOString().slice(0, 10))
    }
    return dates
  }

  const weekData = computed(() => {
    const dates = getWeekDates()
    return dates.map((d) => ({
      date: d,
      points: getDatePoints(d),
      multiplier: getDayMultiplier(d),
    }))
  })

  const weekTotal = computed(() => {
    return Number(weekData.value.reduce((sum, d) => sum + d.points, 0).toFixed(1))
  })

  function getMonthData(year, month) {
    const daysInMonth = new Date(year, month, 0).getDate()
    const prefix = `${year}-${String(month).padStart(2, '0')}`
    const records = dailyRecords.value.filter((r) => r.date.startsWith(prefix))
    const totalPoints = Number(records.reduce((sum, r) => sum + r.earnedPoints, 0).toFixed(1))

    const categoryPoints = {}
    records.forEach((r) => {
      const rule = getRuleById(r.ruleId)
      if (rule) {
        const rawSum = (categoryPoints[rule.category] || 0) + r.earnedPoints
        categoryPoints[rule.category] = Number(rawSum.toFixed(1))
      }
    })

    const daily = []
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${prefix}-${String(d).padStart(2, '0')}`
      daily.push({
        date: dateStr,
        points: getDatePoints(dateStr),
      })
    }

    return { totalPoints, categoryPoints, daily }
  }

  return {
    pointRules,
    dailyRecords,
    specialDays,
    addRule,
    updateRule,
    deleteRule,
    reorderRules,
    sortedRules,
    getRuleById,
    addRecord,
    updateRecord,
    deleteRecord,
    getRecordsByDate,
    addSpecialDay,
    deleteSpecialDay,
    getDayMultiplier,
    todayRecords,
    todayPoints,
    getRecordsByDateRange,
    weekData,
    weekTotal,
    getMonthData,
    getDatePoints,
  }
}, {
  persist: {
    key: 'toolbox_points',
    storage: localStorage,
  },
})
