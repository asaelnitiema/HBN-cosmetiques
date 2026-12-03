' ========================================================================
'  HBN COSMETIQUE - LANCEUR SILENCIEUX (SANS FENETRE NOIRE / 100% DISCRET)
' ========================================================================

Option Explicit

Dim fso, WshShell, currentDir, nodeExe, serverJs, edgePath, appUrl, i

Set fso = CreateObject("Scripting.FileSystemObject")
Set WshShell = CreateObject("WScript.Shell")

currentDir = fso.GetParentFolderName(WScript.ScriptFullName)

' 1. Detection du runtime Node.js portable ou local
nodeExe = currentDir & "\runtime\node.exe"
If Not fso.FileExists(nodeExe) Then
    nodeExe = "node.exe"
End If

serverJs = currentDir & "\backend\server.js"

' 2. Fonction de verification de la disponibilite du serveur
Function IsServerActive()
    On Error Resume Next
    Dim http
    Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
    http.setTimeouts 200, 200, 200, 200
    http.open "GET", "http://127.0.0.1:3000/api/produits", False
    http.send
    If Err.Number = 0 Then
        IsServerActive = True
    Else
        IsServerActive = False
    End If
    On Error GoTo 0
End Function

' 3. Demarrage du serveur en arriere-plan si non actif (0 = totalement invisible)
If Not IsServerActive() Then
    WshShell.CurrentDirectory = currentDir
    WshShell.Run """" & nodeExe & """ """ & serverJs & """", 0, False
    
    ' Attente de la reponse du serveur (max 4 secondes)
    For i = 1 To 20
        WScript.Sleep 200
        If IsServerActive() Then Exit For
    Next
End If

' 4. Localisation de Microsoft Edge ou Google Chrome pour la fenetre d'application bureau
edgePath = WshShell.ExpandEnvironmentStrings("%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe")
If Not fso.FileExists(edgePath) Then
    edgePath = WshShell.ExpandEnvironmentStrings("%ProgramFiles%\Microsoft\Edge\Application\msedge.exe")
End If
If Not fso.FileExists(edgePath) Then
    edgePath = WshShell.ExpandEnvironmentStrings("%LocalAppData%\Microsoft\Edge\Application\msedge.exe")
End If
If Not fso.FileExists(edgePath) Then
    edgePath = WshShell.ExpandEnvironmentStrings("%ProgramFiles%\Google\Chrome\Application\chrome.exe")
End If
If Not fso.FileExists(edgePath) Then
    edgePath = WshShell.ExpandEnvironmentStrings("%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe")
End If

appUrl = "http://localhost:3000"

' 5. Lancer l'application dans sa fenetre de bureau dediee (sans barre d'adresse)
If fso.FileExists(edgePath) Then
    WshShell.Run """" & edgePath & """ --app=""" & appUrl & """ --window-size=1366,768", 1, False
Else
    WshShell.Run appUrl, 1, False
End If
