# Kadraj - Windows Sandbox testini zamanlanmis goreve baglar.
#
#   powershell -ExecutionPolicy Bypass -File tools\sandbox\register-task.ps1
#   powershell -ExecutionPolicy Bypass -File tools\sandbox\register-task.ps1 -At 03:30
#   powershell -ExecutionPolicy Bypass -File tools\sandbox\register-task.ps1 -Remove
#
# Gorev yalnizca kullanici oturum acmisken calisir (Windows Sandbox etkilesimli
# masaustu ister). Ciktilar out\sandbox\task.log ve docs\kanit\B05\ altina yazilir.

param(
    [string]$TaskName = "Kadraj Sandbox Test",
    [ValidateSet("Daily", "Hourly")]
    [string]$Schedule = "Daily",
    [string]$At = "04:00",
    [switch]$Remove
)

$ErrorActionPreference = "Stop"

if ($Remove) {
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
    Write-Output "Gorev kaldirildi: $TaskName"
    return
}

$root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$wrapper = Join-Path $root "tools\sandbox\run-task.cmd"
if (-not (Test-Path $wrapper)) { throw "Sarmalayici bulunamadi: $wrapper" }

$cmd = "$env:SystemRoot\System32\cmd.exe"
$action = New-ScheduledTaskAction -Execute $cmd -Argument "/c `"$wrapper`"" -WorkingDirectory $root

if ($Schedule -eq "Daily") {
    $trigger = New-ScheduledTaskTrigger -Daily -At $At
}
else {
    $trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) `
        -RepetitionInterval (New-TimeSpan -Hours 1)
}

$settings = New-ScheduledTaskSettingsSet `
    -StartWhenAvailable `
    -DontStopIfGoingOnBatteries `
    -AllowStartIfOnBatteries `
    -ExecutionTimeLimit (New-TimeSpan -Minutes 45) `
    -MultipleInstances IgnoreNew

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger `
    -Settings $settings -Description "Kadraj kurulum/kaldirma testini Windows Sandbox icinde otomatik kosar." `
    -Force | Out-Null

$info = Get-ScheduledTask -TaskName $TaskName
Write-Output "Gorev kayitli: $($info.TaskName) ($($info.State))"
Write-Output "Zamanlama: $Schedule $At"
Write-Output "Log: $root\out\sandbox\task.log"
Write-Output "Kanit: $root\docs\kanit\B05\sandbox-son.md"
