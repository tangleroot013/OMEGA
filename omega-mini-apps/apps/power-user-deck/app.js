// Power User Deck — three artifacts, one quiet deck:
// (1) ObtainX export index (schemaVersion 2, 2026-12-14): 230 apps as
//     [name, id, sourceHost, installedVersion, latestVersion] tuples measured
//     from obtainx-export-2026-12-14T11-00-17…auto.json. Metadata only.
// (2) MCP-reset runbook (mcp-reset skill): diagnose -> dry-run -> apply ->
//     verify -> real-call test -> restart/escalate; fingerprints only.
// (3) InviZible Pro guide: threat-model module picker + verification checks.
// Offline, no permissions. Cleaner UI by design: hairlines, soft fills, one accent.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

export const APPS_RAW = [
["Android System Key Verifier","com.google.android.contactkeys","www.apkmirror.com","1.507.1037753875","1.507.1037753875"],["Find Hub","com.google.android.apps.adm","www.apkmirror.com","3.1.805-02","1.0.473.1"],["Authenticator","com.google.android.apps.authenticator2","www.apkmirror.com","7.2","7.2"],["Colota - GPS Location Tracker","com.Colota","f-droid.org","","1.12.1"],["Amaze","com.amaze.filemanager","www.apkmirror.com","3.11.5","3.11.5"],["Termux","com.termux","www.apkmirror.com","0.118.3","2026.10.09"],["Device Connect","net.dcnnt","f-droid.org","0.12.1","0.12.1"],["Aurora Store","com.aurora.store","www.apkmirror.com","4.8.4","4.8.5 beta"],["Acode","com.foxdebug.acode","www.apkmirror.com","1.13.5-nightly.7a667de beta","1.13.8-nightly.88d065c beta"],["Droid-ify","com.looker.droidify","www.apkmirror.com","0.7.8","0.7.8"],["Android System SafetyCore","com.google.android.safetycore","www.apkmirror.com","1.0.1033537642","1.0.1033537642"],["Amaze Utilities","com.amaze.fileutilities","www.apkmirror.com","1.94","1.94"],["Collabora Office","com.collabora.libreoffice","www.apkmirror.com","26.04.4.0","26.04.6.4"],["Authenticator","com.azure.authenticator","www.apkmirror.com","6.2611.7583","6.2611.7583"],["Breezy Weather","org.breezyweather","www.apkmirror.com","6.2.2","6.2.2"],["Aves","deckers.thibault.aves","www.apkmirror.com","1.15.14","1.15.14"],["Docs","com.google.android.apps.docs.editors.docs","www.apkmirror.com","1.26.493.02.90","1.26.493.05"],["F-Droid Basic","org.fdroid.basic","www.apkmirror.com","2.0.3","2.0.3"],["DNSNet","dev.clombardo.dnsnet","www.apkmirror.com","1.3.16","1.3.16"],["Flying Carpet","dev.spiegl.flyingcarpet","www.apkmirror.com","10.0.3","10.0.3"],["Emacs","org.gnu.emacs","www.apkmirror.com","31.1","31.1"],["sing-box","io.nekohasekai.sfa","www.apkmirror.com","1.14.9","1.14.9"],["Google One","com.google.android.apps.subscriptions.red","www.apkmirror.com","1.338.1033710907","1.338.1033710907"],["Google Pixel Watch","com.google.android.apps.wear.companion","www.apkmirror.com","5.1.0.1034376889","5.1.0.1034376889"],["Pile","es.pile","f-droid.org","1.2.11","1.2.11"],["F-Droid","org.fdroid.fdroid","www.apkmirror.com","2.0.3","2.0.3"],["Immich","app.alextran.immich","www.apkmirror.com","3.4.2","3.4.2"],["G-Droid","org.gdroid.gdroid","www.apkmirror.com","0.21.0","0.21.0"],["Jellyfin","org.jellyfin.mobile","www.apkmirror.com","2.7.3","2.7.3"],["DuckDuckGo","com.duckduckgo.mobile.android","www.apkmirror.com","5.307.0","5.305.0"],["Guardian","com.guardian","www.apkmirror.com","6.244.23684","6.244.23717"],["NetGuard","eu.faircode.netguard","www.apkmirror.com","2.337","2.337"],["Google Wallet","com.google.android.apps.walletnfcrel","www.apkmirror.com","26.49.1036668748","26.49.1036668748"],["JBL Headphones","jbl.stc.com","apkpure.com","","5.38.2"],["Neo Store","com.machiav3lli.fdroid","www.apkmirror.com","1.3.3","1.3.3"],["Rethink","com.celzero.bravedns","www.apkmirror.com","v0.5.8","v0.5.8 e211"],["Opera","com.opera.browser","www.apkmirror.com","102.3.5206.90530","104.4.5262.91890"],["Mullvad VPN","net.mullvad.mullvadvpn","www.apkmirror.com","2026.13","2026.13"],["Seal","com.junkfood.seal","www.apkmirror.com","1.13.1-(F-Droid)","1.13.1-(F-Droid)"],["Material Files","me.zhanghai.android.files","www.apkmirror.com","1.7.5","1.7.5"],["Image Toolbox","ru.tech.imageresizershrinker","www.apkmirror.com","4.3.0-beta03","4.2.0"],["Keep Notes","com.google.android.keep","www.apkmirror.com","5.26.491.00.90","5.26.471.02"],["Notebook","com.google.android.apps.labs.language.tailwind","www.apkmirror.com","1.70.7.1034260070","1.71.7.1042557306"],["Journal","com.google.android.apps.pixel.aurelius","www.apkmirror.com","2026.10.27.1007878601","2026.11.20.1029653631"],["OpenHub","com.thirtydegreesray.openhub","www.apkmirror.com","3.2.1","3.2.1"],["Nextcloud","com.nextcloud.client","www.apkmirror.com","35.1.0","35.1.0"],["Obtainium","dev.imranr.obtainium","www.apkmirror.com","1.7.5","1.7.5"],["TeraBox","com.dubox.drive","www.apkmirror.com","4.30.0","4.30.0"],["URLCheck","com.trianguloy.urlchecker","www.apkmirror.com","3.5","3.5"],["Tailscale","com.tailscale.ipn","www.apkmirror.com","1.106.5-t051131ddb-ga2299de8f","1.106.5-t051131ddb-ga2299de8f"],["Shadowsocks","com.github.shadowsocks","www.apkmirror.com","5.3.5-nightly","5.3.5-nightly"],["WiFiAnalyzer","com.vrem.wifianalyzer","www.apkmirror.com","3.3.1","3.3.1"],["Thunderbird","net.thunderbird.android","www.apkmirror.com","26.0","26.0"],["Save","net.opendasharchive.openarchive.release","www.apkmirror.com","4.0.4","4.0.5"],["Unexpected Keyboard","juloo.keyboard2","www.apkmirror.com","2.2.1","2.1.0"],["Translate","com.google.android.apps.translate","www.apkmirror.com","10.47.83.1035954505.3-release","10.47.83.1035954505.3-release"],["Activity Trace","com.activitytrace","f-droid.org","","0.11.0"],["Wawa","com.wawa.android.appv2","www.apkmirror.com","26.3.0","26.4.0"],["AirPlay Server","io.github.jqssun.airplay","f-droid.org","","0.0.36"],["Tor Browser","org.torproject.torbrowser","www.apkmirror.com","16.0.4 (153.9.0esr)","16.0.3 (153.8.0esr)"],["Reddit","com.reddit.frontpage","www.apkmirror.com","2026.40.0","2026.50.0"],["WG Tunnel","com.zaneschepke.wireguardautotunnel","www.apkmirror.com","5.12.0","5.13.0"],["AirheadWaves","space.ring0.airheadwaves","f-droid.org","2.0","2.0"],["Arcade","com.arthur.arcade","f-droid.org","","1.3"],["AliasVault","net.aliasvault.app","f-droid.org","0.32.0","0.32.0"],["BlockAds","app.pwhs.blockads","f-droid.org","7.2.2","7.2.2"],["APK Explorer & Editor","com.apk.editor","f-droid.org","v0.36","v0.36"],["Anx Reader","com.anxcye.anx_reader","f-droid.org","1.14.0","1.14.0"],["Archiv","com.armanmaurya.archiv","f-droid.org","","0.2.0"],["AppListBackup","org.androidlabs.applistbackup","f-droid.org","2.0.3","2.0.3"],["App List","net.stargw.applist","f-droid.org","17","17"],["Canta","io.github.samolego.canta","f-droid.org","4.1.0","3.2.2"],["Amarok","deltazero.amarok.foss","f-droid.org","0.10.1","0.9.3"],["CleanShare","eu.hxreborn.cleanshare","f-droid.org","3.4.0","3.4.0"],["BasicSync","com.chiller3.basicsync","f-droid.org","","3.21"],["Autu Mandu","org.juanro.autumandu","f-droid.org","6.1.0","6.1.0"],["Activity Manager","com.activitymanager","f-droid.org","","5.5.5"],
["BLE Radar","f.cking.software","f-droid.org","","0.32.1-beta"],["De1984","io.github.dorumrr.de1984","f-droid.org","","2.8.5"],["crocson","com.github.abakum.crocson","f-droid.org","","1.11.77"],["ExifEraser","com.none.tom.exiferaser","apkpure.net","6.5.1","6.4.2"],["Diktafon","cz.mod42.diktafon","f-droid.org","","1.0.9"],["Coppelia","com.matelsky.coppelia","f-droid.org","0.1.2","0.1.2"],["Geotag video camera","org.app.geotagvideocamera","f-droid.org","","2.5.5"],["disky","de.felixnuesse.disky","f-droid.org","","2.2.0"],["Capy Reader","com.capyreader.app","f-droid.org","","2026.11.1217"],["ELM327 Emulator","com.github.autodiag2.elm327emu","f-droid.org","33","33"],["Drill Press Assistant","fr.mgth.drillpress","f-droid.org","","0.1.0"],["FixupXer - URL Enhancer","com.fixupxer","f-droid.org","2.11.4","2.11.4"],["File Navigator","com.w2sv.filenavigator","f-droid.org","0.3.6","0.3.6"],["Ente Locker","io.ente.locker.fdroid","f-droid.org","1.0.13","1.0.13"],["FoxAppMemo","com.rtneg.foxappmemo","f-droid.org","1.2.2","1.2.2"],["Findroid","dev.jdtech.jellyfin","f-droid.org","","1.1.0"],["FilePipe","dev.bikram.filepipe.gh","f-droid.org","","3.13.0"],["FeedTV","org.juanro.feedtv","f-droid.org","4.0.3","4.0.3"],["Haven","io.github.kennethchoinfosec.haven","f-droid.org","0.1.5","0.1.5"],["Jargon","com.hackerapps.jargon","f-droid.org","1.2.0","1.2.0"],["Geto","com.android.geto","f-droid.org","1.17.3","1.17.3"],["Hammer","com.darkrockstudios.apps.hammer.android","f-droid.org","","3.12.1"],["Hail","com.aistra.hail","f-droid.org","","1.11.0"],["i2pd","org.purplei2p.i2pd","f-droid.org","3.0.0","3.0.0"],["NeoStumbler","xyz.malkki.neostumbler.fdroid","f-droid.org","","2.4.3"],["Loophole","com.shubhang.loophole","f-droid.org","1.1.0","1.1.0"],["Network Survey","com.craxiom.networksurvey","f-droid.org","","2.1"],["GitSync","com.viscouspot.gitsync","f-droid.org","","1.8.66"],["ImmichUploader","com.exner.tools.immichuploader","f-droid.org","","3.2.1"],["InviZible Pro","pan.alexander.tordnscrypt.stable","f-droid.org","7.6.0","7.6.0"],["LibreCuts","com.tharunbirla.librecuts","f-droid.org","1.0-beta7","1.0-beta7"],["LaBLEr","io.github.toolicious.labler","f-droid.org","1.4.0","1.4.0"],["Link Clear","app.linkclear","f-droid.org","1.0.3","1.0.3"],["JekyllEx","xyz.jekyllex","f-droid.org","","v0.2.6"],["DuckDuckGo","com.duckduckgo.mobile.android","f-droid.org","5.307.0","5.305.0"],["Permission Manager X","com.mirfatif.permissionmanagerx","f-droid.org","v1.30-foss","v1.30-foss"],["Quotes.app","com.shalenmathew.quotesapp","f-droid.org","6.2","6.2"],["One Player","com.googol.android.apps.oneplayer","apkpure.net","1.8.0-foss","1.7.7"],["Noise Timer","com.chmouel.noisetimer","f-droid.org","1.0.2","1.0.2"],["Simple Notes","dev.dettmer.simplenotes","f-droid.org","2.25.0","2.25.0"],["OMN-Go","net.basov.omngo.fdroid","f-droid.org","26.11.16-fdroid","26.11.16-fdroid"],["RPG NPC Generator","me.kerooker.rpgcharactergenerator","f-droid.org","5.12.0","5.12.0"],["Pictionary Generator","red.pictionary_generator","f-droid.org","1.1.8","1.1.8"],["QuickTiles","com.asdoi.quicktiles","f-droid.org","1.8","1.8"],["Squircle CE","com.blacksquircle.ui","f-droid.org","2025.1.3","2025.1.3"],["Orion Viewer","universe.constellation.orion.viewer","f-droid.org","","0.97.7"],["Read Later","io.github.sak.read.it.later","apkpure.net","0.1.104","0.1.104"],["Simple Text Editor","com.maxistar.textpad","f-droid.org","1.31.4","1.31.4"],["TV Remote","com.porter.tvremote","f-droid.org","","1.7"],["Stud Finder","org.bitanon.studfinder","f-droid.org","2.0.2","2.0.2"],["Taiga Mobile","com.grappim.taigamobile.fdroid","f-droid.org","2.2.3","2.2.3"],["URL Cleaner","com.svenjacobs.app.leon","f-droid.org","75","75"],["Turtle","com.amrdeveloper.turtle","f-droid.org","2.0.14","2.0.14"],["Agora","com.newoether.agora","f-droid.org","","2.2.0"],["SuperX","com.myAllVideoBrowser","f-droid.org","","0.9.1.1"],["Universal Installer","app.pwhs.universalinstaller","f-droid.org","2.1.0","2.1.0"],["Voxscribe","org.y20k.voxscribe","f-droid.org","1.0.5","1.0.5"],["UpgradeAll","net.xzos.upgradeall","f-droid.org","0.13-beta.4","0.13-beta.4"],["Capital One","com.konylabs.capitalone","apkpure.com","6.58.17","6.58.17"],["Épione","com.epione.app","f-droid.org","1.11.0","1.11.0"],["Citi Mobile","com.citi.citimobile","www.apkmirror.com","9.101.0","9.101.0"],["Bitwarden","com.x8bit.bitwarden","apkpure.com","2026.11.1","2026.11.1"],["AnkiDroid","com.ichi2.anki","f-droid.org","","2.25.3"],["YtReader","com.deedeedev.ytreader","f-droid.org","","0.8.7"],["Block Drop","com.blockdrop.game","f-droid.org","1.0.82","1.0.82"],["Battery Monitor","codes.swistak.batterymonitor","f-droid.org","2.1.2","2.1.2"],["DozeOff","com.covertwogames.dozeoff.foss","f-droid.org","","3.0"],["Maskan","app.maskan.chat","f-droid.org","2.7.1","2.7.1"],["NicotinD","ar.kevinroberts.nicotind.tv","f-droid.org","0.8.147","0.8.147"],["News Provider","m.co.rh.id.a_news_provider","f-droid.org","2.5.0","2.5.0"],["People First","com.digitalinsight.cma.fiid01615","apkpure.com","2026.07.4","2025.10.1"],["MyHackerspace","io.spaceapi.community.myhackerspace","f-droid.org","2.3.1","2.3.1"],["Notifications Recovery","com.alftendev.notlistener","apkpure.net","","2.7.5"],["Homelab","com.homelab.app","f-droid.org","1.6.7","1.6.7"],["Hacki","com.jiaqifeng.hacki","f-droid.org","3.8.2","3.8.2"],["GitHub","com.github.android","apkpure.com","1.288.0","1.288.0"],["Exclave","com.github.dyhkwong.sagernet","f-droid.org","0.17.81","0.17.81"],
["Orbot","org.torproject.android","www.apkmirror.com","17.9.9-RC-2-tor-0.4.9.18.1","17.9.9"],["Costco","com.costco.app.android","www.apkmirror.com","26.11.1","26.11.1"],["NPM Mobile","io.github.revocx35.npmmobile","f-droid.org","1.0.3","1.0.3"],["Save Locally","com.mateusrodcosta.apps.share2storage","f-droid.org","2.2.0","2.1.2a"],["Slooop","io.dashchan2","f-droid.org","3.2.98","3.2.98"],["Sshd4a","com.hardbacknutter.sshd","f-droid.org","1.14.0","1.14.0"],["Practice Suite","com.berkersen.practicesuite","f-droid.org","","2.2.0"],["Shizuku","moe.shizuku.privileged.api","apkpure.com","14.6.6","13.6.0.r1091.b844bc49"],["TailSocks","io.github.bropines.tailscaled","f-droid.org","6.8.5","6.7.1"],["IzzyOnDroid","in.sunilpaulmathew.izzyondroid","f-droid.org","v0.14","v0.14"],["Screenshot Assistant","de.paradox.screenshotassistant","f-droid.org","","v26.11.9"],["Tether","com.tplink.tether","apkpure.com","","4.16.66"],["VLC","org.videolan.vlc","f-droid.org","3.7.2","3.7.2"],["ShizuStore","me.timschneeberger.shizustore","shizustore.com","1.5.2","sha256:1024:a48d1f9887f2735f7d64adf72b67bb304d8406cff263bceb617ea020d76fef12"],["AppVerifier BG","com.roundsalmon4.appverifier","f-droid.org","0.9.0","0.9.0"],["SR Monitor","com.sysreadoutmonitor.app","f-droid.org","0.2.0","0.2.0"],["Termux: Codes & Guides","coded.toolbox.termuxtutorial","apkpure.com","","1.1.7"],["Tapo","com.tplink.iot","apkpure.com","","3.23.114"],["Gitalchemy","com.thomas.pedot.gitlalchemy","f-droid.org","1.10.1","1.10.1"],["Librera FD","com.foobnix.pro.pdf.reader","f-droid.org","10.2.31-fdroid","10.2.31-fdroid"],["LabNex","com.labnex.app","f-droid.org","9.0.0","9.0.0"],["FUTO Notes","com.futo.notes","apkpure.net","","2.0.6"],["Globalsend","com.peer.topeer.global_send","f-droid.org","0.2.10","0.2.10"],["NextDNS Manager","com.doubleangels.nextdnsmanagement","f-droid.org","5.5.25","5.5.25"],["Morphe","app.morphe.manager","github.com","2.12.0-dev.1","v2.11.0"],["Harmonic","com.simon.harmonichackernews","apkpure.net","","3.1.2"],["MESH","com.barghest.mesh","f-droid.org","1.0.3-beta","1.0.3-beta"],["Freies Radio","de.radiozeit.freiesradio.fdroid","f-droid.org","1.0.4","1.0.4"],["Remember My Sort","eu.hxreborn.remembermysort","f-droid.org","3.1.0","3.1.0"],["Gitling","com.maneeshacooray.gitling","f-droid.org","1.0.67","1.0.67"],["NoMoreBackground","com.adilhanney.no_more_background","f-droid.org","2.8.2","2.8.2"],["Nextcloud Dev","com.nextcloud.android.beta","f-droid.org","","20261130"],["IPTVMine Pro","com.samyak.iptvminepro","f-droid.org","","1.0.9"],["GitNex","org.mian.gitnex","f-droid.org","15.1.0","15.1.0"],["Permissions Summary","com.simpol.permissionssummary","f-droid.org","1.3.0","1.3.0"],["Openlib","com.app.openlib","f-droid.org","1.0.11",""],["RemotePhone","com.remotephone","f-droid.org","2.3.1","2.3.1"],["PDF","com.vayunmathur.pdf","f-droid.org","v2.6.11b","v2.6.11b"],["Running Services Monitor","me.biplobsd.rsm","f-droid.org","1.0.27","1.0.27"],["SoundRemote","io.github.soundremote","f-droid.org","0.6.0","0.6.0"],["Share 2 Archive Today","org.gnosco.share2archivetoday","f-droid.org","6.1","6.1"],["StyncyNotes","org.grating.styncynotes","f-droid.org","1.3","1.3"],["Stims","acidburn.stims","f-droid.org","1.5","1.5"],["ArrowLoop","arrowloop.halleluja.design","f-droid.org","","3.1.6"],["ScanBridge","io.github.chrisimx.scanbridge","f-droid.org","2.1.4","2.1.4"],["Sudoku","com.likhithpraveenk.sudoku","f-droid.org","1.2.0","1.2.0"],["Tideo Auto Brightness","com.tideo.autobrightness","f-droid.org","1.16.0","1.16.0"],["WiFi Widget","com.w2sv.wifiwidget","f-droid.org","1.9.0","1.9.0"],["Fulguris Web Browser","net.slions.fulguris.full.fdroid","f-droid.org","","2.1.1"],["Elite Memo Pro","com.deepanjanxyz.notepad","f-droid.org","","1.0.33"],["Clean Your TV","tv.cleanyour.app","f-droid.org","0.4.8","0.4.8"],["Cobalt","com.hanan_bhatti.cobalt","f-droid.org","","2.3.0"],["Blazify","com.blazify.music","f-droid.org","9.20.0","9.20.0"],["duckAssist","org.duckassist.app","f-droid.org","","0.4.7"],["EXIF Remove","si.jakobkreft.exifremove","f-droid.org","1.4.0","1.4.0"],["Daily You","com.demizo.daily_you","f-droid.org","","3.11.1"],["BLACKBOX","com.blackbox.app","f-droid.org","","2.1.0"],["Horus","com.scariflabs.horus","f-droid.org","","1.2.2"],["HeliBoard","helium314.keyboard","f-droid.org","","4.2"],["Find my IP","com.maksimowiczm.findmyip","f-droid.org","4.1.2","4.1.2"],["Forkray","io.github.acidefluorhydrique.v2rayng","f-droid.org","2.4.5","2.4.5"],["Nexpill","com.superdavelab.nexpill","f-droid.org","","0.10.0"],["JellyWatch Player","com.jellywatch.tv","apkpure.com","","1.0.REV-1130"],["Quote Unquote","com.github.jameshnsears.quoteunquote","f-droid.org","4.58.0-fdroid","4.58.0-fdroid"],["anyapk","com.anyapk.installer","github.com","0.0.16","v0.0.16"],["OpenAssistant","com.vayunmathur.openassistant","f-droid.org","","v2.6.11b"],["Voice","com.google.android.apps.googlevoice","apkpure.com","2026.11.29.1032004533","2026.11.29.1032004533"],["Oxu","io.github.Prestgg.oxu","f-droid.org","","1.1.1"],["Rufin","app.rufin.rufin","f-droid.org","0.21.0","0.21.0"],["Phylum","cloud.phylum.drive","f-droid.org","","0.11.2"],["PlaneTxt","fr.rvier.planetxt","f-droid.org","","2.3.0"],["Network Scanner","com.networkscanner.app","f-droid.org","1.1.12","1.1.12"],["Proton Mail","ch.protonmail.android","apkpure.com","7.12.14","7.12.14"],["SystemUI Tuner","com.zacharee1.systemuituner","apkpure.com","362","362"],["Web2PDF","org.dyndns.warenix.web2pdf","f-droid.org","","2.13.3"],["Sublaky","org.sublaky.player","f-droid.org","","1.2.0"]
];
export const APPS = APPS_RAW.map(([name, id, host, inst, latest]) => ({ name, id, host, inst, latest }));

export function isOutdated(a) {
  return !!(a && a.inst && a.latest && a.inst !== a.latest);
}
export function isNotInstalled(a) { return !a || !a.inst; }
export function hostCounts(apps) {
  const m = new Map();
  for (const a of apps || []) m.set(a.host || '(none)', (m.get(a.host || '(none)') || 0) + 1);
  return [...m.entries()].map(([host, count]) => ({ host, count })).sort((x, y) => y.count - x.count || x.host.localeCompare(y.host));
}
export function duplicateIds(apps) {
  const m = new Map();
  for (const a of apps || []) {
    if (!a.id) continue;
    if (!m.has(a.id)) m.set(a.id, []);
    m.get(a.id).push(a);
  }
  return [...m.entries()].filter(([, list]) => list.length > 1).map(([id, list]) => ({ id, count: list.length, apps: list }));
}
export function libraryStats(apps) {
  const list = apps || [];
  return {
    total: list.length,
    outdated: list.filter(isOutdated).length,
    notInstalled: list.filter(isNotInstalled).length,
    dupeIds: duplicateIds(list).length,
    hosts: hostCounts(list),
  };
}
export function searchLibrary(apps, query, filter) {
  const q = String(query ?? '').trim().toLowerCase();
  const dupes = new Set(duplicateIds(apps).map(d => d.id));
  return (apps || []).filter(a => {
    if (filter === 'outdated' && !isOutdated(a)) return false;
    if (filter === 'notinstalled' && !isNotInstalled(a)) return false;
    if (filter === 'duplicates' && !dupes.has(a.id)) return false;
    if (filter === 'apkpure' && !String(a.host || '').startsWith('apkpure')) return false;
    if (filter && filter !== 'all' && filter !== 'outdated' && filter !== 'notinstalled' && filter !== 'duplicates' && filter !== 'apkpure' && a.host !== filter) return false;
    if (!q) return true;
    return (a.name + ' ' + a.id + ' ' + a.host).toLowerCase().includes(q);
  });
}

export const RUNBOOK_STEPS = [
  { id: 'diagnose', tool: 'mcp_diagnose', title: 'Diagnose (read-only)', desc: 'Compares every localhost X-Device-Id header in both bridge configs against the device TOKEN. Expect \u201cstale-credential\u201d or \u201chealthy\u201d. Fingerprints only — never secret values.' },
  { id: 'dryrun', tool: 'mcp_reset_apply (dry_run: true)', title: 'Preview the rewrite', desc: 'Shows how many headers would change in each file and the planned backup folder. No writes.' },
  { id: 'apply', tool: 'mcp_reset_apply', title: 'Back up, then rewrite stale headers', desc: 'Backs up both configs to ~/backups/mcp-reset-<timestamp>/ first, rewrites only stale 127.0.0.1 headers, re-reads and verifies. Remotes untouched; healthy = verified no-op.' },
  { id: 'verify', tool: 'mcp_reset_verify', title: 'Verify zero stale servers', desc: 'Confirm verdict \u201cverified\u201d before testing anything live.' },
  { id: 'testcall', tool: 'notes_list / language_list / miniapp_list', title: 'Test one real MCP call', desc: 'The config watcher normally reconnects servers within seconds — no restart required.' },
  { id: 'restart', tool: 'opencode service restart (last resort)', title: 'Restart only if the call still fails', desc: 'Expect one interruption/resume. If it still fails, escalate: user reconnects in /mcps (interactive sign-in is user-only), then re-diagnose fresh.' },
];
export function runbookProgress(steps, checks) {
  const total = (steps || []).length;
  const done = (steps || []).filter(s => checks && checks[s.id]).length;
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}

export const THREAT_GOALS = [
  { id: 'dns', label: 'Encrypt DNS / stop DNS leaks', needed: ['DNSCrypt'], notNeeded: ['Tor', 'Purple I2P'], note: 'DNSCrypt protects DNS integrity/privacy; it does not hide your IP.' },
  { id: 'anon-apps', label: 'Anonymize ordinary app traffic', needed: ['Tor'], notNeeded: ['Purple I2P'], note: 'Exit nodes see destination traffic; the final hop is not encrypted by Tor.' },
  { id: 'i2p-services', label: 'Reach or host I2P services', needed: ['Purple I2P'], notNeeded: ['Tor'], note: 'Check the router console says Network: OK before testing hidden services.' },
  { id: 'censorship', label: 'Evade DPI / censorship', needed: ['Tor + bridges (obfs4 / meek / snowflake)'], notNeeded: ['Purple I2P'], note: 'obfs4 is usually most reliable on mobile; meek is slower and more conspicuous.' },
];
export function recommendModules(goalId) {
  return THREAT_GOALS.find(g => g.id === goalId) || THREAT_GOALS[0];
}
export const INV_CHECKS = [
  { id: 'tor', label: 'Tor check — check.torproject.org says you are using Tor' },
  { id: 'ipleak', label: 'IP leak test — exit is expected, not your ISP' },
  { id: 'dnsleak', label: 'DNS leak test — chosen resolvers, not the carrier\u2019s' },
  { id: 'i2p', label: 'I2P router console reports Network: OK' },
  { id: 'mode', label: 'Only the intended app owns the Android VPN slot' },
];

// ---------------------------------------------------------------- DOM wiring
function el(id) { return document.getElementById(id); }
function toast(msg) { if (AG?.ui?.toast) AG.ui.toast(msg); else console.log('toast:', msg); }
async function copyText(text, what = 'Copied') {
  try {
    if (AG?.device?.copy) await AG.device.copy(text);
    else if (navigator.clipboard) await navigator.clipboard.writeText(text);
    else throw new Error('copy unavailable');
    AG?.device?.haptic?.('success');
    toast(what);
  } catch (e) {
    console.error('copy failed', e);
    toast('Copy failed — long-press the text to select it manually');
  }
}
function badge(text, cls) {
  const b = document.createElement('span');
  b.className = 'ag-badge ' + (cls || 'badge-soft');
  b.textContent = text;
  return b;
}

function init() {
  let mcpChecks = storage.get('pdMcpChecks', {}) || {};
  let invChecks = storage.get('pdInvChecks', {}) || {};
  let selectedApp = null;
  let currentTab = 'library';
  const RENDER_CAP = 150;

  function renderStats() {
    const s = libraryStats(APPS);
    el('statApps').textContent = s.total;
    el('statOutdated').textContent = s.outdated;
    el('statNotInst').textContent = s.notInstalled;
    el('statDupes').textContent = s.dupeIds;
    el('hostStats').textContent = 'sources: ' + s.hosts.map(h => `${h.host} ×${h.count}`).join(' · ');
  }

  function renderLibrary() {
    const found = searchLibrary(APPS, el('libSearch').value, el('libFilter').value);
    const wrap = el('libList');
    wrap.innerHTML = '';
    el('libStats').textContent = `Showing ${Math.min(found.length, RENDER_CAP)} of ${found.length} matching (narrow the search to see the rest).`;
    for (const a of found.slice(0, RENDER_CAP)) {
      const row = document.createElement('div'); row.className = 'lib-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = a.name;
      const sub = document.createElement('span'); sub.className = 'sub';
      sub.textContent = a.id + ' · ' + a.host + (a.inst ? ` · installed ${a.inst}` : ' · not installed');
      txt.append(nm, sub);
      row.appendChild(txt);
      if (isOutdated(a)) row.appendChild(badge('OUTDATED', 'badge-warn'));
      row.addEventListener('click', () => selectApp(a));
      wrap.appendChild(row);
    }
    el('libEmpty').hidden = found.length > 0;
  }

  function selectApp(a) {
    selectedApp = a;
    const dup = duplicateIds(APPS).find(d => d.id === a.id);
    el('appDetailCard').hidden = false;
    el('appDetail').textContent =
      `name = ${a.name}\npackage = ${a.id}\nsource = ${a.host}\n` +
      `installed = ${a.inst || '(not installed in export)'}\nlatest = ${a.latest || '(unknown)'}\n` +
      `status = ${isOutdated(a) ? `OUTDATED: ${a.inst} -> ${a.latest}` : a.inst ? 'up to date (in export)' : 'not installed'}` +
      (dup ? `\nduplicates = ${dup.count} entries share this package id (sources: ${dup.apps.map(x => x.host).join(', ')})` : '');
    el('appDetailCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    AG?.device?.haptic?.('selection');
  }
  el('copyIdBtn').addEventListener('click', () => { if (selectedApp) copyText(selectedApp.id, 'Package id copied'); });
  el('libSearch').addEventListener('input', renderLibrary);
  el('libFilter').addEventListener('change', renderLibrary);

  function renderRunbook() {
    const prog = runbookProgress(RUNBOOK_STEPS, mcpChecks);
    el('mcpStat').textContent = `${prog.done}/${prog.total}`;
    el('mcpBar').style.width = prog.pct + '%';
    const wrap = el('mcpSteps');
    wrap.innerHTML = '';
    RUNBOOK_STEPS.forEach((s, i) => {
      const row = document.createElement('label'); row.className = 'step-row';
      const box = document.createElement('input');
      box.type = 'checkbox'; box.checked = !!mcpChecks[s.id];
      box.addEventListener('change', () => {
        mcpChecks[s.id] = box.checked;
        storage.set('pdMcpChecks', mcpChecks);
        renderRunbook();
        if (box.checked) AG?.device?.haptic?.('success');
      });
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = `${i + 1}. ${s.title}`;
      const tool = document.createElement('span');
      tool.append(document.createElement('br'));
      const tc = document.createElement('span'); tc.className = 'tool'; tc.textContent = s.tool;
      tool.appendChild(tc);
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = s.desc;
      txt.append(strong, tool, sub);
      row.append(box, txt);
      wrap.appendChild(row);
    });
    el('mcpMsg').textContent = prog.done === prog.total && prog.total > 0 ? '🎉 Runbook complete — servers healthy and verified.' : '';
  }
  el('mcpResetBtn').addEventListener('click', () => {
    mcpChecks = {};
    storage.set('pdMcpChecks', mcpChecks);
    renderRunbook();
    toast('Runbook reset');
  });

  function renderRecommend() {
    const g = recommendModules(el('invGoal').value);
    el('invRecommend').textContent =
      `goal = ${g.label}\nneeded = ${g.needed.join(' + ')}\nnot needed = ${g.notNeeded.join(', ')}\nnote = ${g.note}`;
  }
  el('invGoal').addEventListener('change', renderRecommend);

  function renderInvChecks() {
    const wrap = el('invChecks');
    wrap.innerHTML = '';
    for (const c of INV_CHECKS) {
      const row = document.createElement('label'); row.className = 'invcheck-row';
      const box = document.createElement('input');
      box.type = 'checkbox'; box.checked = !!invChecks[c.id];
      box.addEventListener('change', () => {
        invChecks[c.id] = box.checked;
        storage.set('pdInvChecks', invChecks);
        if (box.checked) AG?.device?.haptic?.('success');
      });
      const txt = document.createElement('span'); txt.className = 'txt'; txt.textContent = c.label;
      row.append(box, txt);
      wrap.appendChild(row);
    }
  }
  el('invResetBtn').addEventListener('click', () => {
    invChecks = {};
    storage.set('pdInvChecks', invChecks);
    renderInvChecks();
    toast('Verification checks reset');
  });

  function showTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-panel').forEach(pn => { pn.hidden = pn.id !== `tab-${tab}`; });
    document.querySelectorAll('.ag-navbar-item').forEach(b => {
      const active = b.dataset.tab === tab;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });
    window.scrollTo({ top: 0 });
  }
  document.querySelectorAll('.ag-navbar-item').forEach(b =>
    b.addEventListener('click', () => { showTab(b.dataset.tab); AG?.device?.haptic?.('selection'); }));
  if (AG?.onBack) {
    AG.onBack(() => {
      if (currentTab !== 'library') { showTab('library'); return true; }
      return false;
    });
  }

  globalThis.__powerUserDeck = {
    APPS, isOutdated, isNotInstalled, hostCounts, duplicateIds, libraryStats,
    searchLibrary, RUNBOOK_STEPS, runbookProgress, THREAT_GOALS, recommendModules, INV_CHECKS,
    state: () => ({ apps: APPS.length, outdated: libraryStats(APPS).outdated, mcpDone: runbookProgress(RUNBOOK_STEPS, mcpChecks).done }),
  };

  renderStats();
  renderLibrary();
  renderRunbook();
  renderRecommend();
  renderInvChecks();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
