/**
 * Chuyển Markdown lọt ra từ model thành văn bản thường (đợt D, Chat chỉ đọc):
 * bỏ `#`/`**`/`__`/backtick/fence, đầu dòng `- `/`* ` thành `• `,
 * hàng bảng Markdown thành `a – b – c`, link `[text](url)` thành `text – url`.
 * Giữ nguyên emoji, xuống dòng và nội dung bên trong URL.
 */
export function toPlainChatText(text: string): string {
  const urls: string[] = []
  const withPlaceholders = text.replace(/https?:\/\/[^\s<>"')\]]+/g, (url) => {
    urls.push(url)
    return `\u0000${urls.length - 1}\u0000`
  })

  const lines = withPlaceholders.split('\n')
  const out: string[] = []
  let inFence = false

  for (const rawLine of lines) {
    const trimmed = rawLine.trim()
    if (/^```/.test(trimmed)) {
      inFence = !inFence
      continue
    }
    let line = inFence ? rawLine : rawLine

    if (!inFence) {
      if (/^\|[\s:|-]+\|$/.test(trimmed)) {
        continue
      }
      if (/^\|.*\|$/.test(trimmed)) {
        const cells = trimmed
          .split('|')
          .map((cell) => cell.trim())
          .filter((cell, index, all) => !(index === 0 && cell === '') && !(index === all.length - 1 && cell === ''))
        line = cells.join(' – ')
      } else {
        line = line
          .replace(/^\s{0,3}#{1,6}\s+/, '')
          .replace(/^\s*>\s?/, '')
          .replace(/^(\s*)[-*]\s+/, '$1• ')
      }
    }

    line = line
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1 – $2')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/`/g, '')

    out.push(line)
  }

  return out
    .join('\n')
    .replace(/\u0000(\d+)\u0000/g, (_, index: string) => urls[Number(index)] ?? '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
