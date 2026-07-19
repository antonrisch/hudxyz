//! Suppress chrome WKWebView mouse-move forwarding while the pointer is over
//! the nested target surface.
//!
//! Pre-fix WebKit's `WKMouseTrackingObserver` forwards mouseMoved to every
//! overlapping WKWebView (WebKit PR #63249 / `312201@main` fixed this). Chrome
//! then resets NSCursor after the target sets pointingHand → flicker.
//!
//! Workaround: private SPI `_setIgnoresMouseMoveEvents:` on chrome while the
//! pointer is inside the target.

use std::cell::Cell;
use std::ptr::NonNull;

use block2::RcBlock;
use objc2::MainThreadMarker;
use objc2::msg_send;
use objc2::rc::Retained;
use objc2::runtime::{AnyObject, Bool};
use objc2_app_kit::{NSEvent, NSEventMask, NSView, NSWindow};
use objc2_foundation::NSPoint;
use wry::{WebView, WebViewExtMacOS, WryWebView};

/// Keeps the local mouse-move monitor alive for the process lifetime.
pub struct CursorGuard {
    monitor: Retained<AnyObject>,
    chrome: Retained<WryWebView>,
}

impl CursorGuard {
    pub fn install(chrome: &WebView, target: &WebView) -> Self {
        let mtm = MainThreadMarker::new().expect("cursor guard must run on the main thread");
        let chrome_view = chrome.webview();
        let target_view = target.webview();
        let ignoring = Cell::new(false);

        let chrome_for_block = chrome_view.clone();
        let target_for_block = target_view.clone();

        // Sync immediately in case the pointer is already over the target.
        if pointer_over_target(&target_view, None, mtm) {
            ignoring.set(true);
            set_ignores_mouse_move(&chrome_view, true);
        }

        let block = RcBlock::new(move |event: NonNull<NSEvent>| -> *mut NSEvent {
            // SAFETY: AppKit guarantees the event pointer is valid for this call.
            let event_ref = unsafe { event.as_ref() };
            let mtm = MainThreadMarker::new().expect("event monitor on main thread");
            let over_target = pointer_over_target(&target_for_block, Some(event_ref), mtm);
            if over_target != ignoring.get() {
                ignoring.set(over_target);
            }
            // Apply every move so a missed edge transition can't leave chrome armed.
            set_ignores_mouse_move(&chrome_for_block, over_target);
            event.as_ptr()
        });

        // SAFETY: handler returns the same event pointer (continue dispatch).
        let monitor = unsafe {
            NSEvent::addLocalMonitorForEventsMatchingMask_handler(
                NSEventMask::MouseMoved
                    | NSEventMask::LeftMouseDragged
                    | NSEventMask::MouseEntered
                    | NSEventMask::MouseExited,
                &block,
            )
            .expect("failed to install mouse-move cursor guard")
        };

        Self {
            monitor,
            chrome: chrome_view,
        }
    }
}

impl Drop for CursorGuard {
    fn drop(&mut self) {
        set_ignores_mouse_move(&self.chrome, false);
        // SAFETY: monitor was created by addLocalMonitor… and is removed once.
        unsafe {
            NSEvent::removeMonitor(&self.monitor);
        }
    }
}

fn pointer_over_target(
    target: &WryWebView,
    event: Option<&NSEvent>,
    mtm: MainThreadMarker,
) -> bool {
    // Prefer AppKit hit-testing: correct with nesting + flipped coords.
    if let Some(event) = event {
        if let Some(window) = event.window(mtm) {
            if hit_is_target_or_descendant(&window, event.locationInWindow(), target) {
                return true;
            }
        }
    } else if let Some(window) = target.window() {
        let loc = window.mouseLocationOutsideOfEventStream();
        if hit_is_target_or_descendant(&window, loc, target) {
            return true;
        }
    }

    // Fallback: `bounds` (view coords) → window space. Never convert `frame`
    // (superview coords) with convertRect_toView — that left the SPI disarmed.
    let frame_in_window = target.convertRect_toView(target.bounds(), None);
    let loc = match event {
        Some(e) => e.locationInWindow(),
        None => match target.window() {
            Some(w) => w.mouseLocationOutsideOfEventStream(),
            None => return false,
        },
    };
    loc.x >= frame_in_window.origin.x
        && loc.y >= frame_in_window.origin.y
        && loc.x < frame_in_window.origin.x + frame_in_window.size.width
        && loc.y < frame_in_window.origin.y + frame_in_window.size.height
}

fn hit_is_target_or_descendant(
    window: &NSWindow,
    location_in_window: NSPoint,
    target: &WryWebView,
) -> bool {
    let Some(content) = window.contentView() else {
        return false;
    };
    let Some(hit) = content.hitTest(location_in_window) else {
        return false;
    };
    let target_ns: &NSView = target;
    std::ptr::eq(hit.as_ref() as *const NSView, target_ns as *const NSView)
        || hit.isDescendantOf(target_ns)
}

fn set_ignores_mouse_move(chrome: &WryWebView, ignores: bool) {
    // Private WebKit SPI (macOS 13+): suppresses WKMouseTrackingObserver forwarding.
    // SAFETY: selector exists on WKWebView since macOS 13.
    unsafe {
        let _: () = msg_send![chrome, _setIgnoresMouseMoveEvents: Bool::from(ignores)];
    }
}
