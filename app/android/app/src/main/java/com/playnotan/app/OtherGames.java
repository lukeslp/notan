package com.playnotan.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.webkit.JavascriptInterface;

/**
 * More games. The page's "All games" link goes to the web index; in the app it becomes links to
 * my other games, as the iOS app does. A tap opens the game if it is installed, and its download
 * page if not: none of these games is public on Google Play yet. When one is, its Play listing can
 * take the download page's place here. The packages are listed under {@code <queries>} in the
 * manifest, which Android 11 and later need before they say whether an app is installed.
 * Nothing is fetched: the links are only followed when the player taps one.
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

    // Swaps the "All games" link in the Settings and How to play footers for the More games links
    // (and adds them to a nav.menu-links bar, where a game has one). Run once per page.
    private static final String SCRIPT_BODY =
        "var games=GAMES;" +
        "function links(){var box=document.createElement('span');box.append('More games: ');" +
        "games.forEach(function(g,i){var a=document.createElement('a');a.href=g.page;a.textContent=g.name;" +
        "a.addEventListener('click',function(e){e.preventDefault();MoreGames.open(g.slug);});" +
        "if(i)box.append(', ');box.append(a);});return box;}" +
        "document.querySelectorAll('.sheet-foot a').forEach(function(a){" +
        "if(a.textContent.trim()==='All games')a.replaceWith(links());});" +
        "document.querySelectorAll('nav.menu-links').forEach(function(nav){" +
        "var sep=document.createElement('span');sep.className='menu-links-sep';" +
        "sep.setAttribute('aria-hidden','true');sep.textContent='\u00B7';nav.prepend(links(),sep);});";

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
