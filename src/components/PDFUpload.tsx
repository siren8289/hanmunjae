import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { WorkbookData, WorkbookType } from '../types'
import { extractQuestionsFromPdf } from '../lib/pdfQuestions'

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
  const [analysisStatus, setAnalysisStatus] = useState('')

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
    setAnalysisStatus('PDF 파일을 읽는 중...')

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
        setAnalysisStatus('')
      }
      reader.onerror = () => {
        setError('PDF 파일을 읽는 중 오류가 발생했습니다.')
        setLoading(false)
        setAnalysisStatus('')
      }
      reader.readAsArrayBuffer(file)
    } catch (err) {
      setError('PDF 파일을 읽는 중 오류가 발생했습니다.')
      setLoading(false)
      setAnalysisStatus('')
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
    setAnalysisStatus('PDF 구조를 확인하는 중...')

    try {
      const type: WorkbookType = audioFile ? 'toeic-lc' : 'aptitude'
      const questions = await extractQuestionsFromPdf(pdfFile, progress => {
        if (progress.stage === 'text') {
          setAnalysisStatus(`문제 찾는 중 · ${progress.current}/${progress.total}페이지`)
          return
        }

        const percent = progress.percent ? ` · ${progress.percent}%` : ''
        setAnalysisStatus(
          `이미지 OCR 중 · ${progress.current}/${progress.total}페이지${percent}`,
        )
      })
      
      if (questions.length === 0) {
        setError(
          '문제와 객관식 선지를 찾지 못했습니다. 번호와 선지가 선명한 문제 PDF인지 확인해주세요.',
        )
        setLoading(false)
        setAnalysisStatus('')
        return
      }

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
      setAnalysisStatus(`${questions.length}개 문제를 찾았습니다.`)
      setTimeout(() => {
        navigate(`/workbook/${workbook.id}/question/${questions[0].number}?auto=true`)
      }, 100)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '알 수 없는 오류'
      setError(`문제집 생성 중 오류가 발생했습니다: ${errorMessage}`)
      console.error('PDFUpload error:', err)
      setLoading(false)
      setAnalysisStatus('')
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
                  {analysisStatus || '처리 중...'}
                </span>
              </div>
            )}
            {pdfFile && !loading && (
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
            {loading ? '문제 분석 중...' : 'PDF에서 문제 만들기'}
          </button>
        </form>

        <div className="card mt-4" style={{ background: '#eff6ff' }}>
          <h3 className="font-bold mb-2">💡 안내</h3>
          <ul style={{ paddingLeft: '1.5rem', fontSize: '0.875rem' }}>
            <li>PDF 파일은 최대 50MB까지 가능합니다</li>
            <li>문제 수와 시작 페이지는 자동으로 인식합니다</li>
            <li>스캔 PDF는 한글·영문 OCR로 읽기 때문에 시간이 걸릴 수 있습니다</li>
            <li>음원 파일을 함께 업로드하면 토익 LC로 자동 설정됩니다</li>
            <li>표지·목차·유형 설명은 문제에서 제외합니다</li>
          </ul>
        </div>
      </div>
    </>
  )
}
