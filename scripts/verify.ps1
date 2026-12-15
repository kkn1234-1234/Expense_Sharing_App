if (!$env:JAVA_HOME) {$env:JAVA_HOME='C:\Program Files\Java\jdk-21'}
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
if ($env:BASE_URL) {throw 'Unset BASE_URL before running isolated tests.'}
mvn.cmd -q -f backend/pom.xml package
if ($LASTEXITCODE){throw 'Maven failed'}
if (!(Test-Path frontend/node_modules/.bin/vite.cmd)){npm.cmd --prefix frontend ci; if ($LASTEXITCODE){throw 'npm ci failed'}}
npm.cmd --prefix frontend run build
if ($LASTEXITCODE){throw 'Frontend build failed'}
$bin='C:\Program Files\MySQL\MySQL\bin'
if ($env:MYSQL_BIN) {$bin=$env:MYSQL_BIN}
if (!(Test-Path "$bin\mysqld.exe")) {throw "Set MYSQL_BIN to your MySQL 8 bin directory."}
New-Item -ItemType Directory -Force .local | Out-Null
$dir="$PWD\.local\test-$([guid]::NewGuid())"
$init="$dir.sql"
$key="$dir.key"
if(!(Test-Path $dir)) {
    $root=[guid]::NewGuid().ToString('N')+[guid]::NewGuid().ToString('N')
    $password=[guid]::NewGuid().ToString('N')
    $password | Set-Content $key -Encoding ascii
    "ALTER USER 'root'@'localhost' IDENTIFIED BY '$root';","CREATE DATABASE expense_sharing;","CREATE USER 'folio'@'localhost' IDENTIFIED BY '$password';","GRANT ALL ON expense_sharing.* TO 'folio'@'localhost';" | Set-Content $init -Encoding ascii
    & "$bin\mysqld.exe" --no-defaults "--datadir=$dir" --initialize-insecure --console
    if ($LASTEXITCODE) {throw 'Initialization failed'}
}
$port=33318
$opts="--no-defaults --datadir="""+$dir+""" --bind-address=127.0.0.1 --port=$port --mysqlx=OFF --console"
if ((Test-Path $init) -and !(Test-Path "$dir.ready")) {$opts+=" --init-file="""+$init+""""}
$server=Start-Process "$bin\mysqld.exe" -ArgumentList $opts -PassThru -WindowStyle Hidden -RedirectStandardError "$dir.log"
try {
    $env:DB_PASSWORD=(Get-Content $key -Raw).Trim()
    $env:DB_USER='folio'
    $env:DB_URL="jdbc:mysql://localhost:$port/expense_sharing?sslMode=REQUIRED"
    $env:MYSQL_PWD=$env:DB_PASSWORD
    for($i=0;$i -lt 60;$i++){
        if($server.HasExited){throw "See $dir.log"}
        Start-Sleep -Seconds 1
        & "$bin\mysql.exe" --no-defaults --protocol=TCP "--host=127.0.0.1" "--port=$port" -ufolio -e "SELECT 1" expense_sharing 2>$null
        if(!$LASTEXITCODE){break}
    }
    if($i -eq 60){throw 'MySQL startup timed out'}
    Set-Content "$dir.ready" ok

        $env:TEST_DB=$env:DB_URL
        npm.cmd --prefix frontend test
        if($LASTEXITCODE){throw 'Integration tests failed'}

} finally {
    if(!$server.HasExited){
        if(Test-Path $init){
            $env:MYSQL_PWD=((Get-Content $init)[0].Split("'"))[5]
            & "$bin\mysqladmin.exe" --no-defaults --protocol=TCP "--host=127.0.0.1" "--port=$port" -uroot shutdown
        }
    }
    Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue
    $local=(Resolve-Path -LiteralPath .local).Path
    if ($server.WaitForExit(15000) -and (Split-Path $dir) -eq $local -and (Split-Path $dir -Leaf) -match '^test-[a-f0-9-]{36}$' -and !(Get-ChildItem -LiteralPath $dir -Recurse -Force -Attributes ReparsePoint) -and !((Get-Item -LiteralPath $dir).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        Remove-Item -LiteralPath $dir -Recurse -Force
        Remove-Item -LiteralPath $key,$init,"$dir.ready" -ErrorAction SilentlyContinue
        if ($LASTEXITCODE -eq 0) {Remove-Item -LiteralPath "$dir.log" -ErrorAction SilentlyContinue}
    }
}


