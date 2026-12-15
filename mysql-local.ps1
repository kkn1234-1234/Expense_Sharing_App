param([switch]$Verify)
if ($Verify) { & "$PSScriptRoot/verify.ps1" } else { & "$PSScriptRoot/start.ps1" -SkipBuild }
