/** Fotos de antes e depois ficam no IndexedDB do aparelho (não cabem no localStorage). */
const DB_NAME = 'meu-salao-fotos'
const STORE = 'fotos'

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const r = fn(db.transaction(STORE, mode).objectStore(STORE))
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}

/** Reduz a foto para no máximo 1080 px e salva como JPEG. */
export async function compress(file: Blob, max = 1080): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * scale)
  canvas.height = Math.round(bmp.height * scale)
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  return new Promise((res) => canvas.toBlob((b) => res(b ?? file), 'image/jpeg', 0.82))
}

export const savePhoto = (id: string, blob: Blob) => tx('readwrite', (s) => s.put(blob, id))
export const getPhoto = (id: string) => tx<Blob | undefined>('readonly', (s) => s.get(id))
export const deletePhoto = (id: string) => tx('readwrite', (s) => s.delete(id))
