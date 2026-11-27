param(
  [string]$ExeName = "JjapleStory"
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "=== [1/3] 프론트엔드 React + Vite 프로덕션 빌드 ===" -ForegroundColor Cyan
Push-Location "$Root\frontend"
npm.cmd ci
if ($LASTEXITCODE -ne 0) { npm.cmd install }
npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw "Frontend build failed!" }
Pop-Location

Write-Host "=== [2/3] 백엔드 Python 테스트 검증 ===" -ForegroundColor Cyan
$VenvPy = "$Root\backend\.venv\Scripts\python.exe"
$PyInstaller = "$Root\backend\.venv\Scripts\pyinstaller.exe"
if (-not (Test-Path $VenvPy)) {
  python -m venv "$Root\backend\.venv"
  & "$Root\backend\.venv\Scripts\pip.exe" install -r "$Root\backend\requirements.txt"
}
Push-Location "$Root\backend"
& $VenvPy -m pytest -v
if ($LASTEXITCODE -ne 0) { throw "Backend tests failed!" }
Pop-Location

Write-Host "=== [3/3] PyInstaller 단일 실행 파일($ExeName.exe) 패키징 ===" -ForegroundColor Cyan
$DistDir = "$Root\dist"
$BuildDir = "$Root\build"
if (Test-Path $BuildDir) { Remove-Item -Recurse -Force $BuildDir }

& $PyInstaller `
  --noconfirm `
  --clean `
  --onefile `
  --noconsole `
  --name $ExeName `
  --distpath $DistDir `
  --workpath $BuildDir `
  --specpath $BuildDir `
  --paths "$Root\backend" `
  --add-data "$Root\frontend\dist;frontend_dist" `
  --hidden-import uvicorn.logging `
  --hidden-import uvicorn.loops `
  --hidden-import uvicorn.loops.auto `
  --hidden-import uvicorn.protocols `
  --hidden-import uvicorn.protocols.http `
  --hidden-import uvicorn.protocols.http.auto `
  --hidden-import uvicorn.protocols.http.h11_impl `
  --hidden-import uvicorn.protocols.websockets `
  --hidden-import uvicorn.protocols.websockets.auto `
  --hidden-import uvicorn.lifespan `
  --hidden-import uvicorn.lifespan.on `
  --hidden-import webview `
  --collect-submodules webview `
  --collect-data webview `
  --collect-binaries webview `
  --collect-all clr_loader `
  --collect-all pythonnet `
  "$Root\backend\desktop_app.py"

if ($LASTEXITCODE -ne 0) { throw "PyInstaller build failed!" }

Write-Host ""
Write-Host "빌드 완료! 실행 파일 위치: $DistDir\$ExeName.exe" -ForegroundColor Green
Write-Host "더블클릭만으로 Python/Node 설치 없이 즉시 게임을 실행할 수 있습니다!" -ForegroundColor Yellow
