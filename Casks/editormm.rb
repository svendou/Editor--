cask "editormm" do
  version "0.1.26"
  sha256 :no_check

  url "https://github.com/svendou/Editor--/releases/download/v#{version}/Editor--_#{version}_aarch64.dmg"
  name "Editor--"
  desc "Lightweight cross-platform text and code editor"
  homepage "https://github.com/svendou/Editor--"

  depends_on macos: ">= :ventura"
  depends_on arch: :arm64

  app "Editor--.app"

  zap trash: [
    "~/Library/Application Support/com.svendou.editormm",
    "~/Library/Preferences/com.svendou.editormm.plist",
    "~/Library/Saved Application State/com.svendou.editormm.savedState",
  ]
end
