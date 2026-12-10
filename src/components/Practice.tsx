import { useState, useEffect, useRef } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { WorkbookData, Question } from '../types'

interface PracticeProps {
  workbooks: WorkbookData[]
  onUpdate: (id: string, workbook: WorkbookData) => void
}

export default function Practice({ workbooks, onUpdate }: PracticeProps) {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [workbook, setWorkbook] = useState<WorkbookData | null>(null)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [selectedAnswer, setSelectedAnswer] = useState<string>('')
  const [showAnswer, setShowAnswer] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)

  useEffect(() => {
    const found = workbooks.find(w => w.id === id)
    if (found) {
      setWorkbook(found)
      // 마지막으로 푼 문제 다음부터 시작
      const nextUnanswered = found.questions.findIndex(q => !q.userAnswer)
      if (nextUnanswered !== -1) {
        setCurrentIndex(nextUnanswered)
      }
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

  const currentQuestion = workbook.questions[currentIndex]
  const hasAudio = workbook.type === 'toeic-lc' && currentQuestion.audioStart !== undefined

  const handleSubmit = () => {
    if (!selectedAnswer) return

    const updated = { ...workbook }
    const isCorrect = selectedAnswer === currentQuestion.answer
    
    updated.questions[currentIndex] = {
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

  const handleNext = () => {
    setSelectedAnswer('')
    setShowAnswer(false)
    if (currentIndex < workbook.questions.length - 1) {
      setCurrentIndex(currentIndex + 1)
    } else {
      navigate(`/review/${id}`)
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
            onClick={() => navigate('/')} 
            className="btn btn-secondary btn-sm"
          >
            ← 나가기
          </button>
          <h1>{workbook.name}</h1>
          <Link to={`/review/${id}`} className="btn btn-secondary btn-sm">
            복습
          </Link>
        </div>
      </header>

      <div className="container" style={{ paddingTop: '2rem', paddingBottom: '6rem' }}>
        <div className="mb-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm text-gray">
              문제 {currentIndex + 1} / {workbook.questions.length}
            </span>
            <span className="badge">
              정답률 {workbook.progress.completed > 0 
                ? Math.round((workbook.progress.correct / workbook.progress.completed) * 100) 
                : 0}%
            </span>
          </div>
          <div className="progress-bar">
            <div 
              className="progress-fill" 
              style={{ width: `${((currentIndex + 1) / workbook.questions.length) * 100}%` }}
            />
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
              <button 
                onClick={handleNext}
                className="btn btn-primary w-full mt-2"
              >
                {currentIndex < workbook.questions.length - 1 ? '다음 문제' : '복습하기'}
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
