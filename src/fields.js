// The `fields:` list of config/contact-form.yaml as the template and the
// browser script need it. A malformed entry is dropped with a warning rather
// than reaching the template and failing the whole build.
import { isPlainObject, isText } from '@nera-static/plugin-utils/values'

/**
 * The controls the template and the browser script know how to render. An
 * unknown `type:` falls back to `text` with a warning.
 */
export const SUPPORTED_TYPES = ['text', 'email', 'tel', 'textarea', 'select', 'checkbox', 'radio']

const hasOptions = (type) => type === 'select' || type === 'radio'

/**
 * The `options` of a select or radio field as `{ value, label }` pairs. An
 * entry is a bare scalar (used for both) or a mapping. `label` is a
 * translation key resolved in the template, and the text the email carries.
 * `value` is the raw form value and is never translated.
 * @param {unknown} options
 * @returns {{ value: string, label: string }[]}
 */
export function normalizeOptions(options) {
    if (!Array.isArray(options)) return []

    return options
        .map((option) => {
            if (option === null || option === undefined) return null

            if (isPlainObject(option)) {
                const rawValue = option.value !== undefined ? option.value : option.label
                const value = rawValue !== undefined ? String(rawValue) : ''
                const label = option.label !== undefined ? String(option.label) : value
                return value === '' && label === '' ? null : { value, label }
            }

            const scalar = String(option)
            return { value: scalar, label: scalar }
        })
        .filter(Boolean)
}

/**
 * The field definitions of a `fields:` list. An entry that is no mapping or
 * has no `name` is dropped with a warning; `label` and `placeholder` are kept
 * verbatim as translation keys.
 * @param {unknown} fields
 * @param {{ warn?: (message: string) => void }} [options] where warnings go
 * @returns {{ name: string, label: string, type: string, required: boolean, placeholder: string,
 *     options: { value: string, label: string }[] }[]}
 */
export function normalizeFields(fields, { warn = () => {} } = {}) {
    if (!Array.isArray(fields)) return []

    return fields
        .map((field) => {
            if (!isPlainObject(field)) {
                warn('ignoring a field that is not a mapping.')
                return null
            }

            const name = typeof field.name === 'string' ? field.name.trim() : ''
            if (!name) {
                warn('ignoring a field with no `name`.')
                return null
            }

            let type = typeof field.type === 'string' ? field.type.trim().toLowerCase() : 'text'
            if (!SUPPORTED_TYPES.includes(type)) {
                warn(`unknown field type "${type}" for "${name}", falling back to "text".`)
                type = 'text'
            }

            const options = hasOptions(type) ? normalizeOptions(field.options) : []
            if (hasOptions(type) && options.length === 0) {
                warn(`field "${name}" is a ${type} with no valid options.`)
            }

            return {
                name,
                label: isText(field.label) ? field.label : name,
                type,
                required: field.required === true,
                placeholder: typeof field.placeholder === 'string' ? field.placeholder : '',
                options,
            }
        })
        .filter(Boolean)
}
