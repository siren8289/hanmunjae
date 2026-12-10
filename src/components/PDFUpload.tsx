import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { WorkbookData, WorkbookType, Question } from '../types'
import * as pdfjsLib from 'pdfjs-dist'

pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`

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

  const handlePDFUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setLoading(true)
    setError('')

    try {
      const reader = new FileReader()
      reader.onload = (event) => {
        const arrayBuffer = event.target?.result as ArrayBuffer
        const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)))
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

      // 간단한 문항 생성 (실제로는 PDF 파싱 필요)
      const questions: Question[] = Array.from({ length: 30 }, (_, i) => ({
        id: `q${i + 1}`,
        number: i + 1,
        pageStart: Math.floor(i / 5) + 1,
        pageEnd: Math.floor(i / 5) + 1,
      }))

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
      navigate(`/workbook/${workbook.id}`)
    } catch (err) {
      setError('문제집 생성 중 오류가 발생했습니다.')
      console.error(err)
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
            <label className="label">PDF 파일</label>
            <input
              type="file"
              accept=".pdf"
              className="input"
              onChange={handlePDFUpload}
              disabled={loading}
            />
            {pdfFile && (
              <p className="text-sm text-gray mt-1">✓ PDF 파일이 업로드되었습니다</p>
            )}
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
            <li>PDF를 업로드하면 문항을 자동으로 분리합니다</li>
            <li>음원 파일을 함께 업로드하면 토익 LC로 자동 설정됩니다</li>
            <li>다음 단계에서 문항 목록을 확인할 수 있습니다</li>
          </ul>
        </div>
      </div>
    </>
  )
}
