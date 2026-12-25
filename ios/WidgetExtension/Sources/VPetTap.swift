import AppIntents
import PENWorldCore
import SwiftUI

/// ウィジェットの ふだんの キー。アプリを 起こさず ウィジェットの 中だけで すむので 速い
struct VPetTapIntent: AppIntent {
    static let title: LocalizedStringResource = "PULSAR の お世話（ウィジェット）"
    static let isDiscoverable = false

    @Parameter(title: "お世話")
    var key: String

    init() {}

    init(_ key: VPetKey) {
        self.key = key.rawValue
    }

    func perform() async throws -> some IntentResult {
        if let input = VPetKey(rawValue: key) { VPetSync.tap(input) }
        return .result()
    }
}

/// さわる 所。屋根裏（Dynamic Island）に かかわる 時だけ アプリの 力を かりる
struct PetButton<Label: View>: View {
    let key: VPetKey
    let pet: VPet
    @ViewBuilder let label: Label

    var body: some View {
        if key == .ladder || pet.isUp {
            Button(intent: VPetKeyIntent(key)) { label }.buttonStyle(.plain)
        } else {
            Button(intent: VPetTapIntent(key)) { label }.buttonStyle(.plain)
        }
    }
}
