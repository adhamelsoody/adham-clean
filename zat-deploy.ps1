# =========================================================================
# ذات القرآنية — النشرُ الآمن (بوّابةٌ واحدة لكلّ نشر)
# -------------------------------------------------------------------------
# firebase deploy ينشر ما في المجلد كما هو — ملتزَماً أو لا، أحدثَ من المنشور أو أقدم.
# فنسخةٌ قديمةٌ في المجلد، أو تعديلٌ لم يُلتزَم، أو ملفٌّ استُبدل بأقدمَ منه، يصل
# الموقعَ بلا إنذار، ويبدو للناس أنّ ما اعتُمد «اختفى». هذه البوّابةُ تمنع ذلك:
#   ١) المجلدُ الصحيح والمشروعُ الصحيح (mirath-72e2f)
#   ٢) لا تعديلَ غيرُ ملتزَم في ملفّات الموقع
#   ٣) الالتزامُ نفسُه على GitHub (لا نشرَ لما لم يُدفع، ولا لما هو أقدمُ من GitHub)
#   ٤) رقمُ البناء أحدثُ من المنشور أو مساوٍ له — لا تُنشر نسخةٌ أقدم فوق أحدث
#   ٥) حرّاسُ التعديلات المعتمدة (.zat-guards.tsv) كلُّها موجودة — غيابُ أحدها يعني
#      أنّ ملفاً استُبدل بنسخةٍ أقدم، فيُسمّى ويُوقَف النشر
#   ٦) سلامةُ بناء الجافاسكربت
#   ٧) القواعدُ تُنشر معها إن تغيّرت منذ آخر نقطة استقرار
# ثمّ النشر، ثمّ التحقّقُ من رقم البناء على الموقع الحيّ، ثمّ نقطةُ استقرارٍ (وسم git
# stable-<البناء>) تُدفع إلى GitHub، وسطرٌ في سجلّ النشر.
#
# الاستعمال (من مجلد المشروع):
#   powershell -ExecutionPolicy Bypass -File .\zat-deploy.ps1 -CheckOnly   ← فحصٌ بلا نشر
#   powershell -ExecutionPolicy Bypass -File .\zat-deploy.ps1              ← فحصٌ ثمّ نشر
# =========================================================================
# (٧٣٠) يُحفظ هذا الملفُّ بترميز UTF-8 مع BOM: بدونه يقرؤه Windows PowerShell 5 بترميز النظام فتنكسر
# العربية ويرفضه («Missing closing ')'»). وسطرُ الحارس في .zat-guards.tsv يمنع ضياعَ ذلك.
param([switch]$CheckOnly)
$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$Proj = Split-Path -Parent $MyInvocation.MyCommand.Path
$Live = "https://mirath-72e2f.web.app/version.json"
$Hist = Join-Path $env:USERPROFILE "zat-deploy-history.txt"
$bad = 0
function Ok($m)   { Write-Host "  [OK] $m" -ForegroundColor Green }
function Bad($m)  { Write-Host "  [!!] $m" -ForegroundColor Red; $script:bad++ }
function Info($m) { Write-Host "  [..] $m" }
function Stop-All($m) { Write-Host "`n!! $m — لم يُنشر شيء." -ForegroundColor Red; exit 1 }

Set-Location $Proj
Write-Host "== النشر الآمن: $Proj" -ForegroundColor Cyan

# ١) المجلد والمشروع
if (-not (Test-Path ".git") -or -not (Test-Path "firebase.json")) { Stop-All "هذا ليس مجلد المشروع (لا .git أو firebase.json)" }
$rc = Get-Content ".firebaserc" -Raw -ErrorAction SilentlyContinue
if ($rc -notmatch '"default"\s*:\s*"mirath-72e2f"') { Stop-All "المشروع في .firebaserc ليس mirath-72e2f" }
Ok "المجلد والمشروع صحيحان"

# ٢) لا تعديل غير ملتزَم في ملفات الموقع
$branch = (git rev-parse --abbrev-ref HEAD).Trim()
if ($branch -ne "main") { Bad "الفرع الحالي $branch لا main" }
$dirty = git status --porcelain | Where-Object { $_ -and ($_ -notmatch '^\?\? ') }
$untrackedSite = git status --porcelain | Where-Object { $_ -match '^\?\? ' } | ForEach-Object { $_.Substring(3) } |
  Where-Object { $_ -notmatch '^_backup' -and $_ -match '\.(js|css|html|json)$' -and $_ -notmatch '(^|/)(package(-lock)?\.json|.*adminsdk.*\.json|serviceAccountKey.*\.json)$' }
if ($dirty) { Bad ("تعديلاتٌ غير ملتزَمة ستُنشر ثمّ تضيع: " + (($dirty | ForEach-Object { $_.Substring(3) }) -join "، ")) }
elseif ($untrackedSite) { Bad ("ملفّاتٌ جديدةٌ غير ملتزَمة ستُنشر: " + ($untrackedSite -join "، ")) }
else { Ok "لا تعديلات غير ملتزَمة" }

# ٣) الالتزام على GitHub
git fetch -q origin 2>$null
$head = (git rev-parse HEAD).Trim()
$remote = (git rev-parse origin/main 2>$null)
if (-not $remote) { Bad "تعذّر قراءة origin/main" }
else {
  $remote = $remote.Trim()
  if ($head -eq $remote) { Ok "الالتزام $($head.Substring(0,7)) هو نفسُه على GitHub" }
  else {
    $behind = (git rev-list --count "HEAD..origin/main").Trim()
    $ahead  = (git rev-list --count "origin/main..HEAD").Trim()
    if ([int]$behind -gt 0) { Bad "GitHub أحدثُ من المجلد بـ $behind التزاماً — المجلدُ نسخةٌ أقدم، ونشرُها يُخفي ما بعدها" }
    if ([int]$ahead -gt 0)  { Bad "في المجلد $ahead التزاماً لم يُدفع — ادفع أوّلاً: git push origin main" }
  }
}

# ٤) رقم البناء مقابل المنشور
$local = ""
try { $local = ((Get-Content "version.json" -Raw) | ConvertFrom-Json).build } catch {}
if (-not $local) { Bad "تعذّر قراءة version.json" }
$liveBuild = ""
try { $liveBuild = (Invoke-RestMethod -Uri ($Live + "?t=" + [DateTime]::Now.Ticks) -Headers @{ "Cache-Control" = "no-cache" } -TimeoutSec 20).build } catch {}
if (-not $liveBuild) { Info "تعذّر قراءة رقم المنشور الآن — يُتابع بلا هذه المقارنة" }
elseif ($local -and ([string]::CompareOrdinal($local, $liveBuild) -lt 0)) { Bad "البناء المحلي $local أقدمُ من المنشور $liveBuild — نشرُه يُرجع الموقع إلى الوراء" }
else { Ok "البناء المحلي $local · المنشور $liveBuild" }

# ٥) حرّاس التعديلات المعتمدة
$gf = Join-Path $Proj ".zat-guards.tsv"
if (-not (Test-Path $gf)) { Bad "ملف الحرّاس .zat-guards.tsv غير موجود" }
else {
  $cache = @{}; $miss = @(); $n = 0
  foreach ($line in [IO.File]::ReadAllLines($gf, [Text.Encoding]::UTF8)) {
    if (-not $line -or $line.StartsWith("#")) { continue }
    $p = $line.Split("`t"); if ($p.Count -lt 2) { continue }
    $n++
    if (-not $cache.ContainsKey($p[0])) {
      $fp = Join-Path $Proj $p[0]
      $cache[$p[0]] = if (Test-Path $fp) { [IO.File]::ReadAllText($fp, [Text.Encoding]::UTF8) } else { $null }
    }
    $t = $cache[$p[0]]
    if ($null -eq $t -or -not $t.Contains($p[1])) { $miss += ($p[0] + ": " + $(if ($p.Count -gt 2) { $p[2] + " " } else { "" }) + $p[1]) }
  }
  if ($miss.Count) {
    Bad ("غاب $($miss.Count) من $n تعديلاً معتمداً — ملفٌّ استُبدل بنسخةٍ أقدم:")
    $miss | Select-Object -First 15 | ForEach-Object { Write-Host "       - $_" -ForegroundColor Red }
  } else { Ok "حرّاسُ التعديلات المعتمدة كلُّها موجودة ($n)" }
}

# ٦) سلامة البناء
if (Get-Command node -ErrorAction SilentlyContinue) {
  $syn = 0
  foreach ($k in @("js/app.js", "js/auth.js", "admin/shell.js", "js/topbar-dates.js", "sw.js")) {
    node -e "new Function(require('fs').readFileSync(process.argv[1],'utf8'))" (Join-Path $Proj $k) 2>$null
    if ($LASTEXITCODE -ne 0) { Bad "خطأ بناء في $k"; $syn++ }
  }
  if (-not $syn) { Ok "البناء سليم" }
} else { Info "node غير موجود — لم يُفحص البناء" }

# ٧) القواعد: تغيّرت منذ آخر نقطة استقرار؟
$lastStable = (git describe --tags --match "stable-*" --abbrev=0 2>$null)
$withRules = $true
if ($lastStable) {
  git diff --quiet $lastStable.Trim() HEAD -- firestore.rules
  $withRules = ($LASTEXITCODE -ne 0)
  Info ("آخر نقطة استقرار: " + $lastStable.Trim() + $(if ($withRules) { " — القواعد تغيّرت بعدها وتُنشر معها" } else { " — القواعد لم تتغيّر" }))
} else { Info "لا نقطة استقرار سابقة — تُنشر القواعد مع الموقع" }

if ($bad) { Stop-All "فشل $bad فحصاً" }
if ($CheckOnly) { Write-Host "`nالفحص سليم. للنشر: شغّل الملف نفسه بلا -CheckOnly" -ForegroundColor Green; exit 0 }

# النشر
$only = if ($withRules) { "hosting,firestore:rules" } else { "hosting" }
Write-Host "`n== firebase deploy --only $only" -ForegroundColor Cyan
firebase deploy --only $only
if ($LASTEXITCODE -ne 0) { Stop-All "فشل أمر النشر" }

# التحقق من الموقع الحي
$okLive = $false
for ($i = 1; $i -le 8; $i++) {
  try { $lb = (Invoke-RestMethod -Uri ($Live + "?t=" + [DateTime]::Now.Ticks) -Headers @{ "Cache-Control" = "no-cache" } -TimeoutSec 20).build } catch { $lb = "" }
  if ($lb -eq $local) { $okLive = $true; break }
  Start-Sleep -Seconds 8
}
if (-not $okLive) { Write-Host "!! نُشر، لكنّ الموقع الحيّ لا يُظهر $local بعد — افتح $Live وتحقّق" -ForegroundColor Red; exit 1 }
Ok "الموقع الحيّ على البناء $local"

# نقطة استقرار + السجل
$tag = "stable-$local"
git tag -a $tag -m "نُشر $local من $($head.Substring(0,7))" 2>$null
git push -q origin $tag 2>$null
Ok "نقطة استقرار: $tag (على GitHub)"
Add-Content -Path $Hist -Encoding UTF8 -Value ("{0} | {1} | {2} | {3}" -f (Get-Date -Format "yyyy-MM-dd HH:mm"), $local, $head.Substring(0,7), $only)
Write-Host "`nتمّ النشر والتحقّق. السجل: $Hist" -ForegroundColor Green
