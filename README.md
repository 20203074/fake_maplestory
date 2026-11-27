# 짭이플스토리 (JjapleStory — Windows 데스크톱 앱)

메이플스토리 스타일의 **2D 횡스크롤 액션 RPG**에 **20개 전 직업 공정 밸런스 & 고유 프로시저럴 스킬 이펙트**, **도파민 폭발 혜자 블랙 큐브(등업 20% + 5회 천장 100%)**, **살아있는 AI NPC & 동적 맞춤형 퀘스트**, **SQLite 자동 세이브**를 결합한 Windows 데스크톱 앱입니다.

---

## 누구나 바로 실행하기 (설치 불필요!)

1. 이 GitHub 저장소의 우측 **[Releases]** 페이지로 이동합니다.
2. 최신 릴리즈에서 **`JjapleStory-Windows-x64.exe`** 단일 파일을 다운로드합니다.
3. 파일을 **더블클릭**하면 Python이나 Node.js 설치 없이 전용 데스크톱 게임 창이 바로 열립니다!
   > Windows SmartScreen 경고가 뜨면 `추가 정보` → `실행`을 클릭하세요. (서명되지 않은 오픈소스 개인 빌드 특성입니다.)

### AI NPC 설정 (선택 사항)
- **별도 설정 없이도 즉시 플레이 가능**: 내장 스마트 컨텍스트 AI NPC가 플레이어의 직업·레벨·장비 잠재능력을 분석해 대사 및 동적 큐브 퀘스트를 생성합니다.
- **실제 LLM 연동하기**: 게임 상단 HUD의 **`AI: ... ⚙`** 버튼을 눌러 아래 중 하나를 선택하세요.
  - **Gemini API**: Google AI Studio에서 발급한 본인 API 키를 앱 안에 입력하면 `gemini-4-hydrogen` 모델이 즉시 연동됩니다. (키는 내 PC `%LOCALAPPDATA%\JjapleStory\ai_settings.json`에만 안전하게 저장됩니다.)
  - **로컬 Ollama**: PC에 Ollama가 실행 중이면 설치된 모델(`qwen2.5-coder:7b`, `llama3.2:3b` 등)을 자동 감지해 무료로 연동합니다.

---

## GitHub에 올려서 자동 `.exe` 릴리즈 배포하는 방법

이 프로젝트에는 `.github/workflows/release.yml` 자동 빌드 파이프라인이 포함되어 있습니다.

```bash
git init
git add .
git commit -m "feat: 짭이플스토리 v1.0.0 Windows 데스크톱 앱"
git branch -M main
git remote add origin https://github.com/<본인아이디>/<저장소이름>.git
git push -u origin main

# 버전 태그를 푸시하면 GitHub Actions가 자동으로 .exe를 빌드해 Releases에 올려줍니다!
git tag v1.0.0
git push origin v1.0.0
```
또는 GitHub 웹 페이지 **Actions → Build & Release Windows Desktop App (.exe) → Run workflow** 버튼으로도 수동 빌드/릴리즈할 수 있습니다.

---

## 내 PC에서 직접 `.exe` 빌드하기

```powershell
.\build_exe.ps1
```
빌드가 끝나면 `dist\JjapleStory.exe` 단일 실행 파일이 생성됩니다.

---

## 개발 모드 실행 (소스 수정 시)

```powershell
# 터미널 1: 백엔드
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000

# 터미널 2: 프론트엔드
cd frontend
npm.cmd run dev
```

## 게임 조작키
- **이동**: `←` `→` (또는 `A` / `D`)
- **점프 / 2단 점프**: `Space` 또는 `Alt`
- **하향 점프**: `↓ + Space`
- **사다리 / 포탈 이동**: `↑` / `↓`
- **AI NPC 대화 / 포탈**: `F`
- **스킬**: `Z` (3연타), `X` (전방 관통), `C` (화면 광역 필살기), `V` (폭주 버프)
- **포션 / 루팅**: `1` (HP 포션), `2` (MP 포션), `E` (주변 아이템 줍기)
- **메뉴 창**: `I` (장비/인벤토리), `S` (스탯), `U` (혜자 블랙 큐브), `ESC` (창 닫기)
