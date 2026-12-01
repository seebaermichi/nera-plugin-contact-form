import { describe, expect, it } from 'vitest'
import { normalizeFields, normalizeOptions, SUPPORTED_TYPES } from '../src/fields.js'

/** `normalizeFields` plus the warnings it gave. */
function read(fields) {
    const warnings = []
    return { fields: normalizeFields(fields, { warn: (message) => warnings.push(message) }), warnings }
}

describe('normalizeFields', () => {
    it('fills in every key of a field', () => {
        expect(read([{ name: ' name ' }])).toEqual({
            fields: [{ name: 'name', label: 'name', type: 'text', required: false, placeholder: '', options: [] }],
            warnings: [],
        })
    })

    it('keeps label and placeholder as written, as translation keys', () => {
        const { fields } = read([{ name: 'name', label: 'contact_name', placeholder: 'contact_hint', required: true }])

        expect(fields[0]).toMatchObject({ label: 'contact_name', placeholder: 'contact_hint', required: true })
    })

    it('counts only the literal true as required', () => {
        const { fields } = read([{ name: 'a', required: 'yes' }, { name: 'b', required: 1 }])

        expect(fields.map((field) => field.required)).toEqual([false, false])
    })

    it('supports the seven documented types, in any case', () => {
        expect(SUPPORTED_TYPES).toEqual(['text', 'email', 'tel', 'textarea', 'select', 'checkbox', 'radio'])
        expect(read([{ name: 'a', type: ' Email ' }]).fields[0].type).toBe('email')
    })

    it('falls back to text for an unknown type, with a warning', () => {
        const { fields, warnings } = read([{ name: 'n', label: 'N', type: 'color' }])

        expect(fields[0].type).toBe('text')
        expect(warnings).toEqual(['unknown field type "color" for "n", falling back to "text".'])
    })

    it('drops a malformed field with a warning each', () => {
        const { fields, warnings } = read([
            { name: 'keep', label: 'Keep' },
            null,
            'just-a-string',
            ['a', 'list'],
            { label: 'no-name' },
            { name: '   ' },
        ])

        expect(fields.map((field) => field.name)).toEqual(['keep'])
        expect(warnings).toEqual([
            'ignoring a field that is not a mapping.',
            'ignoring a field that is not a mapping.',
            'ignoring a field that is not a mapping.',
            'ignoring a field with no `name`.',
            'ignoring a field with no `name`.',
        ])
    })

    it('warns about a select or radio without valid options, and still keeps it', () => {
        const { fields, warnings } = read([{ name: 'topic', type: 'select' }, { name: 'reply', type: 'radio', options: [] }])

        expect(fields.map((field) => field.options)).toEqual([[], []])
        expect(warnings).toEqual([
            'field "topic" is a select with no valid options.',
            'field "reply" is a radio with no valid options.',
        ])
    })

    it('reads options only for select and radio', () => {
        expect(read([{ name: 'a', type: 'text', options: ['x'] }]).fields[0].options).toEqual([])
    })

    it('returns no fields for anything but a list', () => {
        expect(read(undefined)).toEqual({ fields: [], warnings: [] })
        expect(read({ name: 'x' })).toEqual({ fields: [], warnings: [] })
    })
})

describe('normalizeOptions', () => {
    it('reads scalars and mappings', () => {
        expect(normalizeOptions(['general', { value: 'sup', label: 'Support' }, 3])).toEqual([
            { value: 'general', label: 'general' },
            { value: 'sup', label: 'Support' },
            { value: '3', label: '3' },
        ])
    })

    it('uses the one given key of a mapping for both', () => {
        expect(normalizeOptions([{ value: 'a' }, { label: 'B' }])).toEqual([
            { value: 'a', label: 'a' },
            { value: 'B', label: 'B' },
        ])
    })

    it('drops empty entries', () => {
        expect(normalizeOptions([null, undefined, {}, { value: '', label: '' }])).toEqual([])
        expect(normalizeOptions('general')).toEqual([])
    })
})
