// Match the two installers verified by OpenLF2 v1.2.0 in src/resources/installer.cpp.
const installerHashes = new Map([
  [29586263, '540c485547e234b0d09595f54d067aafd7176092c308aca61868f3cbc03030e1'],
  [31904750, '2d9629fa1ca67d636c595842aafeb563603b97de4c8530d0bcb7641ad717e9ee']
]);

async function matchesInstaller(bytes) {
  const expected = installerHashes.get(bytes.length);
  if (!expected || bytes[0] !== 0x4d || bytes[1] !== 0x5a) return false;
  // OpenLF2 itself verifies the digest even on HTTP previews without Web Crypto.
  if (!crypto.subtle) return true;
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  return hash === expected;
}

async function readInstaller(file) {
  const name = file.name || 'Saved installer';
  const header = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const signature = new TextDecoder().decode(header).trimStart();
  if (/^<(!doctype|html|head|body)/i.test(signature)) {
    throw new Error(name + ' is a web page. Choose the downloaded .exe file in Files.');
  }
  if (signature.startsWith('PK\x03\x04')) {
    const { unzip } = await import('../dtx-web/dist/parser-v20.js');
    const entries = await unzip(file, (path, size) => /\.exe$/i.test(path) && installerHashes.has(size));
    for (const bytes of entries.values()) {
      if (await matchesInstaller(bytes)) return bytes;
    }
    throw new Error(name + ' contains no supported LF2 v2.0a installer. Choose LF2_v2.0a.exe or lf2_v20a_Setup.exe.');
  }

  const expected = 'OpenLF2 needs LF2_v2.0a.exe (29,586,263 bytes) or lf2_v20a_Setup.exe (31,904,750 bytes).';
  if (file.size > 32 * 1024 * 1024) {
    throw new Error(name + ' is ' + file.size.toLocaleString() + ' bytes. ' + expected);
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const description = name + ' (' + bytes.length.toLocaleString() + ' bytes)';
  if (!bytes.length) throw new Error(name + ' is empty. Finish downloading it in Files, then try again.');
  if (await matchesInstaller(bytes)) return bytes;
  // Accept extra leading or trailing bytes only if the entire embedded file verifies.
  for (const size of installerHashes.keys()) {
    if (!crypto.subtle || size >= bytes.length) continue;
    const first = bytes.subarray(0, size);
    if (await matchesInstaller(first)) return first;
    const last = bytes.subarray(-size);
    if (await matchesInstaller(last)) return last;
  }
  throw new Error(description + ' does not match either supported file. ' + expected);
}
