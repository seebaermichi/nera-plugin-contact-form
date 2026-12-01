import fs from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { captureConsole, useSiteCwd } from '@nera-static/test-utils'
import * as plugin from '../index.js'
import { appFor, ROOT } from './helpers.js'

const CONFIG = `
recipient: hello@example.com
subject: Contact form message
fields:
    - name: name
      label: Your name
      type: text
      required: true
    - name: email
      label: Your email
      type: email
      required: true
    - name: message
      label: Message
      type: textarea
      required: true
`

let warnings

beforeEach(() => {
    warnings = captureConsole('warn')
})

describe('plugin hooks', () => {
    it('exports the two hooks and nothing else', () => {
        expect(Object.keys(plugin).sort()).toEqual(['getAppData', 'getAssets'])
    })

    it('exports synchronous hooks, as core expects', () => {
        expect(plugin.getAppData.constructor.name).toBe('Function')
        expect(plugin.getAssets.constructor.name).toBe('Function')
    })

    it('tolerates being called without app data', () => {
        useSiteCwd()

        expect(plugin.getAppData({})).toEqual({})
        expect(plugin.getAppData()).toEqual({})
    })
})

describe('the core guard', () => {
    const site = (version) => useSiteCwd({
        'node_modules/@nera-static/core/package.json': JSON.stringify({ name: '@nera-static/core', version }),
    })

    it('fails the build on a core without the getAssets hook', () => {
        site('4.12.0')

        expect(() => plugin.getAppData({ app: {} })).toThrow(
            'plugin-contact-form: @nera-static/core 4.12.0 is too old; it needs >= 4.13.0 ' +
                '(the getAssets hook, which ships the form script).',
        )
    })

    it('passes on the first core with the hook', () => {
        site('4.13.0')

        expect(() => plugin.getAppData({ app: {} })).not.toThrow()
    })
})

describe('getAssets', () => {
    it('ships the browser script to _nera/contact-form.js', () => {
        const entries = plugin.getAssets()

        expect(entries).toEqual([{ from: path.join(ROOT, 'assets/contact-form.js'), to: '_nera/contact-form.js' }])
        expect(fs.statSync(entries[0].from).isFile()).toBe(true)
    })
})

describe('getAppData', () => {
    it('exposes a contactForm with the configured fields', () => {
        const { contactForm } = appFor(CONFIG)

        expect(contactForm.fields.map((field) => field.name)).toEqual(['name', 'email', 'message'])
        expect(warnings()).toEqual([])
    })

    it('preserves existing app data', () => {
        expect(appFor(CONFIG, { title: 'Test Site' }).title).toBe('Test Site')
    })

    it('carries user-facing strings as keys and defaults the unset ones', () => {
        const { contactForm } = appFor(CONFIG)

        expect(contactForm.subject).toBe('Contact form message')
        expect(contactForm.submitLabel).toBe('Send message')
        expect(contactForm.messages).toEqual({
            required: 'Please fill in all required fields.',
            email: 'Please enter a valid email address.',
        })
        expect(contactForm.booleanLabels).toEqual({ checked: 'Yes', unchecked: 'No' })
        expect(contactForm.errorClass).toBe('contact-form__input--error')
    })

    it('entity-encodes the recipient by default and never carries it plainly', () => {
        const { contactForm } = appFor(CONFIG)

        expect(contactForm.recipientMode).toBe('entities')
        expect(contactForm.recipient).not.toContain('hello@example.com')
        expect(contactForm.recipient).toContain('&#')
        expect(contactForm).not.toHaveProperty('recipientCodes')
    })

    it('returns app untouched and warns when the config is missing', () => {
        const result = appFor(null, { title: 'Test Site' })

        expect(result).toEqual({ title: 'Test Site' })
        expect(warnings()).toEqual([
            '⚠️ plugin-contact-form: no `recipient` configured — the contact form will not render.',
        ])
    })

    it('does not set contactForm without a recipient', () => {
        expect(appFor('fields:\n  - name: name\n    label: Name\n')).not.toHaveProperty('contactForm')
    })

    it('does not set contactForm without any valid field', () => {
        expect(appFor('recipient: hello@example.com\n')).not.toHaveProperty('contactForm')
        expect(warnings()).toEqual([
            '⚠️ plugin-contact-form: no valid `fields` configured — the contact form will not render.',
        ])
    })

    it('names the config file in a warning about its content', () => {
        appFor('recipient: a@b.com\nfields:\n  - name: n\n    label: N\n    type: color\n')

        expect(warnings()).toEqual([
            '⚠️ plugin-contact-form: config/contact-form.yaml: unknown field type "color" for "n", falling back to "text".',
        ])
    })

    it('warns when a field shares the honeypot name', () => {
        const { contactForm } = appFor('recipient: a@b.com\nfields:\n  - name: website\n    label: Website\n')

        expect(warnings()).toEqual([
            '⚠️ plugin-contact-form: field "website" has the same name as the honeypot — ' +
                'set `honeypot:` to a name no field uses.',
        ])
        expect(contactForm.honeypot).toBe('website')
    })

    it('reads the config from app.folders.config', () => {
        useSiteCwd({ 'settings/contact-form.yaml': CONFIG })

        expect(plugin.getAppData({ app: { folders: { config: 'settings' } } })).toHaveProperty('contactForm')
    })
})
