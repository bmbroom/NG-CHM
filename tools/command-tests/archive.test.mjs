import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createContext, runInContext } from 'node:vm';

const javascript = new URL('../../NGCHM/WebContent/javascript/', import.meta.url);
const require = createRequire(javascript);
const zip = require('./lib/zip.min.js');
zip.configure({ useWebWorkers: false });

function matrixManager() {
  let download;
  let rejectLoad;
  class HeatMap {
    constructor(name, _callbacks, getTileLoader, initialized) {
      this.mapName = name;
      this.initialized = initialized;
      getTileLoader(this);
    }
    addJson(name, json) {
      this[name] = json;
      if (this.mapConfig && this.mapData) this.initialized();
    }
    getMapInformation() {
      return this.mapConfig.data_configuration.map_information;
    }
  }
  const context = createContext({
    zip, setTimeout,
    saveAs: (blob, name) => { download = { blob, name }; },
  });
  context.window = context;
  const load = (name) => runInContext(readFileSync(new URL(name, javascript), 'utf8'), context, { filename: name });
  load('NgChm.js');
  const { NgChm } = context;
  NgChm.createNS('NgChm.UTIL', { getDebugFlag: () => false });
  NgChm.createNS('NgChm.HEAT', { HeatMap });
  NgChm.createNS('NgChm.UHM', {
    mapLoadError: (name, error) => rejectLoad(new Error(`Cannot load ${name}: ${error}`)),
    newMessageBox: () => ({ style: {} }),
    setNewMessageBoxHeader() {},
    getNewMessageTextBox: (box) => box,
    setNewMessageBoxButton() {},
    displayNewMessageBox: (box) => assert.fail(box.innerHTML),
  });
  load('MatrixManager.js');
  const { MMGR } = NgChm;
  return {
    MMGR,
    open: (file) => new Promise((resolve, reject) => {
      rejectLoad = reject;
      MMGR.loadZipMaps(file, [], resolve);
    }),
    download: () => download,
  };
}

async function fixtureArchive(names) {
  const writer = new zip.ZipWriter(new zip.BlobWriter());
  for (const name of names) {
    const config = { data_configuration: { map_information: { name } } };
    await writer.add(`${name}/mapConfig.json`, new zip.TextReader(JSON.stringify(config)));
    await writer.add(`${name}/mapData.json`, new zip.TextReader('{}'));
  }
  return writer.close();
}

for (const names of [['First'], ['First', 'Second']]) {
  test(`ZIP save and reopen preserves each map's config and data (${names.length} map(s))`, { timeout: 5000 }, async () => {
    const { MMGR, open, download } = matrixManager();
    await open(await fixtureArchive(names));
    const maps = MMGR.getAllHeatMaps();
    assert.equal(MMGR.getHeatMapByName('Missing'), null);
    for (const map of maps) {
      assert.equal(MMGR.getHeatMapByName(map.mapName), map);
      map.mapConfig.stage2Config = `config ${map.mapName}`;
      map.mapData.stage2Data = `data ${map.mapName}`;
    }
    const lookup = MMGR.getHeatMapByName;
    const calls = [];
    MMGR.getHeatMapByName = (name) => {
      calls.push(name);
      return lookup(name);
    };
    const selected = maps.at(-1);
    const override = { ...selected.mapConfig, stage2Config: 'override' };
    assert.equal(await MMGR.zipSaveMapProperties(selected, override), true);
    assert.deepEqual(calls.sort(), names.flatMap((name) => [name, name]).sort());
    assert.equal(download().name, `${names.at(-1)}.ngchm`);
    await open(download().blob);
    const reopened = MMGR.getAllHeatMaps();
    assert.deepEqual(Array.from(reopened, (map) => map.mapName), names);
    for (const map of reopened) {
      assert.equal(map.mapData.stage2Data, `data ${map.mapName}`);
      assert.equal(map.mapConfig.stage2Config, map.mapName === selected.mapName ? 'override' : `config ${map.mapName}`);
    }
  });
}