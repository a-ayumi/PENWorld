import ActivityKit
import SwiftUI
@main struct LabApp: App {
    @State private var note = "Zlab"
    var body: some Scene {
        WindowGroup {
            Text(note).task {
                do {
                    // 0 = すける / 1 = 指定なし / 2 = 黒
                    for kind in 0 ..< 3 { _ = try Activity.request(attributes: LabAttributes(), content: .init(state: .init(kind: kind), staleDate: nil)) }
                    note = "started"
                } catch { note = "\(error)" }
            }
        }
    }
}
