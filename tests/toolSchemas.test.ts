import { describe, expect, it } from 'vitest'
import { COST_TYPES, PROJECT_CATEGORIES, PROJECT_STATUSES, VERIFICATION_STATES } from '../src/shared/constants'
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
        'propose_add_projects',
        'propose_update_project',
        'propose_delete_projects',
        'ask_user_choice'
      ])
    )
  })

  it.each(allTools.map((tool) => [tool.name, tool] as const))(
    'declares every array with items and every object with properties (%s)',
    (_name, tool) => {
      const issues: string[] = []
      collectSchemaIssues(tool.parameters, `${tool.name}.parameters`, issues)
      expect(issues).toEqual([])
    }
  )

  it('describes project items with the same enums as the shared constants', () => {
    const add = findTool('propose_add_projects').parameters as Record<string, unknown>
    const projects = (add.properties as Record<string, unknown>).projects as Record<string, unknown>
    const item = projects.items as Record<string, unknown>
    const properties = item.properties as Record<string, Record<string, unknown>>

    expect(item.required).toEqual(['name'])
    expect(properties.category.enum).toEqual([...PROJECT_CATEGORIES])
    expect(properties.costType.enum).toEqual([...COST_TYPES])
    expect(properties.status.enum).toEqual([...PROJECT_STATUSES])
    expect(properties.verification.enum).toEqual([...VERIFICATION_STATES])
    expect((properties.socials.properties as Record<string, Record<string, unknown>>).other.items).toEqual({
      type: 'string'
    })
    expect((properties.sources as Record<string, unknown>).items).toEqual({ type: 'string' })
  })

  it('describes the fields accepted by the update tool', () => {
    const update = findTool('propose_update_project').parameters as Record<string, unknown>
    const changes = (update.properties as Record<string, unknown>).changes as Record<string, unknown>
    const properties = changes.properties as Record<string, unknown>

    expect(Object.keys(properties)).toEqual(
      expect.arrayContaining([
        'category',
        'name',
        'website',
        'socials',
        'taskSummary',
        'howToJoin',
        'startDate',
        'endDate',
        'costType',
        'costAmountUsd',
        'status',
        'verification',
        'sources',
        'notes'
      ])
    )
  })

  it('createWebSearchTool declares a valid schema requiring query', () => {
    const searchTool = createWebSearchTool({ provider: 'tavily', search: async () => [] })
    expect(searchTool.name).toBe('web_search')
    const issues: string[] = []
    collectSchemaIssues(searchTool.parameters, 'web_search.parameters', issues)
    expect(issues).toEqual([])
    expect(searchTool.parameters.required).toEqual(['query'])
  })

  it('registers the P7 management tools', () => {
    const names = allTools.map((tool) => tool.name)
    expect(names).toEqual(
      expect.arrayContaining([
        'get_revenue_summary',
        'get_dashboard',
        'find_deadline_candidates',
        'propose_add_step',
        'propose_update_step',
        'propose_delete_step'
      ])
    )
  })

  it('find_deadline_candidates describes category with the shared enum', () => {
    const tool = findTool('find_deadline_candidates')
    const properties = (tool.parameters as { properties: Record<string, { enum?: string[] }> }).properties
    expect(properties.category?.enum).toEqual([...PROJECT_CATEGORIES])
  })

  it('propose_add_step requires title in its schema', () => {
    const tool = findTool('propose_add_step')
    expect(tool.parameters.required).toEqual(['title'])
    const properties = (tool.parameters as Record<string, Record<string, unknown>>).properties
    expect(Object.keys(properties)).toEqual(expect.arrayContaining(['projectId', 'title', 'content']))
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
