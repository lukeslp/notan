package com.playnotan.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.webkit.JavascriptInterface;

/**
 * More games opens an installed game or its download page. Package visibility is
 * declared in the manifest. No requests are made when opening the picker.
 */
final class OtherGames {
    static final String OWN = "notan";
    private static final String DOWNLOADS = "https://lukesteuber.com/downloads/apps/";

    /** Slug, name, then every package the game may be installed under. */
    private static final String[][] ALL = {
        {"slant", "Slant", "com.oneimpossiblethingatatime.slant"},
        {"notan", "Notan", "com.playnotan.app"},
        {"hexsweeper", "Hexsweeper", "app.hexodus.ios", "app.hexodus.hexsweeper"},
        {"weaves", "Weaves", "com.oneimpossiblethingatatime.weaves"},
        {"akari", "Akari", "com.oneimpossiblethingatatime.akari"},
        {"towers", "Towers", "com.oneimpossiblethingatatime.towers"},
        {"cast", "Cast", "com.oneimpossiblethingatatime.cast"},
        {"bridges", "Bridges", "com.oneimpossiblethingatatime.bridges"},
        {"galaxies", "Galaxies", "com.oneimpossiblethingatatime.galaxies"},
        {"fold", "Folding", "com.oneimpossiblethingatatime.fold"},
    };

    // A compact picker keeps all nine app shortcuts available in small windows.
    private static final String SCRIPT_BODY =
        "var games=GAMES;" +
        "var panel=document.createElement('dialog');panel.className='sheet';" +
        "panel.setAttribute('aria-label','More games');" +
        "var list=document.createElement('div');list.className='sheet-body';panel.append(list);" +
        "var close=document.createElement('button');close.textContent='Close';close.style.minHeight='44px';" +
        "close.onclick=function(){panel.close();};list.append(close);" +
        "games.forEach(function(g){var a=document.createElement('a');a.href=g.page;a.textContent=g.name;" +
        "a.style.cssText='display:flex;align-items:center;color:inherit;min-height:44px;font-weight:700';" +
        "a.addEventListener('click',function(e){e.preventDefault();MoreGames.open(g.slug);});list.append(a);});" +
        "document.body.append(panel);" +
        "document.querySelectorAll('.game-links .games-home').forEach(function(home){" +
        "var a=document.createElement('a');a.href='#more-games';a.className='games-home';a.textContent='More games';" +
        "a.setAttribute('role','button');a.setAttribute('aria-haspopup','dialog');" +
        "a.onclick=function(e){e.preventDefault();panel.showModal();};home.replaceWith(a);});";

    private OtherGames() {}

    /** The script MainActivity runs on its own page once the page has loaded. */
    static String script() {
        StringBuilder games = new StringBuilder("[");
        for (String[] g : ALL) {
            if (g[0].equals(OWN)) continue;
            if (games.length() > 1) games.append(',');
            games.append("{slug:'").append(g[0]).append("',name:'").append(g[1])
                .append("',page:'").append(DOWNLOADS).append(g[0]).append("/'}");
        }
        games.append(']');
        return "(function(){if(window.__moreGames||!window.MoreGames)return;window.__moreGames=1;"
            + SCRIPT_BODY.replace("GAMES", games) + "})()";
    }

    /** The page's way in: only the games listed above, by slug. */
    static final class Bridge {
        private final Activity activity;

        Bridge(Activity activity) {
            this.activity = activity;
        }

        @JavascriptInterface
        public void open(String slug) {
            for (String[] game : ALL) {
                if (game[0].equals(slug) && !game[0].equals(OWN)) {
                    activity.runOnUiThread(() -> launch(activity, game));
                    return;
                }
            }
        }
    }

    private static void launch(Activity activity, String[] game) {
        if (activity.isFinishing() || activity.isDestroyed()) return;
        PackageManager pm = activity.getPackageManager();
        for (int i = 2; i < game.length; i++) {
            Intent open = pm.getLaunchIntentForPackage(game[i]);
            if (open == null) continue;
            try {
                activity.startActivity(open);
                return;
            } catch (ActivityNotFoundException ignored) {
                // Listed but not launchable: try the next package, then the download page.
            }
        }
        Intent page = new Intent(Intent.ACTION_VIEW, Uri.parse(DOWNLOADS + game[0] + "/"))
            .addCategory(Intent.CATEGORY_BROWSABLE);
        try {
            activity.startActivity(page);
        } catch (ActivityNotFoundException ignored) {
            // No browser at all; nothing more to do.
        }
    }
}
