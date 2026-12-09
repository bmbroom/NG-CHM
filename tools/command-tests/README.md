# Command reorganization tests

Run from the repository root with Node.js 20 or newer. No install, browser, or
heatmap download is needed.

```sh
node --test tools/command-tests/*.test.mjs
```

`command-baseline.test.mjs` records behavior at `2ddb9a86678a7126f3e679c184557d7bd080e5ab`,
the parent of the command-reorganization WIP. It runs the checkout's viewer
command modules, including the lexer, dialog, and linkout adapter, in a fresh
Node VM for each case. The DOM, viewer services, and two heatmaps are fixtures.
This is a command-layer test, not a browser, rendering, build, or archive test.

`nonce.test.mjs` exercises the shared and legacy nonce exports and the plugin
iframe initialization paths. `archive.test.mjs` uses the viewer's ZIP library
and matrix manager to save and reopen generated single- and multi-map archives.

| Surface | Behavior on the parent |
| --- | --- |
| Dialog text | Quoted arguments can contain spaces; results and parse errors appear in the dialog. |
| Dialog help | `help` lists commands, `help heatmap` lists subcommands, and `heatmap get-labels --help` shows usage and options. |
| Linkout token arrays | A label query returns the raw array; a preset query returns a raw string or `null` when missing; output-only and unknown commands return `undefined`. |
| Linkout result display | Result printing is off by default. Enabling it does not change the returned value. Output-only commands and errors still write messages. |
| Linkout text and structured objects | Text is read as characters, so `heatmap …` reports an unknown command `h`. An object throws `TypeError`. Neither behavior is a contract to preserve. |

Keep this baseline separate from fixes. For each later fix, first add a test
for the intended behavior and run it against the still-unfixed code. When a
slice intentionally adds a supported input form or changes an existing
contract, replace the corresponding parent-only assertion in that slice.
