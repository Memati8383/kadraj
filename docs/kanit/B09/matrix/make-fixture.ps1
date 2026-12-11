Add-Type -AssemblyName System.Speech
$text = @"
Kadraj turns a folder of clips into a finished video with captions and music. The editor arranges scenes, trims silences, and balances loudness without crushing quiet dialogue. Rendered files keep their original frame rate, and the render queue resumes after a failure instead of discarding finished work. Nothing is uploaded: transcription runs locally, and the exported audio targets minus sixteen loudness units with true peak headroom. A project can be reopened weeks later, because every setting lives in a readable text file next to the clips. If the folder holds no audio, normalization is skipped rather than adding artificial silence.
"@
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.SelectVoice('Microsoft Zira Desktop')
$format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$out = Join-Path $PSScriptRoot 'en-kadraj-long.wav'
$synth.SetOutputToWaveFile($out, $format)
$synth.Speak($text)
$synth.Dispose()
Write-Output ("yazildi: " + $out + " " + (Get-Item $out).Length + " bayt")
