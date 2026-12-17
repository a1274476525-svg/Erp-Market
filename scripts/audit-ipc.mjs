import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const preload = readFileSync(resolve('electron/preload.ts'), 'utf8')
const main = readFileSync(resolve('electron/main.ts'), 'utf8')
const invoked = [...preload.matchAll(/ipcRenderer\\.invoke\\(\\s*['"]([^'"]+)['"]/g)].map((match) => match[1])
const handled = [...main.matchAll(/ipcHandle\\(\\s*['"]([^'"]+)['"]/g)].map((match) => match[1])
const unique = (values) => [...new Set(values)]
const missingHandlers = unique(invoked).filter((channel) => !handled.includes(channel))
const unexposedHandlers = unique(handled).filter((channel) => !invoked.includes(channel))
const failures = []

if (missingHandlers.length) failures.push(`Preload channels without main handlers: ${missingHandlers.join(', ')}`)
if (unexposedHandlers.length) failures.push(`Main handlers not exposed by preload: ${unexposedHandlers.join(', ')}`)
if (!main.includes("const publicChannels = new Set(['auth:listUsers', 'auth:login', 'auth:logout'])")) {
  failures.push('Only login bootstrap channels may bypass authenticated IPC authorization')
}
if (main.includes("'settings:getAll'])")) failures.push('settings:getAll must not be a public IPC channel')
if (!main.includes("if (allowedPaths.length === 0)")) failures.push('Unmapped IPC channels must fail closed')
if (!main.includes('authenticatedSessions.get(event.sender.id)')) failures.push('Activity identity must come from the authenticated Electron session')
if (!main.includes('VACUUM INTO')) failures.push('Consistent SQLite backup must use VACUUM INTO')

if (failures.length) {
  console.error('IPC security audit failed:')
  for (const failure of failures) console.error(`- ${failure}`)
  process.exitCode = 1
} else {
  console.log(`IPC audit passed: ${unique(invoked).length} exposed channels match ${unique(handled).length} main handlers; security invariants verified.`)
}
