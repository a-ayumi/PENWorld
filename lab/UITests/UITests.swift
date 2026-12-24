import XCTest

final class LabUITests: XCTestCase {
    let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    var step = 0
    func shot(_ name: String) {
        step += 1
        let dir = ProcessInfo.processInfo.environment["GALLERY_DIR"]!
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(dir)/step\(step)-\(name).png"))
        print("LAB step\(step) \(name)")
        if name == "gallery" || name == "search" || name == "detail" { try? home.debugDescription.write(toFile: "\(dir)/step\(step)-\(name).txt", atomically: true, encoding: .utf8) }
    }
    func tap(_ labels: [String], _ name: String) {
        let match = NSPredicate(format: "label IN %@", labels)
        let query = home.descendants(matching: .any).matching(match)
        if query.firstMatch.waitForExistence(timeout: 6) { query.firstMatch.tap() } else { print("LAB missing \(labels)") }
        sleep(2)
        shot(name)
    }
    func testPlace() {
        XCUIApplication().launch()
        sleep(3)
        XCUIDevice.shared.press(.home)
        sleep(2)
        shot("home")
        home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.66)).press(forDuration: 2.5)
        sleep(1)
        shot("jiggle")
        tap(["Edit"], "edit")
        tap(["Add Widget"], "gallery")
        sleep(4)
        let found = home.descendants(matching: .any).matching(NSPredicate(format: "label == 'Lab'")).allElementsBoundByIndex
        print("LAB found", found.map { "\($0.elementType.rawValue) \($0.frame) \($0.isHittable)" })
        found.last { $0.frame.minY > 400 && $0.isHittable }?.tap()
        sleep(6)
        shot("detail")
        let add = home.buttons.matching(NSPredicate(format: "label CONTAINS 'Add Widget'")).allElementsBoundByIndex
        print("LAB add", add.map { "\($0.label) \($0.frame) \($0.isHittable)" })
        if let button = add.last(where: { $0.isHittable }) { button.tap() } else {
            home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.92)).tap()
        }
        sleep(4)
        shot("added")
        tap(["Done"], "done")
        XCUIDevice.shared.press(.home)
        sleep(2)
        shot("final")
        XCUIDevice.shared.perform(NSSelectorFromString("pressLockButton"))
        sleep(3)
        XCUIDevice.shared.press(.home)
        sleep(3)
        shot("lock")
        for title in ["Allow", "許可"] where home.buttons[title].exists { home.buttons[title].tap(); sleep(2); shot("lock-allowed") }
        home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.7)).tap()
        sleep(3)
        shot("lock-open")
        XCUIDevice.shared.press(.home)
        sleep(3)
        shot("end")
    }
}
