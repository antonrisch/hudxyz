mod chrome_origin;
mod commands;
mod cursor_guard;
mod device_key;
mod menu_bar;
mod target_surface;
mod url_validate;

use std::env;

use chrome_origin::is_allowed_chrome_navigation;
use commands::ChromeCommand;
use cursor_guard::CursorGuard;
use device_key::device_key_script;
use target_surface::{Bounds, TargetSurface};
use url_validate::{is_allowed_target_navigation, validate_target_url};

use muda::MenuEvent;
use tao::{
    dpi::LogicalSize,
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder},
    window::WindowBuilder,
};
use wry::dpi::{LogicalPosition, LogicalSize as WryLogicalSize};
use wry::{Rect, WebViewBuilder};

const DEFAULT_TARGET: &str = "http://localhost:3000/";
const CHROME_DEV_URL: &str = "http://127.0.0.1:5174/";
const WINDOW_TITLE: &str = "hudxyz Studio";
/// Header (~56) + stage (600) + d-pad row (~120) + padding — keep chrome visible.
const MIN_WINDOW_WIDTH: f64 = 960.0;
const MIN_WINDOW_HEIGHT: f64 = 860.0;
const DEFAULT_WINDOW_WIDTH: f64 = 1100.0;
const DEFAULT_WINDOW_HEIGHT: f64 = 920.0;

#[derive(Debug)]
enum UserEvent {
    Chrome(ChromeCommand),
    Menu(muda::MenuEvent),
}

fn main() {
    let initial_url = env::args()
        .nth(1)
        .unwrap_or_else(|| DEFAULT_TARGET.to_string());
    let initial_url = match validate_target_url(&initial_url) {
        Ok(u) => u.to_string(),
        Err(e) => {
            eprintln!("error: invalid initial url ({e})");
            eprintln!("usage: hudxyz-studio <http(s)://host[:port]/path]>");
            std::process::exit(1);
        }
    };

    let event_loop = EventLoopBuilder::<UserEvent>::with_user_event().build();
    let proxy = event_loop.create_proxy();

    // Forward menu accelerators (⌘⌥I) into the tao event loop.
    {
        let proxy = proxy.clone();
        MenuEvent::set_event_handler(Some(move |event: MenuEvent| {
            let _ = proxy.send_event(UserEvent::Menu(event));
        }));
    }

    // Keep `_app_menu` alive so Drop does not tear the menu down.
    let app_menu = menu_bar::install();
    let inspect_id = app_menu.inspect_id.clone();
    let _app_menu = app_menu;

    let window = WindowBuilder::new()
        .with_title(WINDOW_TITLE)
        .with_inner_size(LogicalSize::new(DEFAULT_WINDOW_WIDTH, DEFAULT_WINDOW_HEIGHT))
        .with_min_inner_size(LogicalSize::new(MIN_WINDOW_WIDTH, MIN_WINDOW_HEIGHT))
        .build(&event_loop)
        .expect("failed to create window");

    let scale = window.scale_factor();
    let size = window.inner_size().to_logical::<f64>(scale);

    let mut chrome_url = url::Url::parse(CHROME_DEV_URL).expect("chrome dev url");
    chrome_url
        .query_pairs_mut()
        .append_pair("url", &initial_url);
    let chrome_url = chrome_url.to_string();

    // Trusted Studio chrome — full window; only this WebView gets IPC.
    let chrome = WebViewBuilder::new()
        .with_bounds(Rect {
            position: LogicalPosition::new(0.0, 0.0).into(),
            size: WryLogicalSize::new(size.width, size.height).into(),
        })
        .with_url(&chrome_url)
        .with_devtools(true)
        .with_navigation_handler(|url| is_allowed_chrome_navigation(&url))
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
        .with_navigation_handler(|url| is_allowed_target_navigation(&url))
        .with_new_window_req_handler(|_url, _features| wry::NewWindowResponse::Deny)
        .build_as_child(&window)
        .expect("failed to create target webview");

    let mut target = TargetSurface::new(target_webview);
    // Sibling overlap leaks NSCursor between the two WKWebViews; nest instead.
    target.nest_under_chrome(&chrome);
    // Pre-fix WebKit forwards mouseMoved to overlapping WKWebViews — suppress
    // chrome tracking while the pointer is over the target (see cursor_guard.rs).
    let _cursor_guard = CursorGuard::install(&chrome, target.webview());

    println!("hudxyz Studio");
    println!("  chrome: {chrome_url}");
    println!("  target: {initial_url}");
    println!("  tip:    pnpm --filter @hudxyz/studio dev");

    event_loop.run(move |event, _, control_flow| {
        *control_flow = ControlFlow::Wait;

        match event {
            Event::UserEvent(UserEvent::Chrome(cmd)) => {
                if let Err(e) = handle_chrome_command(&mut target, cmd) {
                    eprintln!("command failed: {e}");
                }
            }
            Event::UserEvent(UserEvent::Menu(menu_event)) => {
                if menu_event.id == inspect_id {
                    target.open_devtools();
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

fn handle_chrome_command(target: &mut TargetSurface, cmd: ChromeCommand) -> Result<(), String> {
    match cmd {
        ChromeCommand::Navigate { url } => {
            let validated = validate_target_url(&url)?;
            target.navigate(validated.as_str())?;
            let _ = target.focus();
        }
        ChromeCommand::Reload => {
            target.reload()?;
            let _ = target.focus();
        }
        ChromeCommand::SetTargetBounds {
            x,
            y,
            width,
            height,
        } => {
            let bounds = Bounds::try_from_logical(x, y, width, height)?;
            target.set_bounds(bounds)?;
        }
        ChromeCommand::FocusTarget => {
            target.focus()?;
        }
        ChromeCommand::DeviceKey { intent, phase } => {
            let script = device_key_script(intent, phase);
            target.evaluate_script(&script)?;
        }
        ChromeCommand::OpenDevtools => {
            target.open_devtools();
        }
    }
    Ok(())
}
