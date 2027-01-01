package expo.modules.banknotifications

import android.app.Notification
import android.content.Context
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone
import java.util.UUID
import kotlin.math.roundToLong

class BankNotificationListenerService : NotificationListenerService() {
  private val prefsName = "expense_control_bank_notifications"

  private val ignorePattern = Regex(
    "(c[oó]digo|otp|verificaci[oó]n|promoci[oó]n|promociones|estado de cuenta|recibiste|transferencia|abono|reembolso|pago recibido|gracias por)",
    RegexOption.IGNORE_CASE
  )
  private val chargeSignal = Regex("\\b(compra|cargo|retiro)\\b", RegexOption.IGNORE_CASE)
  private val banamexPattern = Regex(
    "Retiro/Compra\\s+(.+?)\\s+monto\\s+\\$?\\s*([\\d,]+(?:\\.\\d{1,2})?)\\s+el\\s+(\\d{2})/(\\d{2})/(\\d{2})(?:\\s+(\\d{2}):(\\d{2}):(\\d{2})\\s*(AM|PM))?",
    RegexOption.IGNORE_CASE
  )
  private val nuTitleAmount = Regex(
    "Compra aprobada por\\s*\\$\\s*([\\d,]+(?:\\.\\d{1,2})?)",
    RegexOption.IGNORE_CASE
  )
  private val nuMerchant = Regex("Compraste en\\s+(.+?)\\s+con tu tarjeta", RegexOption.IGNORE_CASE)
  private val nuBodyAmount = Regex(
    "por\\s*\\$\\s*([\\d,]+(?:\\.\\d{1,2})?)",
    RegexOption.IGNORE_CASE
  )

  @Synchronized
  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    if (sbn == null) return
    val notification = sbn.notification ?: return
    if (sbn.packageName == packageName) return
    if (notification.flags and Notification.FLAG_GROUP_SUMMARY != 0) return
    if (notification.flags and Notification.FLAG_ONGOING_EVENT != 0) return

    val prefs = getSharedPreferences(prefsName, Context.MODE_PRIVATE)
    val settingsRaw = prefs.getString("settings", null) ?: return
    val settings = runCatching { JSONObject(settingsRaw) }.getOrNull() ?: return
    if (!settings.optBoolean("enabled", false)) return

    val banks = settings.optJSONObject("banks") ?: return
    val bankKey = findAllowedBank(banks, sbn.packageName) ?: return

    val extras = notification.extras ?: return
    val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
    val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()
    val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()?.trim().orEmpty()
    val combined = listOf(title, text, bigText).filter { it.isNotEmpty() }.joinToString("\n")
    if (combined.isBlank()) return
    if (ignorePattern.containsMatchIn(combined)) return

    val fallbackTime = isoTime(sbn.postTime.takeIf { it > 0 } ?: System.currentTimeMillis())
    val draft = when (bankKey) {
      "banamex" -> parseBanamex(combined, fallbackTime)
      "nu" -> parseNu(title, listOf(text, bigText).filter { it.isNotEmpty() }.joinToString("\n"), fallbackTime)
      else -> null
    } ?: if (chargeSignal.containsMatchIn(combined) && Regex("\\$|MXN", RegexOption.IGNORE_CASE).containsMatchIn(combined)) {
      JSONObject().apply {
        val occurredAt = fallbackTime
        put("client_draft_id", UUID.randomUUID().toString())
        put("dedupe_key", dedupeKey(bankKey, null, null, occurredAt))
        put("source_channel", "android_notification")
        put("bank_key", bankKey)
        put("occurred_at", occurredAt)
        put("parse_confidence", "partial")
      }
    } else {
      null
    }

    if (draft != null) persistDraft(prefs, draft)
  }

  private fun findAllowedBank(banks: JSONObject, packageName: String): String? {
    for (bank in listOf("banamex", "nu", "rappicard")) {
      val config = banks.optJSONObject(bank) ?: continue
      if (!config.optBoolean("enabled", false)) continue
      val packages = config.optJSONArray("packages") ?: continue
      for (index in 0 until packages.length()) {
        if (packages.optString(index).trim() == packageName) return bank
      }
    }
    return null
  }

  private fun parseBanamex(combined: String, fallbackTime: String): JSONObject? {
    val match = banamexPattern.find(combined) ?: return null
    val merchant = match.groupValues[1].trim()
    val amount = parseAmount(match.groupValues[2]) ?: return null
    if (merchant.isEmpty()) return null

    var occurredAt = fallbackTime
    val day = match.groupValues[3].toIntOrNull()
    val month = match.groupValues[4].toIntOrNull()
    val year = match.groupValues[5].toIntOrNull()?.let { 2000 + it }
    if (day != null && month != null && year != null) {
      val calendar = Calendar.getInstance()
      val hasTime = match.groupValues[6].isNotEmpty()
      var hour = match.groupValues[6].toIntOrNull() ?: 12
      val minute = match.groupValues[7].toIntOrNull() ?: 0
      val second = match.groupValues[8].toIntOrNull() ?: 0
      val meridiem = match.groupValues[9].uppercase(Locale.US)
      if (meridiem == "AM" && hour == 12) hour = 0
      if (meridiem == "PM" && hour < 12) hour += 12
      calendar.set(Calendar.YEAR, year)
      calendar.set(Calendar.MONTH, month - 1)
      calendar.set(Calendar.DAY_OF_MONTH, day)
      calendar.set(Calendar.HOUR_OF_DAY, if (hasTime) hour else 12)
      calendar.set(Calendar.MINUTE, minute)
      calendar.set(Calendar.SECOND, second)
      calendar.set(Calendar.MILLISECOND, 0)
      occurredAt = isoTime(calendar.timeInMillis)
    }

    return JSONObject().apply {
      put("client_draft_id", UUID.randomUUID().toString())
      put("dedupe_key", dedupeKey("banamex", amount, merchant, occurredAt))
      put("source_channel", "android_notification")
      put("bank_key", "banamex")
      put("amount", amount)
      put("currency", "MXN")
      put("merchant_name", merchant)
      put("occurred_at", occurredAt)
      put("parse_confidence", "high")
    }
  }

  private fun parseNu(title: String, body: String, fallbackTime: String): JSONObject? {
    val amountRaw = nuTitleAmount.find(title)?.groupValues?.get(1)
      ?: nuBodyAmount.find(body)?.groupValues?.get(1)
    val amount = parseAmount(amountRaw) ?: return null
    val merchant = nuMerchant.find(body)?.groupValues?.get(1)?.trim()?.takeIf { it.isNotEmpty() }

    return JSONObject().apply {
      put("client_draft_id", UUID.randomUUID().toString())
      put("dedupe_key", dedupeKey("nu", amount, merchant, fallbackTime))
      put("source_channel", "android_notification")
      put("bank_key", "nu")
      put("amount", amount)
      put("currency", "MXN")
      if (merchant != null) put("merchant_name", merchant)
      put("occurred_at", fallbackTime)
      put("parse_confidence", if (merchant != null) "high" else "partial")
    }
  }

  private fun parseAmount(raw: String?): Double? {
    val value = raw?.replace(",", "")?.toDoubleOrNull() ?: return null
    return if (value > 0) value else null
  }

  private fun dedupeKey(
    bankKey: String,
    amount: Double?,
    merchant: String?,
    occurredAt: String
  ): String {
    val millis = parseIsoTime(occurredAt)
    val bucket = millis / 120_000L
    val cents = amount?.let { (it * 100).roundToLong().toString() } ?: ""
    val normalizedMerchant = (merchant ?: "")
      .lowercase(Locale.US)
      .replace(Regex("[^a-z0-9]+"), " ")
      .trim()
    val source = "$bankKey|$cents|$normalizedMerchant|$bucket"
    return "$bankKey:${fnv1a(source, 0x811c9dc5.toInt())}${fnv1a(source, 0x9e3779b9.toInt())}"
  }

  private fun fnv1a(value: String, seed: Int): String {
    var hash = seed
    for (char in value) {
      hash = hash xor char.code
      hash *= 0x01000193
    }
    return String.format(Locale.US, "%08x", hash)
  }

  private fun isoTime(millis: Long): String {
    val format = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
    format.timeZone = TimeZone.getTimeZone("UTC")
    return format.format(java.util.Date(millis))
  }

  private fun parseIsoTime(value: String): Long {
    return runCatching {
      val format = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
      format.timeZone = TimeZone.getTimeZone("UTC")
      format.parse(value)?.time ?: 0L
    }.getOrDefault(0L)
  }

  private fun persistDraft(prefs: android.content.SharedPreferences, draft: JSONObject) {
    val dedupeKey = draft.optString("dedupe_key")
    val recent = runCatching { JSONArray(prefs.getString("recent_dedupe", "[]") ?: "[]") }.getOrElse { JSONArray() }
    for (index in 0 until recent.length()) {
      if (recent.optString(index) == dedupeKey) return
    }
    recent.put(dedupeKey)
    while (recent.length() > 100) recent.remove(0)

    val pending = runCatching { JSONArray(prefs.getString("pending_events", "[]") ?: "[]") }.getOrElse { JSONArray() }
    pending.put(draft)
    while (pending.length() > 200) pending.remove(0)

    prefs.edit()
      .putString("recent_dedupe", recent.toString())
      .putString("pending_events", pending.toString())
      .apply()
  }
}
