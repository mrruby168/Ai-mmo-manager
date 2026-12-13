import { describe, expect, it } from 'vitest'
import { PROJECT_CATEGORIES } from '../src/shared/constants'
import { createWebSearchTool, getChatTools } from '../src/main/ai/tools'
import type { AgentTool } from '../src/main/ai/agentRunner'
import { toGoogleTools } from '../src/main/ai/providers/google'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function collectSchemaIssues(schema: unknown, path: string, issues: string[]): void {
  if (!isRecord(schema)) {
    return
  }
  if (schema.type === 'array') {
    if (!isRecord(schema.items)) {
      issues.push(`${path}: array thiếu items`)
      return
    }
    collectSchemaIssues(schema.items, `${path}[]`, issues)
  }
  if (schema.type === 'object') {
    if (!isRecord(schema.properties)) {
      issues.push(`${path}: object thiếu properties`)
      return
    }
    for (const [key, value] of Object.entries(schema.properties)) {
      collectSchemaIssues(value, `${path}.${key}`, issues)
    }
  }
}

const allTools: AgentTool[] = [...getChatTools()]

function findTool(name: string): AgentTool {
  const tool = allTools.find((entry) => entry.name === name)
  if (!tool) {
    throw new Error(`missing tool ${name}`)
  }
  return tool
}

describe('tool JSON schemas', () => {
  it('registers at least the chat tools', () => {
    const names = allTools.map((tool) => tool.name)
    expect(names).toEqual(
      expect.arrayContaining([
        'list_projects',
        'get_project',
        'web_fetch',
        'get_today_revenue_report',
        'ask_user_choice'
      ])
    )
    expect(names.some((name) => name.startsWith('propose_'))).toBe(false)
  })

  it.each(allTools.map((tool) => [tool.name, tool] as const))(
    'declares every array with items and every object with properties (%s)',
    (_name, tool) => {
      const issues: string[] = []
      collectSchemaIssues(tool.parameters, `${tool.name}.parameters`, issues)
      expect(issues).toEqual([])
    }
  )

  it('createWebSearchTool declares a valid schema requiring query', () => {
    const searchTool = createWebSearchTool({ provider: 'tavily', search: async () => [] })
    expect(searchTool.name).toBe('web_search')
    const issues: string[] = []
    collectSchemaIssues(searchTool.parameters, 'web_search.parameters', issues)
    expect(issues).toEqual([])
    expect(searchTool.parameters.required).toEqual(['query'])
  })

  it('registers the read tools (đợt D chỉ đọc)', () => {
    const names = allTools.map((tool) => tool.name)
    expect(names).toEqual(
      expect.arrayContaining([
        'get_revenue_summary',
        'get_today_revenue_report',
        'get_dashboard',
        'find_deadline_candidates'
      ])
    )
    expect(names.some((name) => name.startsWith('propose_'))).toBe(false)
  })

  it('find_deadline_candidates describes category with the shared enum', () => {
    const tool = findTool('find_deadline_candidates')
    const properties = (tool.parameters as { properties: Record<string, { enum?: string[] }> }).properties
    expect(properties.category?.enum).toEqual([...PROJECT_CATEGORIES])
  })

  it('getChatTools adds web_search only when a search provider is supplied', () => {
    expect(getChatTools().map((tool) => tool.name)).not.toContain('web_search')
    const withSearch = getChatTools({ search: { provider: 'tavily', search: async () => [] } })
    expect(withSearch.map((tool) => tool.name)).toContain('web_search')
  })

  it('omits parameters for Gemini tools that take no arguments', () => {
    const declarations = toGoogleTools(
      [
        { name: 'list_projects', description: 'no args', parameters: { type: 'object', properties: {} } },
        {
          name: 'web_fetch',
          description: 'one arg',
          parameters: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] }
        }
      ],
      false
    )[0].functionDeclarations as Array<Record<string, unknown>>

    expect(declarations[0]).not.toHaveProperty('parameters')
    expect(declarations[1]).toHaveProperty('parameters')
  })
})
