# Hello World iOS build experiment

A native SwiftUI app for iOS 17+ (arm64 physical devices), not a web app. The button increments a counter so an on-device interaction can be checked.

The isolated branch's GitHub Actions workflow runs Xcode on a standard hosted macOS runner. No signing credentials are used. After a successful run, download the artifact ZIP, extract HelloWorld-unsigned.ipa, and import the IPA into SideStore after its one-time installation and setup. The IPA is not directly installable until signed. Device installation has not been verified.
