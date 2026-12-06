import Foundation
import WebKit

/// Streams bundled offline game files from `Bundle.main/www` over the custom
/// `rear://rear.local/...` origin with full HTTP 206 Byte-Range support for
/// smooth HTML5 MP3 soundtrack playback and crossfading.
final class LocalAssetSchemeHandler: NSObject, WKURLSchemeHandler {

    static let scheme = "rear"
    static let host = "rear.local"

    private let wwwRoot: URL?
    private let lock = NSLock()
    private var stoppedTasks = Set<ObjectIdentifier>()

    override init() {
        self.wwwRoot = Bundle.main.resourceURL?
            .appendingPathComponent("www", isDirectory: true)
            .standardizedFileURL
        super.init()
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        let taskId = ObjectIdentifier(urlSchemeTask)
        lock.lock()
        stoppedTasks.remove(taskId)
        lock.unlock()

        guard let requestURL = urlSchemeTask.request.url else {
            finishWithError(urlSchemeTask, taskId: taskId, code: 400, message: "Invalid URL")
            return
        }

        guard let root = wwwRoot else {
            finishWithError(urlSchemeTask, taskId: taskId, code: 500, message: "Missing bundled www directory")
            return
        }

        var rawPath = requestURL.path
        if rawPath.isEmpty || rawPath == "/" {
            rawPath = "/Demo/index.html"
        }

        let normalized = normalizeRelativePath(rawPath)
        let fileURL = root.appendingPathComponent(normalized, isDirectory: false).standardizedFileURL

        // Prevent path traversal outside bundled www folder
        guard fileURL.path.hasPrefix(root.path + "/") || fileURL.path == root.path else {
            finishWithError(urlSchemeTask, taskId: taskId, code: 403, message: "Forbidden")
            return
        }

        guard FileManager.default.fileExists(atPath: fileURL.path),
              let attrs = try? FileManager.default.attributesOfItem(atPath: fileURL.path),
              let totalSizeNum = attrs[.size] as? NSNumber else {
            finishWithError(urlSchemeTask, taskId: taskId, code: 404, message: "Asset not found: \(normalized)")
            return
        }

        let totalSize = totalSizeNum.int64Value
        let mimeType = guessMimeType(for: fileURL.pathExtension.lowercased())
        var headers: [String: String] = [
            "Content-Type": mimeType,
            "Accept-Ranges": "bytes",
            "Cache-Control": "no-cache",
            "Access-Control-Allow-Origin": "\(Self.scheme)://\(Self.host)"
        ]

        let rangeHeader = urlSchemeTask.request.value(forHTTPHeaderField: "Range")
            ?? urlSchemeTask.request.value(forHTTPHeaderField: "range")

        if let rangeHeader = rangeHeader,
           let byteRange = parseByteRange(rangeHeader, totalLength: totalSize) {
            let sliceLength = Int(byteRange.upperBound - byteRange.lowerBound + 1)
            guard let data = readSlice(from: fileURL, offset: UInt64(byteRange.lowerBound), length: sliceLength) else {
                finishWithError(urlSchemeTask, taskId: taskId, code: 500, message: "Failed to read byte range")
                return
            }

            headers["Content-Range"] = "bytes \(byteRange.lowerBound)-\(byteRange.upperBound)/\(totalSize)"
            headers["Content-Length"] = String(data.count)

            guard let response = HTTPURLResponse(
                url: requestURL,
                statusCode: 206,
                httpVersion: "HTTP/1.1",
                headerFields: headers
            ) else {
                finishWithError(urlSchemeTask, taskId: taskId, code: 500, message: "Response creation failed")
                return
            }

            deliver(urlSchemeTask, taskId: taskId, response: response, data: data)
            return
        }

        guard let data = try? Data(contentsOf: fileURL, options: [.mappedIfSafe]) else {
            finishWithError(urlSchemeTask, taskId: taskId, code: 500, message: "Failed to read asset")
            return
        }

        headers["Content-Length"] = String(data.count)
        guard let response = HTTPURLResponse(
            url: requestURL,
            statusCode: 200,
            httpVersion: "HTTP/1.1",
            headerFields: headers
        ) else {
            finishWithError(urlSchemeTask, taskId: taskId, code: 500, message: "Response creation failed")
            return
        }

        deliver(urlSchemeTask, taskId: taskId, response: response, data: data)
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {
        let taskId = ObjectIdentifier(urlSchemeTask)
        lock.lock()
        stoppedTasks.insert(taskId)
        lock.unlock()
    }

    private func isStopped(_ taskId: ObjectIdentifier) -> Bool {
        lock.lock()
        defer { lock.unlock() }
        return stoppedTasks.contains(taskId)
    }

    private func cleanup(_ taskId: ObjectIdentifier) {
        lock.lock()
        stoppedTasks.remove(taskId)
        lock.unlock()
    }

    private func deliver(
        _ task: WKURLSchemeTask,
        taskId: ObjectIdentifier,
        response: URLResponse,
        data: Data
    ) {
        guard !isStopped(taskId) else {
            cleanup(taskId)
            return
        }
        task.didReceive(response)
        guard !isStopped(taskId) else {
            cleanup(taskId)
            return
        }
        task.didReceive(data)
        guard !isStopped(taskId) else {
            cleanup(taskId)
            return
        }
        task.didFinish()
        cleanup(taskId)
    }

    private func finishWithError(
        _ task: WKURLSchemeTask,
        taskId: ObjectIdentifier,
        code: Int,
        message: String
    ) {
        guard !isStopped(taskId) else {
            cleanup(taskId)
            return
        }
        let body = Data(message.utf8)
        if let url = task.request.url,
           let resp = HTTPURLResponse(
               url: url,
               statusCode: code,
               httpVersion: "HTTP/1.1",
               headerFields: [
                   "Content-Type": "text/plain; charset=utf-8",
                   "Content-Length": String(body.count)
               ]
           ) {
            task.didReceive(resp)
            if !isStopped(taskId) {
                task.didReceive(body)
            }
            if !isStopped(taskId) {
                task.didFinish()
            }
        } else {
            let err = NSError(
                domain: "com.masterparking.rear.scheme",
                code: code,
                userInfo: [NSLocalizedDescriptionKey: message]
            )
            task.didFailWithError(err)
        }
        cleanup(taskId)
    }

    private func normalizeRelativePath(_ raw: String) -> String {
        var stack: [String] = []
        for seg in raw.split(separator: "/") {
            let s = String(seg)
            if s.isEmpty || s == "." { continue }
            if s == ".." {
                if !stack.isEmpty { stack.removeLast() }
            } else {
                stack.append(s)
            }
        }
        return stack.isEmpty ? "Demo/index.html" : stack.joined(separator: "/")
    }

    private func parseByteRange(_ header: String, totalLength: Int64) -> ClosedRange<Int64>? {
        guard totalLength > 0 else { return nil }
        let trimmed = header.trimmingCharacters(in: .whitespacesAndNewlines)
        guard trimmed.lowercased().hasPrefix("bytes=") else { return nil }
        let spec = String(trimmed.dropFirst(6)).split(separator: ",").first.map(String.init) ?? ""
        let parts = spec.split(separator: "-", omittingEmptySubsequences: false)
        guard parts.count == 2 else { return nil }

        let startStr = parts[0].trimmingCharacters(in: .whitespaces)
        let endStr = parts[1].trimmingCharacters(in: .whitespaces)

        if startStr.isEmpty {
            guard let suffix = Int64(endStr), suffix > 0 else { return nil }
            let start = max(0, totalLength - suffix)
            return start...(totalLength - 1)
        }

        guard let start = Int64(startStr), start >= 0, start < totalLength else { return nil }
        let end: Int64
        if endStr.isEmpty {
            end = totalLength - 1
        } else if let parsedEnd = Int64(endStr) {
            end = min(parsedEnd, totalLength - 1)
        } else {
            return nil
        }

        guard end >= start else { return nil }
        return start...end
    }

    private func readSlice(from url: URL, offset: UInt64, length: Int) -> Data? {
        guard let handle = try? FileHandle(forReadingFrom: url) else { return nil }
        defer { try? handle.close() }
        do {
            try handle.seek(toOffset: offset)
            return try handle.read(upToCount: length) ?? Data()
        } catch {
            return nil
        }
    }

    private func guessMimeType(for ext: String) -> String {
        switch ext {
        case "html", "htm": return "text/html; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "js", "mjs": return "application/javascript; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "webmanifest": return "application/manifest+json; charset=utf-8"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "svg": return "image/svg+xml"
        case "mp3": return "audio/mpeg"
        case "wav": return "audio/wav"
        case "ogg": return "audio/ogg"
        case "wasm": return "application/wasm"
        default: return "application/octet-stream"
        }
    }
}
