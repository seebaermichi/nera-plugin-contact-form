import { beforeEach, describe, expect, it } from 'vitest'
import { createLogger } from '@nera-static/plugin-utils/log'
import { captureConsole, tempDir, writeFiles } from '@nera-static/test-utils'
import { CONFIG_FILE, defaults, loadConfig, normalizeConfig, SUBJECT_FIELD_TYPES } from '../src/config.js'
import { SUPPORTED_TYPES } from '../src/fields.js'

// The plugin's own logger, so the warnings read exactly as a build prints them.
const { warn } = createLogger('plugin-contact-form')
const normalize = (raw) => normalizeConfig(raw, { warn })
const prefix = `⚠️ plugin-contact-form: ${CONFIG_FILE}: `

let warnings

beforeEach(() => {
    warnings = captureConsole('warn')
})

describe('normalizeConfig', () => {
    it('returns the defaults for an empty or missing config', () => {
        expect(normalize({})).toEqual(defaults())
        expect(normalize(null)).toEqual(defaults())
        expect(normalize(undefined)).toEqual(defaults())
        expect(warnings()).toEqual([])
    })

    it('has the documented defaults', () => {
        expect(defaults()).toEqual({
            recipient: null,
            obfuscation: 'entities',
            honeypot: 'website',
            subject: 'Contact form message',
            subject_field: null,
            submit_label: 'Send message',
            error_required: 'Please fill in all required fields.',
            error_email: 'Please enter a valid email address.',
            checkbox_checked_label: 'Yes',
            checkbox_unchecked_label: 'No',
            intro_text: null,
            consent_text: null,
            fields: [],
        })
    })

    it('trims the recipient and the honeypot name', () => {
        const config = normalize({ recipient: ' hello@example.com ', honeypot: ' url ' })

        expect(config.recipient).toBe('hello@example.com')
        expect(config.honeypot).toBe('url')
        expect(warnings()).toEqual([])
    })

    it('keeps translation keys exactly as written', () => {
        const config = normalize({
            subject: ' contact_subject ',
            submit_label: 'contact_submit',
            error_required: 'contact_required',
            error_email: 'contact_email',
            checkbox_checked_label: 'Ja',
            checkbox_unchecked_label: 'Nein',
            intro_text: '<p>Hello</p>',
            consent_text: 'See our <a href="/privacy.html">privacy policy</a>.',
        })

        expect(config).toMatchObject({
            subject: ' contact_subject ',
            submit_label: 'contact_submit',
            error_required: 'contact_required',
            error_email: 'contact_email',
            checkbox_checked_label: 'Ja',
            checkbox_unchecked_label: 'Nein',
            intro_text: '<p>Hello</p>',
            consent_text: 'See our <a href="/privacy.html">privacy policy</a>.',
        })
        expect(warnings()).toEqual([])
    })

    it('treats a key present but empty (null) like an absent key', () => {
        expect(normalize({ recipient: null, subject: null, fields: null })).toEqual(defaults())
        expect(warnings()).toEqual([])
    })

    it('warns about a value that is not text and keeps the default', () => {
        const config = normalize({ recipient: 42, honeypot: '  ', subject: true, intro_text: ['x'] })

        expect(config).toEqual(defaults())
        expect(warnings()).toEqual([
            `${prefix}invalid recipient 42, ignoring it`,
            `${prefix}invalid honeypot "  ", using "website"`,
            `${prefix}invalid subject true, using "Contact form message"`,
            `${prefix}invalid intro_text ["x"], ignoring it`,
        ])
    })

    // 1.x ignored an empty or blank string silently. The outcome is the same
    // (the default), but the shared reader says so.
    it('warns about an empty or blank string and keeps the default', () => {
        const config = normalize({
            recipient: '',
            honeypot: '',
            subject: '',
            submit_label: '  ',
            intro_text: '',
            consent_text: '   ',
        })

        expect(config).toEqual(defaults())
        expect(warnings()).toEqual([
            `${prefix}invalid recipient "", ignoring it`,
            `${prefix}invalid honeypot "", using "website"`,
            `${prefix}invalid subject "", using "Contact form message"`,
            `${prefix}invalid submit_label "  ", using "Send message"`,
            `${prefix}invalid intro_text "", ignoring it`,
            `${prefix}invalid consent_text "   ", ignoring it`,
        ])
    })

    it('accepts jsassembly and warns about any other obfuscation', () => {
        expect(normalize({ obfuscation: 'jsassembly' }).obfuscation).toBe('jsassembly')
        expect(normalize({ obfuscation: 'entities' }).obfuscation).toBe('entities')
        expect(warnings()).toEqual([])

        expect(normalize({ obfuscation: 'js-assembly' }).obfuscation).toBe('entities')
        expect(warnings()).toEqual([`${prefix}invalid obfuscation "js-assembly", using "entities"`])
    })

    it('reads the fields and prefixes their warnings with the file', () => {
        const config = normalize({ fields: [{ name: 'name' }, 'just-a-string'] })

        expect(config.fields.map((field) => field.name)).toEqual(['name'])
        expect(warnings()).toEqual([`${prefix}ignoring a field that is not a mapping.`])
    })

    it('warns about fields that are no list', () => {
        expect(normalize({ fields: { name: 'x' } }).fields).toEqual([])
        expect(warnings()).toEqual([`${prefix}invalid fields {"name":"x"}, using []`])
    })

    it('warns about an unknown key, an inherited name included, and a non-mapping top level', () => {
        expect(normalize({ recipent: 'a@b.com', constructor: 'x' })).toEqual(defaults())
        expect(warnings()).toEqual([
            `${prefix}ignoring unknown key "recipent"`,
            `${prefix}ignoring unknown key "constructor"`,
        ])
        expect(normalize(['x'])).toEqual(defaults())
        expect(warnings()).toHaveLength(3)
    })

    it('hands out a fresh default config on every call', () => {
        defaults().fields.push({ name: 'x' })
        expect(defaults().fields).toEqual([])
        expect(normalize({}).fields).toEqual([])
    })
})

describe('subject_field', () => {
    const field = (type) => ({ name: 'topic', type, options: ['a', 'b'] })
    const typeWarning = (type) =>
        `${prefix}ignoring \`subject_field\`, field "topic" is a ${type}; ` +
        'use a field of type text, email, tel, select, radio.'

    it.each(['text', 'email', 'tel', 'select', 'radio'])('accepts the name of a %s field', (type) => {
        expect(normalize({ subject_field: 'topic', fields: [field(type)] }).subject_field).toBe('topic')
        expect(warnings()).toEqual([])
    })

    it.each(['textarea', 'checkbox'])('warns about a %s field and ignores the key', (type) => {
        expect(normalize({ subject_field: 'topic', fields: [field(type)] }).subject_field).toBeNull()
        expect(warnings()).toEqual([typeWarning(type)])
    })

    it('knows for every supported type whether it can supply the subject', () => {
        expect(SUPPORTED_TYPES.filter((type) => !SUBJECT_FIELD_TYPES.includes(type))).toEqual(['textarea', 'checkbox'])
    })

    it('trims the name', () => {
        expect(normalize({ subject_field: ' topic ', fields: [field('text')] }).subject_field).toBe('topic')
        expect(warnings()).toEqual([])
    })

    it('is checked against the fields wherever it stands in the file', () => {
        expect(normalize({ fields: [field('text')], subject_field: 'topic' }).subject_field).toBe('topic')
        expect(warnings()).toEqual([])

        expect(normalize({ fields: [field('textarea')], subject_field: 'topic' }).subject_field).toBeNull()
        expect(warnings()).toEqual([typeWarning('textarea')])
    })

    it('warns about a name no field has and changes nothing else', () => {
        const raw = { recipient: 'hello@example.com', fields: [field('text')] }

        expect(normalize({ ...raw, subject_field: 'Topic' })).toEqual(normalize(raw))
        expect(warnings()).toEqual([`${prefix}ignoring \`subject_field\`, no field is named "Topic".`])
    })

    it('warns once about a value that is no name', () => {
        expect(normalize({ subject_field: 42, fields: [field('text')] }).subject_field).toBeNull()
        expect(normalize({ subject_field: '  ', fields: [field('text')] }).subject_field).toBeNull()
        expect(warnings()).toEqual([
            `${prefix}invalid subject_field 42, ignoring it`,
            `${prefix}invalid subject_field "  ", ignoring it`,
        ])
    })

    it('refuses a name shared with a field that cannot supply the subject', () => {
        expect(normalize({ subject_field: 'topic', fields: [field('text'), field('textarea')] }).subject_field).toBeNull()
        expect(warnings()).toEqual([typeWarning('textarea')])
    })

    it('adds no warning of its own when there is no valid field', () => {
        expect(normalize({ subject_field: 'topic' }).subject_field).toBeNull()
        expect(warnings()).toEqual([])

        expect(normalize({ subject_field: 'topic', fields: ['x'] }).subject_field).toBeNull()
        expect(warnings()).toEqual([`${prefix}ignoring a field that is not a mapping.`])
    })
})

describe('loadConfig', () => {
    it('yields the defaults when the site has no config file', () => {
        expect(loadConfig({ cwd: tempDir('nera-contact-'), warn })).toEqual(defaults())
        expect(warnings()).toEqual([])
    })

    it('reads config/contact-form.yaml from the site root', () => {
        const cwd = tempDir('nera-contact-')
        writeFiles(cwd, { 'config/contact-form.yaml': 'recipient: hello@example.com\nhoneypot: url\n' })

        expect(loadConfig({ cwd, warn })).toEqual({ ...defaults(), recipient: 'hello@example.com', honeypot: 'url' })
    })

    it('honours app.folders.config', () => {
        const cwd = tempDir('nera-contact-')
        writeFiles(cwd, { 'settings/contact-form.yaml': 'recipient: hello@example.com\n' })

        expect(loadConfig({ cwd, app: { folders: { config: 'settings' } }, warn }).recipient).toBe('hello@example.com')
    })
})
