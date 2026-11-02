const { spawn } = require('node:child_process')
const path = require('node:path')

const root = path.dirname(__dirname)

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

;(async () => {
  const services = []
  const backendUrl = 'http://localhost:3001/api/health'
  const frontendUrl = 'http://localhost:3000/@vite/client'
  const backendHealthy = (body) => JSON.parse(body).status === 'ok'
  const frontendHealthy = (body) => body.includes('createHotContext')

  if (!await isHealthy(backendUrl, backendHealthy)) {
    services.push(['backend', 'dev:backend'])
  }
  if (!await isHealthy(frontendUrl, frontendHealthy)) {
    services.push(['frontend', 'dev:frontend'])
  }

  for (const [name] of services) console.log(`[dev] Starting ${name}`)
  if (!services.length) {
    console.log('[dev] Frontend and backend are already running on ports 3000 and 3001.')
    return
  }

  const runner = spawn(process.execPath, [
    path.join(root, 'node_modules', 'concurrently', 'dist', 'bin', 'index.js'),
    '-k',
    '-n',
    services.map(([name]) => name).join(','),
    ...services.map(([, script]) => `npm:${script}`),
  ], { cwd: root, stdio: 'inherit' })
  let runnerExited = false
  runner.on('error', (error) => {
    runnerExited = true
    console.error(`[dev] Could not start services: ${error.message}`)
    process.exitCode = 1
  })
  runner.on('exit', (code) => {
    runnerExited = true
    process.exitCode = code ?? 1
  })

  try {
    await Promise.all(services.map(([name]) => {
      const url = name === 'backend' ? backendUrl : frontendUrl
      const validate = name === 'backend' ? backendHealthy : frontendHealthy
      return waitForHealthy(name, url, validate, () => runnerExited)
    }))
    console.log('[dev] All requested services are healthy.')
  } catch (error) {
    console.error(`[dev] ${error.message}`)
    runner.kill('SIGINT')
    process.exitCode = 1
  }
})()
