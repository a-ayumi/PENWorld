import Foundation
import PENWorldCore
import UserNotifications

/// おなか減少・おそうじサインを知らせるローカル通知マネージャ（オフライン完結）
@MainActor
final class CareNotificationManager {
    private static let hungerNotificationID = "pulsar.care.hunger"
    private static let cleanNotificationID = "pulsar.care.clean"

    func requestPermissionIfNeeded() {
        let center = UNUserNotificationCenter.current()
        center.getNotificationSettings { settings in
            guard settings.authorizationStatus == .notDetermined else { return }
            center.requestAuthorization(options: [.alert, .sound]) { _, _ in }
        }
    }

    func cancelPendingReminders() {
        UNUserNotificationCenter.current().removePendingNotificationRequests(
            withIdentifiers: [Self.hungerNotificationID, Self.cleanNotificationID]
        )
    }

    func scheduleCareReminders(petName: String) {
        let center = UNUserNotificationCenter.current()
        cancelPendingReminders()

        let hungerContent = UNMutableNotificationContent()
        hungerContent.title = "PULSAR"
        hungerContent.body = "\(petName) のおなかが空いてきました。ウィジェットからごはんをあげよう！"
        hungerContent.sound = .default

        let hungerTrigger = UNTimeIntervalNotificationTrigger(timeInterval: 2 * 3600, repeats: false)
        center.add(UNNotificationRequest(identifier: Self.hungerNotificationID, content: hungerContent, trigger: hungerTrigger))

        let cleanContent = UNMutableNotificationContent()
        cleanContent.title = "PULSAR"
        cleanContent.body = "\(petName) のお部屋をおそうじする時間です。"
        cleanContent.sound = .default

        let cleanTrigger = UNTimeIntervalNotificationTrigger(timeInterval: 3 * 3600, repeats: false)
        center.add(UNNotificationRequest(identifier: Self.cleanNotificationID, content: cleanContent, trigger: cleanTrigger))
    }
}
