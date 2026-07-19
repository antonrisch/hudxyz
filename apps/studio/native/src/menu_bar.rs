//! App menu bar. On macOS, Cut/Copy/Paste/Select All only work when native
//! Edit menu items exist — otherwise Cmd+V beeps and the URL field cannot paste.
//! View → Inspect Target provides a global ⌘⌥I accelerator (works when the
//! target WebView has focus, unlike a chrome-only keydown listener).

use muda::{
    accelerator::{Accelerator, Code, Modifiers},
    Menu, MenuId, MenuItem, PredefinedMenuItem, Submenu,
};

pub struct AppMenu {
    /// Must stay alive for the process lifetime (Drop uninstalls the menu).
    #[allow(dead_code)]
    pub menu: Menu,
    pub inspect_id: MenuId,
}

/// Build and install the global app menu (macOS menu bar).
/// Caller must keep the returned [`AppMenu`] alive for the process lifetime.
pub fn install() -> AppMenu {
    let menu = Menu::new();

    #[cfg(target_os = "macos")]
    {
        let app = Submenu::new("hudxyz Studio", true);
        let _ = app.append(&PredefinedMenuItem::about(None, None));
        let _ = app.append(&PredefinedMenuItem::separator());
        let _ = app.append(&PredefinedMenuItem::services(None));
        let _ = app.append(&PredefinedMenuItem::separator());
        let _ = app.append(&PredefinedMenuItem::hide(None));
        let _ = app.append(&PredefinedMenuItem::hide_others(None));
        let _ = app.append(&PredefinedMenuItem::show_all(None));
        let _ = app.append(&PredefinedMenuItem::separator());
        let _ = app.append(&PredefinedMenuItem::quit(None));
        let _ = menu.append(&app);
    }

    let edit = Submenu::new("Edit", true);
    let _ = edit.append(&PredefinedMenuItem::undo(None));
    let _ = edit.append(&PredefinedMenuItem::redo(None));
    let _ = edit.append(&PredefinedMenuItem::separator());
    let _ = edit.append(&PredefinedMenuItem::cut(None));
    let _ = edit.append(&PredefinedMenuItem::copy(None));
    let _ = edit.append(&PredefinedMenuItem::paste(None));
    let _ = edit.append(&PredefinedMenuItem::select_all(None));
    let _ = menu.append(&edit);

    let inspect = MenuItem::new(
        "Inspect Target",
        true,
        Some(Accelerator::new(
            Some(Modifiers::SUPER | Modifiers::ALT),
            Code::KeyI,
        )),
    );
    let inspect_id = inspect.id().clone();

    let view = Submenu::new("View", true);
    let _ = view.append(&inspect);
    let _ = menu.append(&view);

    #[cfg(target_os = "macos")]
    {
        let _ = menu.init_for_nsapp();
    }

    AppMenu { menu, inspect_id }
}
