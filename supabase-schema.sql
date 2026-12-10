-- 한문제 Supabase 스키마
-- Supabase SQL Editor에서 실행하세요

-- 문제집 테이블
CREATE TABLE IF NOT EXISTS workbooks (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('ncs', 'aptitude', 'toeic-lc')),
  pdf_file TEXT NOT NULL,
  audio_file TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  last_practiced TIMESTAMPTZ,
  total_questions INTEGER DEFAULT 0,
  completed_questions INTEGER DEFAULT 0,
  correct_questions INTEGER DEFAULT 0
);

-- 문제 테이블
CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  workbook_id TEXT REFERENCES workbooks(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  page_start INTEGER NOT NULL,
  page_end INTEGER NOT NULL,
  y_start INTEGER,
  y_end INTEGER,
  question_text TEXT,
  options JSONB,
  answer TEXT,
  user_answer TEXT,
  correct BOOLEAN,
  audio_start NUMERIC,
  audio_end NUMERIC,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 기존 설치에 문제/선지 추출 필드 추가
ALTER TABLE questions ADD COLUMN IF NOT EXISTS question_text TEXT;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS options JSONB;

-- 인덱스
CREATE INDEX IF NOT EXISTS idx_workbooks_user_id ON workbooks(user_id);
CREATE INDEX IF NOT EXISTS idx_questions_workbook_id ON questions(workbook_id);
CREATE INDEX IF NOT EXISTS idx_questions_number ON questions(workbook_id, number);

-- Row Level Security (RLS) 활성화
ALTER TABLE workbooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;

-- RLS 정책: 사용자는 자신의 문제집만 볼 수 있음
CREATE POLICY "Users can view own workbooks"
  ON workbooks FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own workbooks"
  ON workbooks FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own workbooks"
  ON workbooks FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own workbooks"
  ON workbooks FOR DELETE
  USING (auth.uid() = user_id);

-- RLS 정책: 문제는 문제집을 통해 접근
CREATE POLICY "Users can view questions of own workbooks"
  ON questions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM workbooks
      WHERE workbooks.id = questions.workbook_id
      AND workbooks.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert questions in own workbooks"
  ON questions FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM workbooks
      WHERE workbooks.id = questions.workbook_id
      AND workbooks.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update questions in own workbooks"
  ON questions FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM workbooks
      WHERE workbooks.id = questions.workbook_id
      AND workbooks.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete questions in own workbooks"
  ON questions FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM workbooks
      WHERE workbooks.id = questions.workbook_id
      AND workbooks.user_id = auth.uid()
    )
  );

-- 익명 사용자 지원을 위한 추가 정책 (선택사항)
-- 익명 사용자는 user_id가 NULL인 데이터만 볼 수 있음
CREATE POLICY "Anonymous users can view their workbooks"
  ON workbooks FOR SELECT
  USING (user_id IS NULL AND auth.uid() IS NULL);

CREATE POLICY "Anonymous users can insert workbooks"
  ON workbooks FOR INSERT
  WITH CHECK (user_id IS NULL AND auth.uid() IS NULL);

CREATE POLICY "Anonymous users can update their workbooks"
  ON workbooks FOR UPDATE
  USING (user_id IS NULL AND auth.uid() IS NULL);

CREATE POLICY "Anonymous users can delete their workbooks"
  ON workbooks FOR DELETE
  USING (user_id IS NULL AND auth.uid() IS NULL);
