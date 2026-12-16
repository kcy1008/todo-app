# Todo 앱

로컬에서 실행하는 할 일 관리 앱입니다.  
Node.js + Express 백엔드, Supabase(PostgreSQL + Auth + RLS) 저장소, 순수 HTML/CSS/JS 프론트엔드로 구성됩니다.

---

## 주요 기능

- 할 일 추가 / 목록 조회 / 완료 표시 / 삭제
- 마감일 표시 (기한 초과 시 빨간색 강조)
- 이메일·비밀번호 회원가입 및 로그인 (Supabase Auth)
- 세션 유지 — httpOnly 쿠키로 access token 관리, 만료 시 refresh token 자동 갱신
- RLS(행 수준 보안) — 각 사용자는 자신의 할 일만 조회·수정·삭제 가능

---

## 기술 스택

| 영역 | 사용 기술 |
|---|---|
| 백엔드 | Node.js, Express |
| 인증 | Supabase Auth (이메일/비밀번호) |
| DB | Supabase (PostgreSQL + RLS) |
| 프론트엔드 | HTML, CSS, Vanilla JS |
| 보안 | httpOnly 쿠키, 파라미터화 쿼리, RLS 정책 4개 |

---

## 화면 캡처

### 로컬 단계 (SQLite)

**할 일 추가**  
![할 일 추가](screenshots/local-1-add.png.png)

**완료 표시**  
![완료 표시](screenshots/local-2-complete.png.png)

**삭제**  
![삭제](screenshots/local-3-delete.png.png)

**서버 재시작 후 데이터 유지**  
![서버 재시작 후 데이터 유지](screenshots/local-4-restart.png.png)

---

### 클라우드 단계 (Supabase)

**할 일 추가 → Supabase Table에 반영**  
![Supabase 추가](screenshots/supabase-1-add.png.png)

**완료·삭제**  
![완료·삭제](screenshots/supabase-2-complete-delete.png.png)

**서버 재시작 후 데이터 유지**  
![서버 재시작 후 데이터 유지](screenshots/supabase-3-restart.png.png)

**Supabase Table Editor 확인**  
![Table Editor](screenshots/supabase-4-table.png.png)

---

### RLS 격리 확인

**B 계정으로 로그인 → 할 일 없음 (A 계정의 할 일이 보이지 않음)**  
![B 계정 빈 목록](screenshots/rls-1-b-empty.png.png)

**A 계정으로 돌아와도 B 계정의 할 일이 보이지 않음**  
![A 계정에서 B 할 일 미노출](screenshots/rls-2-a-not-see-b.png.png)

---

## 확인 기록

- **로컬 저장**: 할 일을 추가·완료·삭제했고, 서버를 껐다 켠 뒤에도 `todo.db`에 저장된 할 일이 그대로 남아 있었다.
- **클라우드 전환**: 저장 위치를 Supabase로 바꾼 뒤, 앱에서 추가한 할 일이 Supabase Table Editor의 `todos` 표에 쌓이는 것을 확인했다.
- **클라우드 저장**: 서버를 껐다 켠 뒤 새로고침해도 Supabase에 저장된 할 일이 남아 있었다.
- **RLS 활성화**: `todos` 표에 RLS가 켜져 있고 정책 4개(조회·추가·수정·삭제)가 있는 것을 대시보드에서 확인했다.
- **RLS 격리**: 다른 계정(B)으로 로그인하면 A 계정의 할 일이 보이지 않았고, B가 추가한 할 일도 A에게 보이지 않았다. (캡처 첨부)
- **문제 해결**: 처음에 `permission denied` 에러가 나서, 로그인한 사용자(`authenticated` 역할)에게 `todos` 표 권한(`GRANT`)을 줘서 해결했다.

---

## 로컬 실행 방법

```bash
# 1. 의존성 설치
npm install

# 2. .env 파일 생성 후 Supabase 키 입력
PORT=3000
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_ANON_KEY=eyJ...

# 3. 서버 실행
npm start
# → http://localhost:3000 에서 접속
```

> `.env` 파일과 `todo.db`는 `.gitignore`에 포함되어 있으며 저장소에 올라가지 않습니다.
