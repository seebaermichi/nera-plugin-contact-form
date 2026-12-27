# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.1.0] - 2026-12-27

### Added

-   `subject_field` in `config/contact-form.yaml`: the `name` of a field whose value becomes the subject of the email and leaves the body. It takes a field of type `text`, `email`, `tel`, `select` or `radio`; a `select` or `radio` supplies the label of the chosen option. When the visitor leaves the field empty, the fixed `subject` is used. If the form has one other field, the body is that field's value without its label; with more, the `label: value` lines stay. A name no field has, or a field of type `textarea` or `checkbox`, prints a warning and the key is ignored. Without the key the markup is the same as before, and so is the email except for the line breaks below.
-   `app.contactForm.subjectField` and `subjectField` in the `data-contact-config` block, both only with a valid `subject_field`.

A template published by an earlier version does not pass the key on to the script. To use `subject_field`, publish it again with `npx nera-contact-form --force`, which discards your edits to the copy.

### Fixed

-   Line breaks a visitor types into a `textarea` reach the mail client as `%0D%0A`, the form a `mailto:` body requires. They were sent as a bare `%0A`. This applies with and without `subject_field`.

## [2.0.1] - 2026-12-08

### Fixed

-   A `radio` or `select` field is written into the email by the label the visitor chose, not by its option's `value`. A form with `{ value: repair, label: A repair }` mailed `Topic: repair`; it now mails `Topic: A repair`, translated like the form. A customized template whose radio has no surrounding `<label>` still mails the value.

## [2.0.0] - 2026-12-01

### Changed

-   **BREAKING**: the browser script is no longer published into the site. Every build copies it to `public/_nera/contact-form.js` (the `getAssets` hook), and the template loads `/_nera/contact-form.js` instead of `/js/contact-form.js`. The script is therefore always the one of the installed plugin; a site no longer keeps a copy in `assets/js/` that an upgrade never reached. `npx nera-contact-form` publishes the template only. A template published by 1.x keeps loading `/js/contact-form.js` and keeps working as long as the site's own `assets/js/contact-form.js` exists (see Migration).
-   **BREAKING**: requires `@nera-static/core` 4.13.0 or later (now a peer dependency), the first core with the `getAssets` hook. On an older core the build stops with `plugin-contact-form: @nera-static/core <version> is too old; it needs >= 4.13.0 (the getAssets hook, which ships the form script). Update with …` instead of rendering a form whose script is missing.
-   Requires Node.js 22.12.0 or later (`engines` was `>=20.0.0`). This documents the real floor: `@nera-static/core`, which the plugin runs in, already requires it. `@nera-static/plugin-utils` is `^1.10.0` (was `^1.5.0`).
-   Warnings go through the shared Nera logger. The four warnings about an entry of `fields` now name the file: `⚠️ plugin-contact-form: config/contact-form.yaml: ignoring a field with no \`name\`.` The other three keep their text.
-   `obfuscation` with any value but `entities` or `jsassembly` (a typo such as `js-assembly`) still uses `entities`, and now says so in a warning. It was silent.
-   The package entry exports only the hooks `getAppData` and `getAssets`; the logic lives in `src/`. `app.contactForm`, the template's markup, its BEM classes and its `data-contact-*` attributes are unchanged. The browser script is the same code, in `assets/contact-form.js` instead of `views/contact-form.js`.
-   README follows the outline every Nera plugin README uses: a key table under Configuration, the sections "Translations", "Data protection and GDPR", "Warnings" and "Known limitations", no Author and Links sections.
-   Internal: the tests use `@nera-static/test-utils` and build a site through `@nera-static/core`, and `npm run lint` runs `nera-stan`. `npm test` now runs the suite once; `npm run test:watch` watches.

### Added

-   `config/contact-form.yaml` is read from the folder `folders.config` in `config/app.yaml` names, `config/` by default. The plugin used to read `config/` only.
-   Config checks: an unknown key (`recipent:`, also a name every JavaScript object inherits such as `constructor:`), a value of the wrong type (`recipient: 42`, `subject: true`, `fields:` that is no list) and an empty or blank string (`subject: ""`, `intro_text: "  "`, `honeypot: ""`) each print a warning naming `config/contact-form.yaml`, and the default is used. Before, such a value was ignored silently; the form itself is unchanged. To leave a key unset without a warning, remove it or leave its value empty (`intro_text:`).

### Removed

-   **BREAKING**: the binary `publish-template`. `nera-contact-form`, the same command under the plugin's own name, stays, as does `nera add contact-form`. `@nera-static/plugin-social-media-links` shipped a binary of the same generic name, and the two collided in `node_modules/.bin`.
-   `LICENSE` from `files` in `package.json`; npm packs it anyway.

### Migration from v1.x

1.  Update Nera first if `@nera-static/core` is older than 4.13.0: `npm update @nera-static/nera`.
2.  Publish the template again, so it loads the script from its new place, and delete the copy of the script 1.x put into your site:

    ```bash
    # themed site (what `nera new` scaffolds)
    npx nera-contact-form --force
    rm theme/assets/js/contact-form.js

    # older site without theme/
    npx nera-contact-form --force
    rm assets/js/contact-form.js
    ```

    `--force` overwrites `vendor/plugin-contact-form/contact-form.pug`. If you edited that file, change its last line by hand instead:

    ```pug
    //- before
    script(src='/js/contact-form.js')
    //- after
    script(src='/_nera/contact-form.js')
    ```

    The same goes for a template of your own that loads the script. If you do neither, the form keeps working with the 1.x script in your site, which no upgrade updates.
3.  Replace the binary name in your scripts and docs:

    ```bash
    # before
    npx publish-template
    # after
    npx nera-contact-form
    ```

## [1.1.2] - 2026-11-19

### Fixed

-   The shipped `config/contact-form.yaml` no longer sets `recipient: hello@example.com`. `nera add contact-form` copies that file into a site that has none, which rendered a form addressing mail to example.com. The recipient is now a commented-out example: until the site sets its own, the form does not render and the build warns. A site that got the file that way should replace `hello@example.com` with its own address.

## [1.1.1] - 2026-10-08

### Fixed

-   A field with the same `name` as the honeypot (default `website`) rendered
    two elements with `id="contact-website"` — invalid HTML, with no hint why.
    The plugin now logs a warning naming the clash. Rendered output is
    unchanged.
-   README: the Usage example now works on a site scaffolded with `nera new`.
    It placed the layout in root `views/` and extended `layouts/default`, both
    of which fail on the scaffold's `theme/views/` + `layouts/layout`; it told
    you to run `npm run render`, which a thin site does not have (`nera build`);
    and its page example began with a filename comment above the frontmatter,
    which made Nera skip the page silently.
-   README: Template Publishing now says the template is skipped per
    **directory** (a deleted `contact-form.pug` is not restored, exit 0) while
    the script is skipped per file, and that `--force` is what delivers a newer
    template and script. It previously said every existing file is skipped.
-   README: the Nera floor is stated as v4.1.0+ with the feature named
    (verified by rendering on 4.1.0); it claimed v4.3.0+ without a reason. The
    root-absolute `include /vendor/…` alternative (v4.3.0+) and the `theme/`
    layout (v4.6.0+) are named separately.

### Added

-   README: `app.contactForm` is documented (shape, and absent rather than
    empty when the form is not configured); the BEM list gains
    `.contact-form__label-text`, `.contact-form__recipient` and
    `.contact-form__decoy`; field notes cover a required checkbox, the required
    `select` placeholder, skipped malformed fields and the honeypot-name clash;
    a typo in `obfuscation` is documented as falling back to `entities`.
-   README: Generated Output (rendered by `nera build`), Development watch-mode
    note, Contributing, Author, Links and Compatibility sections, and the
    `## 📦 License` heading, matching the rest of the plugin fleet.

## [1.1.0] - 2026-07-24

### Changed

-   **Publishing is now theme-aware.** `npx nera-contact-form` publishes the
    template and client script into `theme/views/vendor/` and `theme/assets/js/`
    on a themed site (and still into root `views/`/`assets/` on a legacy one),
    so a themed build finds them where the layered view resolver looks. The
    client-JS copy now goes through `plugin-utils`' `publishAsset` instead of a
    hand-rolled root `assets/js/` copy.
-   Raised the minimum `@nera-static/plugin-utils` to `^1.5.0`, which adds the
    theme-aware `publishAsset` / `resolveAssetsDir` used above. No template,
    config, or `app.contactForm` contract changed.

## [1.0.0] - 2026-07-24

### Added

-   Initial release: a backend-free contact form for Nera that builds a `mailto:`
    link from configurable fields on submit.
-   `getAppData` hook exposing the form from `config/contact-form.yaml`
    (synchronous, Nera v4.3.0+ compatible).
-   Supported field types: `text`, `email`, `tel`, `textarea`, `select`,
    `checkbox`, `radio`, with per-field `label`, `required`, `placeholder`, and
    `options`.
-   **Translatable via Nera's `t()` helper**: fields are declared once and every
    user-facing value (labels, placeholders, subject, messages, checkbox
    `Yes/No` labels, submit label) is a translation key resolved per page
    language from `config/app.yaml` — no per-language form duplication. A key
    with no translation renders literally, so single-language sites need no
    setup.
-   All user-facing text is delivered to the browser through an inert
    `<script type="application/json">` config block, so the shipped client
    script contains no strings of its own.
-   Recipient obfuscation: `entities` (default) keeps the address out of readable
    source as HTML numeric entities; `jsassembly` emits only character codes and
    rebuilds the address in JavaScript.
-   Honeypot field that silently drops bot submissions and is named nowhere in the
    page — the client identifies it structurally, as the one named control
    without a `data-contact-field` marker.
-   Client-side required-field and email validation with configurable messages.
-   Shipped Pug template (`contact-form.pug`) with BEM-compatible markup and a
    dependency-free client script (`contact-form.js`), both published via
    `npx nera-contact-form` (skip-if-exists, `--force` to overwrite).
