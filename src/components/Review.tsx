import { useState, useEffect } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { WorkbookData } from '../types'

interface ReviewProps {
  workbooks: WorkbookData[]
}

export default function Review({ workbooks }: ReviewProps) {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [workbook, setWorkbook] = useState<WorkbookData | null>(null)
  const [filterMode, setFilterMode] = useState<'all' | 'wrong'>('all')

  useEffect(() => {
    const found = workbooks.find(w => w.id === id)
    if (found) {
      setWorkbook(found)
    }
  }, [id, workbooks])

  if (!workbook) {
    return (
      <div className="container" style={{ paddingTop: '2rem' }}>
        <div className="card text-center">
          문제집을 찾을 수 없습니다.
        </div>
      </div>
    )
  }

  const wrongQuestions = workbook.questions.filter(q => q.userAnswer && !q.correct)
  const displayQuestions = filterMode === 'wrong' ? wrongQuestions : workbook.questions.filter(q => q.userAnswer)

  return (
    <>
      <header className="header">
        <div className="header-content">
          <button 
            onClick={() => navigate(`/workbook/${id}`)} 
            className="btn btn-secondary btn-sm"
          >
            ← 목록
          </button>
          <h1>복습</h1>
          <button 
            onClick={() => navigate('/')} 
            className="btn btn-secondary btn-sm"
          >
            홈
          </button>
        </div>
      </header>

      <div className="container" style={{ paddingTop: '2rem' }}>
        <div className="card mb-4">
          <h2 className="font-bold text-lg mb-3">{workbook.name}</h2>
          
          <div className="grid grid-cols-2 gap-2 mb-4">
            <div className="text-center">
              <div className="text-2xl font-bold">
                {workbook.progress.completed}/{workbook.progress.total}
              </div>
              <div className="text-sm text-gray">푼 문제</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold" style={{ color: 'var(--color-success)' }}>
                {workbook.progress.completed > 0 
                  ? Math.round((workbook.progress.correct / workbook.progress.completed) * 100) 
                  : 0}%
              </div>
              <div className="text-sm text-gray">정답률</div>
            </div>
          </div>

          {wrongQuestions.length > 0 && (
            <div 
              className="card" 
              style={{ background: '#fef3c7', padding: '0.75rem' }}
            >
              <div className="flex justify-between items-center">
                <span className="text-sm">
                  틀린 문제 {wrongQuestions.length}개
                </span>
                <button 
                  onClick={() => setFilterMode(filterMode === 'all' ? 'wrong' : 'all')}
                  className="btn btn-sm btn-secondary"
                >
                  {filterMode === 'all' ? '틀린 문제만' : '전체 보기'}
                </button>
              </div>
            </div>
          )}
        </div>

        {displayQuestions.length === 0 ? (
          <div className="card text-center">
            <p className="text-gray">
              {filterMode === 'wrong' ? '틀린 문제가 없습니다!' : '아직 푼 문제가 없습니다.'}
            </p>
            <Link to={`/workbook/${id}`} className="btn btn-primary mt-2">
              문제 목록
            </Link>
          </div>
        ) : (
          <div className="grid gap-2">
            {displayQuestions.map(question => (
              <div key={question.id} className="card">
                <div className="flex justify-between items-center mb-2">
                  <span className="font-bold">문제 {question.number}</span>
                  <span className={`badge ${question.correct ? 'badge-success' : 'badge-error'}`}>
                    {question.correct ? '정답' : '오답'}
                  </span>
                </div>
                
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-gray">내 답:</span>
                    <span className="font-bold ml-1">{question.userAnswer}번</span>
                  </div>
                  {question.answer && (
                    <div>
                      <span className="text-gray">정답:</span>
                      <span className="font-bold ml-1" style={{ color: 'var(--color-success)' }}>
                        {question.answer}번
                      </span>
                    </div>
                  )}
                </div>

                <Link
                  to={`/workbook/${id}/question/${question.number}`}
                  className="btn btn-secondary w-full mt-2"
                >
                  {question.correct ? '다시 보기' : '다시 풀기'}
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  )
}
