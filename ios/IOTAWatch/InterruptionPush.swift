import SwiftUI
import UserNotifications

@MainActor @Observable
final class InterruptionPush: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    private(set) var token: String?
    private(set) var openCount = 0
    private(set) var registrationFailed = false
    private(set) var permission: UNAuthorizationStatus = .notDetermined

    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        BackgroundRefresh.register()
        UNUserNotificationCenter.current().delegate = self
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("-IOTAPushPreview") {
            Task {
                let delivered = await UNUserNotificationCenter.current().deliveredNotifications()
                print("IOTA-QA delivered test", delivered.contains {
                    $0.request.trigger is UNPushNotificationTrigger &&
                    $0.request.content.title == "IOTA Watch · 测试通知"
                })
            }
        }
        #endif
        return true
    }

    func requestPermission() async -> Bool {
        _ = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])
        return await refreshPermission()
    }

    @discardableResult func refreshPermission() async -> Bool {
        permission = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus
        return [.authorized, .provisional, .ephemeral].contains(permission)
    }

    func register() {
        registrationFailed = false
        UIApplication.shared.registerForRemoteNotifications()
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken data: Data) {
        token = data.map { String(format: "%02x", $0) }.joined()
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        registrationFailed = true
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        guard notification.request.content.userInfo["kind"] as? String == "iota_interruption" else { return [] }
        #if DEBUG
        print("IOTA-QA interruption received", notification.request.trigger is UNPushNotificationTrigger)
        #endif
        return [.banner, .list, .sound]
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
        guard response.actionIdentifier == UNNotificationDefaultActionIdentifier,
              response.notification.request.content.userInfo["kind"] as? String == "iota_interruption" else { return }
        await openOverview()
    }

    private func openOverview() { openCount += 1 }
}
