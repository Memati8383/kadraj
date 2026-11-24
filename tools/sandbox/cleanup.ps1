# Kadraj - yarida kalan Windows Sandbox oturumlarini temizler.
#
#   npm run sandbox:clean              (UAC onayi ister; vmcompute'ya dokunmaz)
#   powershell -File tools\sandbox\cleanup.ps1         (yalnizca durum)
#   & tools\sandbox\cleanup.ps1 -RestartVmCompute      (elle, riskli)
#
# Yarida kalan sandbox VM'leri "bu sunucuya halen cok fazla sayida oturum var"
# hatasina yol acar. Bu betik sandbox sureclerini kapatir.
#
# DIKKAT: 15 Aralik 2026'da vmcompute hizmetini yeniden baslatmak, kapanmakta
# olan sandbox VM'iyle birlikte dxgkrnl GPU-PV cokmesine (0x3B, vmwp.exe) yol
# acti. Bu makinede Windows Sandbox kullanilmamali. Ayrinti:
# docs/kanit/B05/sandbox-vgpu-cokmesi.md
# Bu yuzden hizmet yeniden baslatma ARTIK VARSAYILAN DEGIL; vmmem kalirsa betik
# uyarir ve makineyi yeniden baslatmayi onerir.

param(
    [switch]$Elevate,
    [switch]$RestartVmCompute
)

$ErrorActionPreference = "Continue"

function Test-Admin {
    $id = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($id)
    return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

if (-not (Test-Admin)) {
    if (-not $Elevate) {
        Write-Output "Yonetici hakki gerekli. 'npm run sandbox:clean' kullan."
        exit 2
    }
    $arguments = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "`"$PSCommandPath`"", "-Elevate")
    if ($RestartVmCompute) { $arguments += "-RestartVmCompute" }
    $p = Start-Process powershell.exe -Verb RunAs -Wait -PassThru -ArgumentList $arguments
    exit $p.ExitCode
}

$names = @("WindowsSandboxRemoteSession", "WindowsSandboxServer", "WindowsSandboxClient", "WindowsSandbox")
Get-Process -Name $names -ErrorAction SilentlyContinue | ForEach-Object {
    try { $_.Kill(); Write-Output "kapatildi: $($_.Name)" } catch { Write-Output "kapatilamadi: $($_.Name)" }
}
Start-Sleep -Seconds 3

if (Get-Process -Name "vmmemWindowsSandbox" -ErrorAction SilentlyContinue) {
    if ($RestartVmCompute) {
        Write-Output "DIKKAT: vmcompute yeniden baslatiliyor (GPU-PV cokme riski)."
        Restart-Service vmcompute -Force -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 4
    }
    else {
        Write-Output "vmmemWindowsSandbox suruyor; hizmet yeniden BASLATILMADI."
        Write-Output "  Bu makinede vmcompute yeniden baslatma dxgkrnl GPU-PV cokmesine"
        Write-Output "  (0x3B, vmwp.exe) yol acabilir. Onceki denemede acti."
        Write-Output "  Oneri: bilgisayari yeniden baslat; Windows Sandbox'i kullanma."
        Write-Output "  Ayrinti: docs/kanit/B05/sandbox-vgpu-cokmesi.md"
    }
}

$left = @(Get-Process -Name ($names + "vmmemWindowsSandbox") -ErrorAction SilentlyContinue)
if ($left.Count -eq 0) {
    Write-Output "Temiz: calisan sandbox oturumu yok."
    exit 0
}
$left | Select-Object Name, Id | Format-Table -AutoSize | Out-String | Write-Output
Write-Output "Bazi surecler hala acik; bilgisayari yeniden baslatmak gerekebilir."
exit 1
