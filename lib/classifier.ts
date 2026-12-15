type ClassificationResult = {
  category: string
  severity: number
  department_id: number
}

const CATEGORY_KEYWORDS: { category: string; department_id: number; keywords: string[] }[] = [
  { category: 'Road Damage', department_id: 7, keywords: ['pothole', 'road', 'street', 'highway', 'bridge', 'footpath'] },
  { category: 'Water Supply', department_id: 2, keywords: ['water', 'pipe', 'leak', 'tap', 'drainage', 'flooding', 'flood'] },
  { category: 'Electricity', department_id: 3, keywords: ['electricity', 'power', 'wiring', 'transformer', 'streetlight', 'electric'] },
  { category: 'Sanitation', department_id: 4, keywords: ['garbage', 'trash', 'waste', 'sewage', 'sanitation', 'dirty', 'clean'] },
  { category: 'Health', department_id: 5, keywords: ['hospital', 'clinic', 'medicine', 'health', 'doctor', 'died', 'injury', 'injured'] },
  { category: 'Education', department_id: 6, keywords: ['school', 'teacher', 'student', 'textbook', 'education', 'college'] },
]

const URGENT_KEYWORDS = ['urgent', 'died', 'death', 'flooding', 'emergency', 'accident', 'fire', 'danger', 'dangerous']
const MODERATE_KEYWORDS = ['broken', 'not working', 'disruption', 'shortage', 'exposed']

export function classifyByRules(text: string): ClassificationResult {
  const lowerText = text.toLowerCase()

  let matchedCategory = 'Other'
  let matchedDeptId = 1 // default to Public Works
  let bestMatchCount = 0

  for (const entry of CATEGORY_KEYWORDS) {
    const matchCount = entry.keywords.filter((keyword) => lowerText.includes(keyword)).length
    if (matchCount > bestMatchCount) {
      bestMatchCount = matchCount
      matchedCategory = entry.category
      matchedDeptId = entry.department_id
    }
  }

  let severity = 1
  if (URGENT_KEYWORDS.some((keyword) => lowerText.includes(keyword))) {
    severity = 4
  } else if (MODERATE_KEYWORDS.some((keyword) => lowerText.includes(keyword))) {
    severity = 3
  } else if (matchedCategory !== 'Other') {
    severity = 2
  }

  return {
    category: matchedCategory,
    severity: severity,
    department_id: matchedDeptId,
  }
}
export function calculateSlaDeadline(severity: number): string {
  const now = new Date()
  const hoursMap: { [key: number]: number } = {
    4: 6,
    3: 24,
    2: 72, // 3 days
    1: 168, // 7 days
  }
  const hours = hoursMap[severity] || 168
  const deadline = new Date(now.getTime() + hours * 60 * 60 * 1000)
  return deadline.toISOString()
}