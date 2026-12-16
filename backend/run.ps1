param([switch]$WithFrontend, [switch]$CheckOnly)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if ($env:JAVA_HOME) { $env:JAVA_HOME=$env:JAVA_HOME.TrimEnd('\') }
if (!$env:JAVA_HOME -and (Test-Path 'C:\Program Files\Java\jdk-21')) {$env:JAVA_HOME='C:\Program Files\Java\jdk-21'}
if (!$env:JAVA_HOME -or !(Test-Path "$env:JAVA_HOME\bin\javac.exe")) { throw 'Set JAVA_HOME to a JDK 21 folder.' }
$state=Join-Path (Split-Path $PSScriptRoot) '.local'
New-Item -ItemType Directory -Force $state | Out-Null
foreach ($port in 8281,8282) {
    $probe=[Net.Sockets.TcpClient]::new()
    try { $probe.Connect('127.0.0.1',$port) } catch [Net.Sockets.SocketException] {} finally { $occupied=$probe.Connected; $probe.Dispose() }
    if ($occupied) {throw "Port $port is already in use. Close the previous TabMates backend first."}
}
Write-Host 'Building Spring Boot...'
mvn.cmd -q package
if ($LASTEXITCODE) {throw 'Maven build failed'}
if (!$env:JWT_SECRET) {$env:JWT_SECRET=[guid]::NewGuid().ToString('N')+[guid]::NewGuid().ToString('N')}
if (!$env:DB_PASSWORD) {
    if (Test-Path "$state/workbench.key") {
        $env:DB_PASSWORD=(Get-Content "$state/workbench.key" -Raw).TrimEnd([char]13,[char]10)
    } else {
        $secret=Read-Host 'MySQL password for expense_sharing' -AsSecureString
        $env:DB_PASSWORD=[System.Net.NetworkCredential]::new('', $secret).Password
    }
}
$services=@()
try {
    foreach ($service in 'auth','ledger') {
        $port=if ($service -eq 'auth'){8281}else{8282}
        Write-Host "Starting $service on port $port..."
        $services+=Start-Process "$env:JAVA_HOME\bin\java.exe" -ArgumentList "-Xmx256m -jar target/ledger-1.jar --service=$service --server.port=$port" -PassThru -WindowStyle Hidden -RedirectStandardOutput "$state/$service.log" -RedirectStandardError "$state/$service.err"
        for ($i=0; $i -lt 90; $i++) {
            if ($services.HasExited -contains $true) {throw "Service failed. Check $state/$service.log and $state/$service.err"}
            try {if ((Invoke-RestMethod "http://127.0.0.1:$port/health" -TimeoutSec 3) -eq 'ok'){break}} catch {}
            Start-Sleep -Seconds 1
        }
        if ($i -eq 90) {throw 'Service timeout'}
    }
    Remove-Item Env:DB_PASSWORD,Env:JWT_SECRET,Env:GOOGLE_CLIENT_SECRET -ErrorAction SilentlyContinue
    if ($CheckOnly) {
        Write-Host 'Both services ready. Health checks passed. Stopping the test processes.'
        return
    }
    Write-Host 'Both services ready. Leave this window open. Press Ctrl+C to stop.'
    if($WithFrontend) {
        Set-Location ../frontend
        if(!(Test-Path node_modules/.bin/vite.cmd)){
            npm.cmd ci --no-audit --no-fund
            if($LASTEXITCODE){throw 'npm ci failed'}
        }
        npm.cmd run build
        if ($LASTEXITCODE){throw 'Frontend build failed'}
        npm.cmd run preview
        if ($LASTEXITCODE){throw 'Web server failed'}
    } else {
        while($services.HasExited -notcontains $true){Start-Sleep -Seconds 2}
        throw 'Service stopped. Check .local logs.'
    }
} finally {
    foreach ($process in $services) {if (!$process.HasExited) {$process.Kill()}}
}
