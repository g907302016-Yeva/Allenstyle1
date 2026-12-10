import Foundation
import Vision
import CoreImage
import AppKit

/// 使用 macOS Apple Vision (VNGenerateForegroundInstanceMaskRequest) 精准抠出前景主体并输出透明背景 PNG
/// 参数：swift cutout.swift <input_path> <output_png_path> [mode: instance|person]
func removeBackground(inputPath: String, outputPath: String, mode: String) throws {
    let url = URL(fileURLWithPath: inputPath)
    guard let ciImage = CIImage(contentsOf: url) else {
        throw NSError(domain: "Cutout", code: 1, userInfo: [NSLocalizedDescriptionKey: "无法读取图片: \(inputPath)"])
    }

    let handler = VNImageRequestHandler(ciImage: ciImage, options: [:])
    var maskCI: CIImage?

    if mode == "person" {
        let req = VNGeneratePersonSegmentationRequest()
        req.qualityLevel = .accurate
        req.outputPixelFormat = kCVPixelFormatType_OneComponent8
        try handler.perform([req])
        if let obs = req.results?.first as? VNPixelBufferObservation {
            let rawMask = CIImage(cvPixelBuffer: obs.pixelBuffer)
            let sx = ciImage.extent.width / rawMask.extent.width
            let sy = ciImage.extent.height / rawMask.extent.height
            maskCI = rawMask.transformed(by: CGAffineTransform(scaleX: sx, y: sy))
        }
    } else {
        if #available(macOS 14.0, *) {
            let req = VNGenerateForegroundInstanceMaskRequest()
            try handler.perform([req])
            if let obs = req.results?.first as? VNInstanceMaskObservation {
                let pb = try obs.generateScaledMaskForImage(forInstances: obs.allInstances, from: handler)
                maskCI = CIImage(cvPixelBuffer: pb)
            }
        }
    }

    guard let finalMask = maskCI else {
        throw NSError(domain: "Cutout", code: 2, userInfo: [NSLocalizedDescriptionKey: "抠图蒙版生成失败: \(inputPath)"])
    }

    // 轻微收边与抗锯齿处理，避免边缘灰白杂边
    let transparentBg = CIImage(color: CIColor(red: 0, green: 0, blue: 0, alpha: 0)).cropped(to: ciImage.extent)
    let blend = CIFilter(name: "CIBlendWithMask")!
    blend.setValue(ciImage, forKey: kCIInputImageKey)
    blend.setValue(transparentBg, forKey: kCIInputBackgroundImageKey)
    blend.setValue(finalMask, forKey: kCIInputMaskImageKey)

    guard let outputCI = blend.outputImage else {
        throw NSError(domain: "Cutout", code: 3, userInfo: [NSLocalizedDescriptionKey: "混合透明通道失败"])
    }

    let ctx = CIContext()
    guard let cgImg = ctx.createCGImage(outputCI, from: ciImage.extent) else {
        throw NSError(domain: "Cutout", code: 4, userInfo: [NSLocalizedDescriptionKey: "渲染 CGImage 失败"])
    }

    let rep = NSBitmapImageRep(cgImage: cgImg)
    guard let pngData = rep.representation(using: .png, properties: [:]) else {
        throw NSError(domain: "Cutout", code: 5, userInfo: [NSLocalizedDescriptionKey: "PNG 编码失败"])
    }
    try pngData.write(to: URL(fileURLWithPath: outputPath))
    print("CUTOUT OK:", outputPath, Int(ciImage.extent.width), "x", Int(ciImage.extent.height))
}

let args = CommandLine.arguments
guard args.count >= 3 else {
    fputs("Usage: swift cutout.swift <input> <output.png> [instance|person]\n", stderr)
    exit(1)
}
let mode = args.count >= 4 ? args[3] : "instance"
do {
    try removeBackground(inputPath: args[1], outputPath: args[2], mode: mode)
} catch {
    fputs("ERROR: \(error)\n", stderr)
    exit(1)
}
