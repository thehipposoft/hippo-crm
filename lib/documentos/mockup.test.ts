import { describe, expect, it } from 'vitest'
import { CABECERAS_MOCKUP, problemaMockup, respuestaMockup } from './mockup'

describe('mockup', () => {
  it('se sirve en sandbox sin allow-same-origin', () => {
    const csp = CABECERAS_MOCKUP['Content-Security-Policy']
    expect(csp.startsWith('sandbox ')).toBe(true)
    expect(csp).toContain('allow-scripts')
    expect(csp).not.toContain('allow-same-origin')
  })

  it('sin HTML responde 404', async () => {
    expect(respuestaMockup(null).status).toBe(404)
    const ok = respuestaMockup('<html></html>')
    expect(ok.status).toBe(200)
    expect(ok.headers.get('content-type')).toContain('text/html')
    expect(await ok.text()).toBe('<html></html>')
  })

  it('solo acepta .html de hasta 5 MB', () => {
    expect(problemaMockup({ name: 'home.html', size: 1000 })).toBeNull()
    expect(problemaMockup({ name: 'HOME.HTM', size: 1000 })).toBeNull()
    expect(problemaMockup({ name: 'home.pdf', size: 1000 })).toMatch(/html/)
    expect(problemaMockup({ name: 'home.html', size: 6 * 1024 * 1024 })).toMatch(/5 MB/)
  })
})
