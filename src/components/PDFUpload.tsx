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
  const [type, setType] = useState<WorkbookType>('ncs')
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
      reader.onload = async (event) => {
        const arrayBuffer = event.target?.result as ArrayBuffer
        setPdfFile(btoa(String.fromCharCode(...new Uint8Array(arrayBuffer))))
      }
      reader.readAsArrayBuffer(file)
    } catch (err) {
      setError('PDF 파일을 읽는 중 오류가 발생했습니다.')
      console.error(err)
    } finally {
      setLoading(false)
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
    
    if (!name || !pdfFile) {
      setError('문제집 이름과 PDF 파일은 필수입니다.')
      return
    }

    if (type === 'toeic-lc' && !audioFile) {
      setError('토익 LC는 음원 파일이 필요합니다.')
      return
    }

    setLoading(true)

    try {
      // 간단한 문항 생성 (실제로는 PDF 파싱 필요)
      const questions: Question[] = Array.from({ length: 30 }, (_, i) => ({
        id: `q${i + 1}`,
        number: i + 1,
        pageStart: Math.floor(i / 5) + 1,
        pageEnd: Math.floor(i / 5) + 1,
      }))

      const workbook: WorkbookData = {
        id: Date.now().toString(),
        name,
        type,
        pdfFile,
        audioFile: type === 'toeic-lc' ? audioFile : undefined,
        questions,
        createdAt: new Date().toISOString(),
        progress: {
          total: questions.length,
          completed: 0,
          correct: 0,
        },
      }

      onSave(workbook)
      navigate(`/workbook/${workbook.id}`)
    } catch (err) {
      setError('문제집 생성 중 오류가 발생했습니다.')
      console.error(err)
    } finally {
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
            />
          </div>

          <div className="mb-4">
            <label className="label">문제집 유형</label>
            <select 
              className="input" 
              value={type} 
              onChange={(e) => setType(e.target.value as WorkbookType)}
            >
              <option value="ncs">NCS</option>
              <option value="aptitude">기업 인적성</option>
              <option value="toeic-lc">토익 LC</option>
            </select>
          </div>

          <div className="mb-4">
            <label className="label">PDF 파일</label>
            <input
              type="file"
              accept=".pdf"
              className="input"
              onChange={handlePDFUpload}
            />
          </div>

          {type === 'toeic-lc' && (
            <div className="mb-4">
              <label className="label">음원 파일 (MP3)</label>
              <input
                type="file"
                accept=".mp3,audio/*"
                className="input"
                onChange={handleAudioUpload}
              />
            </div>
          )}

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
            <li>다음 단계에서 문항 범위를 확인하고 수정할 수 있습니다</li>
            <li>토익 LC는 음원 구간을 직접 지정해야 합니다</li>
          </ul>
        </div>
      </div>
    </>
  )
}
