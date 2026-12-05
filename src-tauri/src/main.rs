#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    webview::PageLoadEvent,
    AppHandle, Emitter, Manager, Theme, WebviewUrl, WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_deep_link::DeepLinkExt;

fn restore_main_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
    }
}

fn dispatch_deep_link(app: &AppHandle, raw_url: &str) {
    let trimmed = raw_url.trim();
    if trimmed.is_empty() {
        return;
    }
    restore_main_window(app);
    if let Some(win) = app.get_webview_window("main") {
        if let Ok(quoted) = serde_json::to_string(trimmed) {
            let js = format!(
                "(function txRetry(n){{if(window.TournyxShell&&window.TournyxShell.handleDeepLink){{window.TournyxShell.handleDeepLink({0});}}else if(n>0){{setTimeout(function(){{txRetry(n-1);}},150);}}}})(35);",
                quoted
            );
            let _ = win.eval(&js);
        }
    }
}

fn close_overlay_if_open(app: &AppHandle) {
    if let Some(hud) = app.get_webview_window("tx-hud-overlay") {
        let _ = hud.close();
    }
}

#[tauri::command]
fn tx_open_game_overlay(
    app: AppHandle,
    header: String,
    directive: String,
    quest: String,
    urgent: bool,
) -> Result<bool, String> {
    let payload = serde_json::json!({
        "header": header,
        "directive": directive,
        "quest": quest,
        "urgent": urgent
    });

    if let Some(existing) = app.get_webview_window("tx-hud-overlay") {
        let _ = existing.show();
        let _ = existing.set_ignore_cursor_events(true);
        let _ = existing.emit("tx-overlay-update", payload);
        return Ok(true);
    }

    let win = WebviewWindowBuilder::new(
        &app,
        "tx-hud-overlay",
        WebviewUrl::App("overlay-hud.html".into()),
    )
    .title("Tournyx Architect HUD")
    .inner_size(340.0, 128.0)
    .position(18.0, 18.0)
    .transparent(true)
    .decorations(false)
    .always_on_top(true)
    .skip_taskbar(true)
    .resizable(false)
    .shadow(false)
    .focused(false)
    .build()
    .map_err(|e| e.to_string())?;

    // 100% click-through & zero-injection (safe for Valorant, BGMI, CODM & Free Fire)
    let _ = win.set_ignore_cursor_events(true);
    let _ = win.emit("tx-overlay-update", payload);
    Ok(true)
}

#[tauri::command]
fn tx_update_game_overlay(
    app: AppHandle,
    header: String,
    directive: String,
    quest: String,
    urgent: bool,
) -> Result<bool, String> {
    if let Some(win) = app.get_webview_window("tx-hud-overlay") {
        let _ = win.emit(
            "tx-overlay-update",
            serde_json::json!({
                "header": header,
                "directive": directive,
                "quest": quest,
                "urgent": urgent
            }),
        );
        return Ok(true);
    }
    Ok(false)
}

#[tauri::command]
fn tx_close_game_overlay(app: AppHandle) -> Result<bool, String> {
    close_overlay_if_open(&app);
    Ok(true)
}

fn main() {
    let mut builder = tauri::Builder::default();

    // Must be registered first: focuses existing window & prevents duplicate locked processes
    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            restore_main_window(app);
            for arg in argv.iter().skip(1) {
                let lower = arg.to_ascii_lowercase();
                if lower.starts_with("tournyx://") || lower.starts_with("in.tournyx.app://") {
                    dispatch_deep_link(app, arg);
                    break;
                }
            }
        }));
    }

    builder
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![
            tx_open_game_overlay,
            tx_update_game_overlay,
            tx_close_game_overlay
        ])
        .on_window_event(|window, event| {
            // Closing the main window also dismisses the floating HUD so the process exits cleanly
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { .. } = event {
                    close_overlay_if_open(window.app_handle());
                }
            }
        })
        .setup(|app| {
            let mut win_builder = WebviewWindowBuilder::new(
                app,
                "main",
                WebviewUrl::App("app-shell.html".into()),
            )
            .title("Tournyx Esports")
            .inner_size(1280.0, 820.0)
            .min_inner_size(960.0, 640.0)
            .resizable(true)
            .center()
            .theme(Some(Theme::Dark))
            .visible(true)
            .on_page_load(|window, payload| {
                if matches!(payload.event(), PageLoadEvent::Finished) {
                    let _ = window.set_focus();
                    // Force a clean WebView2 first-frame composite nudge on cold start
                    let _ = window.eval(
                        "requestAnimationFrame(function(){document.documentElement.style.opacity='0.999';requestAnimationFrame(function(){document.documentElement.style.opacity='';});});",
                    );
                }
            });

            // Windows WebView2: Keep native DirectComposition enabled + prevent Voice background throttling
            #[cfg(target_os = "windows")]
            {
                win_builder = win_builder.additional_browser_args(
                    "--autoplay-policy=no-user-gesture-required --enable-features=PlatformHEVCDecoderSupport,HardwareMediaKeyHandling --disable-features=MediaFoundationClearPlayback --disable-background-timer-throttling --disable-renderer-backgrounding",
                );
            }

            // macOS: Native Apple Liquid Glass (Transparent Vibrancy + Overlay Traffic Lights)
            #[cfg(target_os = "macos")]
            {
                win_builder = win_builder
                    .transparent(true)
                    .title_bar_style(tauri::TitleBarStyle::Overlay)
                    .hidden_title(true);
            }

            // Windows & Linux: Solid Pure Black #000000 Surface (Zero white flash on launch)
            #[cfg(not(target_os = "macos"))]
            {
                win_builder = win_builder.background_color(tauri::window::Color(0, 0, 0, 255));
            }

            let window = win_builder.build()?;

            #[cfg(target_os = "macos")]
            {
                use window_vibrancy::{apply_vibrancy, NSVisualEffectMaterial};
                let _ = apply_vibrancy(&window, NSVisualEffectMaterial::HudWindow, None, None);
            }

            let _ = window.set_focus();

            // Forward cold-start deep links (OAuth callback or tournament invite link)
            if let Ok(Some(start_urls)) = app.deep_link().get_current() {
                if let Some(first) = start_urls.first() {
                    dispatch_deep_link(app.handle(), first.as_str());
                }
            }

            // Forward warm deep links while app is already running
            let dl_handle = app.handle().clone();
            app.deep_link().on_open_url(move |event| {
                if let Some(first) = event.urls().first() {
                    dispatch_deep_link(&dl_handle, first.as_str());
                }
            });

            // System Tray (Includes 1-click Close Game HUD Overlay + clean Quit)
            let open_item = MenuItem::with_id(app, "open", "Open Tournyx Esports", true, None::<&str>)?;
            let hide_item = MenuItem::with_id(app, "hide", "Minimize to Tray (Keep Voice/HUD Alive)", true, None::<&str>)?;
            let close_hud_item = MenuItem::with_id(app, "close_hud", "Close Game HUD Overlay", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit Tournyx", true, None::<&str>)?;
            let tray_menu = Menu::with_items(app, &[&open_item, &hide_item, &close_hud_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&tray_menu)
                .tooltip("Tournyx Esports")
                .show_menu_on_left_click(false)
                .on_menu_event(|app_handle, event| match event.id.as_ref() {
                    "open" => restore_main_window(app_handle),
                    "hide" => {
                        if let Some(win) = app_handle.get_webview_window("main") {
                            let _ = win.hide();
                        }
                    }
                    "close_hud" => close_overlay_if_open(app_handle),
                    "quit" => {
                        close_overlay_if_open(app_handle);
                        app_handle.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        restore_main_window(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon().cloned() {
                tray_builder = tray_builder.icon(icon);
            }
            let _ = tray_builder.build(app);

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Tournyx Esports desktop app");
}
