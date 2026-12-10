# 한문제

내 문제집 PDF를 한 화면에 한 문제씩 풀 수 있게 바꾸고, 토익 LC는 해당 음원까지 들으며 채점·오답 복습할 수 있는 학습 앱.

## 주요 기능

- 📄 **PDF 문제집 업로드**: NCS, 기업 인적성, 토익 LC 문제집 지원
- 📝 **한 문제씩 풀이**: 한 화면에 한 문제만 표시하여 집중력 향상
- 🔊 **토익 LC 음원 연동**: 문제별로 해당 음원 구간만 재생
- ✅ **즉시 채점**: 답을 선택하고 바로 채점
- 📊 **진도율 및 정답률 추적**: 학습 진행 상황 한눈에 확인
- 🔄 **오답 복습**: 틀린 문제만 모아서 다시 풀기

## 기술 스택

- **Frontend**: React + TypeScript + Vite
- **Styling**: Custom CSS (Mobile-first)
- **PDF**: PDF.js
- **Storage**: LocalStorage (추후 Supabase 연동 가능)
- **Deploy**: Vercel

## 시작하기

### 설치

```bash
npm install
```

### 환경변수 설정

`.env` 파일을 생성하고 Supabase 정보를 입력하세요:

```env
VITE_SUPABASE_URL=your-supabase-url
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

> 환경변수가 없으면 LocalStorage만 사용합니다.

### Supabase 테이블 생성

`supabase-schema.sql` 파일의 내용을 Supabase SQL Editor에서 실행하세요.

### 개발 서버 실행

```bash
npm run dev
```

### 빌드

```bash
npm run build
```

## 사용 방법

1. **문제집 추가**: 홈 화면에서 "문제집 추가" 버튼 클릭
2. **정보 입력**: 문제집 이름, 유형 선택 후 PDF 업로드 (토익 LC는 MP3도 함께)
3. **문항 범위 확인**: 자동으로 분리된 문항 범위 확인 및 수정
4. **문제 풀이**: 한 문제씩 풀고 즉시 채점
5. **오답 복습**: 틀린 문제만 모아서 다시 풀기

## 배포

Vercel에 자동 배포됩니다.

```bash
npm run build
```

## 로드맵

- [ ] PDF 자동 문항 분리 개선
- [ ] 토익 LC 음원 자동 매칭
- [ ] Supabase 연동 (기기 간 동기화)
- [ ] 해설 이미지 연결
- [ ] 학습 통계 대시보드

## 라이선스

MIT
