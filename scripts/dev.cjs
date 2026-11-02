const { spawn } = require('node:child_process')
const path = require('node:path')

const root = path.dirname(__dirname)
const children = new Set()
let stopping = false

async function isHealthy(url, validate) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(3000) })
      return response.ok && validate(await response.text())
    } catch {
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 250))
    }
  }
  return false
}

async function waitForHealthy(name, url, validate, hasExited) {
  const timeoutAt = Date.now() + 120000
  while (Date.now() < timeoutAt) {
    if (await isHealthy(url, validate)) return
    if (hasExited()) throw new Error(`${name} exited before becoming healthy at ${url}`)
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  throw new Error(`${name} did not become healthy within 120 seconds at ${url}`)
}

function stopServices(exitCode, message) {
  if (stopping) return
  stopping = true
  if (message) console.error(message)
  process.exitCode = exitCode
  for (const child of children) child.kill()
}

process.on('SIGINT', () => stopServices(0))
process.on('SIGTERM', () => stopServices(0))

function startService(name, script, args, cwd) {
  console.log(`[dev] Starting ${name}`)
  const child = spawn(process.execPath, [script, ...args], { cwd, stdio: 'inherit' })
  children.add(child)
  let failedToStart = false

  child.on('error', (error) => {
    failedToStart = true
    stopServices(1, `[dev] Could not start ${name}: ${error.message}`)
  })
  child.on('exit', (code) => {
    children.delete(child)
    if (!stopping) {
      stopServices(code || 1, `[dev] ${name} exited unexpectedly with code ${code ?? 'unknown'}`)
    }
  })

  return {
    hasExited: () => failedToStart || child.exitCode !== null || stopping,
  }
}

;(async () => {
  const backendUrl = 'http://localhost:3001/api/health'
  const frontendUrl = 'http://localhost:3000/@vite/client'
  const backendHealthy = (body) => {
    try {
      return JSON.parse(body).status === 'ok'
    } catch {
      return false
    }
  }
  const frontendHealthy = (body) => body.includes('createHotContext')

  if (!await isHealthy(backendUrl, backendHealthy)) {
    const backend = startService(
      'backend',
      path.join(root, 'backend', 'node_modules', 'nodemon', 'bin', 'nodemon.js'),
      ['src/index.js'],
      path.join(root, 'backend'),
    )
    await waitForHealthy('backend', backendUrl, backendHealthy, backend.hasExited)
  }

  if (!await isHealthy(frontendUrl, frontendHealthy)) {
    const frontend = startService(
      'frontend',
      path.join(root, 'frontend', 'node_modules', 'vite', 'bin', 'vite.js'),
      ['--port', '3000'],
      path.join(root, 'frontend'),
    )
    await waitForHealthy('frontend', frontendUrl, frontendHealthy, frontend.hasExited)
  }

  if (children.size === 0) {
    console.log('[dev] Frontend and backend are already running on ports 3000 and 3001.')
    return
  }

  console.log('[dev] All requested services are healthy.')
})()
