; author:dengwei date:2026-12-11 11:04:58 desc:使用简体中文向导安装桌面程序，配置应用图标和卸载入口。

[Setup]
AppId={{B1A4EADA-D5AA-4E1E-939C-546ACC496B34}
AppName=Codex 协作看板
AppVersion={#AppVersion}
VersionInfoVersion={#AppVersion}
AppPublisher=dengwei
AppPublisherURL=https://github.com/ilovede123/codex-collab-board
DefaultDirName={localappdata}\Programs\CodexCollabBoard
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputBaseFilename=CodexCollabBoard-Setup-v{#AppVersion}-win-x64
UninstallDisplayIcon={app}\CodexCollabBoard.exe
SetupIconFile=..\src\assets\images\board-app.ico
WizardStyle=modern
Compression=lzma2/fast
SolidCompression=yes

[Languages]
Name: "zhcn"; MessagesFile: "installer-languages\ChineseSimplified.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "{#AppSource}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{userprograms}\Codex Collab Board"; Filename: "{app}\CodexCollabBoard.exe"; WorkingDir: "{app}"
Name: "{userdesktop}\Codex Collab Board"; Filename: "{app}\CodexCollabBoard.exe"; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
Filename: "{app}\CodexCollabBoard.exe"; Description: "{cm:LaunchProgram,Codex 协作看板}"; Flags: nowait postinstall skipifsilent
