import { useState, useEffect } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { WorkbookData } from '../types'

interface QuestionListProps {
  workbooks: WorkbookData[]
  onUpdate: (id: string, workbook: WorkbookData) => void
}

export default function QuestionList({ workbooks }: QuestionListProps) {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [workbook, setWorkbook] = useState<WorkbookData | null>(null)
  const [filterMode, setFilterMode] = useState<'all' | 'unsolved' | 'wrong'>('all')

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

  const unsolvedQuestions = workbook.questions.filter(q => !q.userAnswer)
  const wrongQuestions = workbook.questions.filter(q => q.userAnswer && !q.correct)
  
  const displayQuestions = 
    filterMode === 'unsolved' ? unsolvedQuestions :
    filterMode === 'wrong' ? wrongQuestions :
    workbook.questions

  return (
    <>
      <header className="header">
        <div className="header-content">
          <button 
            onClick={() => navigate('/')} 
            className="btn btn-secondary btn-sm"
          >
            ← 홈
          </button>
          <h1>문제 목록</h1>
          <div style={{ width: '4rem' }} />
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

          <Link 
            to={`/workbook/${id}/question/${workbook.questions[0]?.number}?auto=true`}
            className="btn btn-primary w-full mb-3"
          >
            🚀 처음부터 연속 풀이
          </Link>

          <div className="flex gap-2">
            <button 
              onClick={() => setFilterMode('all')}
              className={`btn btn-sm ${filterMode === 'all' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1 }}
            >
              전체 ({workbook.questions.length})
            </button>
            <button 
              onClick={() => setFilterMode('unsolved')}
              className={`btn btn-sm ${filterMode === 'unsolved' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1 }}
            >
              안 푼 문제 ({unsolvedQuestions.length})
            </button>
            <button 
              onClick={() => setFilterMode('wrong')}
              className={`btn btn-sm ${filterMode === 'wrong' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1 }}
            >
              틀린 문제 ({wrongQuestions.length})
            </button>
          </div>
        </div>

        <div className="grid gap-2">
          {displayQuestions.map(question => (
            <Link
              key={question.id}
              to={`/workbook/${id}/question/${question.number}`}
              className="card"
              style={{ textDecoration: 'none', color: 'inherit' }}
            >
              <div className="flex justify-between items-center">
                <div>
                  <div className="font-bold mb-1">문제 {question.number}</div>
                  {question.userAnswer && (
                    <div className="text-sm text-gray">
                      내 답: {question.userAnswer}번
                      {question.answer && (
                        <span style={{ marginLeft: '0.5rem' }}>
                          정답: {question.answer}번
                        </span>
                      )}
                    </div>
                  )}
                  {workbook.type === 'toeic-lc' && question.audioStart !== undefined && (
                    <div className="text-sm text-gray">
                      🔊 {question.audioStart}초 - {question.audioEnd}초
                    </div>
                  )}
                </div>
                <div>
                  {!question.userAnswer ? (
                    <span className="badge">미풀이</span>
                  ) : question.correct ? (
                    <span className="badge badge-success">정답</span>
                  ) : (
                    <span className="badge badge-error">오답</span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>

        {displayQuestions.length === 0 && (
          <div className="card text-center">
            <p className="text-gray mb-2">
              {filterMode === 'unsolved' && '모든 문제를 풀었습니다!'}
              {filterMode === 'wrong' && '틀린 문제가 없습니다!'}
            </p>
            <button 
              onClick={() => setFilterMode('all')}
              className="btn btn-primary"
            >
              전체 문제 보기
            </button>
          </div>
        )}
      </div>
    </>
  )
}
