import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (relative: string): string =>
  readFileSync(join(resolve(__dirname, '..'), relative), 'utf8').replace(/\r\n/g, '\n')

describe('Settings layout unify (đọc source)', () => {
  const css = read('src/renderer/src/styles/components.css')
  const dataPath = read('src/renderer/src/features/settings/DataPathPanel.tsx')
  const webSearch = read('src/renderer/src/features/settings/WebSearchPanel.tsx')
  const appearance = read('src/renderer/src/features/settings/AppearancePanel.tsx')

  it('không còn max-width 46rem cho card Settings; AI panel stretch', () => {
    const settingsBlocks = css
      .split('\n')
      .filter((line) => /settings-panel|settings-data/.test(line))
      .join('\n')
    expect(settingsBlocks).not.toContain('max-width: 46rem')
    expect(css).toMatch(/\.settings-panel--ai\s*\{[^}]*align-items:\s*stretch/)
  })

  it('tabs segmented rộng 100% và item flex đều', () => {
    expect(css).toMatch(/\.settings-tabs \.segmented\s*\{[^}]*width:\s*100%/)
    expect(css).toMatch(/\.settings-tabs \.segmented__item\s*\{[^}]*flex:\s*1 1 0/)
  })

  it('Data Path không còn settings-data-side; có hàng path và card full-width', () => {
    expect(dataPath).not.toContain('settings-data-side')
    expect(dataPath).toContain('settings-path-row')
    expect(dataPath).toContain('settings-data-path-card')
    expect(css).toContain('.settings-path-row')
  })

  it('Web Search và Appearance dùng class bố cục mới', () => {
    expect(webSearch).toContain('websearch-provider-row')
    expect(appearance).toContain('appearance-layout')
    expect(appearance).toContain('appearance-controls')
    expect(appearance).toContain('appearance-side')
    expect(appearance).toContain('showLabels')
    expect(appearance).toContain('--range-fill')
  })

  it('token điều khiển Settings và độ cao ô chọn 44px', () => {
    expect(css).toContain('--settings-control-h: 40px')
    expect(css).toMatch(/\.settings-page \.field__control:not\(textarea\)\s*\{[^}]*height:\s*2\.75rem/)
    expect(css).toMatch(/\.settings-page \.listbox__trigger\s*\{[^}]*min-height:\s*2\.75rem/)
  })
})
