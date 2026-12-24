import SwiftUI

@main
struct HelloWorldApp: App {
    @State private var count = 0

    var body: some Scene {
        WindowGroup {
            VStack(spacing: 20) {
                Image(systemName: "hand.wave.fill")
                    .font(.system(size: 56))
                    .foregroundStyle(.blue)
                Text("Hello, World!")
                    .font(.largeTitle.bold())
                Text("Native SwiftUI • Built with GitHub Actions")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
                Button("Tap me: \(count)") { count += 1 }
                    .buttonStyle(.borderedProminent)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .padding(24)
        }
    }
}
