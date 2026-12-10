import { useState, useEffect, useRef } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { WorkbookData, Question } from '../types'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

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
  const [pdfLoading, setPdfLoading] = useState(true)
  const audioRef = useRef<HTMLAudioElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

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

  // PDF 렌더링
  useEffect(() => {
    if (!workbook || !currentQuestion || !canvasRef.current) {
      console.log('PDF 렌더링 조건 미충족:', {
        hasWorkbook: !!workbook,
        hasQuestion: !!currentQuestion,
        hasCanvas: !!canvasRef.current
      })
      return
    }

    const renderPDF = async () => {
      setPdfLoading(true)
      try {
        console.log('PDF 렌더링 시작:', {
          pageStart: currentQuestion.pageStart,
          pdfFileLength: workbook.pdfFile.length,
          pdfFileStart: workbook.pdfFile.substring(0, 50)
        })

        // Base64를 Uint8Array로 변환
        const base64 = workbook.pdfFile
        const binaryString = atob(base64)
        const bytes = new Uint8Array(binaryString.length)
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i)
        }
        
        console.log('PDF 바이트 변환 완료:', bytes.length, 'bytes')

        const loadingTask = pdfjsLib.getDocument({ data: bytes })
        const pdf = await loadingTask.promise
        console.log('PDF 로드 완료, 총 페이지:', pdf.numPages)
        
        const page = await pdf.getPage(currentQuestion.pageStart)
        console.log('페이지 로드 완료:', currentQuestion.pageStart)
        
        const canvas = canvasRef.current
        if (!canvas) {
          console.error('Canvas가 사라짐')
          return
        }
        
        const context = canvas.getContext('2d')
        if (!context) {
          console.error('Canvas context를 가져올 수 없음')
          return
        }
        
        // 모바일에 맞는 뷰포트 설정
        const viewport = page.getViewport({ scale: 1.5 })
        canvas.height = viewport.height
        canvas.width = viewport.width
        
        console.log('Canvas 크기:', canvas.width, 'x', canvas.height)
        
        const renderContext = {
          canvasContext: context,
          viewport: viewport
        }
        
        await page.render(renderContext).promise
        console.log('렌더링 완료!')
        setPdfLoading(false)
      } catch (error) {
        console.error('PDF 렌더링 오류:', error)
        alert(`PDF 렌더링 실패: ${error}`)
        setPdfLoading(false)
      }
    }

    renderPDF()
  }, [workbook, currentQuestion])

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
    const hasAnswerKey = Boolean(currentQuestion.answer)
    const isCorrect = hasAnswerKey
      ? selectedAnswer === currentQuestion.answer
      : undefined
    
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
        if (isCorrect === true) {
          updated.progress.correct += 1
        }
      } else if (hasAnswerKey && currentQuestion.correct !== isCorrect) {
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

        {currentQuestion.questionText && (
          <div className="card mb-4">
            <h2 className="font-bold text-lg mb-2">문제 {currentQuestion.number}</h2>
            <p style={{ whiteSpace: 'pre-wrap', fontSize: '1.05rem' }}>
              {currentQuestion.questionText}
            </p>
          </div>
        )}

        <details className="card mb-4">
          <summary className="font-bold" style={{ cursor: 'pointer' }}>
            원본 PDF 페이지 보기
          </summary>
          <div
            style={{
              background: '#f9fafb',
              borderRadius: 'var(--radius)',
              padding: '0.5rem',
              overflow: 'auto',
              maxHeight: '70vh',
              marginTop: '1rem',
            }}
          >
            {pdfLoading && (
              <div style={{ 
                minHeight: '300px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'column',
                gap: '1rem'
              }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  border: '3px solid var(--color-border)',
                  borderTopColor: 'var(--color-primary)',
                  borderRadius: '50%',
                  animation: 'spin 0.8s linear infinite'
                }}></div>
                <p className="text-gray">PDF 로딩 중...</p>
              </div>
            )}
            <canvas 
              ref={canvasRef}
              style={{ 
                width: '100%',
                height: 'auto',
                display: pdfLoading ? 'none' : 'block'
              }}
            />
          </div>
        </details>

        <div className="card">
          <h3 className="font-bold mb-3">답안 선택</h3>
          <div className="grid gap-2">
            {(currentQuestion.options || ['1', '2', '3', '4', '5']).map((option, idx) => {
              const optionNum = String(idx + 1)
              return (
                <button
                  key={optionNum}
                  onClick={() => !showAnswer && setSelectedAnswer(optionNum)}
                  className={`
                    btn w-full
                    ${selectedAnswer === optionNum ? 'btn-primary' : 'btn-secondary'}
                    ${showAnswer && currentQuestion.answer === optionNum ? 'btn-success' : ''}
                    ${showAnswer && selectedAnswer === optionNum && currentQuestion.answer !== optionNum ? 'btn-error' : ''}
                  `}
                  disabled={showAnswer}
                  style={{ justifyContent: 'flex-start' }}
                >
                  <span className="font-bold mr-2">{optionNum}번</span>
                  <span className="text-sm">{option}</span>
                  {showAnswer && currentQuestion.answer === optionNum && ' ✓'}
                </button>
              )
            })}
          </div>

          {!showAnswer ? (
            <button 
              onClick={handleSubmit}
              className="btn btn-primary w-full mt-4"
              disabled={!selectedAnswer}
            >
              {currentQuestion.answer ? '채점하기' : '답안 저장'}
            </button>
          ) : (
            <div className="mt-4">
              {currentQuestion.answer ? (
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
              ) : (
                <div className="card" style={{ padding: '1rem', textAlign: 'center' }}>
                  답안을 저장했습니다.
                </div>
              )}
              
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
