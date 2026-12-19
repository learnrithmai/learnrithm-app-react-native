import ExpoModulesCore
import PDFKit
import UIKit
import Vision
import VisionKit

/// "Snap your notes": Apple's document camera (auto edge detection,
/// perspective correction, multi-page, filters) plus on-device text
/// recognition. JS side: src/lib/scan.
public class LearnrithmScannerModule: Module {
  private var session: ScanSession?

  public func definition() -> ModuleDefinition {
    Name("LearnrithmScanner")

    Function("isAvailable") { () -> Bool in
      VNDocumentCameraViewController.isSupported
    }

    /// Resolves { cancelled, pages: [{ uri, text, width, height }], pdfUri }.
    AsyncFunction("scan") { (options: [String: Any], promise: Promise) in
      guard VNDocumentCameraViewController.isSupported else {
        promise.reject("ERR_SCANNER_UNAVAILABLE", "Document scanning is not supported on this device")
        return
      }
      guard self.session == nil else {
        promise.reject("ERR_SCANNER_BUSY", "A scan is already in progress")
        return
      }
      guard let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.reject("ERR_SCANNER_NO_UI", "No view controller to present the scanner from")
        return
      }
      let maxPages = (options["maxPages"] as? Int) ?? 20
      let recognizeText = (options["recognizeText"] as? Bool) ?? true
      let session = ScanSession(maxPages: maxPages, recognizeText: recognizeText) { [weak self] result in
        self?.session = nil
        switch result {
        case .success(let payload): promise.resolve(payload)
        case .failure(let error): promise.reject("ERR_SCANNER_FAILED", error.localizedDescription)
        }
      }
      self.session = session
      let camera = VNDocumentCameraViewController()
      camera.delegate = session
      presenter.present(camera, animated: true)
    }.runOnQueue(.main)

    /// On-device text from one image file (a photo picked from the library).
    /// Resolves "" when nothing is found or the file can't be read.
    AsyncFunction("recognizeImage") { (uri: String, promise: Promise) in
      DispatchQueue.global(qos: .userInitiated).async {
        let url = URL(string: uri)
        let path = (url?.isFileURL == true) ? url!.path : uri
        guard let image = UIImage(contentsOfFile: path) else {
          promise.resolve("")
          return
        }
        promise.resolve(ScanSession.recognizeUpright(image))
      }
    }
  }
}

private final class ScanSession: NSObject, VNDocumentCameraViewControllerDelegate {
  private let maxPages: Int
  private let recognizeText: Bool
  private let completion: (Result<[String: Any], Error>) -> Void

  init(maxPages: Int, recognizeText: Bool, completion: @escaping (Result<[String: Any], Error>) -> Void) {
    self.maxPages = max(1, maxPages)
    self.recognizeText = recognizeText
    self.completion = completion
  }

  func documentCameraViewControllerDidCancel(_ controller: VNDocumentCameraViewController) {
    controller.dismiss(animated: true) {
      self.completion(.success(["cancelled": true, "pages": [[String: Any]]()]))
    }
  }

  func documentCameraViewController(_ controller: VNDocumentCameraViewController, didFailWithError error: Error) {
    controller.dismiss(animated: true) { self.completion(.failure(error)) }
  }

  func documentCameraViewController(_ controller: VNDocumentCameraViewController, didFinishWith scan: VNDocumentCameraScan) {
    let count = min(scan.pageCount, maxPages)
    let images = (0..<count).map { scan.imageOfPage(at: $0) }
    controller.dismiss(animated: true)
    let recognizeText = self.recognizeText
    DispatchQueue.global(qos: .userInitiated).async {
      do {
        let dir = FileManager.default.temporaryDirectory
          .appendingPathComponent("learnrithm-scan-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)

        var pages: [[String: Any]] = []
        let pdf = PDFDocument()
        for (index, image) in images.enumerated() {
          let url = dir.appendingPathComponent("page-\(index + 1).jpg")
          guard let data = image.jpegData(compressionQuality: 0.8) else { continue }
          try data.write(to: url, options: .atomic)
          pages.append([
            "uri": url.absoluteString,
            "text": recognizeText ? Self.recognize(image) : "",
            "width": Int(image.size.width * image.scale),
            "height": Int(image.size.height * image.scale),
          ])
          if let page = PDFPage(image: image) { pdf.insert(page, at: pdf.pageCount) }
        }

        var payload: [String: Any] = ["cancelled": false, "pages": pages]
        let pdfUrl = dir.appendingPathComponent("scan.pdf")
        if pdf.pageCount > 0, pdf.write(to: pdfUrl) {
          payload["pdfUri"] = pdfUrl.absoluteString
        }
        DispatchQueue.main.async { self.completion(.success(payload)) }
      } catch {
        DispatchQueue.main.async { self.completion(.failure(error)) }
      }
    }
  }

  /// Library photos keep their camera orientation in metadata; draw them
  /// upright first so recognition reads them the right way up.
  static func recognizeUpright(_ image: UIImage) -> String {
    guard image.imageOrientation != .up else { return recognize(image) }
    let renderer = UIGraphicsImageRenderer(size: image.size)
    let upright = renderer.image { _ in image.draw(in: CGRect(origin: .zero, size: image.size)) }
    return recognize(upright)
  }

  /// Printed and handwritten text, top-to-bottom, one line per observation.
  private static func recognize(_ image: UIImage) -> String {
    guard let cgImage = image.cgImage else { return "" }
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = true
    request.automaticallyDetectsLanguage = true
    let handler = VNImageRequestHandler(cgImage: cgImage, orientation: .up, options: [:])
    do {
      try handler.perform([request])
    } catch {
      return ""
    }
    let lines = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
    return lines.joined(separator: "\n")
  }
}
