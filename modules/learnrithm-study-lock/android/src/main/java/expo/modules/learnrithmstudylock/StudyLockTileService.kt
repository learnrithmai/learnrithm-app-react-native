package expo.modules.learnrithmstudylock

import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

/**
 * Quick Settings tile "Start 10-min study": starts a 10 minute session and
 * opens the app on the Study lock screen, which adopts the running session.
 * If a session is already running the tile just opens the app.
 */
class StudyLockTileService : TileService() {
  override fun onStartListening() {
    super.onStartListening()
    val tile = qsTile ?: return
    val running = StudySession.active(this)?.get("expired") == false
    tile.state = if (running) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
    tile.label = if (running) "Studying" else getString(R.string.study_lock_tile_label)
    tile.updateTile()
  }

  override fun onClick() {
    super.onClick()
    val running = StudySession.active(this)?.get("expired") == false
    if (!running) {
      StudySession.start(
        this,
        "tile-${System.currentTimeMillis()}",
        TILE_MINUTES * 60_000L,
        "",
        useDnd = false,
        source = "tile"
      )
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startActivityAndCollapse(StudySession.openIntent(this))
    } else {
      @Suppress("DEPRECATION", "StartActivityAndCollapseDeprecated")
      startActivityAndCollapse(StudySession.launchIntent(this))
    }
  }

  companion object {
    const val TILE_MINUTES = 10L
  }
}
