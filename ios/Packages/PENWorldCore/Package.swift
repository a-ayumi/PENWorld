// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "PENWorldCore",
    platforms: [
        .iOS(.v17),
        .macOS(.v14),
    ],
    products: [
        .library(
            name: "PENWorldCore",
            targets: ["PENWorldCore"]
        ),
    ],
    targets: [
        .target(
            name: "PENWorldCore",
            swiftSettings: [
                .swiftLanguageMode(.v6),
            ]
        ),
        .testTarget(
            name: "PENWorldCoreTests",
            dependencies: ["PENWorldCore"],
            exclude: ["Fixtures"],
            swiftSettings: [
                .swiftLanguageMode(.v6),
            ]
        ),
    ]
)
