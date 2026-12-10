// IndexedDB를 사용한 대용량 파일 저장

const DB_NAME = 'hanmunjae_db'
const DB_VERSION = 1
const STORE_NAME = 'workbooks'

let db: IDBDatabase | null = null

// IndexedDB 초기화
async function initDB(): Promise<IDBDatabase> {
  if (db) return db

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      db = request.result
      resolve(db)
    }

    request.onupgradeneeded = (event) => {
      const database = (event.target as IDBOpenDBRequest).result
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }
  })
}

// 모든 문제집 가져오기
export async function getStoredWorkbooks(): Promise<any[]> {
  try {
    const database = await initDB()
    return new Promise((resolve, reject) => {
      const transaction = database.transaction([STORE_NAME], 'readonly')
      const store = transaction.objectStore(STORE_NAME)
      const request = store.getAll()

      request.onsuccess = () => resolve(request.result || [])
      request.onerror = () => reject(request.error)
    })
  } catch (error) {
    console.error('Error getting workbooks from IndexedDB:', error)
    return []
  }
}

// 문제집 저장
export async function saveStoredWorkbook(workbook: any): Promise<void> {
  const database = await initDB()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([STORE_NAME], 'readwrite')
    const store = transaction.objectStore(STORE_NAME)
    const request = store.put(workbook)

    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
  })
}

// 문제집 삭제
export async function deleteStoredWorkbook(id: string): Promise<void> {
  const database = await initDB()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([STORE_NAME], 'readwrite')
    const store = transaction.objectStore(STORE_NAME)
    const request = store.delete(id)

    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
  })
}

// LocalStorage에서 IndexedDB로 마이그레이션
export async function migrateFromLocalStorage(): Promise<void> {
  try {
    const stored = localStorage.getItem('hanmunjae_workbooks')
    if (!stored) return

    const workbooks = JSON.parse(stored)
    if (!Array.isArray(workbooks)) return

    // IndexedDB로 이동
    for (const workbook of workbooks) {
      await saveStoredWorkbook(workbook)
    }

    // 마이그레이션 완료 후 LocalStorage 삭제
    localStorage.removeItem('hanmunjae_workbooks')
    console.log('Migrated', workbooks.length, 'workbooks from LocalStorage to IndexedDB')
  } catch (error) {
    console.error('Migration error:', error)
  }
}
