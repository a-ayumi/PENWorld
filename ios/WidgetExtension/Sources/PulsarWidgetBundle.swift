import SwiftUI
import WidgetKit

@main
struct PulsarWidgetBundle: WidgetBundle {
    var body: some Widget {
        VPetWidget()
        PulsarLiveActivityWidget()
    }
}
