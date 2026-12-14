cask "notepad" do
  version "0.1.17"
  sha256 :no_check

  url "https://github.com/svendou/NotepadForMac/releases/download/v#{version}/NotePad_#{version}_aarch64.dmg"
  name "NotePad"
  desc "Lightweight cross-platform text and code editor"
  homepage "https://github.com/svendou/NotepadForMac"

  depends_on macos: ">= :ventura"
  depends_on arch: :arm64

  app "NotePad.app"

  zap trash: [
    "~/Library/Application Support/com.svendou.notepad",
    "~/Library/Preferences/com.svendou.notepad.plist",
    "~/Library/Saved Application State/com.svendou.notepad.savedState",
  ]
end
