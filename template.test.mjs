import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn, execFileSync} from 'node:child_process';
import {mkdtempSync,copyFileSync,cpSync,rmSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {once} from 'node:events';

test('CLI and first server boot keep stone and toilet templates separate', {timeout:60000}, async t => {
  const dir = mkdtempSync(join(process.cwd(), 'badge-test-'));
  t.after(() => rmSync(dir,{recursive:true,force:true}));
  for(const file of ['server.js','package.json','seatstone.glb']) copyFileSync(file,join(dir,file));
  cpSync('lib',join(dir,'lib'),{recursive:true});
  const read = model => readFileSync(join(dir,'templates',model+'-template.svg'),'utf8');
  const run = model => execFileSync(process.execPath,['lib/template-generator.js'],{cwd:dir,env:{...process.env,MODEL:model}});
  run('');
  const stone = read('stone');
  run('toilet');
  assert.ok(read('stone') === stone, 'toilet CLI overwrote stone');
  const toilet = read('toilet');
  assert.ok(stone !== toilet);
  rmSync(join(dir,'templates'),{recursive:true});
  const child = spawn(process.execPath,['server.js'],{cwd:dir,env:{...process.env,PORT:'0',MODEL:''}});
  let output = '';
  try {
    for await(const chunk of child.stdout) {
      output += chunk;
      if(output.includes('http://localhost:')) break;
    }
    assert.match(output,/http:\/\/localhost:/);
    assert.ok(read('stone') === stone, 'unexpected stone template');
    assert.ok(read('toilet') === toilet, 'unexpected toilet template');
  } finally {
    if(child.exitCode === null) {
      const closed = once(child,'close');
      child.kill();
      await closed;
    }
  }
});
