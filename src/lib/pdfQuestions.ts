import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { createWorker, PSM } from 'tesseract.js'
import type { PDFDocumentProxy, PDFPageProxy, TextItem } from 'pdfjs-dist/types/src/display/api'
import type { Question } from '../types'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

const CIRCLED_OPTIONS = ['①', '②', '③', '④', '⑤']
const QUESTION_START = /^\s*(?:문제\s*)?(\d{1,3})\s*(?:[.)번]|번\.)?\s*(.*)$/

export interface AnalysisProgress {
  stage: 'text' | 'ocr'
  current: number
  total: number
  percent?: number
}

function base64ToBytes(base64: string): Uint8Array {
  const payload = base64.includes(',') ? base64.split(',').pop() ?? '' : base64
  const binary = atob(payload)
  const bytes = new Uint8Array(binary.length)

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }

  return bytes
}

function normalizeText(text: string): string {
  return text
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function getTextItemLines(items: unknown[]): string {
  const textItems = items.filter(
    (item): item is TextItem =>
      typeof item === 'object' &&
      item !== null &&
      'str' in item &&
      'transform' in item,
  )

  const rows = new Map<number, TextItem[]>()
  for (const item of textItems) {
    const y = Math.round(item.transform[5] / 3) * 3
    const row = rows.get(y) ?? []
    row.push(item)
    rows.set(y, row)
  }

  return normalizeText(
    [...rows.entries()]
      .sort(([firstY], [secondY]) => secondY - firstY)
      .map(([, row]) =>
        row
          .sort((first, second) => first.transform[4] - second.transform[4])
          .map(item => item.str)
          .join(' '),
      )
      .join('\n'),
  )
}

function optionMarkerCount(text: string): number {
  const circled = CIRCLED_OPTIONS.filter(marker => text.includes(marker)).length
  const parenthesized = new Set(
    [...text.matchAll(/(?:^|\n)\s*[(（]?([1-5])[)）]\s*/g)].map(match => match[1]),
  ).size
  const numbered = new Set(
    [...text.matchAll(/(?:^|\n)\s*([1-5])\s*[.)]\s+/g)].map(match => match[1]),
  ).size

  return Math.max(circled, parenthesized, numbered)
}

function splitOptions(text: string): { questionText: string; options: string[] } | null {
  const circledMarkers = [...text.matchAll(/[①②③④⑤]/g)]
  const parenthesizedMarkers = [
    ...text.matchAll(/(?:^|\n)\s*[(（]([1-5])[)）]\s*/gm),
    ...text.matchAll(/(?:^|\n)\s*([1-5])[)）]\s*/gm),
  ]
    .sort((first, second) => (first.index ?? 0) - (second.index ?? 0))
    .filter(
      (marker, index, allMarkers) =>
        index === 0 || marker.index !== allMarkers[index - 1].index,
    )
  const markers = circledMarkers.length >= 2 ? circledMarkers : parenthesizedMarkers

  if (markers.length < 2) return null

  const options = markers.slice(0, 5).map((marker, index) => {
    const start = (marker.index ?? 0) + marker[0].length
    const end = markers[index + 1]?.index ?? text.length
    return normalizeText(text.slice(start, end)).replace(/\n/g, ' ').trim()
  })

  if (options.filter(Boolean).length < 2) return null

  return {
    questionText: normalizeText(text.slice(0, markers[0].index)).replace(/\n/g, ' '),
    options,
  }
}

function parsePageQuestions(text: string, pageNumber: number): Question[] {
  const lines = normalizeText(text).split('\n').filter(Boolean)
  const starts = lines
    .map((line, index) => {
      const match = line.match(QUESTION_START)
      if (!match) return null
      const number = Number(match[1])
      if (number < 1 || number > 300) return null
      return { index, number }
    })
    .filter((value): value is { index: number; number: number } => value !== null)

  const questions: Question[] = []

  starts.forEach((start, index) => {
    const end = starts[index + 1]?.index ?? lines.length
    const block = lines.slice(start.index, end).join('\n')

    // 목차·해설·유형 정리 페이지의 단순 번호 목록을 문제로 오인하지 않는다.
    if (optionMarkerCount(block) < 2) return

    const parsed = splitOptions(block)
    if (!parsed || !parsed.questionText || parsed.options.some(option => !option)) return

    questions.push({
      id: `q${start.number}-${pageNumber}`,
      number: start.number,
      pageStart: pageNumber,
      pageEnd: pageNumber,
      questionText: parsed.questionText,
      options: parsed.options,
    })
  })

  return questions
}

async function renderPageForOcr(page: PDFPageProxy): Promise<HTMLCanvasElement> {
  const viewport = page.getViewport({ scale: 1.8 })
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })

  if (!context) throw new Error('OCR용 캔버스를 만들 수 없습니다.')

  canvas.width = Math.ceil(viewport.width)
  canvas.height = Math.ceil(viewport.height)
  await page.render({ canvasContext: context, viewport }).promise
  return canvas
}

async function scanNativeText(
  pdf: PDFDocumentProxy,
  onProgress?: (progress: AnalysisProgress) => void,
): Promise<Question[]> {
  const questions: Question[] = []

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    onProgress?.({ stage: 'text', current: pageNumber, total: pdf.numPages })
    const page = await pdf.getPage(pageNumber)
    const content = await page.getTextContent()
    questions.push(...parsePageQuestions(getTextItemLines(content.items), pageNumber))
  }

  return questions
}

async function scanWithOcr(
  pdf: PDFDocumentProxy,
  onProgress?: (progress: AnalysisProgress) => void,
): Promise<Question[]> {
  const questions: Question[] = []
  let pageBeingRead = 1
  const worker = await createWorker(['kor', 'eng'], undefined, {
    logger: message => {
      if (message.status === 'recognizing text') {
        onProgress?.({
          stage: 'ocr',
          current: pageBeingRead,
          total: pdf.numPages,
          percent: Math.round(message.progress * 100),
        })
      }
    },
  })

  try {
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.AUTO,
      preserve_interword_spaces: '1',
    })

    for (pageBeingRead = 1; pageBeingRead <= pdf.numPages; pageBeingRead += 1) {
      onProgress?.({ stage: 'ocr', current: pageBeingRead, total: pdf.numPages, percent: 0 })
      const page = await pdf.getPage(pageBeingRead)
      const canvas = await renderPageForOcr(page)
      const result = await worker.recognize(canvas)
      questions.push(...parsePageQuestions(result.data.text, pageBeingRead))
      canvas.width = 0
      canvas.height = 0
    }
  } finally {
    await worker.terminate()
  }

  return questions
}

function finalizeQuestions(questions: Question[]): Question[] {
  const unique = new Map<number, Question>()

  questions
    .sort((first, second) => first.pageStart - second.pageStart || first.number - second.number)
    .forEach(question => {
      if (!unique.has(question.number)) unique.set(question.number, question)
    })

  return [...unique.values()]
    .sort((first, second) => first.number - second.number)
    .map((question, index) => ({
      ...question,
      id: `q${index + 1}`,
      number: index + 1,
    }))
}

export async function extractQuestionsFromPdf(
  pdfBase64: string,
  onProgress?: (progress: AnalysisProgress) => void,
): Promise<Question[]> {
  const pdf = await pdfjsLib.getDocument({ data: base64ToBytes(pdfBase64) }).promise
  const nativeQuestions = await scanNativeText(pdf, onProgress)

  // 텍스트 PDF는 빠르게 처리하고, 스캔 PDF나 파싱 실패 문서는 실제 OCR로 다시 읽는다.
  if (nativeQuestions.length > 0) return finalizeQuestions(nativeQuestions)

  return finalizeQuestions(await scanWithOcr(pdf, onProgress))
}
