#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc,
};
use std::time::Duration;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    webview::PageLoadEvent,
    Manager, Theme, WebviewUrl, WebviewWindowBuilder,
};
use tauri_plugin_deep_link::DeepLinkExt;

fn restore_main_window(app: &tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
    }
}

fn dispatch_deep_link(app: &tauri::AppHandle, raw_url: &str) {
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
        .setup(|app| {
            let shown_once = Arc::new(AtomicBool::new(false));
            let shown_on_load = Arc::clone(&shown_once);

            // Windows & Linux launch visible immediately on pure #000000 surface so WebView2
            // never stalls its first DirectComposition swapchain inside a hidden HWND.
            // macOS reveals on PageLoadEvent::Finished after vibrancy attaches.
            let initial_visible = cfg!(not(target_os = "macos"));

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
            .visible(initial_visible)
            .on_page_load(move |window, payload| {
                if matches!(payload.event(), PageLoadEvent::Finished) {
                    if !shown_on_load.swap(true, Ordering::SeqCst) {
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                    // Trigger a clean compositor/layout wake tick after WebView2 first load
                    let _ = window.eval(
                        "requestAnimationFrame(function(){window.dispatchEvent(new Event('resize'));});",
                    );
                }
            });

            // Windows WebView2: keep only safe non-GPU playback & background-voice flags.
            // Native Chromium GPU/DirectComposition defaults prevent cold-boot black screens on hybrid GPUs.
            #[cfg(target_os = "windows")]
            {
                win_builder = win_builder.additional_browser_args(
                    "--autoplay-policy=no-user-gesture-required --disable-background-timer-throttling --disable-renderer-backgrounding",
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

            // Windows & Linux: Solid Pure Black #000000 Surface (Matches Splash Seamlessly)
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

            #[cfg(not(target_os = "macos"))]
            {
                let _ = window.set_focus();
            }

            // Safety Reveal Watchdog: guarantees window is visible & focused even on slow cold boots
            let app_handle_reveal = app.handle().clone();
            let shown_fallback = Arc::clone(&shown_once);
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_millis(1400));
                if !shown_fallback.swap(true, Ordering::SeqCst) {
                    restore_main_window(&app_handle_reveal);
                }
            });

            // Forward cold-start deep links (e.g. OAuth callback or tournament invite link)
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

            // System Tray (Clicking window X exits cleanly so Windows NSIS upgrades never lock)
            let open_item =
                MenuItem::with_id(app, "open", "Open Tournyx Esports", true, None::<&str>)?;
            let hide_item = MenuItem::with_id(
                app,
                "hide",
                "Minimize to Tray (Keep Voice Alive)",
                true,
                None::<&str>,
            )?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit Tournyx", true, None::<&str>)?;
            let tray_menu = Menu::with_items(app, &[&open_item, &hide_item, &quit_item])?;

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
                    "quit" => app_handle.exit(0),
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
