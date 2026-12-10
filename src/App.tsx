import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Home from './components/Home'
import PDFUpload from './components/PDFUpload'
import QuestionEditor from './components/QuestionEditor'
import Practice from './components/Practice'
import Review from './components/Review'
import { WorkbookData } from './types'

function App() {
  const [workbooks, setWorkbooks] = useState<WorkbookData[]>([])

  useEffect(() => {
    const stored = localStorage.getItem('hanmunjae_workbooks')
    if (stored) {
      setWorkbooks(JSON.parse(stored))
    }
  }, [])

  const saveWorkbook = (workbook: WorkbookData) => {
    const updated = [...workbooks, workbook]
    setWorkbooks(updated)
    localStorage.setItem('hanmunjae_workbooks', JSON.stringify(updated))
  }

  const updateWorkbook = (id: string, workbook: WorkbookData) => {
    const updated = workbooks.map(w => w.id === id ? workbook : w)
    setWorkbooks(updated)
    localStorage.setItem('hanmunjae_workbooks', JSON.stringify(updated))
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home workbooks={workbooks} />} />
        <Route path="/upload" element={<PDFUpload onSave={saveWorkbook} />} />
        <Route 
          path="/edit/:id" 
          element={<QuestionEditor workbooks={workbooks} onUpdate={updateWorkbook} />} 
        />
        <Route 
          path="/practice/:id" 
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
