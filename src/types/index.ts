export type WorkbookType = 'ncs' | 'aptitude' | 'toeic-lc'

export interface Question {
  id: string
  number: number
  pageStart: number
  pageEnd: number
  yStart?: number
  yEnd?: number
  questionText?: string
  options?: string[]
  answer?: string
  userAnswer?: string
  correct?: boolean
  audioStart?: number
  audioEnd?: number
  sharedAudioWith?: number[]
}

export interface WorkbookData {
  id: string
  name: string
  type: WorkbookType
  pdfFile: string
  audioFile?: string
  questions: Question[]
  createdAt: string
  lastPracticed?: string
  progress: {
    total: number
    completed: number
    correct: number
  }
}

export interface AudioSegment {
  start: number
  end: number
  questions: number[]
}
