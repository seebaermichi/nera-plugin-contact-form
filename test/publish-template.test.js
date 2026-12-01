import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { publishTemplateSuite } from '@nera-static/test-utils'
import { ROOT } from './helpers.js'

// `npx nera-contact-form` (bin/publish-template.js): the fleet's standard
// cases, run against the real bin in a temporary Nera project.

publishTemplateSuite({
    root: ROOT,
    pluginName: 'plugin-contact-form',
    templates: ['contact-form.pug'],
})

describe('publish-template command', () => {
    it('is the package bin and npm script, under the plugin name only', () => {
        const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf-8'))

        expect(pkg.bin).toEqual({ 'nera-contact-form': 'bin/publish-template.js' })
        expect(pkg.scripts['publish-template']).toBe('node ./bin/publish-template.js')
        expect(pkg.files).toEqual(expect.arrayContaining(['assets', 'views']))
    })
})
