mod commands;
mod device_key;
mod target_surface;
mod url_validate;

use std::env;

use commands::ChromeCommand;
use device_key::device_key_script;
use target_surface::{Bounds, TargetSurface};
use url_validate::validate_target_url;

use tao::{
    dpi::LogicalSize,
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder},
    window::WindowBuilder,
};
use wry::dpi::{LogicalPosition, LogicalSize as WryLogicalSize};
use wry::{Rect, WebViewBuilder};

const DEFAULT_TARGET: &str = "http://localhost:3000";
const CHROME_DEV_URL: &str = "http://127.0.0.1:5174/";
const WINDOW_TITLE: &str = "hudxyz Studio";

#[derive(Debug)]
enum UserEvent {
    Chrome(ChromeCommand),
}

fn main() {
    let initial_url = env::args()
        .nth(1)
        .unwrap_or_else(|| DEFAULT_TARGET.to_string());
    let initial_url = match validate_target_url(&initial_url) {
        Ok(u) => u.to_string(),
        Err(e) => {
            eprintln!("invalid initial url ({e}); falling back to {DEFAULT_TARGET}");
            DEFAULT_TARGET.to_string()
        }
    };

    let event_loop = EventLoopBuilder::<UserEvent>::with_user_event().build();
    let proxy = event_loop.create_proxy();

    let window = WindowBuilder::new()
        .with_title(WINDOW_TITLE)
        .with_inner_size(LogicalSize::new(1100.0, 820.0))
        .with_min_inner_size(LogicalSize::new(800.0, 700.0))
        .build(&event_loop)
        .expect("failed to create window");

    let scale = window.scale_factor();
    let size = window.inner_size().to_logical::<f64>(scale);

    // Trusted Studio chrome — full window; only this WebView gets IPC.
    let chrome = WebViewBuilder::new()
        .with_bounds(Rect {
            position: LogicalPosition::new(0.0, 0.0).into(),
            size: WryLogicalSize::new(size.width, size.height).into(),
        })
        .with_url(CHROME_DEV_URL)
        .with_devtools(true)
        .with_navigation_handler(|url| {
            // Keep chrome on the local Vite origin (or blank during load).
            url.starts_with("http://127.0.0.1:5174")
                || url.starts_with("http://localhost:5174")
                || url == "about:blank"
        })
        .with_new_window_req_handler(|_url, _features| wry::NewWindowResponse::Deny)
        .with_ipc_handler({
            let proxy = proxy.clone();
            move |request| {
                let body = request.body();
                match ChromeCommand::parse(body) {
                    Ok(cmd) => {
                        let _ = proxy.send_event(UserEvent::Chrome(cmd));
                    }
                    Err(e) => eprintln!("chrome ipc error: {e}"),
                }
            }
        })
        .build_as_child(&window)
        .expect("failed to create chrome webview");

    // Isolated target — no IPC, no init scripts, popups denied.
    // Starts as a 600×600 placeholder; chrome will send exact stage bounds.
    let placeholder = Bounds {
        x: (size.width - Bounds::VIEWPORT).max(0.0) / 2.0,
        y: 72.0,
        width: Bounds::VIEWPORT,
        height: Bounds::VIEWPORT,
    };
    let target_webview = WebViewBuilder::new()
        .with_bounds(placeholder.to_rect())
        .with_url(&initial_url)
        .with_devtools(true)
        .with_new_window_req_handler(|_url, _features| wry::NewWindowResponse::Deny)
        .build_as_child(&window)
        .expect("failed to create target webview");

    let target = TargetSurface::new(target_webview);

    println!("hudxyz Studio");
    println!("  chrome: {CHROME_DEV_URL}");
    println!("  target: {initial_url}");
    println!("  tip:    start Vite chrome with `pnpm --filter @hudxyz/studio dev`");

    event_loop.run(move |event, _, control_flow| {
        *control_flow = ControlFlow::Wait;

        match event {
            Event::UserEvent(UserEvent::Chrome(cmd)) => {
                if let Err(e) = handle_chrome_command(&target, cmd) {
                    eprintln!("command failed: {e}");
                }
            }
            Event::WindowEvent {
                event: WindowEvent::Resized(physical),
                ..
            } => {
                let logical = physical.to_logical::<f64>(window.scale_factor());
                let _ = chrome.set_bounds(Rect {
                    position: LogicalPosition::new(0.0, 0.0).into(),
                    size: WryLogicalSize::new(logical.width, logical.height).into(),
                });
                // Target bounds stay chrome-driven via set_target_bounds IPC.
            }
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } => {
                *control_flow = ControlFlow::Exit;
            }
            _ => {}
        }
    });
}

fn handle_chrome_command(target: &TargetSurface, cmd: ChromeCommand) -> Result<(), String> {
    match cmd {
        ChromeCommand::Navigate { url } => {
            let validated = validate_target_url(&url)?;
            target
                .navigate(validated.as_str())
                .map_err(|e| e.to_string())?;
        }
        ChromeCommand::Reload => {
            target.reload().map_err(|e| e.to_string())?;
        }
        ChromeCommand::SetTargetBounds {
            x,
            y,
            width,
            height,
        } => {
            if width <= 0.0 || height <= 0.0 {
                return Err("bounds must be positive".into());
            }
            target
                .set_bounds(Bounds {
                    x,
                    y,
                    width,
                    height,
                })
                .map_err(|e| e.to_string())?;
        }
        ChromeCommand::FocusTarget => {
            target.focus().map_err(|e| e.to_string())?;
        }
        ChromeCommand::DeviceKey { intent, phase } => {
            let script = device_key_script(intent, phase);
            target
                .evaluate_script(&script)
                .map_err(|e| e.to_string())?;
        }
        ChromeCommand::OpenDevtools => {
            target.open_devtools();
        }
    }
    Ok(())
}
