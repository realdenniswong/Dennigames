// Keep the user-selected installer in the browser for later visits to this origin.
const installerStore = (() => {
  const databaseName = 'openlf2-installer';
  const storeName = 'files';
  const key = 'LF2_v2.0a.exe';

  function open() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(databaseName, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(storeName);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function transact(mode, operation) {
    const database = await open();
    try {
      return await new Promise((resolve, reject) => {
        const transaction = database.transaction(storeName, mode);
        const request = operation(transaction.objectStore(storeName));
        transaction.oncomplete = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      });
    } finally {
      database.close();
    }
  }

  return {
    load: () => transact('readonly', store => store.get(key)),
    save: file => transact('readwrite', store => store.put(file, key)),
    remove: () => transact('readwrite', store => store.delete(key))
  };
})();

// The standalone launcher calls this when Start is pressed without a selected file.
function installerDownload() {
  const input = document.getElementById('installer');
  const status = document.getElementById('status');
  document.getElementById('progress').hidden = true;
  status.textContent = 'Choose an LF2 v2.0a installer.';
  return new Promise((resolve, reject) => {
    const picker = new AbortController();
    const options = {signal: picker.signal};
    input.addEventListener('change', () => {
      picker.abort();
      resolve(input.files[0]);
    }, options);
    input.addEventListener('cancel', () => {
      picker.abort();
      reject(new Error('No installer selected.'));
    }, options);
    input.click();
  });
}
