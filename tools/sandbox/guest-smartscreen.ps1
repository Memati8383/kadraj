# Kadraj - Windows Sandbox icinde indirme uyarisi (SmartScreen / MotW) gozlemi.
# Bu betik yalnizca Windows Sandbox misafir oturumunda calisir; ASCII tutulur
# cunku misafir PowerShell 5.1 BOM'suz UTF-8'i yanlis okuyabilir. Turkce harfler
# regex icinde \uXXXX kacislariyla yazilir.
# Akis: surum URL'sinden gercek HTTPS indirme -> SHA-256 dogrulama -> indirme
# isareti (Mark of the Web) -> kurulumu arka planda etkilesimli baslat ->
# guvenlik uyarisini yakala (ekran goruntusu + pencere metni) -> "Calistir"
# adimini dene.
# Sonuc: paylasilan klasordeki smartscreen-result.json + smartscreen.log

param(
    [string]$Share = "C:\Users\WDAGUtilityAccount\Desktop\share"
)

$ErrorActionPreference = "Continue"
$ProgressPreference = "SilentlyContinue"
$startedAt = Get-Date
$steps = New-Object System.Collections.Generic.List[object]
$logLines = New-Object System.Collections.Generic.List[string]
$screenshots = New-Object System.Collections.Generic.List[string]

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class KadrajMouse {
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint data, UIntPtr extra);
    public static void Click(int x, int y) {
        SetCursorPos(x, y);
        System.Threading.Thread.Sleep(120);
        mouse_event(0x02, 0, 0, 0, UIntPtr.Zero);
        System.Threading.Thread.Sleep(60);
        mouse_event(0x04, 0, 0, 0, UIntPtr.Zero);
    }
}
public class KadrajFg {
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
}
"@

$script:logPath = Join-Path $Share "smartscreen.log"

function Write-Log([string]$message) {
    $line = "[{0:HH:mm:ss}] {1}" -f (Get-Date), $message
    $script:logLines.Add($line)
    try {
        $script:logLines.ToArray() | Set-Content -Path $script:logPath -Encoding UTF8
    }
    catch { }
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
    try {
        $script:steps.ToArray() | ConvertTo-Json -Depth 5 |
            Set-Content -Path (Join-Path $Share "smartscreen-steps.json") -Encoding UTF8
    }
    catch { }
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
        Write-Log ("ekran goruntusu: " + $name)
        return $file
    }
    catch {
        Write-Log ("screenshot failed: " + $_.Exception.Message)
        return $null
    }
}

function Get-TopWindows([bool]$withText) {
    $root = [System.Windows.Automation.AutomationElement]::RootElement
    $cond = New-Object System.Windows.Automation.PropertyCondition(
        [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
        [System.Windows.Automation.ControlType]::Window)
    $wins = $root.FindAll([System.Windows.Automation.TreeScope]::Children, $cond)
    $out = @()
    foreach ($w in $wins) {
        try {
            $procId = $w.Current.ProcessId
            $procName = "?"
            $p = Get-Process -Id $procId -ErrorAction SilentlyContinue
            if ($p) { $procName = $p.ProcessName }
            $item = [pscustomobject]@{
                title   = [string]$w.Current.Name
                class   = [string]$w.Current.ClassName
                process = $procName
                pid     = $procId
                hwnd    = [int]$w.Current.NativeWindowHandle
                texts   = @()
            }
            if ($withText) {
                $c1 = New-Object System.Windows.Automation.PropertyCondition(
                    [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
                    [System.Windows.Automation.ControlType]::Text)
                $c2 = New-Object System.Windows.Automation.PropertyCondition(
                    [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
                    [System.Windows.Automation.ControlType]::Button)
                $c3 = New-Object System.Windows.Automation.PropertyCondition(
                    [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
                    [System.Windows.Automation.ControlType]::Hyperlink)
                $tcond = [System.Windows.Automation.OrCondition]::new($c1, $c2, $c3)
                $els = $w.FindAll([System.Windows.Automation.TreeScope]::Descendants, $tcond)
                $texts = New-Object System.Collections.Generic.List[string]
                foreach ($e in $els) {
                    try {
                        $n = [string]$e.Current.Name
                        if ($n -and $n.Trim().Length -gt 0 -and -not $texts.Contains($n)) {
                            $texts.Add($n)
                        }
                    }
                    catch { }
                }
                $item.texts = $texts.ToArray()
            }
            $out += $item
        }
        catch { }
    }
    return $out
}

# Guvenlik uyarisi metinleri (Turkce misafir imaji): "Yayinci dogrulanamadi",
# "Bilinmeyen Yayinci", "Guvenlik Uyarisi" ve SmartScreen ("Windows protected
# your PC"). ASCII dosyada \uXXXX kacislariyla yazilir.
$warningPattern = 'Yay\u0131nc\u0131 do\u011Frulanamad\u0131|Bilinmeyen Yay\u0131nc\u0131|G\u00FCvenlik Uyar\u0131s\u0131|SmartScreen|protected your PC|unrecognized app'
$moreInfoPattern = '^(Ek bilgi|More info)$'
$runPattern = '^(\u00C7al\u0131\u015Ft\u0131r|Run)$'
$runAnywayPattern = '^(Yine de \u00E7al\u0131\u015Ft\u0131r|Run anyway)$'

function Find-WarningWindow($windows) {
    foreach ($w in $windows) {
        if ($w.process -eq "SmartScreen") { return $w }
        $haystack = ($w.title + " " + ($w.texts -join " "))
        if ($haystack -match $warningPattern) { return $w }
    }
    return $null
}

function Find-ElementByName([string]$pattern) {
    $types = @(
        [System.Windows.Automation.ControlType]::Button,
        [System.Windows.Automation.ControlType]::Hyperlink)
    $root = [System.Windows.Automation.AutomationElement]::RootElement
    $wins = $root.FindAll([System.Windows.Automation.TreeScope]::Children,
        (New-Object System.Windows.Automation.PropertyCondition(
            [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
            [System.Windows.Automation.ControlType]::Window)))
    foreach ($w in $wins) {
        foreach ($type in $types) {
            $cond = New-Object System.Windows.Automation.PropertyCondition(
                [System.Windows.Automation.AutomationElement]::ControlTypeProperty, $type)
            $els = $w.FindAll([System.Windows.Automation.TreeScope]::Descendants, $cond)
            foreach ($e in $els) {
                try {
                    if ([string]$e.Current.Name -match $pattern) { return $e }
                }
                catch { }
            }
        }
    }
    return $null
}

function Invoke-Element($el) {
    try {
        $pat = $el.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
        $pat.Invoke()
        return "invoke"
    }
    catch { }
    try {
        $pt = $el.GetClickablePoint()
        [KadrajMouse]::Click([int]$pt.X, [int]$pt.Y)
        return "mouse"
    }
    catch { }
    try {
        $r = $el.Current.BoundingRectangle
        [KadrajMouse]::Click([int]($r.X + ($r.Width / 2)), [int]($r.Y + ($r.Height / 2)))
        return "mouse-rect"
    }
    catch { }
    return "failed"
}

# Uyaridaki dugmeye basar ve pencerenin gercekten kapandigini dogrular.
# Eski Win32 uyarilari UIA Invoke ile kapanmayabilir; sirayla fare tiklamasi,
# ENTER tusu ve "Iptal" disindaki varsayilan dugme denenir.
function Confirm-WarningButton([object]$el, [string]$pattern) {
    $attempts = New-Object System.Collections.Generic.List[string]
    $mode = Invoke-Element $el
    $attempts.Add("invoke=" + $mode)
    Start-Sleep -Milliseconds 1500
    if (-not (Find-WarningWindow (Get-TopWindows $false))) { return ($attempts -join ", ") }

    # ENTER: uyarinin varsayilan dugmesi "Calistir"dir.
    try {
        $hwnd = [int]$script:warning.hwnd
        if ($hwnd -ne 0) { [KadrajFg]::SetForegroundWindow([IntPtr]$hwnd) | Out-Null; Start-Sleep -Milliseconds 400 }
        [System.Windows.Forms.SendKeys]::SendWait("{ENTER}")
        $attempts.Add("enter")
    }
    catch { $attempts.Add("enter-hata") }
    Start-Sleep -Milliseconds 2000
    if (-not (Find-WarningWindow (Get-TopWindows $false))) { return ($attempts -join ", ") }

    # Son sans: dugmeyi yeniden bul, ortasina fare ile bas.
    $again = Find-ElementByName $pattern
    if ($again) {
        try {
            $r = $again.Current.BoundingRectangle
            [KadrajMouse]::Click([int]($r.X + ($r.Width / 2)), [int]($r.Y + ($r.Height / 2)))
        }
        catch { }
        $attempts.Add("mouse-rect-tekrar")
        Start-Sleep -Milliseconds 2000
        if (-not (Find-WarningWindow (Get-TopWindows $false))) { return ($attempts -join ", ") }
    }
    return (($attempts -join ", ") + " | uyari kapanmadi")
}

$configPath = Join-Path $Share "smartscreen-config.json"
$config = Get-Content -Path $configPath -Raw | ConvertFrom-Json
$installerDir = Join-Path $env:USERPROFILE "Downloads"
if (-not (Test-Path $installerDir)) { New-Item -ItemType Directory -Path $installerDir | Out-Null }
$installer = Join-Path $installerDir $config.installerName

$guestEnv = [pscustomobject]@{
    computer  = $env:COMPUTERNAME
    user      = $env:USERNAME
    osBuild   = [System.Environment]::OSVersion.Version.ToString()
    osCaption = ""
    uiCulture = [System.Globalization.CultureInfo]::CurrentUICulture.Name
}
try { $guestEnv.osCaption = (Get-CimInstance Win32_OperatingSystem).Caption } catch { }

Write-Log ("guest: " + $guestEnv.osCaption + " build " + $guestEnv.osBuild + " ui=" + $guestEnv.uiCulture)

# 1. Gercek HTTPS indirme (kullanicinin yaptigi gibi)
Invoke-Step "download" "Paket surum URL'sinden indirildi" {
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    Invoke-WebRequest -Uri $config.url -OutFile $installer -UseBasicParsing -TimeoutSec 900
    $watch.Stop()
    $size = (Get-Item $installer).Length
    if ($size -lt 10MB) { throw "Indirilen dosya cok kucuk: $size bayt" }
    ("{0:N1} MB, {1:N0} sn" -f ($size / 1MB), $watch.Elapsed.TotalSeconds)
} | Out-Null

# 2. checksums.txt indir ve ozeti karsilastir
Invoke-Step "hash" "SHA-256 ozeti checksums.txt ile ayni" {
    $sums = Join-Path $installerDir "checksums.txt"
    Invoke-WebRequest -Uri $config.checksumsUrl -OutFile $sums -UseBasicParsing -TimeoutSec 120
    $line = (Get-Content $sums | Where-Object { $_ -match [regex]::Escape($config.installerName) } | Select-Object -First 1)
    if (-not $line) { throw "checksums.txt icinde satir yok: $($config.installerName)" }
    $expected = ($line -split "\s+")[0]
    $actual = (Get-FileHash -Path $installer -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actual -ne $expected.ToLowerInvariant()) {
        throw "Ozet uyusmuyor: hesaplanan $actual, dosyada $expected"
    }
    $script:actualHash = $actual
    $script:checksumLine = $line.Trim()
    "eslesti: $actual"
} | Out-Null

# 3. Indirme isareti (Mark of the Web) - uyarinin kaynagi bu
$motw = $null
Invoke-Step "motw" "Indirme isareti (Zone.Identifier) mevcut" {
    $stream = $null
    try { $stream = Get-Content -Path $installer -Stream Zone.Identifier -ErrorAction Stop } catch { }
    $source = "download"
    if (-not $stream) {
        # PS 5.1 Invoke-WebRequest isareti yazmadiysa tarayici indirmesiyle ayni
        # bicimde acikca yaz; bunu kanitta belirt.
        $text = "[ZoneTransfer]`r`nZoneId=3`r`nHostUrl=$($config.url)`r`nReferrerUrl=$($config.url)`r`n"
        Set-Content -Path $installer -Stream Zone.Identifier -Value $text -Encoding ASCII
        $stream = Get-Content -Path $installer -Stream Zone.Identifier -ErrorAction SilentlyContinue
        $source = "explicit"
    }
    $script:motw = [pscustomobject]@{
        source = $source
        text   = (($stream) -join "`n").Trim()
    }
    Write-Log ("motw (" + $source + "): " + $script:motw.text.Replace("`n", "; "))
    $source + " / " + $script:motw.text.Replace("`n", "; ")
} | Out-Null

# 4. Uyarinin neden cikmadigini ayirt etmek icin ilgili ayarlar
$settings = [pscustomobject]@{
    appHost       = $null
    explorer      = $null
    policy        = $null
    zoneMapPrompt = $null
}
Invoke-Step "settings" "Guvenlik uyarisi ayarlari okundu" {
    $appHostPath = "HKCU:\Software\Microsoft\Windows\CurrentVersion\AppHost"
    if (Test-Path $appHostPath) {
        $v = Get-ItemProperty -Path $appHostPath -Name EnableWebContentEvaluation -ErrorAction SilentlyContinue
        if ($v) { $settings.appHost = [int]$v.EnableWebContentEvaluation }
    }
    $hk = Get-ItemProperty -Path "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer" -Name SmartScreenEnabled -ErrorAction SilentlyContinue
    if ($hk) { $settings.explorer = [string]$hk.SmartScreenEnabled }
    $pol = Get-ItemProperty -Path "HKLM:\SOFTWARE\Policies\Microsoft\Windows\System" -Name EnableSmartScreen -ErrorAction SilentlyContinue
    if ($pol) { $settings.policy = [string]$pol.EnableSmartScreen }
    $vk = Get-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Policies\Attachments" -ErrorAction SilentlyContinue
    if ($vk -and ($vk.PSObject.Properties.Name -contains "SaveZoneInformation")) {
        $settings.zoneMapPrompt = [string]$vk.SaveZoneInformation
    }
    "AppHost=" + $settings.appHost + " Explorer=" + $settings.explorer + " Policy=" + $settings.policy + " SaveZoneInformation=" + $settings.zoneMapPrompt
} | Out-Null

# 5. Kurulumu etkilesimli baslat. Kabuk (explorer) uzerinden acmak, kullanicinin
# cift tiklamasiyla ayni yolu izler: indirme isareti kabuk tarafindan degerlendirilir
# ve guvenlik uyarisi cikarsa kabuk gosterir. explorer cagrisi hemen doner, yani
# modal uyari betigi kilitlemez.
$launchWatch = [System.Diagnostics.Stopwatch]::StartNew()
Invoke-Step "launch" "Kurulum etkilesimli baslatildi" {
    Start-Process -FilePath (Join-Path $env:SystemRoot "explorer.exe") -ArgumentList ('"' + $installer + '"')
    "kabuk uzerinden: " + $config.installerName
} | Out-Null

# 6. Guvenlik uyarisini yakala
$warning = $null
$observedTexts = @()
$windowTitles = @()
Invoke-Step "warning" "Indirme guvenlik uyarisi gozlemlendi" {
    $deadline = (Get-Date).AddSeconds(45)
    while ((Get-Date) -lt $deadline) {
        Start-Sleep -Milliseconds 1200
        $wins = Get-TopWindows $true
        $windowTitles += ($wins | ForEach-Object { $_.process + "|" + $_.class + "|" + $_.title })
        $found = Find-WarningWindow $wins
        if ($found) {
            Start-Sleep -Milliseconds 500
            Take-Screenshot "01-uyari.png" | Out-Null
            $script:warning = $found
            $observedTexts = $found.texts
            Write-Log ("uyari penceresi: " + $found.process + " / " + $found.class + " / " + $found.title)
            foreach ($t in $found.texts) { Write-Log ("  metin: " + $t) }
            return ("gorundu: " + $found.process + " / " + $found.title)
        }
    }
    Take-Screenshot "01-uyari-yok.png" | Out-Null
    foreach ($t in ($windowTitles | Select-Object -Unique | Select-Object -First 30)) { Write-Log ("  pencere: " + $t) }
    $script:warning = $null
    throw "45 saniye icinde guvenlik uyarisi gorulmedi"
} | Out-Null

# 7. SmartScreen ise "Ek bilgi" baglantisini ac (MotW uyarisinda yok)
$detailsClick = "yok"
if ($warning) {
    Invoke-Step "details" "Ek bilgi baglantisi arandi" {
        $el = Find-ElementByName $moreInfoPattern
        if (-not $el) {
            $script:detailsClick = "yok (uyarida Ek bilgi yok)"
            return "bu uyarida Ek bilgi ogesi yok"
        }
        $script:detailsClick = Invoke-Element $el
        Start-Sleep -Milliseconds 1500
        Take-Screenshot "02-ek-bilgi.png" | Out-Null
        $again = Find-WarningWindow (Get-TopWindows $true)
        if ($again) { $script:observedTexts2 = $again.texts }
        "tiklandi: " + $script:detailsClick
    } | Out-Null
}

# 8. "Calistir" / "Yine de calistir" ile devam et
$runClick = "atlandi"
if ($warning) {
    Invoke-Step "bypass" "Calistir ile kurulum devam etti" {
        $el = Find-ElementByName $runAnywayPattern
        $used = "runanyway"
        if (-not $el) {
            $el = Find-ElementByName $runPattern
            $used = "run"
        }
        if (-not $el) {
            $script:runClick = "bulunamadi"
            throw "Calistir dugmesi bulunamadi"
        }
        $mode = Confirm-WarningButton $el $runPattern
        $script:runClick = $used + ": " + $mode
        Write-Log ("calistir: " + $script:runClick)
        if ($mode -match "kapanmadi") { throw "Uyari penceresi kapanmadi: " + $mode }

        # Kurulum/UAC penceresi birkac saniye icinde gelebilir; gozle ve goruntule.
        $deadline = (Get-Date).AddSeconds(25)
        $seen = $null
        while ((Get-Date) -lt $deadline) {
            Start-Sleep -Milliseconds 1500
            $wins = Get-TopWindows $false
            $seen = $wins | Where-Object { $_.title -match "Kadraj|consent|Kullan\u0131c\u0131 Hesap" } | Select-Object -First 1
            if ($seen) { break }
        }
        if ($seen) {
            Write-Log ("kurulum penceresi: " + $seen.process + " / " + $seen.title)
            Start-Sleep -Milliseconds 1200
            Take-Screenshot "03-kurulum-basladi.png" | Out-Null
            $script:setupTitle = $seen.title
        }
        else {
            Start-Sleep -Milliseconds 500
            Take-Screenshot "03-kurulum-basladi.png" | Out-Null
            Write-Log "kurulum penceresi gorulmedi; ekran goruntusu alindi"
            $script:setupTitle = $null
        }
        "tiklandi: " + $script:runClick + ", kurulum penceresi: " + ($(if ($seen) { $seen.title } else { "gorulmedi" }))
    } | Out-Null
}

# 9. Temizlik: kurulum surecini kapat (sandbox tek kullanimlik)
try { Get-Process -Name "Kadraj*" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue } catch { }

$finishedAt = Get-Date
$durationMs = [long]($finishedAt - $startedAt).TotalMilliseconds
$failed = @($steps | Where-Object { -not $_.ok })

$result = [pscustomobject]@{
    ok         = ($failed.Count -eq 0)
    startedAt  = $startedAt.ToString("o")
    finishedAt = $finishedAt.ToString("o")
    durationMs = $durationMs
    env        = $guestEnv
    installer  = [pscustomobject]@{
        file          = $config.installerName
        url           = $config.url
        sha256        = $script:actualHash
        bytes         = (Get-Item $installer -ErrorAction SilentlyContinue).Length
        checksumsLine = $script:checksumLine
    }
    motw        = $script:motw
    settings    = $settings
    warning     = [pscustomobject]@{
        found              = [bool]$warning
        process            = $(if ($warning) { $warning.process } else { $null })
        className          = $(if ($warning) { $warning.class } else { $null })
        title              = $(if ($warning) { $warning.title } else { $null })
        texts              = $observedTexts
        textsAfterMoreInfo = $script:observedTexts2
        windowTitles       = ($windowTitles | Select-Object -Unique)
    }
    detailsClick = $script:detailsClick
    runClick     = $script:runClick
    setupTitle   = $script:setupTitle
    steps        = $steps.ToArray()
    screenshots  = $screenshots.ToArray()
}

$result | ConvertTo-Json -Depth 8 | Set-Content -Path (Join-Path $Share "smartscreen-result.json") -Encoding UTF8
Write-Output ("SONUC: " + $(if ($result.ok) { "tamam" } else { "eksik" }) + " (" + $steps.Count + " adim, " + $failed.Count + " hata)")
