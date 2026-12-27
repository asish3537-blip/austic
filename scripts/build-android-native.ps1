param([ValidateSet('release','website','debug','qa')][string]$Mode='release',[switch]$RunTests,[string]$ToolsRoot,[string]$PhonePeBaselineApk)
$ErrorActionPreference='Stop'
$appRoot=Split-Path $PSScriptRoot -Parent
$toolsRoot=if($ToolsRoot){[IO.Path]::GetFullPath($ToolsRoot)}else{Join-Path (Split-Path $appRoot -Parent) '.android-tools'}
$jdkPath=(Get-ChildItem -LiteralPath (Join-Path $toolsRoot 'jdk') -Directory | Select-Object -First 1).FullName
$keyFile=Join-Path $toolsRoot 'private-signing/pausstik.p12'
$passwordFile=Join-Path $toolsRoot 'private-signing/password.dpapi'
$signed=$Mode -in @('release','website')
if($signed -and (!(Test-Path -LiteralPath $keyFile) -or !(Test-Path -LiteralPath $passwordFile))){throw 'The original Android signing key is required. No replacement key was generated.'}
$previous=@{}
foreach($name in 'ANDROID_HOME','JAVA_HOME','PAUSTIK_ANDROID_KEYSTORE','PAUSTIK_ANDROID_STORE_PASS'){
    $previous[$name]=[Environment]::GetEnvironmentVariable($name)
}
function Get-PaustikSigner([string]$ApkFile) {
    $output=& (Join-Path $env:ANDROID_HOME 'build-tools/36.0.0/apksigner.bat') verify --print-certs $ApkFile
    if($LASTEXITCODE -ne 0){throw 'APK verification failed'}
    $certs=@($output | Where-Object {$_ -match '^Signer #\d+ certificate SHA-256 digest: [0-9a-fA-F]{64}$'})
    if($certs.Count -ne 1){throw 'Expected one verified signer'}
    return $certs[0]
}
Push-Location $appRoot
try {
    $env:JAVA_HOME=$jdkPath
    $env:ANDROID_HOME=Join-Path $toolsRoot 'native-sdk'
    Remove-Item Env:PAUSTIK_ANDROID_STORE_PASS,Env:PAUSTIK_ANDROID_KEYSTORE -ErrorAction SilentlyContinue
    & node --import tsx scripts/generate-native-assets.mjs
    if($LASTEXITCODE -ne 0){throw 'Asset preparation failed'}
    $gradle=Join-Path $toolsRoot 'gradle/gradle-8.13/bin/gradle.bat'
    $options=@('--no-daemon','--gradle-user-home',(Join-Path $toolsRoot 'gradle-cache'),'--project-dir',(Join-Path $appRoot 'android'))
    if($RunTests -or $Mode -eq 'website'){
        & node --import tsx --test tests/android-v3-runtime.test.ts
        if($LASTEXITCODE -ne 0){throw 'V3 shared runtime source checks failed.'}
        & $gradle @options ':app:testQaUnitTest'
        if($LASTEXITCODE -ne 0){throw 'Native regression failed. Build stopped.'}
    }
    if($signed){
        $securePassword=Get-Content -LiteralPath $passwordFile | ConvertTo-SecureString
        $env:PAUSTIK_ANDROID_KEYSTORE=$keyFile
        $env:PAUSTIK_ANDROID_STORE_PASS=[Net.NetworkCredential]::new('',$securePassword).Password
    }
    $variant=$Mode.Substring(0,1).ToUpperInvariant()+$Mode.Substring(1)
    & $gradle @options ":app:assemble$variant"
    if($LASTEXITCODE -ne 0){throw 'Native Android build failed'}
    Remove-Item Env:PAUSTIK_ANDROID_STORE_PASS,Env:PAUSTIK_ANDROID_KEYSTORE -ErrorAction SilentlyContinue
    $apk=Join-Path $appRoot "android/app/build/outputs/apk/$Mode/app-$Mode.apk"
    if(!(Test-Path -LiteralPath $apk)){throw 'Expected APK missing'}
    if($Mode -eq 'website'){
        $baseline=Join-Path $appRoot 'public/downloads/Paustik-2.1.6-Android.apk'
        if((Get-FileHash $baseline).Hash -ne 'de1e06320c4245a2f7041643424c9a538f5ab89032234a53598ec90f248e5f73'){throw 'Unexpected website baseline'}
        $signer=Get-PaustikSigner $apk
        if((Get-PaustikSigner $baseline) -ne $signer){throw 'Website signer mismatch. Do not distribute.'}
        $expected='09fb211f0eb826de1ee42f7bc41b1d742bc67ef9b383e55df68aace9759ff1a3'
        if($signer -notmatch $expected){throw 'APK signer does not match published Paustik Digital Asset Links.'}
        if($PhonePeBaselineApk){
            $storeBaseline=[IO.Path]::GetFullPath($PhonePeBaselineApk)
            if(!(Test-Path -LiteralPath $storeBaseline)){throw 'Original PhonePe review APK not found.'}
            $oldPackage=& (Join-Path $env:ANDROID_HOME 'build-tools/36.0.0/aapt.exe') dump badging $storeBaseline
            if($LASTEXITCODE -ne 0 -or $oldPackage[0] -notmatch "^package: name='in\.paustik\.mobile\.website' versionCode='28'"){throw 'PhonePe listing package/version mismatch. Stop and confirm the original review APK.'}
            if((Get-PaustikSigner $storeBaseline) -ne $signer){throw 'PhonePe signer mismatch. Do not submit.'}
        }else{
            Write-Warning 'Website signing checked against build 30. PhonePe submission remains blocked until its original build 28 APK is supplied and verified.'
        }
        $badging=& (Join-Path $env:ANDROID_HOME 'build-tools/36.0.0/aapt.exe') dump badging $apk
        if($LASTEXITCODE -ne 0 -or $badging[0] -notmatch "^package: name='in\.paustik\.mobile\.website' versionCode='32' versionName='3\.0\.0'"){throw 'Unexpected website package or version'}
    }
    Get-FileHash -LiteralPath $apk -Algorithm SHA256
} finally {
    foreach($name in $previous.Keys){[Environment]::SetEnvironmentVariable($name,$previous[$name])}
    Pop-Location
}
