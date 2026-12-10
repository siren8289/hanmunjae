import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { WorkbookData } from '../types'

interface QuestionEditorProps {
  workbooks: WorkbookData[]
  onUpdate: (id: string, workbook: WorkbookData) => void
}

export default function QuestionEditor({ workbooks, onUpdate }: QuestionEditorProps) {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [workbook, setWorkbook] = useState<WorkbookData | null>(null)

  useEffect(() => {
    const found = workbooks.find(w => w.id === id)
    if (found) {
      setWorkbook(found)
    }
  }, [id, workbooks])

  const handleSave = () => {
    if (workbook && id) {
      onUpdate(id, workbook)
      navigate(`/practice/${id}`)
    }
  }

  if (!workbook) {
    return (
      <div className="container" style={{ paddingTop: '2rem' }}>
        <div className="card text-center">
          문제집을 찾을 수 없습니다.
        </div>
      </div>
    )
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
          <h1>문항 범위 편집</h1>
          <button onClick={handleSave} className="btn btn-primary btn-sm">
            완료
          </button>
        </div>
      </header>

      <div className="container" style={{ paddingTop: '2rem' }}>
        <div className="card mb-4" style={{ background: '#fef3c7' }}>
          <h3 className="font-bold mb-2">🔧 문항 범위 확인</h3>
          <p className="text-sm">
            자동으로 분리된 문항 범위를 확인하세요. 
            문항이 잘못 나눠졌거나 여러 페이지에 걸쳐 있다면 수정할 수 있습니다.
          </p>
        </div>

        <div className="grid gap-2">
          {workbook.questions.map((question, index) => (
            <div key={question.id} className="card">
              <div className="flex justify-between items-center mb-2">
                <span className="font-bold">문제 {question.number}</span>
                <span className="badge">
                  페이지 {question.pageStart}
                  {question.pageEnd !== question.pageStart && ` - ${question.pageEnd}`}
                </span>
              </div>
              
              <div className="text-sm text-gray">
                <div>시작: 페이지 {question.pageStart}</div>
                <div>끝: 페이지 {question.pageEnd}</div>
              </div>

              {workbook.type === 'toeic-lc' && (
                <div className="mt-2 text-sm">
                  <label className="label">음원 구간 (초)</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      className="input"
                      placeholder="시작"
                      value={question.audioStart || ''}
                      onChange={(e) => {
                        const updated = { ...workbook }
                        updated.questions[index].audioStart = Number(e.target.value)
                        setWorkbook(updated)
                      }}
                    />
                    <input
                      type="number"
                      className="input"
                      placeholder="끝"
                      value={question.audioEnd || ''}
                      onChange={(e) => {
                        const updated = { ...workbook }
                        updated.questions[index].audioEnd = Number(e.target.value)
                        setWorkbook(updated)
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        <button 
          onClick={handleSave} 
          className="btn btn-primary w-full mt-4"
          style={{ position: 'sticky', bottom: '1rem' }}
        >
          저장하고 시작하기
        </button>
      </div>
    </>
  )
}
