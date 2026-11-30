import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_IMPORT_BYTES, readJsonFile } from '../js/core/files.js';
import { achievementItem } from '../js/molecules/achievement-item.js';

const fakeFile = (text, size = text.length) => ({ size, text: async () => text });

describe('arquivo de importação', () => {
  it('lê um JSON válido', async () => {
    assert.deepEqual(await readJsonFile(fakeFile('{"format":"mirror-export"}')), { format: 'mirror-export' });
  });

  it('recusa sem arquivo, arquivo vazio, grande demais ou JSON quebrado, com mensagem clara', async () => {
    await assert.rejects(readJsonFile(undefined), /Escolha um arquivo/);
    await assert.rejects(readJsonFile(fakeFile('', 0)), /Escolha um arquivo/);
    await assert.rejects(readJsonFile(fakeFile('{}', MAX_IMPORT_BYTES + 1)), /grande demais/);
    await assert.rejects(readJsonFile(fakeFile('{"a":')), /não é um JSON válido/);
  });
});

describe('conquistas', () => {
  it('mostram como desbloquear e o estado em texto', () => {
    const out = String(achievementItem({ code: '05', name: 'MARATONA', hint: '7 dias de sucesso seguidos', unlocked: false }));
    assert.match(out, /achievement__hint">7 dias de sucesso seguidos/);
    assert.match(out, /bloqueada/);
    assert.doesNotMatch(out, /achievement--unlocked/);
  });
});
