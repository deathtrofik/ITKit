# IT Kit for Wox

Handy tools and generators for everyday tasks in Wox 2.5.3 and later. The default trigger is `kit`. The interface follows Wox's language (English and Russian).

Author: deathtrofik.

![IT Kit in Wox](images/screenshot.png)

## Tools

- **Formatters**: JSON, YAML, HTML, CSS, JavaScript, TypeScript and Markdown. JSON formatting preserves the original number and string tokens and duplicate object keys. The other formatters use Prettier.
- **Converters**: JSON ↔ YAML. Conversion uses the JSON data model: comments and YAML-specific formatting are not retained, and duplicate keys, cyclic references and unsafe integers are rejected. Floating-point values are subject to JavaScript number precision.
- **Encoding**: UTF-8 text ↔ Base64, URL component encoding and decoding, and JWT decoding. The JWT decoder reads the header and payload of a three-part token, optionally prefixed with `Bearer`, and preserves their JSON number tokens. It does **not** verify the signature, expiry, issuer or audience. Base64 decoding requires valid UTF-8 text.
- **Cron**: describe an expression, inspect its fields, see up to five upcoming runs, and build an expression from editable fields and presets. Presets populate the custom fields, which remain editable. It recognizes standard five-field cron expressions (including lists, ranges, steps, month/weekday names and common nicknames) and fixed one-time seven-field Quartz expressions such as `0 30 9 15 6 ? 2027`. Six-field expressions and other Quartz features are not supported. Choose a time zone in the cron window; it is saved and used for both recurring and one-time calculations and previews. The default is the computer's system time zone. Ambiguous or nonexistent one-time local times are rejected. When both day-of-month and day-of-week are restricted in a five-field expression, they use traditional cron OR semantics. The expression itself does not contain a time zone; configure it separately in the scheduler. The plugin calculates schedules but does not execute or install them.
- **Generators → UUID / GUID → v4 or v7**: generates one identifier and lists twelve combinations with or without hyphens, lower or upper case, and no quotes, single quotes, or double quotes. Select a row and press Enter to copy it, or choose the regenerate action to generate another identifier.
- **Generators → Random data**: browse 27 categories of test data using Faker, including names, addresses, contact details, dates, text, files, company and finance data, images, vehicle details, and CUID2. Select a row to copy its displayed value. The action panel also offers paste, refresh, pin/unpin, and editing or deleting custom generators. Paste requires a Wox version with the `Paste` API and a valid target window.

Browse the groups or search directly, for example `kit cron`, `kit cron 0 9 * * 1-5`, `kit formatters json`, `kit converters yaml`, `kit encoding base64`, `kit jwt`, `kit generators uuid` or `kit uuid v7`. A tool processes clipboard text and copies the result, or opens a separate resizable editor if the input is missing or invalid. Use the **Enter data** action to open the editor directly; `kit json input` does the same for JSON. Clipboard contents are processed locally. UUID v7 contains the current time; values created in the same millisecond are not guaranteed to be monotonic.

At `kit`, feature groups appear first, followed by a separate **Recommended actions** section. The plugin recognizes supported cron expressions, JWT, JSON, structured YAML, URLs and URL-encoded text, readable Base64, HTML, CSS, JavaScript, TypeScript, Markdown, and general text, and offers applicable existing tools. Detection is heuristic for ambiguous formats and checks that the operation succeeds before recommending it. Converter and formatter rows preview the result in native Wox code or text blocks, or explain what input is needed. A preview uses the clipboard snapshot from the current query, while the selected action re-reads the clipboard. Large previews are limited. Clipboard data is processed locally.

For random data, use `kit random`, `kit random person`, `kit random имя`, or `kit random locale ru`. Initially, the data locale follows Wox's English or Russian interface; choose **Data locale** to select any Faker locale independently. Regional locales also use data from their parent language and Faker's neutral base. Generators unavailable in the selected locale are hidden instead of silently falling back to English. For example, Faker's Russian data does not currently include food; choose an English data locale to use those generators. Saved custom generators remain editable if their data becomes unavailable.

Choose **Create custom generator** to name a template, see an automatically updating preview, and save it. For example, `{{person.firstName}} {{person.lastName}} <{{internet.email}}>` creates a name and address, and `{{number.int({"min":5,"max":10})}}` creates a bounded integer. Tags use Faker methods and an optional JSON argument. `{{identifiers.cuid2}}` is also available. Templates are validated and restricted to prevent unbounded output. Saved generators and pins use Wox settings and may sync through Wox Cloud Sync.

Data generation runs locally. Faker passwords, financial details, tokens and similar values are test data and must not be used as real credentials.

Pinned items are shown in the random-data catalog. Generator results expose Wox's result identity and restore data for aliases and hotkeys where supported. The default Enter action (copy or paste) can be selected in IT Kit settings.

## Requirements and installation

Wox 2.5.3+, Node.js 20+, and npm are required. The plugin targets Windows, macOS and Linux. On Linux, clipboard detection needs `wl-paste` (Wayland), `xclip`, or `xsel`; manual JSON entry remains available without them. On macOS clipboard reading uses `pbpaste`, and on Windows it uses Windows PowerShell. Clipboard access may be restricted by the desktop session.

Install dependencies and build a package:

```sh
npm install
npm run package
```

Open the resulting `it-kit.wox` file with Wox and confirm the installation. Keep Wox running. Local convenience scripts named `install-local.ps1` and `install-local.sh` may be present in a development workspace; they are intentionally ignored by Git and are not part of a checkout. On Windows, run `powershell -ExecutionPolicy Bypass -File .\install-local.ps1` when the local script exists.

## Development

`npm run typecheck`, `npm run lint`, and `npm test` verify the TypeScript code and core behavior. `npm run package` builds the CommonJS Wox bundle and creates the `.wox` archive. The `src/tools` directory contains the tool logic, `src/platform` contains platform integration, and `src/index.ts` adapts them to Wox.

The plugin also registers `format_json`, `generate_uuid`, `generate_random_data` and `render_random_template` as Wox Plugin Tools. Generated samples are not intentionally written to logs or settings.

The random-data workflow is inspired by the [Raycast Random Data Generator](https://github.com/raycast/extensions/tree/a638ff22dbb5599151a227fa9e4ae1dba3692f3f/extensions/random-data-generator/); the Faker and CUID2 license texts are included in the `.wox` package.
