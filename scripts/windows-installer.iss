; author:dengwei date:2026-12-11 10:51:51 desc:为当前用户安装桌面程序，注册快捷方式和卸载入口。

[Setup]
AppId={{B1A4EADA-D5AA-4E1E-939C-546ACC496B34}
AppName=Codex Collab Board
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
WizardStyle=modern
Compression=lzma2/fast
SolidCompression=yes

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "{#AppSource}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{userprograms}\Codex Collab Board"; Filename: "{app}\CodexCollabBoard.exe"; WorkingDir: "{app}"
Name: "{userdesktop}\Codex Collab Board"; Filename: "{app}\CodexCollabBoard.exe"; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
Filename: "{app}\CodexCollabBoard.exe"; Description: "{cm:LaunchProgram,Codex Collab Board}"; Flags: nowait postinstall skipifsilent
