# Auto-start script for Movie Booking Availability Monitor (Backend + Frontend)
# Uses Hidden window + log redirection so Windows QuickEdit Mode can never freeze stdout.

$ProjectRoot = "c:\bookmyshow"
Set-Location $ProjectRoot
$LogDir = "$ProjectRoot\backend\logs"
New-Item -ItemType Directory -Path $LogDir -Force | Out-Null

function Test-PortInUse($Port) {
    $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    return [bool]$conn
}

if (-not (Test-PortInUse 5000)) {
    Start-Process -FilePath "$ProjectRoot\backend\.venv\Scripts\python.exe" `
        -ArgumentList "$ProjectRoot\backend\app.py" `
        -WorkingDirectory $ProjectRoot `
        -RedirectStandardOutput "$LogDir\backend_out.log" `
        -RedirectStandardError "$LogDir\backend_err.log" `
        -WindowStyle Hidden
}

if (-not (Test-PortInUse 5173)) {
    Start-Process -FilePath "npm.cmd" `
        -ArgumentList "--prefix `"$ProjectRoot\frontend`" run dev -- --port 5173" `
        -WorkingDirectory $ProjectRoot `
        -RedirectStandardOutput "$LogDir\frontend.log" `
        -RedirectStandardError "$LogDir\frontend_err.log" `
        -WindowStyle Hidden
}
