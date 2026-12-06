# 起一个本地服务，让站点能注册 Service Worker、装到手机主屏幕
# 用法：右键「使用 PowerShell 运行」，或在此目录执行：
#   powershell -ExecutionPolicy Bypass -File .\start-server.ps1
# 然后浏览器打开 http://127.0.0.1:8123/

param([int]$Port = 8123)

$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host "站点目录：$here"
Write-Host "服务地址：http://127.0.0.1:$Port/  （Ctrl+C 停止）"

$python = "C:\Users\20139\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe"
if (Test-Path $python) {
  Push-Location $here
  & $python -m http.server $Port --bind 127.0.0.1
  Pop-Location
} else {
  Write-Host "没找到内置 python，改用 PowerShell 自带 HttpListener（容量有限，够演示用）"
  $listener = New-Object System.Net.HttpListener
  $listener.Prefixes.Add("http://127.0.0.1:$Port/")
  $listener.Start()
  $mime = @{ ".html"="text/html; charset=utf-8"; ".css"="text/css; charset=utf-8"; ".js"="text/javascript; charset=utf-8"; ".png"="image/png"; ".webmanifest"="application/manifest+json"; ".md"="text/plain; charset=utf-8"; ".json"="application/json" }
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $path = $ctx.Request.Url.LocalPath.TrimStart("/")
    if ([string]::IsNullOrWhiteSpace($path)) { $path = "index.html" }
    $file = Join-Path $here $path
    if (Test-Path $file -PathType Leaf) {
      $bytes = [System.IO.File]::ReadAllBytes($file)
      $ext = [System.IO.Path]::GetExtension($file).ToLower()
      $ctx.Response.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { "application/octet-stream" }
      $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    } else {
      $ctx.Response.StatusCode = 404
    }
    $ctx.Response.Close()
  }
}
