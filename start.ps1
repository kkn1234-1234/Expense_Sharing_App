param([switch]$SkipBuild)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if (!$env:JAVA_HOME -and (Test-Path 'C:\Program Files\Java\jdk-21')) {$env:JAVA_HOME='C:\Program Files\Java\jdk-21'}
if (!$SkipBuild) {
    npm.cmd ci --no-audit --no-fund
    if ($LASTEXITCODE) {throw 'npm install failed'}
    mvn.cmd -q package
    if ($LASTEXITCODE) {throw 'Maven build failed'}
}
if (!$env:JWT_SECRET) {$env:JWT_SECRET=[guid]::NewGuid().ToString('N')+[guid]::NewGuid().ToString('N')}
New-Item -ItemType Directory -Force .local | Out-Null
if (!$env:DB_PASSWORD) {
    if (Test-Path .local/workbench.key) {
        $env:DB_PASSWORD=(Get-Content .local/workbench.key -Raw).TrimEnd([char]13,[char]10)
    } else {
        $secret=Read-Host 'Enter the local MySQL password for expense_sharing' -AsSecureString
        $env:DB_PASSWORD=[System.Net.NetworkCredential]::new('', $secret).Password
    }
}
$services=@()
try {
    foreach ($service in 'auth','ledger') {
        $port=if ($service -eq 'auth'){8281}else{8282}
        $services+=Start-Process "$env:JAVA_HOME\bin\java.exe" -ArgumentList "-jar target/ledger-1.jar --service=$service --server.port=$port" -PassThru -WindowStyle Hidden -RedirectStandardOutput ".local/$service.log" -RedirectStandardError ".local/$service.err"

        for ($i=0; $i -lt 90; $i++) {
            if ($services.HasExited -contains $true) {throw 'Service failed. Check .local logs.'}
            try {if ((Invoke-RestMethod "http://127.0.0.1:$port/health") -eq 'ok'){break}} catch {}
            Start-Sleep -Seconds 1
        }
        if ($i -eq 90) {throw 'Service timeout'}
    }
    Remove-Item Env:DB_PASSWORD,Env:JWT_SECRET -ErrorAction SilentlyContinue
    npm.cmd run dev
} finally {
    foreach ($process in $services) {if (!$process.HasExited) {$process.Kill()}}
}

