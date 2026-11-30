// Arquivos do usuário: baixar o export e ler o arquivo a importar (ADR 0021).

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024; // o mesmo limite do servidor

/** Lê um File (ou algo com size e text()) e devolve o JSON, com mensagens claras em PT-BR. */
export async function readJsonFile(file, maxBytes = MAX_IMPORT_BYTES) {
  if (!file || !file.size) throw new Error('Escolha um arquivo .json exportado pelo MIRROR.');
  if (file.size > maxBytes) throw new Error('Arquivo grande demais (máximo de 2 MB).');
  try {
    return JSON.parse(await file.text());
  } catch {
    throw new Error('O arquivo não é um JSON válido.');
  }
}

/** Faz o navegador baixar `data` como arquivo .json. */
export function saveJson(data, filename) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
