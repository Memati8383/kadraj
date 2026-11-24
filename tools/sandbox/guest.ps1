# Kadraj - Windows Sandbox icinde calisan otomatik test betigi.
# Bu betik yalnizca Windows Sandbox misafir oturumunda calisir; ASCII tutulur
# cunku misafir PowerShell 5.1 BOM'suz UTF-8'i yanlis okuyabilir.
# Sonuc: paylasilan klasordeki result.json + guest.log (+ screenshots)

param(
    [string]$Share = "C:\Users\WDAGUtilityAccount\Desktop\share"
)

$ErrorActionPreference = "Continue"
$ProgressPreference = "SilentlyContinue"
$startedAt = Get-Date
$steps = New-Object System.Collections.Generic.List[object]
$logLines = New-Object System.Collections.Generic.List[string]
$screenshots = New-Object System.Collections.Generic.List[string]

function Write-Log([string]$message) {
    $line = "[{0:HH:mm:ss}] {1}" -f (Get-Date), $message
    $logLines.Add($line)
    Write-Output $line
}

function Add-Step([string]$id, [string]$label, [bool]$ok, [string]$detail, [long]$ms) {
    $script:steps.Add([pscustomobject]@{
            id     = $id
            label  = $label
            ok     = $ok
            detail = $detail
            ms     = $ms
        })
    $mark = if ($ok) { "OK  " } else { "FAIL" }
    Write-Log ("{0} {1} - {2} ({3} ms)" -f $mark, $label, $detail, $ms)
}

function Invoke-Step([string]$id, [string]$label, [scriptblock]$body) {
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    try {
        $detail = & $body
        $watch.Stop()
        Add-Step $id $label $true ([string]$detail) $watch.ElapsedMilliseconds
        return $true
    }
    catch {
        $watch.Stop()
        Add-Step $id $label $false ($_.Exception.Message) $watch.ElapsedMilliseconds
        return $false
    }
}

function Take-Screenshot([string]$name) {
    try {
        Add-Type -AssemblyName System.Windows.Forms
        Add-Type -AssemblyName System.Drawing
        $dir = Join-Path $Share "screens"
        if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir | Out-Null }
        $bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
        $bmp = New-Object System.Drawing.Bitmap $bounds.Width, $bounds.Height
        $g = [System.Drawing.Graphics]::FromImage($bmp)
        $g.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
        $file = Join-Path $dir $name
        $bmp.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)
        $g.Dispose(); $bmp.Dispose()
        $script:screenshots.Add("screens/$name")
        return $file
    }
    catch {
        Write-Log ("screenshot failed: " + $_.Exception.Message)
        return $null
    }
}

function Get-InstallerSha256([string]$path) {
    return (Get-FileHash -Path $path -Algorithm SHA256).Hash
}

function Find-KadrajRegistry {
    $roots = @(
        "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*",
        "HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*",
        "HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*"
    )
    foreach ($root in $roots) {
        $items = Get-ItemProperty -Path $root -ErrorAction SilentlyContinue |
            Where-Object { $_.DisplayName -like "Kadraj*" }
        if ($items) { return @($items)[0] }
    }
    return $null
}

function Get-KadrajInstallDir {
    $reg = Find-KadrajRegistry
    if ($reg -and $reg.InstallLocation) {
        $dir = $reg.InstallLocation.Trim('"').TrimEnd('\')
        if (Test-Path $dir) { return $dir }
    }
    $fallback = Join-Path $env:LOCALAPPDATA "Kadraj"
    if (Test-Path $fallback) { return $fallback }
    return $null
}

function Install-Kadraj([string]$installer, [int]$timeoutSeconds = 300) {
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    $isMsi = $installer.ToLowerInvariant().EndsWith(".msi")
    if ($isMsi) {
        $p = Start-Process -FilePath (Join-Path $env:SystemRoot "System32\msiexec.exe") `
            -ArgumentList @("/i", "`"$installer`"", "/qn", "/norestart") -PassThru
    }
    else {
        $p = Start-Process -FilePath $installer -ArgumentList "/S" -PassThru
    }
    if (-not $p.WaitForExit($timeoutSeconds * 1000)) {
        try { $p.Kill() } catch { }
        throw "installer did not finish in $timeoutSeconds s"
    }
    $watch.Stop()
    $accepted = if ($isMsi) { @(0, 3010) } else { @(0) }
    if ($accepted -notcontains $p.ExitCode) { throw "installer exit code $($p.ExitCode)" }

    $dir = $null
    $deadline = (Get-Date).AddSeconds(60)
    while ((Get-Date) -lt $deadline) {
        $dir = Get-KadrajInstallDir
        if ($dir -and (Test-Path (Join-Path $dir "kadraj.exe"))) { break }
        Start-Sleep -Milliseconds 500
    }
    if (-not $dir) { throw "install directory not found after install" }
    return [pscustomobject]@{ dir = $dir; ms = $watch.ElapsedMilliseconds; exitCode = $p.ExitCode }
}

function Uninstall-Kadraj([int]$timeoutSeconds = 240) {
    $reg = Find-KadrajRegistry
    if (-not $reg) { throw "uninstall registry entry not found" }
    $installDir = Get-KadrajInstallDir
    $isMsi = ($reg.UninstallString -match '(?i)msiexec') -and ($reg.PSChildName -match '^\{[0-9A-Fa-f-]+\}$')

    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    if ($isMsi) {
        $p = Start-Process -FilePath (Join-Path $env:SystemRoot "System32\msiexec.exe") `
            -ArgumentList @("/x", $reg.PSChildName, "/qn", "/norestart") -PassThru
    }
    else {
        $raw = $reg.UninstallString.Trim()
        if ($raw.StartsWith('"')) {
            $end = $raw.IndexOf('"', 1)
            $uninstaller = $raw.Substring(1, $end - 1)
        }
        else {
            $uninstaller = ($raw -split ' ')[0]
        }
        if (-not (Test-Path $uninstaller)) { throw "uninstaller not found: $uninstaller" }
        # NSIS uninstaller copies itself to temp and returns; wait for the files instead.
        $p = Start-Process -FilePath $uninstaller -ArgumentList "/S" -PassThru
    }

    $deadline = (Get-Date).AddSeconds($timeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        $exeGone = $true
        if ($installDir) { $exeGone = -not (Test-Path (Join-Path $installDir "kadraj.exe")) }
        $regGone = -not (Find-KadrajRegistry)
        if ($exeGone -and $regGone) { break }
        Start-Sleep -Milliseconds 500
    }
    $watch.Stop()
    if ($installDir -and (Test-Path (Join-Path $installDir "kadraj.exe"))) {
        throw "uninstall did not remove kadraj.exe within $timeoutSeconds s"
    }
    $leftover = Find-KadrajRegistry
    if ($leftover) {
        throw "uninstall left registry entry: $($leftover.DisplayName) (waiting $timeoutSeconds s)"
    }
    return $watch.ElapsedMilliseconds
}

function Start-Kadraj([string]$exe, [int]$waitSeconds = 45) {
    $p = Start-Process -FilePath $exe -PassThru
    $deadline = (Get-Date).AddSeconds($waitSeconds)
    while ((Get-Date) -lt $deadline) {
        if ($p.HasExited) { throw "app exited early with code $($p.ExitCode)" }
        $p.Refresh()
        if ($p.MainWindowHandle -ne [IntPtr]::Zero) { break }
        Start-Sleep -Milliseconds 500
    }
    return $p
}

function Get-AppFacts($proc, [string]$exe) {
    $webviews = @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
            Where-Object { $_.Name -eq "msedgewebview2.exe" })
    $connections = @()
    try {
        $connections = @(Get-NetTCPConnection -OwningProcess $proc.Id -ErrorAction SilentlyContinue |
                Where-Object { $_.State -eq "Established" })
    }
    catch { }
    $version = ""
    try { $version = (Get-Item $exe).VersionInfo.ProductVersion } catch { }
    return [pscustomobject]@{
        pid             = $proc.Id
        windowTitle     = $proc.MainWindowTitle
        productVersion  = $version
        webviewProcs    = $webviews.Count
        establishedTcp  = $connections.Count
    }
}

function Stop-Kadraj($proc) {
    if ($proc -and -not $proc.HasExited) {
        try { $proc.CloseMainWindow() | Out-Null } catch { }
        if (-not $proc.WaitForExit(10000)) {
            try { $proc.Kill() } catch { }
            $proc.WaitForExit(10000) | Out-Null
        }
    }
}

# ---------------------------------------------------------------- main ------
try {
    Write-Log "sandbox test started"
    $config = Get-Content -Path (Join-Path $Share "config.json") -Raw | ConvertFrom-Json
    $installer = [string]$config.installerPath
    $expected = $config.expectedSha256
    $expectedVersion = [string]$config.expectedVersion

    $guestEnv = [pscustomobject]@{
        computer   = $env:COMPUTERNAME
        user       = $env:USERNAME
        osCaption  = (Get-CimInstance Win32_OperatingSystem).Caption
        osBuild    = [System.Environment]::OSVersion.Version.ToString()
        ramGB      = [math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB, 1)
        freeDiskGB = [math]::Round((Get-PSDrive C).Free / 1GB, 1)
        psVersion  = $PSVersionTable.PSVersion.ToString()
        nodeFound  = [bool](Get-Command node -ErrorAction SilentlyContinue)
        webView2   = $null
    }
    $wvRoot = "C:\Program Files (x86)\Microsoft\EdgeWebView\Application"
    if (Test-Path $wvRoot) {
        $guestEnv.webView2 = (Get-ChildItem $wvRoot -Directory |
                Where-Object { $_.Name -match '^\d+(\.\d+)+$' } |
                Sort-Object { [version]$_.Name } -Descending |
                Select-Object -First 1).Name
    }
    Write-Log ("guest: " + $guestEnv.osCaption + " build " + $guestEnv.osBuild + " webview2=" + $guestEnv.webView2)

    [void](Invoke-Step "installer-hash" "Installer SHA-256 expected value" {
            if (-not (Test-Path $installer)) { throw "installer not found: $installer" }
            $actual = Get-InstallerSha256 $installer
            if ($actual -ne $expected) { throw "hash mismatch: $actual" }
            return "SHA-256 matches ($($actual.Substring(0,16))...)"
        })

    [void](Invoke-Step "signature" "Authenticode status (policy: unsigned)" {
            $sig = Get-AuthenticodeSignature -FilePath $installer
            if ($sig.Status -ne "NotSigned") { return "status=$($sig.Status) (unexpected but recorded)" }
            return "NotSigned as designed"
        })

    [void](Invoke-Step "install-1" "Silent install (NSIS /S or MSI /qn)" {
            $r = Install-Kadraj $installer
            $script:installDir = $r.dir
            return "exit $($r.exitCode), installed to $($r.dir) in $($r.ms) ms"
        })

    [void](Invoke-Step "files-1" "Installed files and version" {
            $exe = Join-Path $script:installDir "kadraj.exe"
            if (-not (Test-Path $exe)) { throw "kadraj.exe missing" }
            $vi = (Get-Item $exe).VersionInfo
            $sizeMB = [math]::Round((Get-Item $exe).Length / 1MB, 1)
            if ($expectedVersion -and $vi.ProductVersion -ne $expectedVersion) {
                throw "product version $($vi.ProductVersion) != expected $expectedVersion"
            }
            $reg = Find-KadrajRegistry
            if (-not $reg) { throw "uninstall registry entry missing" }
            $script:registryVersion = $reg.DisplayVersion
            return "exe $sizeMB MB, version $($vi.ProductVersion), registry $($reg.DisplayVersion)"
        })

    $launchOk = Invoke-Step "launch-1" "First launch reaches a window" {
        $exe = Join-Path $script:installDir "kadraj.exe"
        $script:proc1 = Start-Kadraj $exe
        Start-Sleep -Seconds 3
        $facts = Get-AppFacts $script:proc1 $exe
        $script:facts1 = $facts
        if ($facts.windowTitle -eq "") { throw "process alive but no main window title" }
        Take-Screenshot "01-last-run.png" | Out-Null
        return "pid $($facts.pid), title '$($facts.windowTitle)', webview procs $($facts.webviewProcs), tcp $($facts.establishedTcp)"
    }

    if ($launchOk) {
        [void](Invoke-Step "stability-1" "App stays alive for 10 s" {
                Start-Sleep -Seconds 10
                if ($script:proc1.HasExited) { throw "app exited during stability window" }
                return "still running"
            })
        [void](Invoke-Step "crash-events-1" "No application crash events" {
                $events = @()
                try {
                    $events = Get-WinEvent -FilterHashtable @{
                        LogName = "Application"; Level = 2; StartTime = $startedAt
                    } -ErrorAction Stop | Where-Object { $_.Message -match "kadraj" }
                }
                catch { }
                if ($events.Count -gt 0) { throw "$($events.Count) error event(s) mention kadraj" }
                return "no crash events"
            })
        Stop-Kadraj $script:proc1
    }

    [void](Invoke-Step "uninstall-1" "Silent uninstall removes the app" {
            $ms = Uninstall-Kadraj
            return "removed in $ms ms"
        })

    [void](Invoke-Step "install-2" "Reinstall on clean state" {
            Start-Sleep -Seconds 2
            $r = Install-Kadraj $installer
            $script:installDir2 = $r.dir
            return "exit $($r.exitCode), reinstalled to $($r.dir) in $($r.ms) ms"
        })

    $launch2Ok = Invoke-Step "launch-2" "Second launch reaches a window" {
            $exe = Join-Path $script:installDir2 "kadraj.exe"
            $script:proc2 = Start-Kadraj $exe 60
            Start-Sleep -Seconds 5
            $facts = Get-AppFacts $script:proc2 $exe
            if ($facts.windowTitle -eq "") { throw "process alive but no main window title" }
            Take-Screenshot "02-reinstall-run.png" | Out-Null
            return "pid $($facts.pid), title '$($facts.windowTitle)'"
        }
    if ($launch2Ok) { Stop-Kadraj $script:proc2 }

    [void](Invoke-Step "uninstall-2" "Second uninstall leaves no exe" {
            $ms = Uninstall-Kadraj
            return "removed in $ms ms"
        })
}
catch {
    Write-Log ("fatal: " + $_.Exception.Message)
    Add-Step "fatal" "Unhandled error" $false $_.Exception.Message 0
}
finally {
    $finishedAt = Get-Date
    $failed = @($steps | Where-Object { -not $_.ok })
    $result = [pscustomobject]@{
        ok          = ($failed.Count -eq 0)
        startedAt   = $startedAt.ToString("o")
        finishedAt  = $finishedAt.ToString("o")
        durationMs  = [long]($finishedAt - $startedAt).TotalMilliseconds
        env         = $guestEnv
        steps       = $steps.ToArray()
        screenshots = $screenshots.ToArray()
        guestLog    = "guest.log"
    }
    Write-Log ("finished: ok=" + ($failed.Count -eq 0) + " steps=" + $steps.Count + " failed=" + $failed.Count)
    $logLines | Set-Content -Path (Join-Path $Share "guest.log") -Encoding UTF8
    $result | ConvertTo-Json -Depth 8 | Set-Content -Path (Join-Path $Share "result.json") -Encoding UTF8
    Start-Sleep -Seconds 2
    shutdown /s /t 0
}
