package expo.modules.learnrithmliveactivity

import android.app.Activity
import android.net.Uri
import androidx.core.os.bundleOf
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.documentscanner.GmsDocumentScannerOptions
import com.google.mlkit.vision.documentscanner.GmsDocumentScanning
import com.google.mlkit.vision.documentscanner.GmsDocumentScanningResult
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.Executors

/**
 * "Snap your notes": Google's ML Kit document scanner (auto edge detection,
 * perspective correction, multi-page, filters) plus on-device text
 * recognition. JS side: src/lib/scan.
 */
class LearnrithmScannerModule : Module() {
  private var pending: Promise? = null
  private var recognizeText = true
  private val worker = Executors.newSingleThreadExecutor()

  override fun definition() = ModuleDefinition {
    Name("LearnrithmScanner")

    // The scanner UI is delivered by Google Play services; a failure to
    // start (no Play services, <1.7GB RAM) rejects scan() and JS falls back.
    Function("isAvailable") { appContext.currentActivity != null }

    /** Resolves { cancelled, pages: [{ uri, text }], pdfUri }. */
    AsyncFunction("scan") { options: Map<String, Any?>, promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null) {
        promise.reject(CodedException("ERR_SCANNER_NO_UI", "No activity to start the scanner from", null))
        return@AsyncFunction
      }
      if (pending != null) {
        promise.reject(CodedException("ERR_SCANNER_BUSY", "A scan is already in progress", null))
        return@AsyncFunction
      }
      val maxPages = ((options["maxPages"] as? Number)?.toInt() ?: 20).coerceAtLeast(1)
      recognizeText = (options["recognizeText"] as? Boolean) ?: true

      val scannerOptions = GmsDocumentScannerOptions.Builder()
        .setGalleryImportAllowed(true)
        .setPageLimit(maxPages)
        .setResultFormats(
          GmsDocumentScannerOptions.RESULT_FORMAT_JPEG,
          GmsDocumentScannerOptions.RESULT_FORMAT_PDF
        )
        .setScannerMode(GmsDocumentScannerOptions.SCANNER_MODE_FULL)
        .build()

      pending = promise
      GmsDocumentScanning.getClient(scannerOptions)
        .getStartScanIntent(activity)
        .addOnSuccessListener { intentSender ->
          try {
            activity.startIntentSenderForResult(intentSender, REQUEST_CODE, null, 0, 0, 0)
          } catch (e: Exception) {
            fail("ERR_SCANNER_UNAVAILABLE", e.message ?: "Could not open the scanner")
          }
        }
        .addOnFailureListener { e ->
          fail("ERR_SCANNER_UNAVAILABLE", e.message ?: "Document scanner unavailable")
        }
    }

    /** On-device text from one image file (a photo picked from the gallery); "" when none. */
    AsyncFunction("recognizeImage") { uri: String, promise: Promise ->
      worker.execute {
        promise.resolve(recognize(Uri.parse(uri)))
      }
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode != REQUEST_CODE) return@OnActivityResult
      val promise = pending ?: return@OnActivityResult
      pending = null
      if (payload.resultCode != Activity.RESULT_OK) {
        promise.resolve(bundleOf("cancelled" to true, "pages" to ArrayList<android.os.Bundle>()))
        return@OnActivityResult
      }
      val result = GmsDocumentScanningResult.fromActivityResultIntent(payload.data)
      val uris = result?.pages?.map { it.imageUri } ?: emptyList()
      val pdfUri = result?.pdf?.uri?.toString()
      val wantsText = recognizeText
      worker.execute {
        try {
          val pages = ArrayList<android.os.Bundle>()
          for (uri in uris) {
            pages.add(bundleOf("uri" to uri.toString(), "text" to if (wantsText) recognize(uri) else ""))
          }
          promise.resolve(bundleOf("cancelled" to false, "pages" to pages, "pdfUri" to pdfUri))
        } catch (e: Exception) {
          promise.reject(CodedException("ERR_SCANNER_FAILED", e.message ?: "Scan failed", e))
        }
      }
    }
  }

  private fun fail(code: String, message: String) {
    val promise = pending ?: return
    pending = null
    promise.reject(CodedException(code, message, null))
  }

  /** On-device text recognition for one scanned page; "" when nothing is found. */
  private fun recognize(uri: Uri): String {
    val context = appContext.reactContext ?: return ""
    return try {
      val image = InputImage.fromFilePath(context, uri)
      val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      try {
        Tasks.await(recognizer.process(image)).text
      } finally {
        recognizer.close()
      }
    } catch (e: Exception) {
      ""
    }
  }

  companion object {
    private const val REQUEST_CODE = 48213
  }
}
