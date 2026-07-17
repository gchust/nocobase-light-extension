# Light extension source

Put each reusable entry in its own directory:

- JS Block: `src/client/js-blocks/<entry-name>/index.tsx`
- JS Action: `src/client/js-actions/<entry-name>/index.ts`
- JS Field: `src/client/js-fields/<entry-name>/index.tsx`
- JS Item / JS Entry: `src/client/js-items/<entry-name>/index.tsx`
- JS Column: reuse `src/client/js-fields/<entry-name>/index.tsx` because JS Field and JS Column share the same light-extension kind
- RunJS value: `src/client/runjs/<entry-name>/index.ts`

Light Extension supports JS Block, JS Field (including JS Column), JS Action, JS Item, and value-return RunJS entries.

An entry can use `index.ts`, `index.tsx`, `index.js`, or `index.jsx`. Keep entry-specific modules in the same entry directory. Put modules shared by multiple entries in `src/shared/`.

Every entry root must include `entry.json`. Its required `schemaVersion` and `key` fields define the descriptor version and stable technical identity. The key stays unchanged when the entry directory is renamed.

When `entry.json.settings` defines fields, every property is shown as an independent settings menu. Property declaration order controls the menu order. The runtime wraps this field map as an object schema internally, so authors do not need to write `type: "object"` or `properties` at the root. Set `required: true` on a field when it must be configured.

Do not add a `$schema` field. Authoring and runtime validation use the bundled contract directly and never probe a Schema URL over the network.

Use `@nocobase/light-extension-sdk/client` and `@nocobase/light-extension-sdk/shared` for explicit authoring types. Entry settings types are generated from `entry.json.settings` by the authoring workspace.
