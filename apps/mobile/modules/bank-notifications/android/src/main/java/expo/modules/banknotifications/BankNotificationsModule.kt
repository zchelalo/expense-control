package expo.modules.banknotifications

import android.content.ComponentName
import android.content.Intent
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class BankNotificationsModule : Module() {
  private val prefsName = "expense_control_bank_notifications"

  override fun definition() = ModuleDefinition {
    Name("BankNotifications")

    Function("isNotificationAccessGranted") {
      val context = appContext.reactContext ?: return@Function false
      val enabled = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners") ?: return@Function false
      val component = ComponentName(context.packageName, BankNotificationListenerService::class.java.name)
      enabled.split(':').any { entry ->
        ComponentName.unflattenFromString(entry) == component
      }
    }

    AsyncFunction("openNotificationAccessSettings") {
      val context = appContext.reactContext ?: return@AsyncFunction false
      val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(intent)
      true
    }

    Function("getBankSettings") {
      val context = appContext.reactContext ?: return@Function "{}"
      val prefs = context.getSharedPreferences(prefsName, android.content.Context.MODE_PRIVATE)
      prefs.getString("settings", null) ?: "{}"
    }

    Function("setBankSettings") { raw: String ->
      val context = appContext.reactContext ?: return@Function
      val prefs = context.getSharedPreferences(prefsName, android.content.Context.MODE_PRIVATE)
      prefs.edit().putString("settings", raw).apply()
    }

    Function("consumePendingEvents") {
      val context = appContext.reactContext ?: return@Function "[]"
      val prefs = context.getSharedPreferences(prefsName, android.content.Context.MODE_PRIVATE)
      val pending = prefs.getString("pending_events", "[]") ?: "[]"
      prefs.edit().putString("pending_events", "[]").apply()
      pending
    }
  }
}
