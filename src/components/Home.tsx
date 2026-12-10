import { Link } from 'react-router-dom'
import { WorkbookData } from '../types'
import { deleteWorkbook } from '../lib/db'

interface HomeProps {
  workbooks: WorkbookData[]
  onDelete: () => void
}

export default function Home({ workbooks, onDelete }: HomeProps) {
  const handleDelete = async (id: string, name: string) => {
    if (confirm(`"${name}" 문제집을 삭제하시겠습니까?`)) {
      try {
        await deleteWorkbook(id)
        onDelete()
      } catch (error) {
        console.error('삭제 실패:', error)
        alert('문제집 삭제 중 오류가 발생했습니다.')
      }
    }
  }
  return (
    <>
      <header className="header">
        <div className="header-content">
          <h1>한문제</h1>
          <Link to="/upload" className="btn btn-primary btn-sm">
            + 문제집 추가
          </Link>
        </div>
      </header>

      <div className="container" style={{ paddingTop: '2rem' }}>
        {workbooks.length === 0 ? (
          <div className="text-center" style={{ padding: '3rem 1rem' }}>
            <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>
              문제집을 추가해 시작하세요
            </h2>
            <p className="text-gray mb-4">
              PDF 문제집을 한 문제씩 풀고, 틀린 문제를 복습할 수 있습니다.
            </p>
            <Link to="/upload" className="btn btn-primary btn-lg">
              첫 문제집 추가하기
            </Link>
          </div>
        ) : (
          <div className="grid gap-2">
            {workbooks.map(workbook => (
              <div key={workbook.id} style={{ position: 'relative' }}>
                <Link
                  to={`/workbook/${workbook.id}`}
                  className="card"
                  style={{ textDecoration: 'none', color: 'inherit' }}
                >
                  <div className="flex justify-between items-center mb-2">
                    <h3 className="font-bold text-lg">{workbook.name}</h3>
                    <span className="badge badge-primary">
                      {workbook.type === 'toeic-lc' ? 'LC' : workbook.type.toUpperCase()}
                    </span>
                  </div>
                  
                  <div className="progress-bar mb-2">
                    <div 
                      className="progress-fill" 
                      style={{ 
                        width: `${(workbook.progress.completed / workbook.progress.total) * 100}%` 
                      }}
                    />
                  </div>
                  
                  <div className="flex justify-between text-sm text-gray">
                    <span>
                      {workbook.progress.completed}/{workbook.progress.total} 문제
                    </span>
                    {workbook.progress.completed > 0 && (
                      <span className="badge badge-success">
                        정답률 {Math.round((workbook.progress.correct / workbook.progress.completed) * 100)}%
                      </span>
                    )}
                  </div>
                </Link>
                <button
                  onClick={(e) => {
                    e.preventDefault()
                    handleDelete(workbook.id, workbook.name)
                  }}
                  style={{
                    position: 'absolute',
                    top: '0.5rem',
                    right: '0.5rem',
                    background: '#ef4444',
                    color: 'white',
                    border: 'none',
                    borderRadius: '50%',
                    width: '28px',
                    height: '28px',
                    fontSize: '18px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 'bold'
                  }}
                  title="삭제"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  )
}
