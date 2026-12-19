# Launch ChangeKaro backend + frontend as independent windows.
# These processes survive agent/session restarts.

$root = Split-Path -Parent $PSScriptRoot
$py = 'C:\Users\ankit\AppData\Local\Microsoft\WindowsApps\python.exe'
if (-not (Test-Path $py)) { $py = 'python' }

function Test-Port([int]$port) {
  try {
    $client = New-Object System.Net.Sockets.TcpClient
    $client.Connect('127.0.0.1', $port)
    $client.Close()
    return $true
  } catch {
    return $false
  }
}

if (Test-Port 8000) {
  Write-Host "Backend already listening on 8000"
} else {
  Start-Process -FilePath $py `
    -ArgumentList '-m','uvicorn','app.main:app','--host','127.0.0.1','--port','8000' `
    -WorkingDirectory (Join-Path $root 'backend') `
    -WindowStyle Normal
  Write-Host "Backend started: http://127.0.0.1:8000"
}

if (Test-Port 3000) {
  Write-Host "Frontend already listening on 3000"
} else {
  # This machine's Application Control blocks Next's native SWC binary,
  # so force Next to use its WASM binding from a fixed directory.
  $env:NEXT_TEST_WASM = '1'
  $env:NEXT_TEST_WASM_DIR = Join-Path $root 'frontend\node_modules\@next\swc-wasm-nodejs'
  Start-Process -FilePath 'cmd.exe' `
    -ArgumentList '/c','npm.cmd run dev' `
    -WorkingDirectory (Join-Path $root 'frontend') `
    -WindowStyle Normal
  Write-Host "Frontend started: http://localhost:3000"
}

Write-Host "Tool diagnostics: http://127.0.0.1:8000/api/diagnostics"
