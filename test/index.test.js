import { beforeEach, describe, expect, it } from 'vitest'
import { captureConsole, useSiteCwd } from '@nera-static/test-utils'
import * as plugin from '../index.js'
import { appFor } from './helpers.js'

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
    it('exports a synchronous getAppData, as core expects', () => {
        expect(Object.keys(plugin)).toContain('getAppData')
        expect(plugin.getAppData.constructor.name).toBe('Function')
    })

    it('tolerates being called without app data', () => {
        useSiteCwd()

        expect(plugin.getAppData({})).toEqual({})
        expect(plugin.getAppData()).toEqual({})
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
