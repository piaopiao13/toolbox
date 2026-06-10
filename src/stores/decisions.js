import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { generateId } from '../utils/common'

export const useDecisionsStore = defineStore('decisions', () => {
  const decisions = ref([])

  // ---- Decision CRUD ----
  function addDecision(name, note = '') {
    const decision = {
      id: generateId(),
      name,
      note,
      dimensions: [],
      options: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    decisions.value.push(decision)
    return decision
  }

  function updateDecision(id, data) {
    const d = decisions.value.find((dec) => dec.id === id)
    if (d) {
      Object.assign(d, data, { updatedAt: new Date().toISOString() })
    }
  }

  function deleteDecision(id) {
    decisions.value = decisions.value.filter((d) => d.id !== id)
  }

  // ---- Dimensions ----
  function addDimension(decisionId, dimension) {
    const d = decisions.value.find((dec) => dec.id === decisionId)
    if (!d) return
    const dim = {
      id: generateId(),
      name: '',
      weight: 5,
      maxScore: 5,
      ...dimension,
    }
    // add score field with default 0 for each existing option
    d.dimensions.push(dim)
    d.options.forEach((opt) => {
      opt.scores[dim.id] = 0
      if (!opt.details) {
        opt.details = {}
      }
      opt.details[dim.id] = ''
    })
    d.updatedAt = new Date().toISOString()
  }

  function updateDimension(decisionId, dimensionId, data) {
    const d = decisions.value.find((dec) => dec.id === decisionId)
    if (!d) return
    const dim = d.dimensions.find((x) => x.id === dimensionId)
    if (dim) {
      Object.assign(dim, data)
      d.updatedAt = new Date().toISOString()
    }
  }

  function removeDimension(decisionId, dimensionId) {
    const d = decisions.value.find((dec) => dec.id === decisionId)
    if (!d) return
    d.dimensions = d.dimensions.filter((x) => x.id !== dimensionId)
    d.options.forEach((opt) => {
      delete opt.scores[dimensionId]
      if (opt.details) {
        delete opt.details[dimensionId]
      }
    })
    d.updatedAt = new Date().toISOString()
  }

  function reorderDimensions(decisionId, fromIndex, toIndex) {
    const d = decisions.value.find((dec) => dec.id === decisionId)
    if (!d) return
    const item = d.dimensions.splice(fromIndex, 1)[0]
    d.dimensions.splice(toIndex, 0, item)
    d.updatedAt = new Date().toISOString()
  }

  // ---- Options ----
  function addOption(decisionId, optionName) {
    const d = decisions.value.find((dec) => dec.id === decisionId)
    if (!d) return
    const scores = {}
    const details = {}
    d.dimensions.forEach((dim) => {
      scores[dim.id] = 0
      details[dim.id] = ''
    })
    d.options.push({
      id: generateId(),
      name: optionName,
      scores,
      details,
    })
    d.updatedAt = new Date().toISOString()
  }

  function updateOptionName(decisionId, optionId, name) {
    const d = decisions.value.find((dec) => dec.id === decisionId)
    if (!d) return
    const opt = d.options.find((o) => o.id === optionId)
    if (opt) {
      opt.name = name
      d.updatedAt = new Date().toISOString()
    }
  }

  function removeOption(decisionId, optionId) {
    const d = decisions.value.find((dec) => dec.id === decisionId)
    if (!d) return
    d.options = d.options.filter((o) => o.id !== optionId)
    d.updatedAt = new Date().toISOString()
  }

  function reorderOptions(decisionId, fromIndex, toIndex) {
    const d = decisions.value.find((dec) => dec.id === decisionId)
    if (!d) return
    const item = d.options.splice(fromIndex, 1)[0]
    d.options.splice(toIndex, 0, item)
    d.updatedAt = new Date().toISOString()
  }

  // ---- Score ----
  function setScore(decisionId, optionId, dimensionId, value) {
    const d = decisions.value.find((dec) => dec.id === decisionId)
    if (!d) return
    const opt = d.options.find((o) => o.id === optionId)
    if (opt) {
      opt.scores[dimensionId] = Number(value) || 0
      d.updatedAt = new Date().toISOString()
    }
  }

  // ---- Detail ----
  function setDetail(decisionId, optionId, dimensionId, value) {
    const d = decisions.value.find((dec) => dec.id === decisionId)
    if (!d) return
    const opt = d.options.find((o) => o.id === optionId)
    if (opt) {
      if (!opt.details) {
        opt.details = {}
      }
      opt.details[dimensionId] = value
      d.updatedAt = new Date().toISOString()
    }
  }

  // ---- Computed ----
  function getWeightedScores(decisionId) {
    const d = decisions.value.find((dec) => dec.id === decisionId)
    if (!d || d.dimensions.length === 0 || d.options.length === 0) return []

    return d.options.map((opt) => {
      let totalWeight = 0
      let weightedSum = 0
      d.dimensions.forEach((dim) => {
        const score = opt.scores[dim.id] || 0
        weightedSum += score * dim.weight
        totalWeight += dim.weight
      })
      return {
        optionId: opt.id,
        optionName: opt.name,
        score: totalWeight > 0 ? Number((weightedSum / totalWeight).toFixed(2)) : 0,
        scores: opt.scores,
      }
    })
  }

  const getDecisionById = computed(() => (id) => {
    return decisions.value.find((d) => d.id === id)
  })

  return {
    decisions,
    addDecision,
    updateDecision,
    deleteDecision,
    addDimension,
    updateDimension,
    removeDimension,
    reorderDimensions,
    addOption,
    updateOptionName,
    removeOption,
    reorderOptions,
    setScore,
    setDetail,
    getWeightedScores,
    getDecisionById,
  }
}, {
  persist: {
    key: 'toolbox_decisions',
    storage: localStorage,
  },
})
