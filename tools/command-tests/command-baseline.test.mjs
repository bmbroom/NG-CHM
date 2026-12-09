import assert from 'node:assert/strict';
import test from 'node:test';
import { loadCommands } from './load-commands.mjs';

const tokens = ['heatmap', 'get-labels', '--map', 'Second Map', 'column'];
const columnLabels = ['sample B', 'sample C'];

function assertIncludesLine(lines, expected) {
  assert.ok(lines.includes(expected), `Missing ${JSON.stringify(expected)} in ${JSON.stringify(lines)}`);
}

test('the command dialog parses quoted text and displays the result', () => {
  const { runDialog } = loadCommands();
  const { lines, errors } = runDialog('heatmap get-labels --map "Second Map" column');

  assert.deepEqual(errors, []);
  assert.equal(lines[0], 'Result:');
  assert.deepEqual(JSON.parse(lines.slice(1).join('\n')), columnLabels);
});

test('linkouts.execCommand returns raw labels for token-array input', () => {
  const { linkouts, messages } = loadCommands();
  const result = linkouts.execCommand(tokens);

  assert.ok(Array.isArray(result));
  assert.deepEqual(Array.from(result), columnLabels);
  assert.deepEqual(messages, { logs: [], errors: [] });
});

test('linkouts.execCommand can print the result without changing its return value', () => {
  const { linkouts, messages } = loadCommands();
  linkouts.showLinkoutOutput(true);
  const result = linkouts.execCommand(tokens);

  assert.deepEqual(Array.from(result), columnLabels);
  assert.deepEqual(messages.errors, []);
  assert.equal(messages.logs[0], 'Result:');
  assert.deepEqual(JSON.parse(messages.logs.slice(1).join('\n')), columnLabels);
});

test('linkouts.execCommand returns undefined for an output-only command', () => {
  const { linkouts, messages } = loadCommands();

  assert.equal(linkouts.execCommand(['heatmap', 'list']), undefined);
  const lines = messages.logs.map((line) => line.trim());
  assertIncludesLine(lines, 'Heatmaps:');
  assertIncludesLine(lines, '(*) Current Map');
  assertIncludesLine(lines, 'Second Map');
  assert.deepEqual(messages.errors, []);
});

test('linkouts.execCommand returns a raw scalar for a preset query', () => {
  const { linkouts, messages } = loadCommands();

  assert.equal(linkouts.execCommand(['preset', 'get-missing', 'continuous', 'Blue Red']), '#000000');
  assert.deepEqual(messages, { logs: [], errors: [] });
});

test('linkouts.execCommand returns null for a missing preset', () => {
  const { linkouts, messages } = loadCommands();

  assert.equal(linkouts.execCommand(['preset', 'get-missing', 'continuous', 'Not a preset']), null);
  assert.deepEqual(messages.errors, ['Continuous preset Not a preset does not exist.']);
});

test('linkouts.execCommand returns undefined and reports an unknown command', () => {
  const { linkouts, messages } = loadCommands();

  assert.equal(linkouts.execCommand(['not-a-command']), undefined);
  assert.deepEqual(messages.errors, ['Unknown command: not-a-command']);
  assertIncludesLine(messages.logs, 'Available commands:');
});

test('parent baseline: linkouts.execCommand does not parse text input', () => {
  const { linkouts, messages } = loadCommands();

  assert.equal(linkouts.execCommand('heatmap get-labels column'), undefined);
  assert.deepEqual(messages.errors, ['Unknown command: h']);
});

test('parent baseline: linkouts.execCommand does not accept a structured command', () => {
  const { linkouts, messages } = loadCommands();
  const command = {
    command: 'heatmap',
    arguments: { subCommand: 'get-labels', mapName: 'Second Map', axis: 'column' },
  };

  assert.throws(() => linkouts.execCommand(command), { name: 'TypeError' });
  assert.deepEqual(messages, { logs: [], errors: [] });
});

test('the command dialog shows the available commands for bare help', () => {
  const { runDialog } = loadCommands();
  const { lines, errors } = runDialog('help');

  assert.deepEqual(errors, []);
  for (const line of ['Available commands:', 'help', 'heatmap', 'preset', 'covar', 'search']) {
    assertIncludesLine(lines, line);
  }
});

test('the command dialog shows subcommands for help heatmap', () => {
  const { runDialog } = loadCommands();
  const { lines, errors } = runDialog('help heatmap');

  assert.deepEqual(errors, []);
  assertIncludesLine(lines, 'Usage:');
  assertIncludesLine(lines, 'heatmap show [--map name]');
  assertIncludesLine(lines, 'heatmap get-labels [--map name] axis');
});

test('the command dialog shows leaf usage and options for --help', () => {
  const { runDialog } = loadCommands();
  const { lines, errors } = runDialog('heatmap get-labels --help');

  assert.deepEqual(errors, []);
  assertIncludesLine(lines, 'Usage: heatmap get-labels [--map name] axis');
  assertIncludesLine(lines, 'Options:');
  assert.ok(lines.some((line) => line.startsWith('--map name')));
});

test('the command dialog displays parse errors as errors, not results', () => {
  const { runDialog } = loadCommands();
  const { lines, errors } = runDialog('heatmap get-labels --map "Second Map');

  assert.deepEqual(errors, ['Parser: Unterminated double-quote string']);
  assert.ok(!lines.includes('Result:'));
});
