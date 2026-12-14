cask "liquidpad" do
  version "0.1.2"
  sha256 :no_check

  url "https://github.com/svendou/NotepadForMac/releases/download/v#{version}/LiquidPad_#{version}_aarch64.dmg"
  name "LiquidPad"
  desc "Lightweight cross-platform text and code editor"
  homepage "https://github.com/svendou/NotepadForMac"

  depends_on macos: ">= :ventura"
  depends_on arch: :arm64

  app "LiquidPad.app"

  zap trash: [
    "~/Library/Application Support/com.svendou.liquidpad",
    "~/Library/Preferences/com.svendou.liquidpad.plist",
    "~/Library/Saved Application State/com.svendou.liquidpad.savedState",
  ]
end
