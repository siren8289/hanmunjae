import { useState, useEffect, useRef } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { WorkbookData, Question } from '../types'

interface PracticeProps {
  workbooks: WorkbookData[]
  onUpdate: (id: string, workbook: WorkbookData) => void
}

export default function Practice({ workbooks, onUpdate }: PracticeProps) {
  const { id, questionNumber } = useParams<{ id: string; questionNumber: string }>()
  const [searchParams] = useSearchParams()
  const isAutoMode = searchParams.get('auto') === 'true'
  const navigate = useNavigate()
  const [workbook, setWorkbook] = useState<WorkbookData | null>(null)
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null)
  const [selectedAnswer, setSelectedAnswer] = useState<string>('')
  const [showAnswer, setShowAnswer] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)

  useEffect(() => {
    const found = workbooks.find(w => w.id === id)
    if (found) {
      setWorkbook(found)
      const question = found.questions.find(q => q.number === Number(questionNumber))
      if (question) {
        setCurrentQuestion(question)
        setSelectedAnswer(question.userAnswer || '')
        setShowAnswer(false)
      } else {
        console.error('Question not found:', questionNumber, 'in', found.questions.length, 'questions')
      }
    } else {
      console.error('Workbook not found:', id, 'Available:', workbooks.map(w => w.id))
    }
  }, [id, questionNumber, workbooks])

  if (!workbook) {
    return (
      <div className="container" style={{ paddingTop: '2rem' }}>
        <div className="card text-center">
          <p>문제집을 불러오는 중...</p>
          <p className="text-sm text-gray mt-2">잠시만 기다려주세요.</p>
        </div>
      </div>
    )
  }

  if (!currentQuestion) {
    return (
      <div className="container" style={{ paddingTop: '2rem' }}>
        <div className="card text-center">
          <p>문제를 찾을 수 없습니다.</p>
          <button 
            onClick={() => navigate(`/workbook/${id}`)}
            className="btn btn-primary mt-2"
          >
            문제 목록으로
          </button>
        </div>
      </div>
    )
  }

  const currentIndex = workbook.questions.findIndex(q => q.id === currentQuestion.id)
  const hasAudio = workbook.type === 'toeic-lc' && currentQuestion.audioStart !== undefined

  const handleSubmit = () => {
    if (!selectedAnswer || !currentQuestion) return

    const updated = { ...workbook }
    const isCorrect = selectedAnswer === currentQuestion.answer
    
    const questionIndex = updated.questions.findIndex(q => q.id === currentQuestion.id)
    if (questionIndex !== -1) {
      updated.questions[questionIndex] = {
        ...currentQuestion,
        userAnswer: selectedAnswer,
        correct: isCorrect,
      }

      // 처음 푼 경우에만 progress 업데이트
      if (!currentQuestion.userAnswer) {
        updated.progress.completed += 1
        if (isCorrect) {
          updated.progress.correct += 1
        }
      } else if (currentQuestion.correct !== isCorrect) {
        // 답을 바꿔서 정답이 달라진 경우
        updated.progress.correct += isCorrect ? 1 : -1
      }

      setWorkbook(updated)
      if (id) onUpdate(id, updated)
      setShowAnswer(true)
    }
  }

  const handleBackToList = () => {
    navigate(`/workbook/${id}`)
  }

  const handleNext = () => {
    if (!workbook || !currentQuestion) return
    
    const currentIdx = workbook.questions.findIndex(q => q.id === currentQuestion.id)
    const nextQuestion = workbook.questions[currentIdx + 1]
    
    if (nextQuestion) {
      // 다음 문제로 이동
      navigate(`/workbook/${id}/question/${nextQuestion.number}${isAutoMode ? '?auto=true' : ''}`)
    } else {
      // 마지막 문제면 목록으로
      navigate(`/workbook/${id}`)
    }
  }

  const playAudio = () => {
    if (audioRef.current && hasAudio) {
      audioRef.current.currentTime = currentQuestion.audioStart!
      audioRef.current.play()
      
      // 지정된 끝 시간에 정지
      const checkTime = setInterval(() => {
        if (audioRef.current && 
            currentQuestion.audioEnd && 
            audioRef.current.currentTime >= currentQuestion.audioEnd) {
          audioRef.current.pause()
          clearInterval(checkTime)
        }
      }, 100)
    }
  }

  return (
    <>
      <header className="header">
        <div className="header-content">
          <button 
            onClick={handleBackToList} 
            className="btn btn-secondary btn-sm"
          >
            ← 목록
          </button>
          <h1>문제 {currentQuestion.number}</h1>
          <div style={{ width: '4rem' }} />
        </div>
      </header>

      <div className="container" style={{ paddingTop: '2rem', paddingBottom: '6rem' }}>
        <div className="mb-4">
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray">
              {workbook.name}
            </span>
            <span className="badge">
              {currentIndex + 1} / {workbook.questions.length}
            </span>
          </div>
        </div>

        {hasAudio && workbook.audioFile && (
          <div className="card mb-4" style={{ background: '#f0f9ff' }}>
            <audio ref={audioRef} src={workbook.audioFile} />
            <button onClick={playAudio} className="btn btn-primary w-full">
              🔊 음원 듣기
            </button>
          </div>
        )}

        <div className="card mb-4">
          <h2 className="font-bold text-lg mb-4">문제 {currentQuestion.number}</h2>
          
          <div 
            style={{ 
              minHeight: '300px', 
              background: '#f9fafb', 
              borderRadius: 'var(--radius)',
              padding: '1rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <p className="text-gray">
              PDF 미리보기<br />
              (페이지 {currentQuestion.pageStart})
            </p>
          </div>
        </div>

        <div className="card">
          <h3 className="font-bold mb-3">답안 선택</h3>
          <div className="grid gap-2">
            {['1', '2', '3', '4', '5'].map(option => (
              <button
                key={option}
                onClick={() => !showAnswer && setSelectedAnswer(option)}
                className={`
                  btn w-full
                  ${selectedAnswer === option ? 'btn-primary' : 'btn-secondary'}
                  ${showAnswer && currentQuestion.answer === option ? 'btn-success' : ''}
                  ${showAnswer && selectedAnswer === option && currentQuestion.answer !== option ? 'btn-error' : ''}
                `}
                disabled={showAnswer}
                style={{ justifyContent: 'flex-start' }}
              >
                {option}번
                {showAnswer && currentQuestion.answer === option && ' ✓ 정답'}
              </button>
            ))}
          </div>

          {!showAnswer ? (
            <button 
              onClick={handleSubmit}
              className="btn btn-primary w-full mt-4"
              disabled={!selectedAnswer}
            >
              채점하기
            </button>
          ) : (
            <div className="mt-4">
              <div 
                className={`card ${currentQuestion.correct ? 'badge-success' : 'badge-error'}`}
                style={{ 
                  padding: '1rem', 
                  textAlign: 'center',
                  background: currentQuestion.correct ? '#d1fae5' : '#fee2e2',
                  color: currentQuestion.correct ? '#065f46' : '#991b1b'
                }}
              >
                {currentQuestion.correct ? '정답입니다! 🎉' : '틀렸습니다 😢'}
              </div>
              
              {isAutoMode ? (
                // 자동 연속 풀이 모드
                <div className="grid gap-2 mt-2">
                  <button 
                    onClick={handleNext}
                    className="btn btn-primary w-full"
                  >
                    {currentIndex < workbook.questions.length - 1 ? '다음 문제 →' : '완료'}
                  </button>
                  <button 
                    onClick={handleBackToList}
                    className="btn btn-secondary w-full"
                  >
                    문제 목록으로
                  </button>
                </div>
              ) : (
                // 개별 풀이 모드
                <button 
                  onClick={handleBackToList}
                  className="btn btn-primary w-full mt-2"
                >
                  문제 목록으로
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
