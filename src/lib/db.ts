import { supabase, isSupabaseEnabled } from './supabase'
import { WorkbookData } from '../types'

const STORAGE_KEY = 'hanmunjae_workbooks'

// LocalStorage 함수들
function getLocalWorkbooks(): WorkbookData[] {
  const stored = localStorage.getItem(STORAGE_KEY)
  return stored ? JSON.parse(stored) : []
}

function saveLocalWorkbooks(workbooks: WorkbookData[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(workbooks))
}

// Supabase 함수들
async function getSupabaseWorkbooks(): Promise<WorkbookData[]> {
  if (!supabase) return []

  const { data: workbooks, error } = await supabase
    .from('workbooks')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching workbooks:', error)
    return []
  }

  if (!workbooks || !supabase) return []

  const sb = supabase // TypeScript null check를 위한 로컬 변수

  // 각 문제집의 문제들을 가져오기
  const workbooksWithQuestions = await Promise.all(
    workbooks.map(async (wb) => {
      const { data: questions } = await sb
        .from('questions')
        .select('*')
        .eq('workbook_id', wb.id)
        .order('number', { ascending: true })

      return {
        id: wb.id,
        name: wb.name,
        type: wb.type,
        pdfFile: wb.pdf_file,
        audioFile: wb.audio_file,
        questions: questions || [],
        createdAt: wb.created_at,
        lastPracticed: wb.last_practiced,
        progress: {
          total: wb.total_questions,
          completed: wb.completed_questions,
          correct: wb.correct_questions,
        },
      } as WorkbookData
    })
  )

  return workbooksWithQuestions
}

async function saveSupabaseWorkbook(workbook: WorkbookData): Promise<void> {
  if (!supabase) return

  // 문제집 저장
  const { error: workbookError } = await supabase
    .from('workbooks')
    .upsert({
      id: workbook.id,
      name: workbook.name,
      type: workbook.type,
      pdf_file: workbook.pdfFile,
      audio_file: workbook.audioFile,
      created_at: workbook.createdAt,
      last_practiced: workbook.lastPracticed,
      total_questions: workbook.progress.total,
      completed_questions: workbook.progress.completed,
      correct_questions: workbook.progress.correct,
      user_id: null, // 익명 사용자
    })

  if (workbookError) {
    console.error('Error saving workbook:', workbookError)
    throw workbookError
  }

  // 기존 문제들 삭제 후 새로 저장
  await supabase.from('questions').delete().eq('workbook_id', workbook.id)

  if (workbook.questions.length > 0) {
    const { error: questionsError } = await supabase
      .from('questions')
      .insert(
        workbook.questions.map((q) => ({
          id: q.id,
          workbook_id: workbook.id,
          number: q.number,
          page_start: q.pageStart,
          page_end: q.pageEnd,
          y_start: q.yStart,
          y_end: q.yEnd,
          answer: q.answer,
          user_answer: q.userAnswer,
          correct: q.correct,
          audio_start: q.audioStart,
          audio_end: q.audioEnd,
        }))
      )

    if (questionsError) {
      console.error('Error saving questions:', questionsError)
      throw questionsError
    }
  }
}

// 통합 API
export async function getAllWorkbooks(): Promise<WorkbookData[]> {
  if (isSupabaseEnabled) {
    return await getSupabaseWorkbooks()
  } else {
    return getLocalWorkbooks()
  }
}

export async function saveWorkbook(workbook: WorkbookData): Promise<void> {
  try {
    if (isSupabaseEnabled) {
      await saveSupabaseWorkbook(workbook)
    } else {
      const workbooks = getLocalWorkbooks()
      const index = workbooks.findIndex((w) => w.id === workbook.id)
      if (index >= 0) {
        workbooks[index] = workbook
      } else {
        workbooks.push(workbook)
      }
      saveLocalWorkbooks(workbooks)
    }
  } catch (error) {
    console.error('saveWorkbook error:', error)
    
    // localStorage 용량 초과 체크
    if (error instanceof Error && error.name === 'QuotaExceededError') {
      throw new Error('저장 공간이 부족합니다. 브라우저 데이터를 정리하거나 더 작은 파일을 사용해주세요.')
    }
    
    throw error
  }
}

export async function deleteWorkbook(id: string): Promise<void> {
  if (isSupabaseEnabled && supabase) {
    const { error } = await supabase.from('workbooks').delete().eq('id', id)
    if (error) {
      console.error('Error deleting workbook:', error)
      throw error
    }
  } else {
    const workbooks = getLocalWorkbooks()
    const filtered = workbooks.filter((w) => w.id !== id)
    saveLocalWorkbooks(filtered)
  }
}
