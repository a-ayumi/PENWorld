import PENWorldCore
import Testing

@Suite("PENWorld アプリ統合テスト")
struct PENWorldAppTests {
    @Test("デフォルトのサンプルスナップショットが生成できる")
    func sampleSnapshot() {
        let sample = PulsarWidgetSnapshot.sample()
        #expect(sample.stage == "はじまりの森")
        #expect(sample.primaryPet?.name == "パル")
    }
}
