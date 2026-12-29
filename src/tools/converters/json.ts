export function formatJson(input: string): string {
  JSON.parse(input)
  let output = "", depth = 0, inString = false, escaped = false
  const indent = () => "  ".repeat(depth)
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]
    if (inString) {
      output += ch
      if (escaped) escaped = false
      else if (ch === "\\") escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') { inString = true; output += ch; continue }
    if (/\s/.test(ch)) continue
    if (ch === "{" || ch === "[") {
      output += ch
      const next = input.slice(i + 1).match(/\S/)?.[0]
      if (next !== (ch === "{" ? "}" : "]")) { depth++; output += "\n" + indent() }
    } else if (ch === "}" || ch === "]") {
      if (output[output.length - 1] !== (ch === "}" ? "{" : "[")) { depth--; output += "\n" + indent() }
      output += ch
    } else if (ch === ",") output += ",\n" + indent()
    else if (ch === ":") output += ": "
    else output += ch
  }
  return output
}
