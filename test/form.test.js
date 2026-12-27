import { describe, expect, it } from 'vitest'
import { normalizeConfig } from '../src/config.js'
import { buildContactForm } from '../src/form.js'

const FIELDS = [{ name: 'name', label: 'Your name', required: true }]

/** `buildContactForm` for a raw config, plus the warnings it gave. */
function build(raw) {
    const warnings = []
    const warn = (message) => warnings.push(message)
    return { contactForm: buildContactForm(normalizeConfig(raw, { warn }), { warn }), warnings }
}

describe('buildContactForm', () => {
    it('builds the documented shape from the defaults', () => {
        expect(build({ recipient: 'a@b.c', fields: FIELDS })).toEqual({
            contactForm: {
                recipientMode: 'entities',
                honeypot: 'website',
                errorClass: 'contact-form__input--error',
                submitLabel: 'Send message',
                subject: 'Contact form message',
                messages: {
                    required: 'Please fill in all required fields.',
                    email: 'Please enter a valid email address.',
                },
                booleanLabels: { checked: 'Yes', unchecked: 'No' },
                fields: [
                    { name: 'name', label: 'Your name', type: 'text', required: true, placeholder: '', options: [] },
                ],
                recipient: '&#97;&#64;&#98;&#46;&#99;',
            },
            warnings: [],
        })
    })

    it('gives no form and warns without a recipient', () => {
        expect(build({ fields: FIELDS })).toEqual({
            contactForm: null,
            warnings: ['no `recipient` configured — the contact form will not render.'],
        })
    })

    it('gives no form and warns without a valid field', () => {
        expect(build({ recipient: 'a@b.c' })).toEqual({
            contactForm: null,
            warnings: ['no valid `fields` configured — the contact form will not render.'],
        })
    })

    it('carries only char codes in jsassembly mode', () => {
        const { contactForm } = build({ recipient: 'hello@example.com', obfuscation: 'jsassembly', fields: FIELDS })

        expect(contactForm.recipientMode).toBe('jsassembly')
        expect(contactForm).not.toHaveProperty('recipient')
        expect(String.fromCharCode(...JSON.parse(contactForm.recipientCodes))).toBe('hello@example.com')
    })

    it('adds introText and consentText only when configured', () => {
        expect(build({ recipient: 'a@b.c', fields: FIELDS }).contactForm).not.toHaveProperty('introText')
        expect(build({ recipient: 'a@b.c', fields: FIELDS }).contactForm).not.toHaveProperty('consentText')

        const { contactForm } = build({ recipient: 'a@b.c', fields: FIELDS, intro_text: 'Hi', consent_text: 'OK' })

        expect(contactForm).toMatchObject({ introText: 'Hi', consentText: 'OK' })
    })

    it('carries subjectField only when a valid subject_field is set', () => {
        const raw = { recipient: 'a@b.c', fields: FIELDS }
        const withKey = build({ ...raw, subject_field: 'name' })
        const withBadKey = build({ ...raw, subject_field: 'nope' })

        expect(withKey).toEqual({ contactForm: { ...build(raw).contactForm, subjectField: 'name' }, warnings: [] })
        expect(withBadKey.contactForm).toEqual(build(raw).contactForm)
        expect(withBadKey.contactForm).not.toHaveProperty('subjectField')
        expect(withBadKey.warnings).toHaveLength(1)
    })

    it('gives only the missing-fields warning when subject_field is set without a valid field', () => {
        expect(build({ recipient: 'a@b.c', subject_field: 'name' })).toEqual({
            contactForm: null,
            warnings: ['no valid `fields` configured — the contact form will not render.'],
        })
    })

    it('warns when a field shares the honeypot name, without changing the form', () => {
        const { contactForm, warnings } = build({ recipient: 'a@b.c', fields: [{ name: 'website', label: 'Website' }] })

        expect(warnings).toEqual([
            'field "website" has the same name as the honeypot — set `honeypot:` to a name no field uses.',
        ])
        expect(contactForm.honeypot).toBe('website')
        expect(contactForm.fields.map((field) => field.name)).toEqual(['website'])
    })
})
