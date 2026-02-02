# start-all.ps1
Write-Host "Starting Ollama + RAG Project..." -ForegroundColor Green

# Start Ollama (if not already running)
Write-Host "Checking Ollama..." -ForegroundColor Yellow
$ollamaProcess = Get-Process -Name "ollama" -ErrorAction SilentlyContinue
if (-not $ollamaProcess) {
    Write-Host "Starting Ollama..." -ForegroundColor Green
    Start-Process -FilePath "ollama" -ArgumentList "serve" -WindowStyle Minimized
    Start-Sleep -Seconds 5
}

# Start Backend
Write-Host "Starting Backend..." -ForegroundColor Yellow
Start-Job -ScriptBlock {
    cd C:\Users\sodel\Desktop\Pri\auth0-rag-project\backend
    npm start
} | Out-Null

Start-Sleep -Seconds 3

# Start Frontend
Write-Host "Starting Frontend..." -ForegroundColor Yellow
Start-Job -ScriptBlock {
    cd C:\Users\sodel\Desktop\Pri\auth0-rag-project\frontend
    npm start
} | Out-Null

Write-Host "`nAll services starting..." -ForegroundColor Green
Write-Host "Ollama: http://localhost:11434" -ForegroundColor Cyan
Write-Host "Backend: http://localhost:3001" -ForegroundColor Cyan
Write-Host "Frontend: http://localhost:3000" -ForegroundColor Cyan
Write-Host "`nCheck if services are running:" -ForegroundColor Yellow
Write-Host "1. Ollama health: curl http://localhost:11434/api/tags"
Write-Host "2. Backend health: curl http://localhost:3001/api/health"
Write-Host "3. Open browser: http://localhost:3000"