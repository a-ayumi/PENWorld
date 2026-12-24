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
        let field = home.searchFields.firstMatch
        if field.waitForExistence(timeout: 6) { field.tap(); sleep(1); field.typeText("Zlab") }
        sleep(3)
        shot("search")
        let cell = home.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'Zlab' OR label BEGINSWITH 'Lab'")).allElementsBoundByIndex.last { $0.isHittable && $0.elementType != .searchField && $0.elementType != .textField }
        cell?.tap()
        sleep(3)
        shot("detail")
        tap([" Add Widget", "Add Widget"], "added")
        tap(["Done"], "done")
        XCUIDevice.shared.press(.home)
        sleep(2)
        shot("final")
    }
}
