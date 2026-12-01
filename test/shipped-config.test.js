import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadYaml } from '@nera-static/test-utils'
import { defaults, normalizeConfig } from '../src/config.js'
import { buildContactForm } from '../src/form.js'

// `nera add contact-form` copies this file into a site that has none. A sample
// recipient would render a form that addresses mail to example.com; without
// one the form does not render and the build says why.
const shipped = path.join(import.meta.dirname, '../config/contact-form.yaml')

/** The shipped file read as a build reads it, plus the warnings it gave. */
function read() {
    const warnings = []
    return { config: normalizeConfig(loadYaml(shipped), { warn: (message) => warnings.push(message) }), warnings }
}

describe('config/contact-form.yaml', () => {
    it('reads without a warning', () => {
        expect(read().warnings).toEqual([])
    })

    it('sets every key but the sample fields to its default', () => {
        expect({ ...read().config, fields: [] }).toEqual(defaults())
    })

    it('sets no recipient, so a copied file renders no form', () => {
        const { config } = read()

        expect(loadYaml(shipped)).not.toHaveProperty('recipient')
        expect(buildContactForm(config)).toBeNull()
    })

    it('ships a usable set of sample fields, one of every type but radio', () => {
        expect(read().config.fields.map((field) => field.type)).toEqual([
            'text',
            'email',
            'tel',
            'select',
            'textarea',
            'checkbox',
        ])
    })
})

describe('package.json files', () => {
    // index.js imports src/, so a tarball without it fails on import.
    it('ships the config, the entry point and src/', () => {
        const pkg = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../package.json'), 'utf-8'))
        expect(pkg.files).toEqual(expect.arrayContaining(['config', 'index.js', 'src']))
    })
})
