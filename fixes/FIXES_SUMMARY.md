# 에러 수정 상세 내역

## 1. TypeScript 빌드 오류

### 문제
```
src/lib/supabase.ts(3,33): error TS2339: Property 'env' does not exist on type 'ImportMeta'.
src/lib/supabase.ts(4,37): error TS2339: Property 'env' does not exist on type 'ImportMeta'.
```

### 원인
Vite의 `import.meta.env`에 대한 TypeScript 타입 정의가 없음

### 해결
`src/vite-env.d.ts` 파일 생성:

```typescript
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
```

---

## 2. Supabase Null 체크 오류

### 문제
```
src/lib/db.ts(35,41): error TS18047: 'supabase' is possibly 'null'.
```

### 원인
async map 안에서 TypeScript가 이전 null 체크를 인식하지 못함

### 해결 (Before → After)

**Before:**
```typescript
if (!workbooks || !supabase) return []

const workbooksWithQuestions = await Promise.all(
  workbooks.map(async (wb) => {
    const { data: questions } = await supabase  // ❌ 여기서 오류
      .from('questions')
```

**After:**
```typescript
if (!workbooks || !supabase) return []

const sb = supabase // ✅ 로컬 변수로 저장

const workbooksWithQuestions = await Promise.all(
  workbooks.map(async (wb) => {
    const { data: questions } = await sb  // ✅ 작동
      .from('questions')
```

---

## 3. Unused Variable 경고

### 문제
```
src/App.tsx(40,33): error TS6133: 'id' is declared but its value is never read.
src/components/QuestionList.tsx(10,51): error TS6133: 'onUpdate' is declared but its value is never read.
```

### 해결

**src/App.tsx:**
```typescript
// Before
const updateWorkbook = async (id: string, workbook: WorkbookData) => {

// After
const updateWorkbook = async (_id: string, workbook: WorkbookData) => {
```

**src/components/QuestionList.tsx:**
```typescript
// Before
export default function QuestionList({ workbooks, onUpdate }: QuestionListProps) {

// After
export default function QuestionList({ workbooks }: QuestionListProps) {
```

---

## 4. PDF 업로드 버그

### 문제
- 사용자가 PDF를 선택했는데도 "문제집 이름과 PDF 파일은 필수입니다" 오류 발생
- FileReader의 비동기 처리가 완료되기 전에 submit 버튼을 누를 수 있음

### 원인
```typescript
// Before
const handlePDFUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
  try {
    const reader = new FileReader()
    reader.onload = async (event) => {
      setPdfFile(...)  // ⏱️ 비동기로 실행됨
    }
    reader.readAsArrayBuffer(file)
  } finally {
    setLoading(false)  // ❌ onload 완료 전에 실행됨
  }
}
```

### 해결
```typescript
// After
const handlePDFUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
  setLoading(true)
  
  const reader = new FileReader()
  reader.onload = (event) => {
    setPdfFile(...)
    setLoading(false)  // ✅ 완료 후 실행
  }
  reader.onerror = () => {
    setError('...')
    setLoading(false)  // ✅ 에러 시에도 실행
  }
  reader.readAsArrayBuffer(file)
}
```

### 추가 개선
1. **업로드 상태 표시**
   ```typescript
   {pdfFile && (
     <p className="text-sm text-gray mt-1">✓ PDF 파일이 업로드되었습니다</p>
   )}
   ```

2. **로딩 중 입력 비활성화**
   ```typescript
   <input disabled={loading} />
   ```

3. **더 명확한 에러 메시지**
   ```typescript
   if (!name.trim()) {
     setError('문제집 이름을 입력해주세요.')
     return
   }
   if (!pdfFile) {
     setError('PDF 파일을 선택해주세요.')
     return
   }
   ```

---

## 5. Vercel 404 오류

### 문제
- 배포는 성공했지만 모든 경로에서 404 오류
- SPA 라우팅이 작동하지 않음

### 원인
Vercel이 프로젝트 타입을 자동 감지하지 못함

### 해결
`vercel.json`에 명시적 설정 추가:

```json
{
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ],
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "framework": "vite"
}
```

---

## 6. UX 개선 (사용자 피드백 반영)

### 개선 사항

#### Before: 문제집 유형 선택
```typescript
<select value={type}>
  <option value="ncs">NCS</option>
  <option value="aptitude">기업 인적성</option>
  <option value="toeic-lc">토익 LC</option>
</select>

{type === 'toeic-lc' && (
  <input type="file" accept="audio/*" />
)}
```

#### After: 자동 감지
```typescript
// 유형 선택 UI 제거
// 음원 파일 항상 표시 (선택사항)

<label>음원 파일 (선택사항 - 토익 LC용)</label>
<input type="file" accept="audio/*" />

// 제출 시 자동 판단
const type: WorkbookType = audioFile ? 'toeic-lc' : 'aptitude'
```

**개선 효과:**
- 선택 단계 감소
- 사용자가 고민할 필요 없음
- 음원 파일 유무로 명확하게 구분

---

## 테스트 결과

### ✅ 빌드 성공
```
✓ 82 modules transformed
✓ built in 1.66s
```

### ✅ Vercel 배포 성공
- Production URL: https://hanmunjae.vercel.app
- 모든 경로 정상 작동

### ✅ 기능 테스트
- [x] 홈 화면 로딩
- [x] 문제집 추가 (PDF + 이름)
- [x] 문제 목록 표시
- [x] 문제 선택 및 풀이
- [x] 채점 및 오답 복습
- [x] 토익 LC (음원 포함)

---

## 커밋 로그

```bash
# 1. TypeScript 빌드 오류 수정
1cb7145 Fix TypeScript build errors

# 2. Vercel 404 수정
a2ba3d2 Fix Vercel 404 - Add explicit build config

# 3. PDF 업로드 & UX 개선
7d23715 Fix PDF upload and improve UX
```
