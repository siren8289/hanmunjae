import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Home from './components/Home'
import PDFUpload from './components/PDFUpload'
import QuestionList from './components/QuestionList'
import Practice from './components/Practice'
import Review from './components/Review'
import { WorkbookData } from './types'
import { getAllWorkbooks, saveWorkbook as saveWorkbookToDB } from './lib/db'

function App() {
  const [workbooks, setWorkbooks] = useState<WorkbookData[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadWorkbooks()
  }, [])

  const loadWorkbooks = async () => {
    setLoading(true)
    try {
      const data = await getAllWorkbooks()
      setWorkbooks(data)
    } catch (error) {
      console.error('Error loading workbooks:', error)
    } finally {
      setLoading(false)
    }
  }

  const saveWorkbook = async (workbook: WorkbookData) => {
    try {
      await saveWorkbookToDB(workbook)
      // 즉시 state에 추가 (빠른 반영)
      setWorkbooks(prev => [...prev, workbook])
      // 백그라운드에서 다시 로드
      loadWorkbooks()
    } catch (error) {
      console.error('Error saving workbook:', error)
      throw error // 에러를 다시 throw해서 PDFUpload에서 처리
    }
  }

  const updateWorkbook = async (_id: string, workbook: WorkbookData) => {
    try {
      await saveWorkbookToDB(workbook)
      // 즉시 state 업데이트 (빠른 반영)
      setWorkbooks(prev => prev.map(w => w.id === workbook.id ? workbook : w))
      // 백그라운드에서 다시 로드
      loadWorkbooks()
    } catch (error) {
      console.error('Error updating workbook:', error)
      throw error
    }
  }

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        minHeight: '100vh' 
      }}>
        <div className="text-center">
          <div style={{ fontSize: '2rem', marginBottom: '1rem' }}>⏳</div>
          <p className="text-gray">데이터 불러오는 중...</p>
        </div>
      </div>
    )
  }

  return (
    <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home workbooks={workbooks} onDelete={loadWorkbooks} />} />
        <Route path="/upload" element={<PDFUpload onSave={saveWorkbook} />} />
        <Route 
          path="/workbook/:id" 
          element={<QuestionList workbooks={workbooks} onUpdate={updateWorkbook} />} 
        />
        <Route 
          path="/workbook/:id/question/:questionNumber" 
          element={<Practice workbooks={workbooks} onUpdate={updateWorkbook} />} 
        />
        <Route 
          path="/review/:id" 
          element={<Review workbooks={workbooks} />} 
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
