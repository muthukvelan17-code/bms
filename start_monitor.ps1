# Auto-start script for Movie Booking Availability Monitor (Backend + Frontend)
# Safe to run multiple times: skips starting a service if its port is already active.

$ProjectRoot = "c:\bookmyshow"
Set-Location $ProjectRoot

function Test-PortInUse($Port) {
    $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    return [bool]$conn
}

if (-not (Test-PortInUse 5000)) {
    Start-Process -FilePath "$ProjectRoot\backend\.venv\Scripts\python.exe" `
        -ArgumentList "$ProjectRoot\backend\app.py" `
        -WorkingDirectory $ProjectRoot `
        -WindowStyle Minimized
}

if (-not (Test-PortInUse 5173)) {
    Start-Process -FilePath "npm.cmd" `
        -ArgumentList "--prefix `"$ProjectRoot\frontend`" run dev -- --port 5173" `
        -WorkingDirectory $ProjectRoot `
        -WindowStyle Minimized
}
