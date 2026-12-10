import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { WorkbookData, WorkbookType, Question } from '../types'
import * as pdfjsLib from 'pdfjs-dist'

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`

// 선지 추출 함수
function extractOptions(text: string): string[] {
  // 패턴 1: "①", "②", "③", "④", "⑤"
  const circledMatch = text.match(/[①②③④⑤].+?(?=[①②③④⑤]|$)/g)
  if (circledMatch && circledMatch.length >= 2) {
    return circledMatch.map(opt => opt.trim()).slice(0, 5)
  }
  
  // 패턴 2: "1.", "2.", "3.", "4.", "5."
  const numberedMatch = text.match(/[1-5]\..+?(?=[1-5]\.|$)/g)
  if (numberedMatch && numberedMatch.length >= 2) {
    return numberedMatch.map(opt => opt.trim()).slice(0, 5)
  }
  
  // 패턴 3: "가.", "나.", "다.", "라.", "마."
  const koreanMatch = text.match(/[가나다라마]\..+?(?=[가나다라마]\.|$)/g)
  if (koreanMatch && koreanMatch.length >= 2) {
    return koreanMatch.map(opt => opt.trim()).slice(0, 5)
  }
  
  // 기본값: 1~5번
  return ['1번', '2번', '3번', '4번', '5번']
}

interface PDFUploadProps {
  onSave: (workbook: WorkbookData) => void
}

export default function PDFUpload({ onSave }: PDFUploadProps) {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [pdfFile, setPdfFile] = useState<string>('')
  const [audioFile, setAudioFile] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [questionCount, _setQuestionCount] = useState(30)
  const [startPage, _setStartPage] = useState(2) // 표지 건너뛰기

  const setQuestionCount = (count: number) => _setQuestionCount(count)
  const setStartPage = (page: number) => _setStartPage(page)

  const handlePDFUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // 파일 크기 체크 (50MB 제한)
    const maxSize = 50 * 1024 * 1024 // 50MB
    if (file.size > maxSize) {
      setError('PDF 파일은 50MB 이하만 업로드할 수 있습니다.')
      return
    }

    setLoading(true)
    setError('')

    try {
      const reader = new FileReader()
      reader.onload = (event) => {
        const arrayBuffer = event.target?.result as ArrayBuffer
        const uint8Array = new Uint8Array(arrayBuffer)
        
        // 작은 청크로 나눠서 Base64 변환 (메모리 효율)
        const chunkSize = 8192
        let binary = ''
        for (let i = 0; i < uint8Array.length; i += chunkSize) {
          const chunk = uint8Array.subarray(i, Math.min(i + chunkSize, uint8Array.length))
          binary += String.fromCharCode.apply(null, Array.from(chunk))
        }
        
        const base64 = btoa(binary)
        setPdfFile(base64)
        setLoading(false)
      }
      reader.onerror = () => {
        setError('PDF 파일을 읽는 중 오류가 발생했습니다.')
        setLoading(false)
      }
      reader.readAsArrayBuffer(file)
    } catch (err) {
      setError('PDF 파일을 읽는 중 오류가 발생했습니다.')
      setLoading(false)
      console.error(err)
    }
  }

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      const result = event.target?.result as string
      setAudioFile(result)
    }
    reader.readAsDataURL(file)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!name.trim()) {
      setError('문제집 이름을 입력해주세요.')
      return
    }

    if (!pdfFile) {
      setError('PDF 파일을 선택해주세요.')
      return
    }

    setLoading(true)
    setError('')

    try {
      // 음원 파일 유무로 타입 자동 결정
      const type: WorkbookType = audioFile ? 'toeic-lc' : 'aptitude'

      // PDF에서 텍스트 추출
      console.log('PDF 텍스트 추출 시작...')
      const base64 = pdfFile
      const binaryString = atob(base64)
      const bytes = new Uint8Array(binaryString.length)
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i)
      }

      const loadingTask = pdfjsLib.getDocument({ data: bytes })
      const pdf = await loadingTask.promise
      console.log('PDF 로드 완료, 총 페이지:', pdf.numPages)

      // 각 페이지에서 텍스트 추출하여 문제 생성
      const questions: Question[] = []
      for (let i = 0; i < questionCount; i++) {
        const pageNum = startPage + i
        if (pageNum > pdf.numPages) break

        try {
          const page = await pdf.getPage(pageNum)
          const textContent = await page.getTextContent()
          const pageText = textContent.items
            .map((item: any) => item.str)
            .join(' ')
          
          console.log(`페이지 ${pageNum} 텍스트 (일부):`, pageText.substring(0, 200))

          // 간단한 문제/선지 파싱 (개선 가능)
          const question: Question = {
            id: `q${i + 1}`,
            number: i + 1,
            pageStart: pageNum,
            pageEnd: pageNum,
            questionText: pageText.substring(0, 500), // 첫 500자를 문제로
            options: extractOptions(pageText),
          }
          questions.push(question)
        } catch (err) {
          console.error(`페이지 ${pageNum} 처리 실패:`, err)
          // 실패 시 기본 문제 추가
          questions.push({
            id: `q${i + 1}`,
            number: i + 1,
            pageStart: pageNum,
            pageEnd: pageNum,
          })
        }
      }

      console.log('문제 생성 완료:', questions.length)

      const workbook: WorkbookData = {
        id: Date.now().toString(),
        name: name.trim(),
        type,
        pdfFile,
        audioFile: audioFile || undefined,
        questions,
        createdAt: new Date().toISOString(),
        progress: {
          total: questions.length,
          completed: 0,
          correct: 0,
        },
      }

      await onSave(workbook)
      // 작은 딜레이 후 바로 첫 문제로 이동 (목록 건너뛰기)
      setTimeout(() => {
        navigate(`/workbook/${workbook.id}/question/1?auto=true`)
      }, 100)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '알 수 없는 오류'
      setError(`문제집 생성 중 오류가 발생했습니다: ${errorMessage}`)
      console.error('PDFUpload error:', err)
      setLoading(false)
    }
  }

  return (
    <>
      <header className="header">
        <div className="header-content">
          <button 
            onClick={() => navigate('/')} 
            className="btn btn-secondary btn-sm"
          >
            ← 뒤로
          </button>
          <h1>문제집 추가</h1>
          <div style={{ width: '4rem' }} />
        </div>
      </header>

      <div className="container" style={{ paddingTop: '2rem' }}>
        <form onSubmit={handleSubmit} className="card">
          <div className="mb-4">
            <label className="label">문제집 이름</label>
            <input
              type="text"
              className="input"
              placeholder="예: 2024 NCS 기출문제"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="mb-4">
            <label className="label">문제집 이름</label>
            <input
              type="text"
              className="input"
              placeholder="예: 2024 NCS 모의고사"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="mb-4">
            <label className="label">PDF 파일 (최대 50MB)</label>
            <input
              type="file"
              accept=".pdf"
              className="input"
              onChange={handlePDFUpload}
              disabled={loading}
            />
            {loading && (
              <div className="mt-2" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div style={{
                  width: '16px',
                  height: '16px',
                  border: '2px solid var(--color-border)',
                  borderTopColor: 'var(--color-primary)',
                  borderRadius: '50%',
                  animation: 'spin 0.8s linear infinite'
                }}>
                  <style>{`
                    @keyframes spin {
                      to { transform: rotate(360deg); }
                    }
                  `}</style>
                </div>
                <span className="text-sm text-gray">
                  PDF 텍스트 추출 중... (문제와 선지를 읽는 중입니다)
                </span>
              </div>
            )}
            {pdfFile && !loading && (
              <p className="text-sm text-gray mt-1">✓ PDF 파일이 업로드되었습니다</p>
            )}
          </div>

          <div className="mb-4">
            <label className="label">문제 개수</label>
            <input
              type="number"
              className="input"
              placeholder="30"
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value) || 30)}
              min="1"
              max="200"
              disabled={loading}
            />
            <p className="text-sm text-gray mt-1">총 몇 문제인지 입력하세요</p>
          </div>

          <div className="mb-4">
            <label className="label">문제 시작 페이지</label>
            <input
              type="number"
              className="input"
              placeholder="2"
              value={startPage}
              onChange={(e) => setStartPage(Number(e.target.value) || 2)}
              min="1"
              disabled={loading}
            />
            <p className="text-sm text-gray mt-1">표지를 건너뛰고 실제 문제가 시작되는 페이지 번호</p>
          </div>

          <div className="mb-4">
            <label className="label">음원 파일 (선택사항 - 토익 LC용)</label>
            <input
              type="file"
              accept=".mp3,audio/*"
              className="input"
              onChange={handleAudioUpload}
              disabled={loading}
            />
            {audioFile && (
              <p className="text-sm text-gray mt-1">✓ 음원 파일이 업로드되었습니다 (토익 LC로 자동 설정)</p>
            )}
          </div>

          {error && (
            <div 
              className="mb-4" 
              style={{ 
                padding: '1rem', 
                background: '#fee2e2', 
                color: '#991b1b',
                borderRadius: 'var(--radius)' 
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary w-full"
            disabled={loading}
          >
            {loading ? '처리 중...' : '다음 단계로'}
          </button>
        </form>

        <div className="card mt-4" style={{ background: '#eff6ff' }}>
          <h3 className="font-bold mb-2">💡 안내</h3>
          <ul style={{ paddingLeft: '1.5rem', fontSize: '0.875rem' }}>
            <li>PDF 파일은 최대 50MB까지 가능합니다</li>
            <li>큰 파일(10MB 이상)은 처리에 시간이 걸릴 수 있습니다</li>
            <li>음원 파일을 함께 업로드하면 토익 LC로 자동 설정됩니다</li>
            <li>다음 단계에서 문항 목록을 확인할 수 있습니다</li>
          </ul>
        </div>
      </div>
    </>
  )
}
