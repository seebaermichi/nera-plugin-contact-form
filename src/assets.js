import { fileURLToPath } from 'node:url'

/** The browser script `getAssets` hands to core, and where it lands in `public/`. */
export const ASSET_FILES = [{ file: 'contact-form.js', to: '_nera/contact-form.js' }]

/**
 * The script as core copies it: `contact-form.js` to `public/_nera/`, on
 * every build, so the view's script tag never points at a missing file.
 *
 * @returns {{ from: string, to: string }[]}
 */
export function assetEntries() {
    return ASSET_FILES.map(({ file, to }) => ({
        from: fileURLToPath(new URL(`../assets/${file}`, import.meta.url)),
        to,
    }))
}
