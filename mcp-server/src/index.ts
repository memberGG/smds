/**
 * MCP Server Template
 *
 * Exposes your project's source code to AI tools (Cursor, Claude Desktop)
 * via the Model Context Protocol.
 *
 * Tools provided:
 * - list_files: List files in a directory
 * - read_file: Read file contents
 * - search_code: Search for patterns using ripgrep
 * - project_info: Get project overview
 *
 * Usage with Cursor:
 *   Add to .cursor/mcp.json or project .mcp.json
 *
 * Usage with Claude Desktop:
 *   Add to claude_desktop_config.json
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js'
import { execSync } from 'child_process'
import { readdirSync, readFileSync, statSync, existsSync } from 'fs'
import { join, resolve } from 'path'

const PROJECT_ROOT = resolve(process.cwd(), '..')

const server = new Server(
  { name: 'project-explorer', version: '1.0.0' },
  { capabilities: { tools: {} } },
)

// ── Tool definitions ────────────────────────────────────────────────

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'list_files',
      description: 'List files and directories at a path relative to project root',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Relative path (default: root)', default: '.' },
          recursive: { type: 'boolean', description: 'List recursively', default: false },
        },
      },
    },
    {
      name: 'read_file',
      description: 'Read the contents of a file',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Relative path to the file' },
          startLine: { type: 'number', description: 'Start line (1-indexed)' },
          endLine: { type: 'number', description: 'End line (inclusive)' },
        },
        required: ['path'],
      },
    },
    {
      name: 'search_code',
      description: 'Search for a pattern in the codebase using ripgrep',
      inputSchema: {
        type: 'object',
        properties: {
          pattern: { type: 'string', description: 'Search pattern (regex)' },
          path: { type: 'string', description: 'Directory to search in', default: '.' },
          fileType: { type: 'string', description: 'File type filter (e.g., ts, py, js)' },
        },
        required: ['pattern'],
      },
    },
    {
      name: 'project_info',
      description: 'Get project overview: package.json, README, structure',
      inputSchema: { type: 'object', properties: {} },
    },
  ],
}))

// ── Tool handlers ───────────────────────────────────────────────────

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params

  try {
    switch (name) {
      case 'list_files': {
        const targetPath = join(PROJECT_ROOT, (args?.path as string) || '.')
        if (!existsSync(targetPath)) {
          return { content: [{ type: 'text', text: `Path not found: ${args?.path}` }] }
        }
        const entries = readdirSync(targetPath, { withFileTypes: true })
          .filter(e => !e.name.startsWith('.') && e.name !== 'node_modules')
          .map(e => `${e.isDirectory() ? '📁' : '📄'} ${e.name}`)
          .join('\n')
        return { content: [{ type: 'text', text: entries || '(empty directory)' }] }
      }

      case 'read_file': {
        const filePath = join(PROJECT_ROOT, args?.path as string)
        if (!existsSync(filePath)) {
          return { content: [{ type: 'text', text: `File not found: ${args?.path}` }] }
        }
        let content = readFileSync(filePath, 'utf-8')
        const startLine = args?.startLine as number | undefined
        const endLine = args?.endLine as number | undefined
        if (startLine || endLine) {
          const lines = content.split('\n')
          const start = (startLine || 1) - 1
          const end = endLine || lines.length
          content = lines.slice(start, end).join('\n')
        }
        if (content.length > 50000) {
          content = content.slice(0, 50000) + '\n... (truncated)'
        }
        return { content: [{ type: 'text', text: content }] }
      }

      case 'search_code': {
        const pattern = args?.pattern as string
        const searchPath = join(PROJECT_ROOT, (args?.path as string) || '.')
        const typeArg = args?.fileType ? `--type ${args.fileType}` : ''
        try {
          const result = execSync(
            `rg --max-count 20 --line-number ${typeArg} "${pattern}" "${searchPath}"`,
            { encoding: 'utf-8', timeout: 10000 },
          )
          return { content: [{ type: 'text', text: result || 'No matches found' }] }
        } catch {
          return { content: [{ type: 'text', text: 'No matches found' }] }
        }
      }

      case 'project_info': {
        const info: string[] = []
        const pkgPath = join(PROJECT_ROOT, 'package.json')
        if (existsSync(pkgPath)) {
          const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'))
          info.push(`Name: ${pkg.name}`)
          info.push(`Version: ${pkg.version}`)
          info.push(`Description: ${pkg.description || 'N/A'}`)
        }
        const readmePath = join(PROJECT_ROOT, 'README.md')
        if (existsSync(readmePath)) {
          const readme = readFileSync(readmePath, 'utf-8')
          info.push(`\nREADME (first 500 chars):\n${readme.slice(0, 500)}`)
        }
        const entries = readdirSync(PROJECT_ROOT, { withFileTypes: true })
          .filter(e => !e.name.startsWith('.') && e.name !== 'node_modules')
          .map(e => `  ${e.isDirectory() ? '📁' : '📄'} ${e.name}`)
        info.push(`\nProject structure:\n${entries.join('\n')}`)
        return { content: [{ type: 'text', text: info.join('\n') }] }
      }

      default:
        return { content: [{ type: 'text', text: `Unknown tool: ${name}` }] }
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error'
    return { content: [{ type: 'text', text: `Error: ${msg}` }] }
  }
})

// ── Start ───────────────────────────────────────────────────────────

const transport = new StdioServerTransport()
await server.connect(transport)
