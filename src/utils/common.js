const TAG_TYPE_MAP = {
  家务: 'warning',
  学习: 'primary',
  运动: 'success',
  健康: 'danger',
  工作: '',
}

export function getTagType(category) {
  if (category && TAG_TYPE_MAP.hasOwnProperty(category)) {
    return TAG_TYPE_MAP[category]
  }
  return TAG_TYPE_MAP[category] ?? 'info'
}

export function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
}
